import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

const SAMPLE_PAYSLIPS = [
  {
    id: "PAY-2026-11",
    month: "November 2026",
    paidOn: "2026-11-30",
    basic: 45000,
    hra: 18000,
    specialAllowance: 12000,
    pfDeduction: 3600,
    professionalTax: 200,
    tds: 3200,
    netPay: 68000,
    status: "Paid",
  },
  {
    id: "PAY-2026-10",
    month: "October 2026",
    paidOn: "2026-10-31",
    basic: 45000,
    hra: 18000,
    specialAllowance: 12000,
    pfDeduction: 3600,
    professionalTax: 200,
    tds: 3200,
    netPay: 68000,
    status: "Paid",
  },
  {
    id: "PAY-2026-09",
    month: "September 2026",
    paidOn: "2026-09-30",
    basic: 42000,
    hra: 16800,
    specialAllowance: 11200,
    pfDeduction: 3400,
    professionalTax: 200,
    tds: 2800,
    netPay: 63600,
    status: "Paid",
  },
];

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const employee = await prisma.employee.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      taxRegime: employee?.taxRegime || "New",
      taxDeclarations: employee?.taxDeclarations || {
        section80C: "150000",
        section80D: "25000",
        hraRent: "18000",
      },
      bankDetails: employee?.bankDetails || null,
      payslips: SAMPLE_PAYSLIPS,
      annualStatement: {
        fy: "FY 2026-27",
        grossAnnual: 900000,
        totalDeductions: 84000,
        netAnnual: 816000,
        form16Status: "Available for Q1-Q3",
      },
    });
  } catch (error) {
    console.error("Payroll GET error:", error);
    return NextResponse.json({ error: "Failed to load payroll data." }, { status: 500 });
  }
}

export async function PATCH(request) {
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
        { error: "Employee record not found. Complete registration first." },
        { status: 404 }
      );
    }

    const taxRegime = body?.taxRegime === "Old" ? "Old" : "New";
    const taxDeclarations = body?.taxDeclarations
      ? {
          section80C: String(body.taxDeclarations.section80C || "0"),
          section80D: String(body.taxDeclarations.section80D || "0"),
          hraRent: String(body.taxDeclarations.hraRent || "0"),
        }
      : employee.taxDeclarations;

    await prisma.employee.update({
      where: { id: employee.id },
      data: {
        taxRegime,
        taxDeclarations,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Tax regime (${taxRegime}) and declarations saved.`,
    });
  } catch (error) {
    console.error("Payroll PATCH error:", error);
    return NextResponse.json({ error: "Failed to save tax settings." }, { status: 500 });
  }
}
