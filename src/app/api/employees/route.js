import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateNextEmployeeId } from "@/lib/employeeId";
import {
  AUTH_COOKIE_NAME,
  REGISTRATION_COOKIE_NAME,
  extractBearerToken,
  verifyJwt,
} from "@/lib/jwt";
import {
  APPROVAL_STATUS,
  resolveApprovalStatus,
  syncMongoApprovalStatus,
} from "@/lib/approval";
import { badRequest, hasErrors } from "@/lib/apiHelpers";
import { findUserByEmail } from "@/lib/userLookup";
import {
  validateAddress,
  validateEmail,
  validateEmployeeId,
  validateGender,
  validateName,
  validatePhone,
  validateRequiredText,
} from "@/lib/validators";

export async function POST(request) {
  try {
    const body = await request.json();
    const providedId = typeof body?.employeeId === "string" ? body.employeeId.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    let email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const gender = typeof body?.gender === "string" ? body.gender.trim() : "";
    const address = typeof body?.address === "string" ? body.address.trim() : "";
    const department =
      typeof body?.department === "string" && body.department.trim()
        ? body.department.trim()
        : undefined;
    const jobTitle =
      typeof body?.jobTitle === "string" && body.jobTitle.trim()
        ? body.jobTitle.trim()
        : undefined;

    // If a verified registration JWT (from OTP verification) is present via cookie or Bearer header,
    // bind the registration email directly to the cryptographically verified JWT claim so it cannot be spoofed.
    const bearer = extractBearerToken(request);
    const regCookie = request.cookies.get(REGISTRATION_COOKIE_NAME)?.value || "";
    const authCookie = request.cookies.get(AUTH_COOKIE_NAME)?.value || "";
    const regJwt = verifyJwt(bearer || regCookie);
    const authJwt = verifyJwt(bearer || authCookie);
    const isVerifiedRegJwt = Boolean(
      regJwt.valid && regJwt.payload?.purpose === "employee_registration" && regJwt.payload.email
    );
    if (isVerifiedRegJwt) {
      email = String(regJwt.payload.email).trim().toLowerCase();
    }
    const isAuthenticatedOwner = Boolean(
      authJwt.valid &&
        authJwt.payload?.email &&
        String(authJwt.payload.email).trim().toLowerCase() === email
    );

    const errors = {
      employeeId: providedId ? validateEmployeeId(providedId) : "",
      name: validateName(name),
      email: validateEmail(email),
      phone: validatePhone(phone),
      gender: validateGender(gender),
      address: validateAddress(address),
      department: department !== undefined ? validateRequiredText(department, "Department") : "",
      jobTitle: jobTitle !== undefined ? validateRequiredText(jobTitle, "Job title") : "",
    };

    if (hasErrors(errors)) {
      return badRequest(errors);
    }

    const [existingEmployee, existingUser] = await Promise.all([
      prisma.employee.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      }),
      findUserByEmail(email),
    ]);

    let employee;

    if (existingEmployee) {
      // Allow completing Step 2 (/employee-form) if the caller holds the verified
      // registration JWT for this pending account OR is the logged-in employee updating
      // their own profile; block all unauthenticated duplicate email registrations.
      const canFinalizePendingProfile =
        isVerifiedRegJwt &&
        existingUser &&
        resolveApprovalStatus(existingUser) === APPROVAL_STATUS.PENDING;

      if (!canFinalizePendingProfile && !isAuthenticatedOwner) {
        return NextResponse.json(
          { error: "An employee account with this email address is already registered." },
          { status: 409 }
        );
      }

      employee = await prisma.employee.update({
        where: { id: existingEmployee.id },
        data: {
          name,
          email,
          phone,
          gender,
          address,
          ...(department ? { department } : {}),
          ...(jobTitle ? { role: jobTitle } : {}),
        },
      });
    } else {
      if (existingUser && !isVerifiedRegJwt) {
        return NextResponse.json(
          { error: "An account with this email address is already registered." },
          { status: 409 }
        );
      }

      const assignedId =
        (isVerifiedRegJwt && regJwt.payload?.employeeId) ||
        providedId ||
        (await generateNextEmployeeId());

      if (providedId) {
        const idClash = await prisma.employee.findUnique({ where: { employeeId: assignedId } });
        if (idClash) {
          return NextResponse.json(
            { error: `Employee ID "${assignedId}" already exists in the database.` },
            { status: 409 }
          );
        }
      }

      employee = await prisma.employee.create({
        data: {
          employeeId: assignedId,
          name,
          email,
          phone,
          gender,
          address,
          ...(department ? { department } : {}),
          ...(jobTitle ? { role: jobTitle } : {}),
        },
      });
    }

    // Link auto-generated Employee ID & updated full name to the pending user record
    if (existingUser && existingUser.role !== "ADMIN") {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          fullName: name,
          employeeId: employee.employeeId,
        },
      });
    }

    const approvalStatus = existingUser
      ? resolveApprovalStatus(existingUser)
      : APPROVAL_STATUS.PENDING;
    await syncMongoApprovalStatus(email, approvalStatus);

    const response = NextResponse.json(
      {
        success: true,
        jwtVerifiedRegistration: isVerifiedRegJwt,
        updatedExistingProfile: isAuthenticatedOwner,
        approvalStatus,
        employee: {
          id: employee.id,
          employeeId: employee.employeeId,
          name: employee.name,
          email: employee.email,
          approvalStatus,
        },
        message: isAuthenticatedOwner
          ? `${employee.name} (${employee.employeeId}) profile updated successfully.`
          : `${employee.name} (${employee.employeeId}) submitted for Admin approval.`,
      },
      { status: isAuthenticatedOwner ? 200 : 201 }
    );

    // Single-use cleanup: clear the onboarding registration JWT cookie after profile submission
    if (regCookie) {
      response.cookies.set(REGISTRATION_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
    }

    return response;
  } catch (error) {
    console.error(
      "Save employee error:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Unable to save employee record." },
      { status: 500 }
    );
  }
}
