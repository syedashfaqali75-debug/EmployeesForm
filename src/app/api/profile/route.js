import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const employee = await prisma.employee.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    if (!employee) {
      return NextResponse.json({ employee: null });
    }

    return NextResponse.json({
      employee: {
        employeeId: employee.employeeId,
        name: employee.name,
        email: employee.email,
        phone: employee.phone,
        gender: employee.gender,
        address: employee.address,
        emergencyContact: employee.emergencyContact || {
          name: "",
          relation: "",
          phone: "",
        },
        bankDetails: employee.bankDetails || {
          bankName: "",
          accountNumber: "",
          ifscCode: "",
          splitPercent: "100%",
        },
        dependents: Array.isArray(employee.dependents) ? employee.dependents : [],
      },
    });
  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = await request.json();

    const employee = await prisma.employee.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee record not found. Please complete Employee Registration first." },
        { status: 404 }
      );
    }

    const name = typeof body?.name === "string" ? body.name.trim() : employee.name;
    const phone = typeof body?.phone === "string" ? body.phone.trim() : employee.phone;
    const address = typeof body?.address === "string" ? body.address.trim() : employee.address;

    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Full name must be at least 2 characters." }, { status: 400 });
    }
    if (!phone || phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json({ error: "Phone number must have at least 10 digits." }, { status: 400 });
    }
    if (!address || address.length < 10) {
      return NextResponse.json({ error: "Address must be at least 10 characters." }, { status: 400 });
    }

    const emergencyContact = body?.emergencyContact
      ? {
          name: String(body.emergencyContact.name || "").trim(),
          relation: String(body.emergencyContact.relation || "").trim(),
          phone: String(body.emergencyContact.phone || "").trim(),
        }
      : employee.emergencyContact;

    const bankDetails = body?.bankDetails
      ? {
          bankName: String(body.bankDetails.bankName || "").trim(),
          accountNumber: String(body.bankDetails.accountNumber || "").trim(),
          ifscCode: String(body.bankDetails.ifscCode || "").trim().toUpperCase(),
          splitPercent: String(body.bankDetails.splitPercent || "100%").trim(),
        }
      : employee.bankDetails;

    const dependents = Array.isArray(body?.dependents)
      ? body.dependents
          .filter((d) => d && String(d.name || "").trim())
          .map((d) => ({
            name: String(d.name).trim(),
            relation: String(d.relation || "Family").trim(),
            age: String(d.age || "").trim(),
          }))
      : employee.dependents;

    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: {
        name,
        phone,
        address,
        emergencyContact,
        bankDetails,
        dependents,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Profile & personal details updated.",
      employee: updated,
    });
  } catch (error) {
    console.error("Profile PUT error:", error);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
