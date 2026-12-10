import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, signJwt } from "@/lib/jwt";
import { getUserRole } from "@/lib/roles";

// Creates the logged-in response: signs a JWT that contains the user's role and
// stores it in an httpOnly cookie (JavaScript in the browser cannot read it, which
// protects it from XSS attacks). This cookie IS the "session".
export function buildLoginResponse(user, redirectTo) {
  const role = getUserRole(user);
  const accountStatus = user.verified ? "Active" : "Pending";
  const jwtToken = signJwt({
    sub: user.id,
    email: user.email,
    name: user.fullName,
    role,
    accountStatus,
  });

  const response = NextResponse.json({
    success: true,
    redirectTo,
    user: { name: user.fullName, email: user.email, role, accountStatus },
  });

  response.cookies.set(AUTH_COOKIE_NAME, jwtToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  return response;
}
