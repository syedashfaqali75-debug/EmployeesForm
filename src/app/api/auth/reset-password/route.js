import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { getUserRole } from "@/lib/roles";
import { validateEmail, validatePassword } from "@/lib/validators";

function hashResetOtp(email, otp) {
  const secret = process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-reset-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

export async function POST(request) {
  try {
    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "DATABASE_URL is not configured in environment variables." },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => null)) || {};
    const email = normalizeEmail(body.email);
    const otp = typeof body.otp === "string" ? body.otp.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const audience = typeof body.audience === "string" ? body.audience.toLowerCase() : "";

    const emailErr = validateEmail(email);
    if (emailErr) {
      return NextResponse.json({ error: emailErr }, { status: 400 });
    }

    if (!otp || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "A valid 6-digit email OTP code is required to reset the password." },
        { status: 400 }
      );
    }

    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      return NextResponse.json({ error: pwErr }, { status: 400 });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    // Strict portal role check: employee accounts cannot reset via Admin Login and vice versa
    if (audience === "admin" || audience === "employee") {
      if (getUserRole(user).toLowerCase() !== audience) {
        return NextResponse.json(
          { error: `No ${audience} account found with this email address.` },
          { status: 403 }
        );
      }
    }

    const canonicalEmail = user.email.trim().toLowerCase();

    const tokenRecord = await prisma.passwordResetToken.findFirst({
      where: { email: canonicalEmail, used: false },
      orderBy: { createdAt: "desc" },
    });

    if (!tokenRecord) {
      return NextResponse.json(
        { error: "No active OTP request found. Please click Send OTP first." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(tokenRecord.expiresAt)) {
      await prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { used: true },
      });
      return NextResponse.json(
        { error: "Reset OTP has expired (10 min limit). Please request a new OTP." },
        { status: 400 }
      );
    }

    const candidateHash = hashResetOtp(canonicalEmail, otp);
    const bufA = Buffer.from(candidateHash);
    const bufB = Buffer.from(tokenRecord.otpHash);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return NextResponse.json(
        { error: "Incorrect OTP code. Please check your email inbox and try again." },
        { status: 400 }
      );
    }

    // Atomically mark OTP single-use and update password hash
    await prisma.$transaction([
      prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { used: true },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { email: canonicalEmail, passwordHash: hashPassword(newPassword) },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "OTP verified and password updated! Sign in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Unable to reset password." },
      { status: 500 }
    );
  }
}
