import { NextResponse } from "next/server";
import { OTP_COOKIE_NAME, verifyOtpCookieToken } from "@/lib/otp";
import {
  REGISTRATION_COOKIE_NAME,
  REGISTRATION_JWT_TTL_SECONDS,
  signJwt,
} from "@/lib/jwt";
import prisma from "@/lib/prisma";
import { generateNextEmployeeId } from "@/lib/employeeId";
import {
  APPROVAL_STATUS,
  USER_ROLE_BY_APPROVAL,
  syncMongoApprovalStatus,
} from "@/lib/approval";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = normalizeEmail(body?.email);
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";

    if (!email) {
      return NextResponse.json({ error: "Email address is missing." }, { status: 400 });
    }

    if (!otp) {
      return NextResponse.json(
        { error: "OTP code is missing. Please enter the 6-digit code." },
        { status: 400 }
      );
    }

    if (!/^\d+$/.test(otp)) {
      return NextResponse.json({ error: "OTP must contain numbers only." }, { status: 400 });
    }

    if (otp.length !== 6) {
      const missing = 6 - otp.length;
      return NextResponse.json(
        {
          error:
            otp.length < 6
              ? `OTP has only ${otp.length} ${otp.length === 1 ? "digit" : "digits"} — ${missing} more needed (6 digits required).`
              : "OTP must be exactly 6 digits.",
        },
        { status: 400 }
      );
    }

    const token = request.cookies.get(OTP_COOKIE_NAME)?.value;
    const verification = verifyOtpCookieToken(token, email, otp);

    if (!verification.valid) {
      return NextResponse.json({ error: verification.error }, { status: 400 });
    }

    // Prevent duplicate email registrations across both User and Employee collections
    const [existingUser, existingEmployee] = await Promise.all([
      findUserByEmail(email),
      prisma.employee.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      }),
    ]);

    if (existingUser || existingEmployee) {
      return NextResponse.json(
        { error: "An account with this email address is already registered." },
        { status: 409 }
      );
    }

    const assignedEmployeeId = await generateNextEmployeeId();
    const fullName = verification.fullName || email.split("@")[0];

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash: verification.passwordHash,
        verified: false,
        role: USER_ROLE_BY_APPROVAL[APPROVAL_STATUS.PENDING],
        employeeId: assignedEmployeeId,
      },
    });

    await prisma.employee.create({
      data: {
        employeeId: assignedEmployeeId,
        name: fullName,
        email,
        phone: "Pending",
        gender: "Prefer not to say",
        address: "Pending profile completion",
      },
    });

    await syncMongoApprovalStatus(email, APPROVAL_STATUS.PENDING);

    // Issue a short-lived signed JWT dedicated ONLY to completing Step 2 (/employee-form).
    // Does NOT grant access to /employee (Employee Dashboard requires Admin approval + hr_auth_token).
    const registrationToken = signJwt(
      {
        sub: user.id,
        email: user.email,
        name: user.fullName,
        employeeId: assignedEmployeeId,
        role: "EMPLOYEE",
        approvalStatus: APPROVAL_STATUS.PENDING,
        purpose: "employee_registration",
      },
      REGISTRATION_JWT_TTL_SECONDS
    );

    const response = NextResponse.json({
      success: true,
      registrationToken,
      tokenType: "Bearer",
      expiresIn: REGISTRATION_JWT_TTL_SECONDS,
      approvalStatus: APPROVAL_STATUS.PENDING,
      user: {
        name: user.fullName,
        email: user.email,
        employeeId: assignedEmployeeId,
        role: "EMPLOYEE",
        approvalStatus: APPROVAL_STATUS.PENDING,
      },
      message:
        "Email verified! Complete your profile details to send your registration to Admin for approval.",
    });

    response.cookies.set(OTP_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    response.cookies.set(REGISTRATION_COOKIE_NAME, registrationToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: REGISTRATION_JWT_TTL_SECONDS,
    });

    return response;
  } catch (error) {
    console.error("Verify OTP error:", error);
    const detail = error instanceof Error ? error.message : "";
    return NextResponse.json(
      { error: detail ? `Verify OTP error: ${detail}` : "Unable to verify OTP. Please try again." },
      { status: 500 }
    );
  }
}
