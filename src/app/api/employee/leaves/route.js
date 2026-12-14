import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { DEFAULT_LEAVE_POLICIES, getHrConfig } from "@/lib/hrConfig";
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
    const currentYear = getTodayDateString(timeZone).slice(0, 4);
    const email = guard.user.email.toLowerCase();

    const [requests, savedPolicies] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { email },
        orderBy: { createdAt: "desc" },
      }),
      getHrConfig("leave_policies", DEFAULT_LEAVE_POLICIES),
    ]);
    const policyQuotas = { ...DEFAULT_LEAVE_POLICIES, ...(savedPolicies || {}) };

    const used = {};
    let pendingCount = 0;
    for (const req of requests) {
      if (req.status === "Pending") pendingCount += 1;
      // Only Approved paid leaves deduct from annual leave balance; Pending/Rejected/Cancelled/Unpaid do not.
      if (
        req.status === "Approved" &&
        req.leaveType !== "Unpaid Leave" &&
        String(req.startDate || "").startsWith(currentYear)
      ) {
        used[req.leaveType] = (used[req.leaveType] || 0) + (Number(req.days) || 0);
      }
    }

    const balances = Object.entries(policyQuotas).map(([type, total]) => ({
      type,
      total,
      used: used[type] || 0,
      remaining: type === "Unpaid Leave" ? 0 : Math.max(0, total - (used[type] || 0)),
    }));

    const paidBalances = balances.filter((b) => b.type !== "Unpaid Leave");
    const summary = {
      totalAllocated: paidBalances.reduce((sum, b) => sum + b.total, 0),
      totalUsed: paidBalances.reduce((sum, b) => sum + b.used, 0),
      totalRemaining: paidBalances.reduce((sum, b) => sum + b.remaining, 0),
      pendingCount,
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

    return NextResponse.json({ requests, balances, summary, notifications });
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
