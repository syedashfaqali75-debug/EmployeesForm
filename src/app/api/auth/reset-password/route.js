import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { clearLoginFailures } from "@/lib/rateLimit";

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

    const body = await request.json();
    const email = normalizeEmail(body?.email);
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

    if (!email) {
      return NextResponse.json({ error: "Email address is missing." }, { status: 400 });
    }
    if (!otp || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "Please enter a valid 6-digit OTP code." },
        { status: 400 }
      );
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters with a letter and a number." },
        { status: 400 }
      );
    }

    const tokenRecord = await prisma.passwordResetToken.findFirst({
      where: { email, used: false },
      orderBy: { createdAt: "desc" },
    });

    if (!tokenRecord) {
      return NextResponse.json(
        { error: "No active reset request found. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(tokenRecord.expiresAt)) {
      await prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { used: true },
      });
      return NextResponse.json(
        { error: "Reset OTP has expired (10 min limit). Please request a new one." },
        { status: 400 }
      );
    }

    const candidateHash = hashResetOtp(email, otp);
    const bufA = Buffer.from(candidateHash);
    const bufB = Buffer.from(tokenRecord.otpHash);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return NextResponse.json(
        { error: "Incorrect OTP code. Please check your email and try again." },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const canonicalEmail = user.email.trim().toLowerCase();

    // Mark token single-use, normalize stored email, and update password hash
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

    // Clear any brute-force lockouts so the user can sign in immediately
    clearLoginFailures(`admin:${canonicalEmail}`);
    clearLoginFailures(`employee:${canonicalEmail}`);
    if (user.employeeId) {
      clearLoginFailures(`employee:${user.employeeId.toLowerCase()}`);
    }

    return NextResponse.json({
      success: true,
      message: "Password reset successfully! You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    const detail = error instanceof Error ? error.message : "";
    return NextResponse.json(
      { error: detail ? `Reset password error: ${detail}` : "Unable to reset password." },
      { status: 500 }
    );
  }
}
