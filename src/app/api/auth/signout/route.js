import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, REGISTRATION_COOKIE_NAME } from "@/lib/jwt";

export async function POST() {
  const response = NextResponse.json({ success: true });
  const clearOpts = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(AUTH_COOKIE_NAME, "", clearOpts);
  response.cookies.set(REGISTRATION_COOKIE_NAME, "", clearOpts);
  return response;
}
