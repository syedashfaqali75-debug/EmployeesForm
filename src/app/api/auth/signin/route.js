import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/password";
import { AUTH_COOKIE_NAME, signJwt } from "@/lib/jwt";
import { ROLES, getUserRole } from "@/lib/roles";
import {
  APPROVAL_STATUS,
  getApprovalBlockMessage,
  resolveApprovalStatus,
} from "@/lib/approval";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { ensureConfiguredAdmin } from "@/lib/adminBootstrap";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "DATABASE_URL is not configured in environment variables." },
        { status: 500 }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    await ensureConfiguredAdmin();
    const user = await findUserByEmail(email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password. Please check your credentials or Sign Up." },
        { status: 401 }
      );
    }

    if (getUserRole(user) === ROLES.EMPLOYEE) {
      const approvalStatus = resolveApprovalStatus(user);
      if (approvalStatus !== APPROVAL_STATUS.APPROVED) {
        return NextResponse.json(
          {
            error: getApprovalBlockMessage(approvalStatus),
            approvalStatus,
          },
          { status: 403 }
        );
      }
    }

    const accountStatus = user.verified ? "Active" : "Pending";
    const jwtToken = signJwt({
      sub: user.id,
      email: user.email,
      name: user.fullName,
      role: getUserRole(user),
      accountStatus,
    });

    const response = NextResponse.json({
      success: true,
      jwtToken,
      user: {
        name: user.fullName,
        email: user.email,
        role: getUserRole(user),
        accountStatus,
      },
    });

    response.cookies.set(AUTH_COOKIE_NAME, jwtToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (error) {
    console.error("Sign in error:", error);
    const detail = error instanceof Error ? error.message : "";
    return NextResponse.json(
      { error: detail ? `Sign in error: ${detail}` : "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
