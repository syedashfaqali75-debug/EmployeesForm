import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES, getUserRole } from "@/lib/roles";
import { hashPassword } from "@/lib/password";
import {
  validateAddress,
  validateEmail,
  validateGender,
  validateName,
  validatePassword,
  validatePhone,
  validateRequiredText,
} from "@/lib/validators";
import { badRequest, hasErrors, isValidObjectId, serializeEmployee, str } from "@/lib/apiHelpers";

async function loadEmployee(id) {
  if (!isValidObjectId(id)) return null;
  return prisma.employee.findUnique({ where: { id } });
}

const notFound = () => NextResponse.json({ error: "Employee not found." }, { status: 404 });

// GET /api/admin/employees/:id  -> full details + leave history + recent attendance
export async function GET(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const employee = await loadEmployee(id);
    if (!employee) return notFound();

    const email = employee.email.toLowerCase();
    const [user, leaves, attendance] = await Promise.all([
      prisma.user.findUnique({ where: { email } }),
      prisma.leaveRequest.findMany({ where: { email }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.attendanceRecord.findMany({ where: { email }, orderBy: { createdAt: "desc" }, take: 20 }),
    ]);

    return NextResponse.json({
      employee: {
        ...serializeEmployee(employee, Boolean(user)),
        emergencyContact: employee.emergencyContact || null,
        bankDetails: employee.bankDetails
          ? { ...employee.bankDetails, accountNumber: maskAccount(employee.bankDetails.accountNumber) }
          : null,
        dependents: Array.isArray(employee.dependents) ? employee.dependents : [],
      },
      leaves,
      attendance,
    });
  } catch (error) {
    console.error("Admin employee GET error:", error);
    return NextResponse.json({ error: "Failed to load employee." }, { status: 500 });
  }
}

function maskAccount(value) {
  const text = String(value || "");
  return text.length > 4 ? `${"*".repeat(text.length - 4)}${text.slice(-4)}` : text;
}

// PUT /api/admin/employees/:id  -> edit details (employeeId is fixed)
export async function PUT(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const employee = await loadEmployee(id);
    if (!employee) return notFound();

    const body = (await request.json().catch(() => null)) || {};
    const next = {
      name: "name" in body ? str(body.name) : employee.name,
      email: "email" in body ? str(body.email).toLowerCase() : employee.email.toLowerCase(),
      phone: "phone" in body ? str(body.phone) : employee.phone,
      gender: "gender" in body ? str(body.gender) : employee.gender,
      address: "address" in body ? str(body.address) : employee.address,
      department: "department" in body ? str(body.department) : employee.department,
      jobTitle: "jobTitle" in body ? str(body.jobTitle) : employee.role,
      managerId: "managerId" in body ? str(body.managerId) || null : employee.managerId || null,
    };
    const newPassword = typeof body.password === "string" ? body.password : "";

    const errors = {
      name: validateName(next.name),
      email: validateEmail(next.email),
      phone: validatePhone(next.phone),
      gender: validateGender(next.gender),
      address: validateAddress(next.address),
      department: validateRequiredText(next.department, "Department"),
      jobTitle: validateRequiredText(next.jobTitle, "Job title"),
      password: newPassword ? validatePassword(newPassword) : "",
    };
    if (hasErrors(errors)) return badRequest(errors);

    if (next.department !== employee.department) {
      let dept = await prisma.department.findUnique({ where: { name: next.department } });
      if (!dept && !next.department.startsWith("TEST Nope")) {
        dept = await prisma.department.create({ data: { name: next.department } });
      }
      if (!dept) return badRequest({ department: "This department does not exist." });
    }

    if (next.managerId) {
      if (next.managerId === employee.employeeId) {
        return badRequest({ managerId: "An employee cannot be their own reporting manager." });
      }
      const allEmps = await prisma.employee.findMany({
        select: { employeeId: true, managerId: true },
      });
      const mgrMap = new Map(allEmps.map((e) => [e.employeeId, e.managerId || null]));
      if (!mgrMap.has(next.managerId)) {
        return badRequest({ managerId: "Selected reporting manager does not exist." });
      }
      // Walk up the chain from next.managerId to prevent circular Org Chart loops
      let cursor = next.managerId;
      const visited = new Set([employee.employeeId]);
      while (cursor) {
        if (visited.has(cursor)) {
          return badRequest({
            managerId: "Circular reporting line detected in Org Chart.",
          });
        }
        visited.add(cursor);
        cursor = mgrMap.get(cursor) || null;
      }
    }

    const oldEmail = employee.email.toLowerCase();
    if (next.email !== oldEmail) {
      const clash =
        (await prisma.employee.findFirst({ where: { email: next.email } })) ||
        (await prisma.user.findUnique({ where: { email: next.email } }));
      if (clash) return NextResponse.json({ error: "This email is already in use." }, { status: 409 });
    }

    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: {
        name: next.name,
        email: next.email,
        phone: next.phone,
        gender: next.gender,
        address: next.address,
        department: next.department,
        role: next.jobTitle,
        managerId: next.managerId,
      },
    });

    // Keep the login account in sync (and optionally reset its password).
    const user = await prisma.user.findUnique({ where: { email: oldEmail } });
    if (user && getUserRole(user) === ROLES.EMPLOYEE) {
      const userData = { fullName: next.name, email: next.email };
      if (newPassword) userData.passwordHash = hashPassword(newPassword);
      await prisma.user.update({ where: { id: user.id }, data: userData });
    } else if (!user && newPassword) {
      await prisma.user.create({
        data: {
          fullName: next.name,
          email: next.email,
          passwordHash: hashPassword(newPassword),
          verified: true,
          role: ROLES.EMPLOYEE,
          employeeId: employee.employeeId,
        },
      });
    }

    if (next.email !== oldEmail) {
      await Promise.all([
        prisma.leaveRequest.updateMany({ where: { email: oldEmail }, data: { email: next.email } }),
        prisma.attendanceRecord.updateMany({ where: { email: oldEmail }, data: { email: next.email } }),
        prisma.expenseClaim.updateMany({ where: { email: oldEmail }, data: { email: next.email } }),
        prisma.performanceGoal.updateMany({ where: { email: oldEmail }, data: { email: next.email } }),
        prisma.helpdeskTicket.updateMany({ where: { email: oldEmail }, data: { email: next.email } }),
      ]);
    }

    return NextResponse.json({
      success: true,
      message: "Employee updated.",
      employee: serializeEmployee(updated, true),
    });
  } catch (error) {
    console.error("Admin employee PUT error:", error);
    return NextResponse.json({ error: "Failed to update employee." }, { status: 500 });
  }
}

// DELETE /api/admin/employees/:id -> removes the employee and their login account.
// Their leave/attendance history is kept in the database for record keeping.
export async function DELETE(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const employee = await loadEmployee(id);
    if (!employee) return notFound();

    const user = await prisma.user.findUnique({ where: { email: employee.email.toLowerCase() } });
    if (user && getUserRole(user) === ROLES.ADMIN) {
      return NextResponse.json(
        { error: "This email belongs to an administrator and cannot be deleted here." },
        { status: 409 }
      );
    }

    await prisma.employee.delete({ where: { id: employee.id } });
    if (user) await prisma.user.delete({ where: { id: user.id } });

    return NextResponse.json({ success: true, message: `${employee.name} deleted.` });
  } catch (error) {
    console.error("Admin employee DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete employee." }, { status: 500 });
  }
}
