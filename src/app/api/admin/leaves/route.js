import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { DEFAULT_LEAVE_POLICIES, getHrConfig, setHrConfig } from "@/lib/hrConfig";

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

    const status = str(new URL(request.url).searchParams.get("status"));
    const where = ["Pending", "Approved", "Rejected"].includes(status) ? { status } : {};
    const [leaves, policies] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      getHrConfig("leave_policies", DEFAULT_LEAVE_POLICIES),
    ]);

    return NextResponse.json({
      leaves: await withEmployeeInfo(leaves),
      policies: { ...DEFAULT_LEAVE_POLICIES, ...(policies || {}) },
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
      const val = Number(rawPolicies[key]);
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
