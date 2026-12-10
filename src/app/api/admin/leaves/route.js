import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";

// Attach the employee's name and ID to each leave request.
async function withEmployeeInfo(leaves) {
  const emails = [...new Set(leaves.map((l) => l.email.toLowerCase()))];
  const employees = await prisma.employee.findMany({ where: { email: { in: emails } } });
  const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  return leaves.map((l) => {
    const emp = byEmail.get(l.email.toLowerCase());
    return { ...l, employeeName: emp?.name || l.email, employeeId: emp?.employeeId || "—" };
  });
}

// GET /api/admin/leaves?status=Pending
export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const status = str(new URL(request.url).searchParams.get("status"));
    const where = ["Pending", "Approved", "Rejected"].includes(status) ? { status } : {};
    const leaves = await prisma.leaveRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    return NextResponse.json({ leaves: await withEmployeeInfo(leaves) });
  } catch (error) {
    console.error("Admin leaves GET error:", error);
    return NextResponse.json({ error: "Failed to load leave requests." }, { status: 500 });
  }
}
