import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str, toCsv } from "@/lib/apiHelpers";
import { DEFAULT_LEAVE_POLICIES, getHrConfig, setHrConfig } from "@/lib/hrConfig";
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

    const [leaves, allLeaves, allEmployees, policies] = await Promise.all([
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

    const employeeBalances = allEmployees.map((emp) => {
      const empEmail = emp.email.toLowerCase();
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
        allocated: totalPaidAllocated,
        used: usedDays,
        remaining: Math.max(0, totalPaidAllocated - usedDays),
      };
    });

    const calendarLeaves = (await withEmployeeInfo(
      allLeaves.filter((l) => l.status === "Approved")
    )).slice(0, 60);

    return NextResponse.json({
      leaves: enriched,
      policies: mergedPolicies,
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
    if (!rawPolicies || typeof rawPolicies !== "object") {
      return NextResponse.json({ error: "Leave policies object is required." }, { status: 400 });
    }

    const sanitized = {};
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

    return NextResponse.json({
      success: true,
      message: "Leave policies configured successfully.",
      policies: sanitized,
    });
  } catch (error) {
    console.error("Admin leaves PUT error:", error);
    return NextResponse.json({ error: "Failed to save leave policies." }, { status: 500 });
  }
}
