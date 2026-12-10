import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/password";
import { getUserRole, ROLES } from "@/lib/roles";
import { validateEmail } from "@/lib/validators";
import { buildLoginResponse } from "@/lib/loginResponse";
import { checkLoginAllowed, recordLoginFailure, clearLoginFailures } from "@/lib/rateLimit";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { ensureConfiguredAdmin } from "@/lib/adminBootstrap";

export async function POST(request) {
  try {
    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database connection is not configured on the server." },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

    // 1. Backend validation
    const emailError = validateEmail(email);
    if (emailError) return NextResponse.json({ error: emailError }, { status: 400 });
    if (!password) return NextResponse.json({ error: "Password is required." }, { status: 400 });

    // 2. Brute-force protection
    const limitKey = `admin:${email}`;
    const limit = checkLoginAllowed(limitKey);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${limit.retryInMinutes} minute(s).` },
        { status: 429 }
      );
    }

    // 3. Ensure environment-configured initial admin exists (idempotent, no password overwrite)
    await ensureConfiguredAdmin();

    // 4. Case-insensitive email lookup + password verification FIRST (prevents account enumeration)
    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(limitKey);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    // 5. Strict RBAC: only ADMIN accounts may sign in to the Admin Console
    if (getUserRole(user) !== ROLES.ADMIN) {
      return NextResponse.json(
        { error: "This account is not an administrator. Please use the Employee Login." },
        { status: 403 }
      );
    }

    clearLoginFailures(limitKey);
    return buildLoginResponse(user, "/admin");
  } catch (error) {
    console.error("Admin login error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
