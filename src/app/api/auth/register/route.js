import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { generateNextEmployeeId } from "@/lib/employeeId";
import {
  APPROVAL_STATUS,
  USER_ROLE_BY_APPROVAL,
  syncMongoApprovalStatus,
} from "@/lib/approval";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { badRequest, hasErrors, str } from "@/lib/apiHelpers";
import {
  validateEmail,
  validateEmployeeId,
  validateName,
  validatePassword,
  validatePhone,
  validateRequiredText,
} from "@/lib/validators";

// POST /api/auth/register
// Single-page employee self-registration.
// Always creates a PENDING employee account; never allows self-registration as HR/Admin.
export async function POST(request) {
  try {
    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database connection is not configured on the server." },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => null)) || {};
    const fullName = str(body.fullName);
    const providedId = str(body.employeeId);
    const email = normalizeEmail(body.email);
    const phone = str(body.phone);
    const department = str(body.department) || "Engineering";
    const designation = str(body.designation) || "Employee";
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    const errors = {
      fullName: validateName(fullName),
      employeeId: providedId ? validateEmployeeId(providedId) : "",
      email: validateEmail(email),
      phone: phone ? validatePhone(phone) : "",
      department: validateRequiredText(department, "Department"),
      designation: validateRequiredText(designation, "Designation"),
      password: validatePassword(password),
      confirmPassword:
        !confirmPassword
          ? "Please confirm your password."
          : password !== confirmPassword
          ? "Passwords do not match."
          : "",
    };

    if (hasErrors(errors)) return badRequest(errors);

    const [existingUser, existingEmployee] = await Promise.all([
      findUserByEmail(email),
      prisma.employee.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      }),
    ]);

    if (existingUser || existingEmployee) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }

    const assignedEmployeeId = providedId || (await generateNextEmployeeId());
    if (providedId) {
      const idClash = await prisma.employee.findUnique({ where: { employeeId: assignedEmployeeId } });
      if (idClash) {
        return NextResponse.json(
          { error: `Employee ID "${assignedEmployeeId}" is already assigned.` },
          { status: 409 }
        );
      }
    }

    const passwordHash = hashPassword(password);

    await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        verified: false,
        role: USER_ROLE_BY_APPROVAL[APPROVAL_STATUS.PENDING],
        employeeId: assignedEmployeeId,
      },
    });

    const employee = await prisma.employee.create({
      data: {
        employeeId: assignedEmployeeId,
        name: fullName,
        email,
        phone: phone || "Pending",
        gender: "Prefer not to say",
        address: "Pending HR verification",
        department,
        role: designation,
      },
    });

    await syncMongoApprovalStatus(email, APPROVAL_STATUS.PENDING);

    // Send registration confirmation email via Resend API when configured
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;
    if (apiKey && fromEmail) {
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: `Registration Submitted (${assignedEmployeeId}) — EmployeeForm`,
          html: `<p>Hi ${fullName},</p><p>Your EmployeeForm registration (<strong>${assignedEmployeeId}</strong>) has been submitted and is waiting for HR/Admin approval. You will be able to sign in once approved.</p>`,
        }),
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        approvalStatus: APPROVAL_STATUS.PENDING,
        employee: {
          id: employee.id,
          employeeId: employee.employeeId,
          name: employee.name,
          email: employee.email,
          department: employee.department,
          designation: employee.role,
          approvalStatus: APPROVAL_STATUS.PENDING,
        },
        message: "Your registration has been submitted successfully. Waiting for HR approval.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee register error:", error);
    return NextResponse.json(
      { error: "Unable to submit registration right now. Please try again." },
      { status: 500 }
    );
  }
}
