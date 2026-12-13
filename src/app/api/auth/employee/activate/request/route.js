import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateSixDigitOtp } from "@/lib/otp";
import { getUserRole, ROLES } from "@/lib/roles";
import {
  APPROVAL_STATUS,
  getApprovalBlockMessage,
  resolveApprovalStatus,
} from "@/lib/approval";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { validateEmail } from "@/lib/validators";

const ACTIVATION_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ACTIVATION_PREFIX = "activate:";

function hashActivationOtp(email, otp) {
  const secret = process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-reset-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${ACTIVATION_PREFIX}${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

// POST /api/auth/employee/activate/request
// Sends a 6-digit single-use OTP ONLY if an Admin/HR-created Employee record exists for this email.
export async function POST(request) {
  try {
    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database connection is not configured on the server." },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => null)) || {};
    const email = normalizeEmail(body.email);

    const emailError = validateEmail(email);
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 });
    }

    // Block administrator accounts or unapproved self-registrations from activating via Employee Portal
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

    // Require an HR/Admin-created Employee record in MongoDB
    const employee = await prisma.employee.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
    });

    if (!employee) {
      return NextResponse.json(
        {
          error:
            "No employee record found for this email. Please contact your HR department to create your employee account first.",
        },
        { status: 404 }
      );
    }

    const canonicalEmail = employee.email.trim().toLowerCase();
    const tokenKey = `${ACTIVATION_PREFIX}${canonicalEmail}`;

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !fromEmail) {
      return NextResponse.json(
        { error: "Email service is not configured on the server." },
        { status: 500 }
      );
    }

    // Invalidate previous unused activation OTPs for this employee
    await prisma.passwordResetToken.updateMany({
      where: { email: tokenKey, used: false },
      data: { used: true },
    });

    const otp = generateSixDigitOtp();
    const otpHash = hashActivationOtp(canonicalEmail, otp);

    await prisma.passwordResetToken.create({
      data: {
        email: tokenKey,
        otpHash,
        expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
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
        to: [canonicalEmail],
        subject: `Account Activation Code: ${otp} — EmployeesForm`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
            <h2 style="margin: 0 0 12px; color: #0891b2;">Activate your Employee Account</h2>
            <p style="margin: 0 0 16px; line-height: 1.6; color: #334155;">
              Welcome <strong>${employee.name}</strong> (Employee ID: <strong>${employee.employeeId}</strong>)! Use this 6-digit code to verify your email and set your password:
            </p>
            <div style="margin: 20px 0; padding: 16px; border-radius: 12px; background: #f1f5f9; text-align: center;">
              <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
                ${otp}
              </span>
            </div>
            <p style="margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #475569;">
              This activation code expires in <strong>10 minutes</strong> and can only be used once.
            </p>
          </div>
        `,
      }),
    });

    const data = await resendResponse.json().catch(() => null);
    if (!resendResponse.ok) {
      return NextResponse.json(
        { error: data?.message || "Failed to send activation OTP email." },
        { status: resendResponse.status }
      );
    }

    return NextResponse.json({
      success: true,
      employeeId: employee.employeeId,
      message: `A 6-digit activation OTP was sent to ${canonicalEmail}.`,
    });
  } catch (error) {
    console.error("Employee activation request error:", error);
    return NextResponse.json(
      { error: "Unable to send activation OTP right now." },
      { status: 500 }
    );
  }
}
