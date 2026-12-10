import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { validateRequiredText } from "@/lib/validators";
import { badRequest, hasErrors, str } from "@/lib/apiHelpers";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const [departments, employees] = await Promise.all([
      prisma.department.findMany({ orderBy: { name: "asc" } }),
      prisma.employee.findMany({ select: { department: true } }),
    ]);
    const counts = {};
    employees.forEach((e) => (counts[e.department] = (counts[e.department] || 0) + 1));

    return NextResponse.json({
      departments: departments.map((d) => ({
        id: d.id,
        name: d.name,
        description: d.description || "",
        employeeCount: counts[d.name] || 0,
      })),
    });
  } catch (error) {
    console.error("Departments GET error:", error);
    return NextResponse.json({ error: "Failed to load departments." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const name = str(body.name);
    const description = str(body.description);

    const errors = {
      name: validateRequiredText(name, "Department name"),
      description: description.length > 200 ? "Description must be 200 characters or less." : "",
    };
    if (hasErrors(errors)) return badRequest(errors);

    if (await prisma.department.findUnique({ where: { name } })) {
      return NextResponse.json({ error: "A department with this name already exists." }, { status: 409 });
    }

    const department = await prisma.department.create({
      data: { name, description: description || null },
    });
    return NextResponse.json({ success: true, message: "Department created.", department }, { status: 201 });
  } catch (error) {
    console.error("Departments POST error:", error);
    return NextResponse.json({ error: "Failed to create department." }, { status: 500 });
  }
}
