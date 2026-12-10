import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { validateRequiredText } from "@/lib/validators";
import { badRequest, hasErrors, isValidObjectId, str } from "@/lib/apiHelpers";

async function loadDepartment(id) {
  if (!isValidObjectId(id)) return null;
  return prisma.department.findUnique({ where: { id } });
}

const notFound = () => NextResponse.json({ error: "Department not found." }, { status: 404 });

export async function PUT(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const department = await loadDepartment(id);
    if (!department) return notFound();

    const body = (await request.json().catch(() => null)) || {};
    const name = "name" in body ? str(body.name) : department.name;
    const description = "description" in body ? str(body.description) : department.description || "";

    const errors = {
      name: validateRequiredText(name, "Department name"),
      description: description.length > 200 ? "Description must be 200 characters or less." : "",
    };
    if (hasErrors(errors)) return badRequest(errors);

    if (name !== department.name) {
      if (await prisma.department.findUnique({ where: { name } })) {
        return NextResponse.json({ error: "A department with this name already exists." }, { status: 409 });
      }
    }

    const updated = await prisma.department.update({
      where: { id: department.id },
      data: { name, description: description || null },
    });

    // Employees store the department NAME, so keep them in sync after a rename.
    if (name !== department.name) {
      await prisma.employee.updateMany({ where: { department: department.name }, data: { department: name } });
    }

    return NextResponse.json({ success: true, message: "Department updated.", department: updated });
  } catch (error) {
    console.error("Departments PUT error:", error);
    return NextResponse.json({ error: "Failed to update department." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const department = await loadDepartment(id);
    if (!department) return notFound();

    const inUse = await prisma.employee.count({ where: { department: department.name } });
    if (inUse > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${inUse} employee(s) belong to this department. Move them first.` },
        { status: 409 }
      );
    }

    await prisma.department.delete({ where: { id: department.id } });
    return NextResponse.json({ success: true, message: "Department deleted." });
  } catch (error) {
    console.error("Departments DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete department." }, { status: 500 });
  }
}
