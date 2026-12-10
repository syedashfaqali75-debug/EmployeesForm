import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifyJwt } from "@/lib/jwt";
import prisma from "@/lib/prisma";
import { getUserRole } from "@/lib/roles";

// Step 1 of security: is there a valid (signed, not expired) JWT?
// This only reads the token. Used by the older employee-portal APIs.
export function authenticateRequest(request) {
  const cookieToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const authHeader = request.headers.get("authorization");
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  const token = cookieToken || bearerToken;
  const verification = verifyJwt(token);

  if (!verification.valid) {
    return {
      authenticated: false,
      response: NextResponse.json(
        { error: verification.error || "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }

  return {
    authenticated: true,
    token,
    payload: verification.payload,
  };
}

// Step 2 of security (Role-Based Access Control):
//  1. The JWT must be valid                      -> otherwise 401 Unauthorized
//  2. The user must still exist in the database  -> otherwise 401
//  3. The user's role (read from the DATABASE, never trusted from the
//     browser) must be allowed                   -> otherwise 403 Forbidden
export async function requireRole(request, allowedRoles) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) return { ok: false, response: auth.response };

  let user = null;
  try {
    user = await prisma.user.findUnique({ where: { id: auth.payload.sub } });
  } catch {
    user = null;
  }

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Session is no longer valid. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const role = getUserRole(user);
  if (!allowedRoles.includes(role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden. You do not have permission to access this resource." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user, role, payload: auth.payload };
}
