import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  REGISTRATION_COOKIE_NAME,
  extractBearerToken,
  verifyJwt,
} from "@/lib/jwt";

// Next.js 16 Edge/Node Request Proxy (`src/proxy.js`)
// Enforces fast, cryptographic HS256 JWT verification BEFORE protected routes or
// API handlers execute, while individual layouts & API handlers continue performing
// database-backed role authorization (defense in depth).
export function proxy(request) {
  const { pathname } = request.nextUrl;

  const bearer = extractBearerToken(request);
  const cookieToken = request.cookies.get(AUTH_COOKIE_NAME)?.value || "";
  const token = bearer || cookieToken;
  const auth = verifyJwt(token);

  // 1. Protect all /api/admin/* endpoints at the perimeter with JWT + ADMIN claim check
  if (pathname.startsWith("/api/admin/")) {
    if (!auth.valid) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized. Valid Admin JWT token required." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // 2. Protect all /api/employee/* endpoints at the perimeter with JWT check
  if (pathname.startsWith("/api/employee/")) {
    if (!auth.valid) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized. Valid Employee JWT token required." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // 3. Remove separate /admin/login page; redirect to unified login (or active dashboard)
  if (pathname === "/admin/login") {
    if (auth.valid) {
      return NextResponse.redirect(
        new URL(auth.payload?.role === "ADMIN" ? "/admin" : "/employee", request.url)
      );
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 4. Protect /admin/* pages
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!auth.valid) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (auth.payload?.role && auth.payload.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/employee", request.url));
    }
    return NextResponse.next();
  }

  // 4. Protect /employee/* pages (except /employee/login)
  if (
    pathname === "/employee" ||
    (pathname.startsWith("/employee/") && pathname !== "/employee/login")
  ) {
    if (!auth.valid) {
      return NextResponse.redirect(new URL("/employee/login", request.url));
    }
    if (auth.payload?.role && auth.payload.role !== "EMPLOYEE") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // 5. Protect /dashboard/* legacy ESS pages with JWT check
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!auth.valid) {
      return NextResponse.redirect(new URL("/employee/login", request.url));
    }
    return NextResponse.next();
  }

  // 6. Attach verified registration/session JWT headers when present for /employee-form
  if (pathname === "/employee-form") {
    const regToken = request.cookies.get(REGISTRATION_COOKIE_NAME)?.value || "";
    const regAuth = verifyJwt(regToken);
    if (auth.valid || regAuth.valid) {
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-jwt-verified", "true");
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/employee/:path*",
    "/dashboard/:path*",
    "/employee-form",
    "/api/admin/:path*",
    "/api/employee/:path*",
  ],
};
