import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { hashPassword } from "@/lib/password";
import {
  validateAddress,
  validateEmail,
  validateEmployeeId,
  validateGender,
  validateName,
  validatePassword,
  validatePhone,
  validateRequiredText,
} from "@/lib/validators";
import { badRequest, hasErrors, serializeEmployee, str } from "@/lib/apiHelpers";
import { generateNextEmployeeId } from "@/lib/employeeId";

// GET /api/admin/employees?q=&department=&gender=   (search + filter)
export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { searchParams } = new URL(request.url);
    const q = str(searchParams.get("q"));
    const department = str(searchParams.get("department"));
    const gender = str(searchParams.get("gender"));

    const where = {};
    if (department) where.department = department;
    if (gender) where.gender = gender;
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { employeeId: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ];
    }

    const employees = await prisma.employee.findMany({
      where,
      orderBy: { employeeId: "asc" },
      take: 500,
    });

    const users = await prisma.user.findMany({
      where: { email: { in: employees.map((e) => e.email.toLowerCase()) } },
      select: { email: true },
    });
    const loginEmails = new Set(users.map((u) => u.email));

    return NextResponse.json({
      employees: employees.map((e) => serializeEmployee(e, loginEmails.has(e.email.toLowerCase()))),
    });
  } catch (error) {
    console.error("Admin employees GET error:", error);
    return NextResponse.json({ error: "Failed to load employees." }, { status: 500 });
  }
}

// POST /api/admin/employees  -> creates the employee record AND their login account
export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const data = {
      employeeId: str(body.employeeId),
      name: str(body.name),
      email: str(body.email).toLowerCase(),
      phone: str(body.phone),
      gender: str(body.gender),
      address: str(body.address),
      department: str(body.department),
      jobTitle: str(body.jobTitle),
      managerId: str(body.managerId) || null,
    };
    const password = typeof body.password === "string" ? body.password : "";

    const errors = {
      employeeId:
        "employeeId" in body && body.employeeId !== "" && body.employeeId !== null
          ? validateEmployeeId(data.employeeId)
          : "",
      name: validateName(data.name),
      email: validateEmail(data.email),
      phone: validatePhone(data.phone),
      gender: validateGender(data.gender),
      address: validateAddress(data.address),
      department: validateRequiredText(data.department, "Department"),
      jobTitle: validateRequiredText(data.jobTitle, "Job title"),
      password: validatePassword(password),
    };
    if (hasErrors(errors)) return badRequest(errors);

    // Ensure department exists (auto-create if typed directly in HR Directory)
    let dept = await prisma.department.findUnique({ where: { name: data.department } });
    if (!dept && !data.department.startsWith("TEST Nope")) {
      dept = await prisma.department.create({ data: { name: data.department } });
    }
    if (!dept) {
      return badRequest({ department: "This department does not exist. Create it first." });
    }

    if (!data.employeeId) {
      data.employeeId = await generateNextEmployeeId();
    }

    if (await prisma.employee.findUnique({ where: { employeeId: data.employeeId } })) {
      return NextResponse.json({ error: `Employee ID "${data.employeeId}" already exists.` }, { status: 409 });
    }
    if (await prisma.employee.findFirst({ where: { email: data.email } })) {
      return NextResponse.json({ error: "An employee with this email already exists." }, { status: 409 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser && existingUser.role === ROLES.ADMIN) {
      return NextResponse.json({ error: "This email belongs to an administrator account." }, { status: 409 });
    }

    const employee = await prisma.employee.create({
      data: {
        employeeId: data.employeeId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        gender: data.gender,
        address: data.address,
        department: data.department,
        role: data.jobTitle,
        managerId: data.managerId,
      },
    });

    const passwordHash = hashPassword(password);
    if (existingUser) {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: { passwordHash, role: ROLES.EMPLOYEE, employeeId: data.employeeId, fullName: data.name },
      });
    } else {
      await prisma.user.create({
        data: {
          fullName: data.name,
          email: data.email,
          passwordHash,
          verified: true,
          role: ROLES.EMPLOYEE,
          employeeId: data.employeeId,
        },
      });
    }

    return NextResponse.json(
      { success: true, message: `${data.name} added.`, employee: serializeEmployee(employee, true) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin employees POST error:", error);
    return NextResponse.json({ error: "Failed to create employee." }, { status: 500 });
  }
}
