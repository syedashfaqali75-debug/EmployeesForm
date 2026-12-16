import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str, toCsv } from "@/lib/apiHelpers";
import {
  DEFAULT_LEAVE_POLICIES,
  DEFAULT_LEAVE_SETTINGS,
  getHrConfig,
  setHrConfig,
} from "@/lib/hrConfig";
import { DEFAULT_ORG_TIMEZONE, getTodayDateString } from "@/lib/validators";

async function withEmployeeInfo(leaves) {
  const emails = [...new Set(leaves.map((l) => l.email.toLowerCase()))];
  const employees = await prisma.employee.findMany({ where: { email: { in: emails } } });
  const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  return leaves.map((l) => {
    const emp = byEmail.get(l.email.toLowerCase());
    return { ...l, employeeName: emp?.name || l.email, employeeId: emp?.employeeId || "—" };
  });
}

// GET /api/admin/leaves?status=Pending  -> returns leave requests + configured leave policies
export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const url = new URL(request.url);
    const status = str(url.searchParams.get("status"));
    const format = str(url.searchParams.get("format"));
    const where = ["Pending", "Approved", "Rejected", "Cancelled"].includes(status) ? { status } : {};

    const [leaves, allLeaves, allEmployees, policies, savedSettings, savedAssignments] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      prisma.leaveRequest.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.employee.findMany({
        orderBy: { name: "asc" },
        take: 300,
      }),
      getHrConfig("leave_policies", DEFAULT_LEAVE_POLICIES),
      getHrConfig("leave_settings", DEFAULT_LEAVE_SETTINGS),
      getHrConfig("employee_leave_assignments", {}),
    ]);

    const enriched = await withEmployeeInfo(leaves);
    const mergedPolicies = { ...DEFAULT_LEAVE_POLICIES, ...(policies || {}) };

    if (format === "csv") {
      const csv = toCsv(
        [
          { key: "employeeId", label: "Employee ID" },
          { key: "employeeName", label: "Employee Name" },
          { key: "email", label: "Email" },
          { key: "leaveType", label: "Leave Type" },
          { key: "startDate", label: "Start Date" },
          { key: "endDate", label: "End Date" },
          { key: "days", label: "Days" },
          { key: "status", label: "Status" },
          { key: "reason", label: "Reason" },
          { key: "adminNote", label: "HR Remarks" },
          { key: "reviewedBy", label: "Reviewed By" },
        ],
        enriched
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="leave-report.csv"',
        },
      });
    }

    const todayStr = getTodayDateString(DEFAULT_ORG_TIMEZONE);
    const currentYear = todayStr.slice(0, 4);
    const onLeaveEmails = new Set(
      allLeaves
        .filter((l) => l.status === "Approved" && l.startDate <= todayStr && l.endDate >= todayStr)
        .map((l) => l.email.toLowerCase())
    );

    const overview = {
      total: allLeaves.length,
      pending: allLeaves.filter((l) => l.status === "Pending").length,
      approved: allLeaves.filter((l) => l.status === "Approved").length,
      rejected: allLeaves.filter((l) => l.status === "Rejected").length,
      cancelled: allLeaves.filter((l) => l.status === "Cancelled").length,
      onLeaveToday: onLeaveEmails.size,
    };

    const totalPaidAllocated = Object.entries(mergedPolicies)
      .filter(([type]) => type !== "Unpaid Leave")
      .reduce((sum, [, days]) => sum + (Number(days) || 0), 0);

    const effectiveSettings = { ...DEFAULT_LEAVE_SETTINGS, ...(savedSettings || {}) };
    const assignments = savedAssignments && typeof savedAssignments === "object" ? savedAssignments : {};

    const employeeBalances = allEmployees.map((emp) => {
      const empEmail = emp.email.toLowerCase();
      const assign = assignments[empEmail] || {};
      const joiningDate =
        str(assign.joiningDate) ||
        (emp.createdAt ? new Date(emp.createdAt).toISOString().slice(0, 10) : todayStr);
      const proRataEnabled =
        typeof assign.proRataEnabled === "boolean"
          ? assign.proRataEnabled
          : Boolean(effectiveSettings.proRataEnabled);

      let proRataFactor = 1;
      if (proRataEnabled && joiningDate) {
        const joined = new Date(joiningDate);
        if (!Number.isNaN(joined.getTime()) && String(joined.getFullYear()) === currentYear) {
          const remainingMonths = Math.max(1, 12 - joined.getMonth());
          proRataFactor = remainingMonths / 12;
        }
      }

      const hasCustom =
        assign.customAllocated !== undefined &&
        assign.customAllocated !== null &&
        assign.customAllocated !== "" &&
        Number.isFinite(Number(assign.customAllocated));
      const allocated = hasCustom
        ? Math.max(0, Math.round(Number(assign.customAllocated)))
        : Math.max(1, Math.round(totalPaidAllocated * proRataFactor));

      const usedDays = allLeaves
        .filter(
          (l) =>
            l.email.toLowerCase() === empEmail &&
            l.status === "Approved" &&
            l.leaveType !== "Unpaid Leave" &&
            String(l.startDate || "").startsWith(currentYear)
        )
        .reduce((sum, l) => sum + (Number(l.days) || 0), 0);
      return {
        employeeId: emp.employeeId,
        name: emp.name,
        email: emp.email,
        department: emp.department,
        reportingManager: str(assign.reportingManager) || "HR / Admin",
        joiningDate,
        proRataEnabled,
        proRataPercent: Math.round(proRataFactor * 100),
        customAllocated: hasCustom ? allocated : null,
        allocated,
        used: usedDays,
        remaining: Math.max(0, allocated - usedDays),
      };
    });

    const calendarLeaves = (await withEmployeeInfo(
      allLeaves.filter((l) => l.status === "Approved")
    )).slice(0, 60);

    return NextResponse.json({
      leaves: enriched,
      policies: mergedPolicies,
      settings: { ...DEFAULT_LEAVE_SETTINGS, ...(savedSettings || {}) },
      overview,
      employeeBalances,
      calendarLeaves,
    });
  } catch (error) {
    console.error("Admin leaves GET error:", error);
    return NextResponse.json({ error: "Failed to load leave requests." }, { status: 500 });
  }
}

// PUT /api/admin/leaves  -> configure annual leave policy quotas
export async function PUT(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const rawPolicies = body.policies;
    const rawSettings = body.settings;

    if (!rawPolicies && !rawSettings) {
      return NextResponse.json({ error: "Leave policies or settings object is required." }, { status: 400 });
    }

    let sanitized = null;
    if (rawPolicies && typeof rawPolicies === "object") {
      sanitized = {};
      for (const key of Object.keys(DEFAULT_LEAVE_POLICIES)) {
        const rawVal = key in rawPolicies ? rawPolicies[key] : DEFAULT_LEAVE_POLICIES[key];
        const val = Number(rawVal);
        if (!Number.isFinite(val) || val < 0 || val > 365) {
          return NextResponse.json(
            { error: `Invalid quota for ${key}. Enter 0–365 days.` },
            { status: 400 }
          );
        }
        sanitized[key] = Math.round(val);
      }
      await setHrConfig("leave_policies", sanitized);
    }

    let nextSettings = null;
    if (rawSettings && typeof rawSettings === "object") {
      const carryForwardCap = Number(rawSettings.carryForwardCap ?? DEFAULT_LEAVE_SETTINGS.carryForwardCap);
      const clientSpecificDays = Number(rawSettings.clientSpecificDays ?? DEFAULT_LEAVE_SETTINGS.clientSpecificDays);
      const fixedYearlyLeaveDays = Number(
        rawSettings.fixedYearlyLeaveDays ?? DEFAULT_LEAVE_SETTINGS.fixedYearlyLeaveDays
      );
      const monthlyLeaveAllowance = Number(
        rawSettings.monthlyLeaveAllowance ?? DEFAULT_LEAVE_SETTINGS.monthlyLeaveAllowance
      );
      if (!Number.isFinite(carryForwardCap) || carryForwardCap < 0 || carryForwardCap > 365) {
        return NextResponse.json({ error: "Invalid carry forward cap (0–365 days)." }, { status: 400 });
      }
      if (!Number.isFinite(clientSpecificDays) || clientSpecificDays < 0 || clientSpecificDays > 365) {
        return NextResponse.json({ error: "Invalid client-specific leave days (0–365)." }, { status: 400 });
      }
      if (!Number.isFinite(fixedYearlyLeaveDays) || fixedYearlyLeaveDays < 0 || fixedYearlyLeaveDays > 365) {
        return NextResponse.json({ error: "Invalid fixed yearly leave days (0–365)." }, { status: 400 });
      }
      if (!Number.isFinite(monthlyLeaveAllowance) || monthlyLeaveAllowance < 0 || monthlyLeaveAllowance > 31) {
        return NextResponse.json({ error: "Invalid monthly leave allowance (0–31)." }, { status: 400 });
      }
      const holidays = Array.isArray(rawSettings.holidays)
        ? rawSettings.holidays
            .filter((h) => h && str(h.date) && str(h.name))
            .map((h) => ({ date: str(h.date), name: str(h.name) }))
        : DEFAULT_LEAVE_SETTINGS.holidays;
      nextSettings = {
        location: str(rawSettings.location) || DEFAULT_LEAVE_SETTINGS.location,
        fixedYearlyLeaveDays: Math.round(fixedYearlyLeaveDays),
        monthlyLeaveAllowance: Math.round(monthlyLeaveAllowance),
        carryForwardCap: Math.round(carryForwardCap),
        clientSpecificDays: Math.round(clientSpecificDays),
        proRataEnabled: Boolean(rawSettings.proRataEnabled),
        holidays,
      };
      await setHrConfig("leave_settings", nextSettings);
    }

    return NextResponse.json({
      success: true,
      message: "Leave policies & rules configured successfully.",
      ...(sanitized ? { policies: sanitized } : {}),
      ...(nextSettings ? { settings: nextSettings } : {}),
    });
  } catch (error) {
    console.error("Admin leaves PUT error:", error);
    return NextResponse.json({ error: "Failed to save leave policies." }, { status: 500 });
  }
}

// PATCH /api/admin/leaves -> assign employee Reporting Manager, Joining Date & Pro-Rata Leave Balance
export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const email = str(body.email).toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Employee email is required." }, { status: 400 });
    }

    const reportingManager = str(body.reportingManager) || "HR / Admin";
    const joiningDate = str(body.joiningDate);
    if (joiningDate && !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)) {
      return NextResponse.json({ error: "Joining date must be YYYY-MM-DD." }, { status: 400 });
    }

    let customAllocated = null;
    if (body.customAllocated !== undefined && body.customAllocated !== null && body.customAllocated !== "") {
      const num = Number(body.customAllocated);
      if (!Number.isFinite(num) || num < 0 || num > 365) {
        return NextResponse.json({ error: "Assigned leave balance must be 0–365 days." }, { status: 400 });
      }
      customAllocated = Math.round(num);
    }

    const existing = await getHrConfig("employee_leave_assignments", {});
    const nextMap = {
      ...(existing && typeof existing === "object" ? existing : {}),
      [email]: {
        reportingManager,
        joiningDate: joiningDate || null,
        proRataEnabled: body.proRataEnabled !== false,
        customAllocated,
        updatedAt: new Date().toISOString(),
        updatedBy: guard.user.email,
      },
    };
    await setHrConfig("employee_leave_assignments", nextMap);

    return NextResponse.json({
      success: true,
      message: "Employee leave assignment & pro-rata balance saved.",
      assignment: nextMap[email],
    });
  } catch (error) {
    console.error("Admin leaves PATCH error:", error);
    return NextResponse.json({ error: "Failed to save employee assignment." }, { status: 500 });
  }
}
