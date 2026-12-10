import { NextResponse } from "next/server";
import {
  createOtpCookieToken,
  decodeOtpCookieToken,
  generateSixDigitOtp,
  OTP_COOKIE_NAME,
} from "@/lib/otp";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function validateServerEmail(rawEmail) {
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  if (!email) return "Email address is missing.";
  if (/\s/.test(email)) return "Email address cannot contain spaces.";
  if (!email.includes("@")) return "Email is missing '@' (e.g. name@company.com).";

  const parts = email.split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return "Email must have a valid username and domain around '@'.";
  }
  const domainParts = parts[1].split(".");
  if (domainParts.length < 2 || domainParts.some((seg) => seg.length === 0)) {
    return "Email domain is incomplete (e.g. company.com).";
  }
  if (domainParts[domainParts.length - 1].length < 2) {
    return "Email domain extension is incomplete.";
  }
  return "";
}

export async function POST(request) {
  try {
    const body = await request.json();
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const email = normalizeEmail(body?.email);
    const isResend = Boolean(body?.resend);

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Full name is missing or too short." },
        { status: 400 }
      );
    }

    const emailError = validateServerEmail(email);
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 });
    }

    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is missing on Vercel. Add DATABASE_URL, RESEND_API_KEY, and RESEND_FROM_EMAIL in Vercel Project Settings → Environment Variables, then Redeploy.",
        },
        { status: 500 }
      );
    }

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please Sign In." },
        { status: 409 }
      );
    }

    let passwordHash = "";
    if (!isResend) {
      const password = typeof body?.password === "string" ? body.password : "";
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return NextResponse.json(
          { error: "Password must be at least 8 characters with a letter and a number." },
          { status: 400 }
        );
      }
      passwordHash = hashPassword(password);
    } else {
      const existingToken = request.cookies.get(OTP_COOKIE_NAME)?.value;
      const decoded = decodeOtpCookieToken(existingToken);
      if (!decoded || decoded.email !== email || !decoded.passwordHash) {
        return NextResponse.json(
          { error: "Signup session expired. Please submit the Sign Up form again." },
          { status: 400 }
        );
      }
      passwordHash = decoded.passwordHash;
    }

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;

    if (!apiKey || !fromEmail) {
      return NextResponse.json(
        { error: "Email service is not configured on the server." },
        { status: 500 }
      );
    }

    const otp = generateSixDigitOtp();
    const otpCookieToken = createOtpCookieToken(email, otp, {
      fullName,
      passwordHash,
    });
    const safeName = escapeHtml(fullName);

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: isResend
          ? `Your new verification code: ${otp}`
          : `Your verification code: ${otp} — PeopleCore HR Portal`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
            <h2 style="margin: 0 0 12px; color: #4f46e5;">Verify your email, ${safeName}</h2>
            <p style="margin: 0 0 16px; line-height: 1.6; color: #334155;">
              Use the 6-digit verification code below to complete your sign up for <strong>${escapeHtml(email)}</strong>:
            </p>
            <div style="margin: 20px 0; padding: 16px; border-radius: 12px; background: #f1f5f9; text-align: center;">
              <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
                ${otp}
              </span>
            </div>
            <p style="margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #475569;">
              This code expires in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.
            </p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="margin: 0; font-size: 12px; color: #64748b;">
              Sent by Simple Invoicing &middot; PeopleCore HR Portal
            </p>
          </div>
        `,
      }),
    });

    const data = await resendResponse.json();

    if (!resendResponse.ok) {
      return NextResponse.json(
        { error: data?.message || "Failed to send OTP email via Resend." },
        { status: resendResponse.status }
      );
    }

    const response = NextResponse.json({
      success: true,
      id: data?.id || null,
      message: isResend
        ? `A new 6-digit OTP was sent to ${email}.`
        : `A 6-digit OTP was sent to ${email}.`,
    });

    response.cookies.set(OTP_COOKIE_NAME, otpCookieToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });

    return response;
  } catch (error) {
    console.error("Signup error:", error);
    const detail = error instanceof Error ? error.message : "";
    if (detail.includes("Server selection") || detail.includes("timed out")) {
      return NextResponse.json(
        { error: "Cannot reach MongoDB. Check MongoDB Atlas Network Access (allow 0.0.0.0/0)." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: detail ? `Signup error: ${detail}` : "Unable to process signup request." },
      { status: 500 }
    );
  }
}
