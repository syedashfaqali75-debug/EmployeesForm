import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const today = new Date().toISOString().slice(0, 10);
    const [employees, departments, leaves, attendanceToday, userCount] = await Promise.all([
      prisma.employee.findMany({ select: { department: true, gender: true } }),
      prisma.department.findMany({ orderBy: { name: "asc" } }),
      prisma.leaveRequest.findMany({ select: { status: true } }),
      prisma.attendanceRecord.count({ where: { date: today } }),
      prisma.user.count(),
    ]);

    const byDepartment = {};
    departments.forEach((d) => (byDepartment[d.name] = 0));
    const byGender = {};
    employees.forEach((e) => {
      byDepartment[e.department] = (byDepartment[e.department] || 0) + 1;
      byGender[e.gender] = (byGender[e.gender] || 0) + 1;
    });

    const leaveStatus = { Pending: 0, Approved: 0, Rejected: 0 };
    leaves.forEach((l) => (leaveStatus[l.status] = (leaveStatus[l.status] || 0) + 1));

    return NextResponse.json({
      totalEmployees: employees.length,
      totalDepartments: departments.length,
      totalUsers: userCount,
      attendanceToday,
      leaveStatus,
      departmentStats: Object.entries(byDepartment)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      genderStats: Object.entries(byGender).map(([name, count]) => ({ name, count })),
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    return NextResponse.json({ error: "Failed to load statistics." }, { status: 500 });
  }
}
