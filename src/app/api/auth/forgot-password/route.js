import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateSixDigitOtp } from "@/lib/otp";
import { getUserRole } from "@/lib/roles";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { ensureConfiguredAdmin } from "@/lib/adminBootstrap";

const RESET_TTL_MS = 10 * 60 * 1000; // 10 minutes

function hashResetOtp(email, otp) {
  const secret = process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-reset-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

function validateEmail(email) {
  if (!email) return "Email address is missing.";
  if (/\s/.test(email)) return "Email address cannot contain spaces.";
  if (!email.includes("@")) return "Email is missing '@' (e.g. name@company.com).";
  const parts = email.split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1] || !parts[1].includes(".")) {
    return "Please enter a valid email address.";
  }
  return "";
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

    const emailError = validateEmail(email);
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 });
    }

    const audience = typeof body?.audience === "string" ? body.audience.toLowerCase() : "";
    if (audience === "admin") {
      await ensureConfiguredAdmin();
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return NextResponse.json(
        { error: "No registered account found with this email address." },
        { status: 404 }
      );
    }

    // Optional: when called from the Admin or Employee login page, only accounts
    // of that portal may request a reset code.
    if (audience === "admin" || audience === "employee") {
      if (getUserRole(user).toLowerCase() !== audience) {
        return NextResponse.json(
          { error: `No ${audience} account found with this email address.` },
          { status: 404 }
        );
      }
    }

    const canonicalEmail = user.email.trim().toLowerCase();

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !fromEmail) {
      return NextResponse.json(
        { error: "Email service is not configured on the server." },
        { status: 500 }
      );
    }

    // Invalidate any previous unused reset tokens for this email
    await prisma.passwordResetToken.updateMany({
      where: { email: canonicalEmail, used: false },
      data: { used: true },
    });

    const otp = generateSixDigitOtp();
    const otpHash = hashResetOtp(canonicalEmail, otp);

    await prisma.passwordResetToken.create({
      data: {
        email: canonicalEmail,
        otpHash,
        expiresAt: new Date(Date.now() + RESET_TTL_MS),
        used: false,
      },
    });

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: `Password Reset Code: ${otp} — EmployeesForm`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
            <h2 style="margin: 0 0 12px; color: #4f46e5;">Reset your password</h2>
            <p style="margin: 0 0 16px; line-height: 1.6; color: #334155;">
              We received a password reset request for <strong>${email}</strong>. Use this 6-digit single-use code to set a new password:
            </p>
            <div style="margin: 20px 0; padding: 16px; border-radius: 12px; background: #f1f5f9; text-align: center;">
              <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
                ${otp}
              </span>
            </div>
            <p style="margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #475569;">
              This code expires in <strong>10 minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email.
            </p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="margin: 0; font-size: 12px; color: #64748b;">
              Sent by Simple Invoicing &middot; EmployeesForm Admin Portal
            </p>
          </div>
        `,
      }),
    });

    const data = await resendResponse.json();
    if (!resendResponse.ok) {
      return NextResponse.json(
        { error: data?.message || "Failed to send password reset email." },
        { status: resendResponse.status }
      );
    }

    return NextResponse.json({
      success: true,
      message: `A 6-digit password reset OTP was sent to ${email}.`,
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    const detail = error instanceof Error ? error.message : "";
    return NextResponse.json(
      { error: detail ? `Forgot password error: ${detail}` : "Unable to process reset request." },
      { status: 500 }
    );
  }
}
