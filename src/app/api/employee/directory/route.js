import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const [employees, unapprovedUsers] = await Promise.all([
      prisma.employee.findMany({
        orderBy: { employeeId: "asc" },
        select: {
          id: true,
          employeeId: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          department: true,
        },
      }),
      prisma.user.findMany({
        where: { role: { in: ["EMPLOYEE_PENDING", "EMPLOYEE_REJECTED"] } },
        select: { email: true },
      }),
    ]);

    const hiddenEmails = new Set(unapprovedUsers.map((u) => u.email.toLowerCase()));
    const approvedEmployees = employees.filter(
      (emp) => !hiddenEmails.has(emp.email.toLowerCase())
    );

    return NextResponse.json({ employees: approvedEmployees });
  } catch (error) {
    console.error("Employee directory GET error:", error);
    return NextResponse.json({ error: "Failed to load employee directory." }, { status: 500 });
  }
}
