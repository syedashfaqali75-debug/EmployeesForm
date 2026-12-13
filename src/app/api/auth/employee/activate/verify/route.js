import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { getUserRole, ROLES } from "@/lib/roles";
import {
  APPROVAL_STATUS,
  getApprovalBlockMessage,
  resolveApprovalStatus,
} from "@/lib/approval";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { buildLoginResponse } from "@/lib/loginResponse";
import { validateEmail, validatePassword } from "@/lib/validators";

const ACTIVATION_PREFIX = "activate:";

function hashActivationOtp(email, otp) {
  const secret = process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-reset-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${ACTIVATION_PREFIX}${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// POST /api/auth/employee/activate/verify
// Verifies the 6-digit OTP for an HR-created employee, stores their new bcrypt password,
// activates their account, and issues a signed JWT session.
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const email = normalizeEmail(body.email);
    const otp = typeof body.otp === "string" ? body.otp.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : newPassword;

    const emailError = validateEmail(email);
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 });
    }

    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "Please enter the valid 6-digit activation OTP sent to your email." },
        { status: 400 }
      );
    }

    const pwError = validatePassword(newPassword);
    if (pwError) {
      return NextResponse.json({ error: pwError }, { status: 400 });
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    // Block admin accounts and unapproved self-registered accounts
    const existingUser = await findUserByEmail(email);
    if (existingUser && getUserRole(existingUser) === ROLES.ADMIN) {
      return NextResponse.json(
        { error: "Administrators must use the Admin Login." },
        { status: 403 }
      );
    }
    if (existingUser) {
      const approvalStatus = resolveApprovalStatus(existingUser);
      if (approvalStatus !== APPROVAL_STATUS.APPROVED) {
        return NextResponse.json(
          { error: getApprovalBlockMessage(approvalStatus), approvalStatus },
          { status: 403 }
        );
      }
    }

    // Ensure employee was created by Admin/HR
    const employee = await prisma.employee.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "No HR-created employee record found for this email." },
        { status: 404 }
      );
    }

    const canonicalEmail = employee.email.trim().toLowerCase();
    const tokenKey = `${ACTIVATION_PREFIX}${canonicalEmail}`;

    const tokenRecord = await prisma.passwordResetToken.findFirst({
      where: { email: tokenKey, used: false },
      orderBy: { createdAt: "desc" },
    });

    if (!tokenRecord) {
      return NextResponse.json(
        { error: "No active activation OTP found. Please request a new code." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(tokenRecord.expiresAt)) {
      await prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { used: true },
      });
      return NextResponse.json(
        { error: "Activation OTP has expired. Please request a new code." },
        { status: 400 }
      );
    }

    const expectedHash = hashActivationOtp(canonicalEmail, otp);
    if (!timingSafeHexEqual(expectedHash, tokenRecord.otpHash)) {
      return NextResponse.json(
        { error: "Invalid activation OTP. Please check the 6-digit code in your email." },
        { status: 400 }
      );
    }

    // Mark OTP as single-use consumed
    await prisma.passwordResetToken.update({
      where: { id: tokenRecord.id },
      data: { used: true },
    });

    // Hash password with bcrypt and activate/upsert Employee user account
    const passwordHash = hashPassword(newPassword);
    let user;
    if (existingUser) {
      user = await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          fullName: employee.name,
          passwordHash,
          verified: true,
          role: ROLES.EMPLOYEE,
          employeeId: employee.employeeId,
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          fullName: employee.name,
          email: canonicalEmail,
          passwordHash,
          verified: true,
          role: ROLES.EMPLOYEE,
          employeeId: employee.employeeId,
        },
      });
    }

    return buildLoginResponse(user, "/employee");
  } catch (error) {
    console.error("Employee activation verify error:", error);
    return NextResponse.json(
      { error: "Unable to activate account right now. Please try again." },
      { status: 500 }
    );
  }
}
