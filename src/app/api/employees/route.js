import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateNextEmployeeId } from "@/lib/employeeId";
import { REGISTRATION_COOKIE_NAME, extractBearerToken, verifyJwt } from "@/lib/jwt";

const VALID_GENDERS = new Set(["Male", "Female", "Non-binary", "Prefer not to say"]);

export async function POST(request) {
  try {
    const body = await request.json();
    const providedId = typeof body?.employeeId === "string" ? body.employeeId.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    let email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const gender = typeof body?.gender === "string" ? body.gender.trim() : "";
    const address = typeof body?.address === "string" ? body.address.trim() : "";

    // If a verified registration JWT (from OTP verification) is present via cookie or Bearer header,
    // bind the registration email directly to the cryptographically verified JWT claim so it cannot be spoofed.
    const bearer = extractBearerToken(request);
    const regCookie = request.cookies.get(REGISTRATION_COOKIE_NAME)?.value || "";
    const regJwt = verifyJwt(bearer || regCookie);
    if (regJwt.valid && regJwt.payload?.purpose === "employee_registration" && regJwt.payload.email) {
      email = String(regJwt.payload.email).trim().toLowerCase();
    }

    if (providedId && !/^[A-Za-z0-9_-]{3,20}$/.test(providedId)) {
      return NextResponse.json(
        { error: "Invalid Employee ID. Use 3–20 letters, numbers, hyphens, or underscores." },
        { status: 400 }
      );
    }
    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Full name is required (min 2 chars)." }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }
    const digitsOnly = phone.replace(/\D/g, "");
    if (!phone || digitsOnly.length < 10 || digitsOnly.length > 15) {
      return NextResponse.json(
        { error: "Phone number must contain 10–15 digits." },
        { status: 400 }
      );
    }
    if (!VALID_GENDERS.has(gender)) {
      return NextResponse.json({ error: "Please select a valid gender." }, { status: 400 });
    }
    if (!address || address.length < 10) {
      return NextResponse.json(
        { error: "Address is required (min 10 characters)." },
        { status: 400 }
      );
    }

    const employeeId = providedId || (await generateNextEmployeeId());

    if (providedId) {
      const existing = await prisma.employee.findUnique({ where: { employeeId } });
      if (existing) {
        return NextResponse.json(
          { error: `Employee ID "${employeeId}" already exists in the database.` },
          { status: 409 }
        );
      }
    }

    const employee = await prisma.employee.create({
      data: {
        employeeId,
        name,
        email,
        phone,
        gender,
        address,
      },
    });

    // Link auto-generated Employee ID to the user's login record if present
    await prisma.user.updateMany({
      where: { email, role: { not: "ADMIN" } },
      data: { employeeId: employee.employeeId },
    });

    const response = NextResponse.json(
      {
        success: true,
        jwtVerifiedRegistration: Boolean(
          regJwt.valid && regJwt.payload?.purpose === "employee_registration"
        ),
        employee: {
          id: employee.id,
          employeeId: employee.employeeId,
          name: employee.name,
          email: employee.email,
        },
        message: `${employee.name} (${employee.employeeId}) has been saved to MongoDB.`,
      },
      { status: 201 }
    );

    // Single-use cleanup: clear the onboarding registration JWT cookie after profile creation
    if (regCookie) {
      response.cookies.set(REGISTRATION_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
    }

    return response;
  } catch (error) {
    console.error("Save employee error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Unable to save employee record." },
      { status: 500 }
    );
  }
}
