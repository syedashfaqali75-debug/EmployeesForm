import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  REGISTRATION_COOKIE_NAME,
  extractBearerToken,
  verifyJwt,
} from "@/lib/jwt";
import prisma from "@/lib/prisma";
import {
  APPROVAL_STATUS,
  getApprovalBlockMessage,
  resolveApprovalStatus,
} from "@/lib/approval";
import { ROLES, getUserRole } from "@/lib/roles";

// Step 1 of security: extract JWT from httpOnly cookie OR `Authorization: Bearer <token>`
// header and verify its cryptographic signature & expiry.
export function authenticateRequest(request) {
  const bearerToken = extractBearerToken(request);
  const cookieToken = request.cookies.get(AUTH_COOKIE_NAME)?.value || "";

  // If an explicit Authorization: Bearer header is sent, validate that token directly;
  // otherwise fall back to the httpOnly session cookie.
  const token = bearerToken || cookieToken;
  const verification = verifyJwt(token);

  if (!verification.valid) {
    return {
      authenticated: false,
      response: NextResponse.json(
        { error: verification.error || "Unauthorized. Valid JWT token required." },
        { status: 401 }
      ),
    };
  }

  return {
    authenticated: true,
    token,
    source: bearerToken ? "bearer" : "cookie",
    payload: verification.payload,
  };
}

// Validates either an active login JWT (`hr_auth_token` / Bearer) OR a post-OTP
// registration JWT (`hr_reg_token`) used during employee onboarding.
export function authenticateRegistrationOrSession(request) {
  const sessionAuth = authenticateRequest(request);
  if (sessionAuth.authenticated) return sessionAuth;

  const regCookie = request.cookies.get(REGISTRATION_COOKIE_NAME)?.value || "";
  const regVerification = verifyJwt(regCookie);
  if (regVerification.valid && regVerification.payload?.purpose === "employee_registration") {
    return {
      authenticated: true,
      token: regCookie,
      source: "registration_cookie",
      payload: regVerification.payload,
    };
  }

  return {
    authenticated: false,
    response: NextResponse.json(
      { error: "Unauthorized. Valid JWT session or verified registration token required." },
      { status: 401 }
    ),
  };
}

// Step 2 of security (Role-Based Access Control):
//  1. The JWT must be cryptographically valid and unexpired -> 401 Unauthorized
//  2. The user referenced by `sub` must exist in MongoDB    -> 401 Unauthorized
//  3. The user's DB role must match `allowedRoles`          -> 403 Forbidden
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
        { error: "JWT session is no longer valid. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const role = getUserRole(user);
  if (!allowedRoles.includes(role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden. Your JWT role does not have permission to access this resource." },
        { status: 403 }
      ),
    };
  }

  if (role === ROLES.EMPLOYEE) {
    const approvalStatus = resolveApprovalStatus(user);
    if (approvalStatus !== APPROVAL_STATUS.APPROVED) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: getApprovalBlockMessage(approvalStatus), approvalStatus },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true, user, role, token: auth.token, source: auth.source, payload: auth.payload };
}
