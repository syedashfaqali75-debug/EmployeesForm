import { NextResponse } from "next/server";
import { OTP_COOKIE_NAME, verifyOtpCookieToken } from "@/lib/otp";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";

    if (!email) {
      return NextResponse.json({ error: "Email address is missing." }, { status: 400 });
    }

    if (!otp) {
      return NextResponse.json(
        { error: "OTP code is missing. Please enter the 6-digit code." },
        { status: 400 }
      );
    }

    if (!/^\d+$/.test(otp)) {
      return NextResponse.json({ error: "OTP must contain numbers only." }, { status: 400 });
    }

    if (otp.length !== 6) {
      const missing = 6 - otp.length;
      return NextResponse.json(
        {
          error:
            otp.length < 6
              ? `OTP has only ${otp.length} ${otp.length === 1 ? "digit" : "digits"} — ${missing} more needed (6 digits required).`
              : "OTP must be exactly 6 digits.",
        },
        { status: 400 }
      );
    }

    const token = request.cookies.get(OTP_COOKIE_NAME)?.value;
    const verification = verifyOtpCookieToken(token, email, otp);

    if (!verification.valid) {
      return NextResponse.json({ error: verification.error }, { status: 400 });
    }

    await connectToDatabase();

    const existing = await User.findOne({ email });
    if (!existing) {
      await User.create({
        fullName: verification.fullName || email.split("@")[0],
        email,
        passwordHash: verification.passwordHash,
        verified: true,
      });
    }

    const response = NextResponse.json({
      success: true,
      message: "Email verified and account saved!",
    });

    response.cookies.set(OTP_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("Verify OTP error:", error);
    return NextResponse.json(
      { error: "Unable to verify OTP. Please try again." },
      { status: 500 }
    );
  }
}
