import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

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
        managerId: true,
      },
    });

    return NextResponse.json({ employees });
  } catch (error) {
    console.error("Directory GET error:", error);
    return NextResponse.json({ error: "Failed to load directory." }, { status: 500 });
  }
}
