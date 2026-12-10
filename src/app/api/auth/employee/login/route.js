import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { getUserRole, ROLES } from "@/lib/roles";
import { validateEmail, validateEmployeeId } from "@/lib/validators";
import { buildLoginResponse } from "@/lib/loginResponse";
import { checkLoginAllowed, recordLoginFailure, clearLoginFailures } from "@/lib/rateLimit";
import { findUserByEmail } from "@/lib/userLookup";

// Employees can sign in with their email OR their Employee ID (case-insensitive).
async function findUserByIdentifier(identifier) {
  if (identifier.includes("@")) {
    return findUserByEmail(identifier);
  }
  const employee =
    (await prisma.employee.findUnique({ where: { employeeId: identifier } })) ||
    (await prisma.employee.findFirst({
      where: { employeeId: { equals: identifier, mode: "insensitive" } },
    }));
  if (!employee) return null;
  return findUserByEmail(employee.email);
}

export async function POST(request) {
  try {
    if (!process.env.DATABASE_URL && !process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database connection is not configured on the server." },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => null);
    const identifier =
      typeof body?.identifier === "string"
        ? body.identifier.replace(/[\u200B-\u200D\uFEFF]/g, "").trim()
        : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!identifier) {
      return NextResponse.json({ error: "Employee ID or email is required." }, { status: 400 });
    }
    const idError = identifier.includes("@")
      ? validateEmail(identifier)
      : validateEmployeeId(identifier);
    if (idError) return NextResponse.json({ error: idError }, { status: 400 });
    if (!password) return NextResponse.json({ error: "Password is required." }, { status: 400 });

    const limitKey = `employee:${identifier.toLowerCase()}`;
    const limit = checkLoginAllowed(limitKey);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${limit.retryInMinutes} minute(s).` },
        { status: 429 }
      );
    }

    const user = await findUserByIdentifier(identifier);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(limitKey);
      return NextResponse.json(
        { error: "Invalid Employee ID/email or password." },
        { status: 401 }
      );
    }

    if (getUserRole(user) !== ROLES.EMPLOYEE) {
      return NextResponse.json(
        { error: "Administrators must use the Admin Login." },
        { status: 403 }
      );
    }

    clearLoginFailures(limitKey);
    return buildLoginResponse(user, "/employee");
  } catch (error) {
    console.error("Employee login error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
