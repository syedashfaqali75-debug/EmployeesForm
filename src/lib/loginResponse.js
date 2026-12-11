import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, JWT_TTL_SECONDS, signJwt } from "@/lib/jwt";
import { getUserRole } from "@/lib/roles";

// Creates the logged-in response: signs an HS256 JWT containing the user's identity
// and role, sets it in an httpOnly cookie (XSS-safe browser session), and returns
// `jwtToken` + `expiresIn` in JSON so API/Bearer clients can also authenticate.
export function buildLoginResponse(user, redirectTo) {
  const role = getUserRole(user);
  const accountStatus = user.verified ? "Active" : "Pending";
  const jwtToken = signJwt(
    {
      sub: user.id,
      email: user.email,
      name: user.fullName,
      employeeId: user.employeeId || null,
      role,
      tokenType: "access",
      accountStatus,
    },
    JWT_TTL_SECONDS
  );

  const response = NextResponse.json({
    success: true,
    redirectTo,
    jwtToken,
    tokenType: "Bearer",
    expiresIn: JWT_TTL_SECONDS,
    user: {
      id: user.id,
      name: user.fullName,
      email: user.email,
      employeeId: user.employeeId || null,
      role,
      accountStatus,
    },
  });

  response.cookies.set(AUTH_COOKIE_NAME, jwtToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: JWT_TTL_SECONDS,
  });

  return response;
}
