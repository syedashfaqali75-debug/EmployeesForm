import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const employees = await prisma.employee.findMany({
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
    });

    return NextResponse.json({ employees });
  } catch (error) {
    console.error("Employee directory GET error:", error);
    return NextResponse.json({ error: "Failed to load employee directory." }, { status: 500 });
  }
}
