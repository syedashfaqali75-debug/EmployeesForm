import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import {
  DEFAULT_LEAVE_POLICIES,
  DEFAULT_LEAVE_SETTINGS,
  getHrConfig,
} from "@/lib/hrConfig";
import { DEFAULT_ORG_TIMEZONE, getTodayDateString, validateLeaveDates } from "@/lib/validators";

function resolveRequestTimeZone(request, body) {
  const candidate =
    str(body?.timeZone) ||
    str(request.headers.get("x-timezone")) ||
    str(request.headers.get("x-vercel-ip-timezone")) ||
    process.env.ORG_TIMEZONE ||
    DEFAULT_ORG_TIMEZONE;

  try {
    Intl.DateTimeFormat("en-CA", { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_ORG_TIMEZONE;
  }
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const timeZone = resolveRequestTimeZone(request, null);
    const todayStr = getTodayDateString(timeZone);
    const currentYear = todayStr.slice(0, 4);
    const currentMonth = todayStr.slice(0, 7);
    const email = guard.user.email.toLowerCase();

    const [requests, savedPolicies, savedSettings, employeeRow, savedAssignments] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { email },
        orderBy: { createdAt: "desc" },
      }),
      getHrConfig("leave_policies", DEFAULT_LEAVE_POLICIES),
      getHrConfig("leave_settings", DEFAULT_LEAVE_SETTINGS),
      prisma.employee.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { createdAt: true },
      }),
      getHrConfig("employee_leave_assignments", {}),
    ]);
    const policyQuotas = { ...DEFAULT_LEAVE_POLICIES, ...(savedPolicies || {}) };
    const settings = { ...DEFAULT_LEAVE_SETTINGS, ...(savedSettings || {}) };
    const assignment =
      savedAssignments && typeof savedAssignments === "object" ? savedAssignments[email] || {} : {};

    // Joining Pro-Rata calculation for current-year joiners when enabled
    const joiningDate =
      str(assignment.joiningDate) ||
      (employeeRow?.createdAt ? new Date(employeeRow.createdAt).toISOString().slice(0, 10) : todayStr);
    const proRataEnabled =
      typeof assignment.proRataEnabled === "boolean"
        ? assignment.proRataEnabled
        : Boolean(settings.proRataEnabled);

    let proRataFactor = 1;
    if (proRataEnabled && joiningDate) {
      const joined = new Date(joiningDate);
      if (!Number.isNaN(joined.getTime()) && String(joined.getFullYear()) === currentYear) {
        const remainingMonths = Math.max(1, 12 - joined.getMonth());
        proRataFactor = remainingMonths / 12;
      }
    }

    const used = {};
    let pendingCount = 0;
    let usedThisMonth = 0;
    for (const req of requests) {
      if (req.status === "Pending") pendingCount += 1;
      // Only Approved paid leaves deduct from annual leave balance; Pending/Rejected/Cancelled/Unpaid do not.
      if (
        req.status === "Approved" &&
        req.leaveType !== "Unpaid Leave" &&
        String(req.startDate || "").startsWith(currentYear)
      ) {
        used[req.leaveType] = (used[req.leaveType] || 0) + (Number(req.days) || 0);
        if (String(req.startDate || "").startsWith(currentMonth)) {
          usedThisMonth += Number(req.days) || 0;
        }
      }
    }

    const monthlyAllowance = Number(settings.monthlyLeaveAllowance ?? 2);
    const fixedYearlyLeaveDays = Number(settings.fixedYearlyLeaveDays ?? 24);
    const festivalLeaveDays = Number(policyQuotas["Festival Leave"] ?? 6);

    const balances = Object.entries(policyQuotas).map(([type, total]) => {
      const effectiveTotal =
        type === "Unpaid Leave"
          ? 0
          : Math.max(1, Math.round(total * proRataFactor));
      return {
        type,
        total: type === "Unpaid Leave" ? 0 : effectiveTotal,
        used: used[type] || 0,
        remaining: type === "Unpaid Leave" ? 0 : Math.max(0, effectiveTotal - (used[type] || 0)),
      };
    });

    const paidBalances = balances.filter((b) => b.type !== "Unpaid Leave");
    const summary = {
      totalAllocated: paidBalances.reduce((sum, b) => sum + b.total, 0),
      totalUsed: paidBalances.reduce((sum, b) => sum + b.used, 0),
      totalRemaining: paidBalances.reduce((sum, b) => sum + b.remaining, 0),
      pendingCount,
      fixedYearlyLeaveDays,
      monthlyAllowance,
      usedThisMonth,
      remainingThisMonth: Math.max(0, monthlyAllowance - usedThisMonth),
      festivalLeaveDays,
    };

    const notifications = requests
      .filter((r) => r.status === "Approved" || r.status === "Rejected")
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        leaveType: r.leaveType,
        status: r.status,
        startDate: r.startDate,
        endDate: r.endDate,
        adminNote: r.adminNote || "",
        reviewedBy: r.reviewedBy || "HR / Admin",
        updatedAt: r.updatedAt,
      }));

    return NextResponse.json({
      requests,
      balances,
      summary,
      notifications,
      settings: {
        ...settings,
        reportingManager: str(assignment.reportingManager) || "HR / Admin",
        joiningDate,
        proRataEnabled,
        proRataApplied: proRataFactor < 1,
        proRataPercent: Math.round(proRataFactor * 100),
      },
    });
  } catch (error) {
    console.error("Employee leaves GET error:", error);
    return NextResponse.json({ error: "Failed to load leaves." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const leaveType = str(body.leaveType);
    const rawStartDate = str(body.startDate);
    const rawEndDate = str(body.endDate);
    const reason = str(body.reason);

    if (!leaveType || !(leaveType in DEFAULT_LEAVE_POLICIES)) {
      return NextResponse.json({ error: "Please select a valid leave type." }, { status: 400 });
    }

    const timeZone = resolveRequestTimeZone(request, body);
    const dateCheck = validateLeaveDates(rawStartDate, rawEndDate, { timeZone });
    if (!dateCheck.valid) {
      return NextResponse.json(
        { error: dateCheck.error, errors: dateCheck.errors },
        { status: 400 }
      );
    }

    if (!reason || reason.length < 5) {
      return NextResponse.json(
        { error: "Reason must be at least 5 characters." },
        { status: 400 }
      );
    }

    const { startDate, endDate, days } = dateCheck;

    // Prevent overlapping leave applications for the same leave type
    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        email,
        leaveType,
        status: { in: ["Pending", "Approved"] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });
    if (overlapping) {
      return NextResponse.json(
        {
          error: `You already have a ${overlapping.status.toLowerCase()} ${leaveType} request (${overlapping.startDate} to ${overlapping.endDate}) overlapping these dates.`,
        },
        { status: 409 }
      );
    }

    const created = await prisma.leaveRequest.create({
      data: {
        email,
        leaveType,
        startDate,
        endDate,
        days,
        reason,
        status: "Pending",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `${leaveType} request (${days} ${days === 1 ? "day" : "days"}) submitted for HR approval.`,
        leave: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee leaves POST error:", error);
    return NextResponse.json({ error: "Failed to submit leave request." }, { status: 500 });
  }
}

// PATCH /api/employee/leaves  { leaveId, action: "cancel" } -> cancel own Pending leave
export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const leaveId = str(body.leaveId);
    if (!leaveId) {
      return NextResponse.json({ error: "Leave ID is required." }, { status: 400 });
    }

    const leave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });
    if (!leave) {
      return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
    }
    if (leave.email.toLowerCase() !== email) {
      return NextResponse.json(
        { error: "Forbidden. You can only cancel your own leave requests." },
        { status: 403 }
      );
    }
    if (leave.status !== "Pending") {
      return NextResponse.json(
        { error: `Only Pending leave requests can be cancelled (current status: ${leave.status}).` },
        { status: 400 }
      );
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: leave.id },
      data: { status: "Cancelled", adminNote: "Cancelled by employee" },
    });

    return NextResponse.json({
      success: true,
      message: "Leave request cancelled.",
      leave: updated,
    });
  } catch (error) {
    console.error("Employee leaves PATCH error:", error);
    return NextResponse.json({ error: "Failed to cancel leave request." }, { status: 500 });
  }
}
