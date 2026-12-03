import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { verifyPassword } from "@/lib/password";
import { AUTH_COOKIE_NAME, signJwt } from "@/lib/jwt";
import User from "@/models/User";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await User.findOne({ email });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password. Please check your credentials or Sign Up." },
        { status: 401 }
      );
    }

    const accountStatus = user.verified ? "Active" : "Pending";
    const jwtToken = signJwt({
      sub: user._id.toString(),
      email: user.email,
      name: user.fullName,
      accountStatus,
    });

    const response = NextResponse.json({
      success: true,
      jwtToken,
      user: {
        name: user.fullName,
        email: user.email,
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
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
