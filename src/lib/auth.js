import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifyJwt } from "@/lib/jwt";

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
