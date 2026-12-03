import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifyJwt } from "@/lib/jwt";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Employee from "@/models/Employee";

export async function GET(request) {
  try {
    const cookieToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
    const authHeader = request.headers.get("authorization");
    const bearerToken =
      authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    const token = cookieToken || bearerToken;
    const verification = verifyJwt(token);

    if (!verification.valid) {
      return NextResponse.json(
        { error: verification.error || "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const { email } = verification.payload;
    await connectToDatabase();

    const user = await User.findOne({ email }).lean();
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 401 });
    }

    const employee = await Employee.findOne({ email }).sort({ createdAt: -1 }).lean();

    return NextResponse.json({
      success: true,
      jwtToken: token,
      user: {
        name: user.fullName,
        email: user.email,
        accountStatus: user.verified ? "Active" : "Pending",
      },
      employee: employee
        ? {
            employeeId: employee.employeeId,
            name: employee.name,
            email: employee.email,
            phone: employee.phone,
            gender: employee.gender,
            address: employee.address,
            createdAt: employee.createdAt,
          }
        : null,
    });
  } catch (error) {
    console.error("Dashboard fetch error:", error);
    return NextResponse.json(
      { error: "Unable to load dashboard details." },
      { status: 500 }
    );
  }
}
