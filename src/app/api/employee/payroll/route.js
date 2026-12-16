import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { getHrConfig } from "@/lib/hrConfig";

function computeEmployeeSalary(emp) {
  const cfg = emp?.bankDetails?.salaryConfig || {};
  const basic = Number(cfg.basic) > 0 ? Number(cfg.basic) : 45000;
  const hra = Number(cfg.hra) >= 0 && "hra" in cfg ? Number(cfg.hra) : Math.round(basic * 0.4);
  const specialAllowance =
    Number(cfg.allowance) >= 0 && "allowance" in cfg ? Number(cfg.allowance) : 12000;
  const totalDeductions =
    Number(cfg.deductions) >= 0 && "deductions" in cfg
      ? Number(cfg.deductions)
      : Math.round(basic * 0.12) + 200;

  const pfDeduction = Math.min(totalDeductions, Math.round(basic * 0.08));
  const professionalTax = totalDeductions >= pfDeduction + 200 ? 200 : 0;
  const tds = Math.max(0, totalDeductions - pfDeduction - professionalTax);
  const gross = basic + hra + specialAllowance;
  const netPay = Math.max(0, gross - totalDeductions);

  return {
    basic,
    hra,
    specialAllowance,
    pfDeduction,
    professionalTax,
    tds,
    totalDeductions,
    gross,
    netPay,
  };
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const [employee, payrollRuns] = await Promise.all([
      prisma.employee.findFirst({
        where: { email },
        orderBy: { createdAt: "desc" },
      }),
      getHrConfig("payroll_runs", []),
    ]);

    const salary = computeEmployeeSalary(employee);

    // Build dynamic payslips from HR-processed payroll runs + standard recent months
    const runSlips = (Array.isArray(payrollRuns) ? payrollRuns : []).map((run) => ({
      id: run.id || `PAY-${run.month}`,
      month: run.month,
      paidOn: run.processedAt || new Date().toISOString().slice(0, 10),
      basic: salary.basic,
      hra: salary.hra,
      specialAllowance: salary.specialAllowance,
      pfDeduction: salary.pfDeduction,
      professionalTax: salary.professionalTax,
      tds: salary.tds,
      netPay: salary.netPay,
      status: "Paid",
    }));

    const runMonths = new Set(runSlips.map((s) => s.month.toLowerCase()));
    const defaultMonths = [
      { id: "PAY-2026-11", month: "November 2026", paidOn: "2026-11-30" },
      { id: "PAY-2026-10", month: "October 2026", paidOn: "2026-10-31" },
      { id: "PAY-2026-09", month: "September 2026", paidOn: "2026-09-30" },
    ]
      .filter((m) => !runMonths.has(m.month.toLowerCase()))
      .map((m) => ({
        ...m,
        basic: salary.basic,
        hra: salary.hra,
        specialAllowance: salary.specialAllowance,
        pfDeduction: salary.pfDeduction,
        professionalTax: salary.professionalTax,
        tds: salary.tds,
        netPay: salary.netPay,
        status: "Paid",
      }));

    const payslips = [...runSlips, ...defaultMonths];
    const taxRegime = employee?.taxRegime || "New";
    const taxDeclarations = employee?.taxDeclarations || {
      section80C: "150000",
      section80D: "25000",
      hraRent: "18000",
    };

    const grossAnnual = salary.gross * 12;
    const annualDeductions = salary.totalDeductions * 12;
    const declaredRelief =
      taxRegime === "Old"
        ? Math.min(150000, Number(taxDeclarations.section80C) || 0) +
          Math.min(50000, Number(taxDeclarations.section80D) || 0)
        : 75000;
    const taxableIncome = Math.max(0, grossAnnual - declaredRelief);
    const annualTds = salary.tds * 12;
    const netAnnual = salary.netPay * 12;

    return NextResponse.json({
      employee: employee
        ? {
            employeeId: employee.employeeId,
            name: employee.name,
            department: employee.department,
            designation: employee.role,
            bankDetails: employee.bankDetails
              ? {
                  accountHolder: employee.bankDetails.accountHolder || null,
                  bankName: employee.bankDetails.bankName || null,
                  accountNumber: employee.bankDetails.accountNumber || null,
                  ifscCode: employee.bankDetails.ifscCode || employee.bankDetails.routingCode || null,
                }
              : null,
          }
        : null,
      taxRegime,
      taxDeclarations,
      payslips,
      taxSummary: {
        fy: "FY 2026-27",
        grossAnnual,
        totalDeductions: annualDeductions,
        taxableIncome,
        annualTds,
        netAnnual,
      },
    });
  } catch (error) {
    console.error("Employee payroll GET error:", error);
    return NextResponse.json({ error: "Failed to load payroll details." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};

    const employee = await prisma.employee.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee profile not found. Complete registration first." },
        { status: 404 }
      );
    }

    const taxRegime = body?.taxRegime === "Old" ? "Old" : "New";
    let taxDeclarations = employee.taxDeclarations;

    if (body?.taxDeclarations && typeof body.taxDeclarations === "object") {
      const s80c = Number(body.taxDeclarations.section80C ?? 0);
      const s80d = Number(body.taxDeclarations.section80D ?? 0);
      const hraRent = Number(body.taxDeclarations.hraRent ?? 0);
      if (
        !Number.isFinite(s80c) ||
        s80c < 0 ||
        !Number.isFinite(s80d) ||
        s80d < 0 ||
        !Number.isFinite(hraRent) ||
        hraRent < 0
      ) {
        return NextResponse.json(
          { error: "Tax declaration amounts must be valid non-negative numbers." },
          { status: 400 }
        );
      }
      taxDeclarations = {
        section80C: String(Math.round(s80c)),
        section80D: String(Math.round(s80d)),
        hraRent: String(Math.round(hraRent)),
      };
    }

    await prisma.employee.update({
      where: { id: employee.id },
      data: { taxRegime, taxDeclarations },
    });

    return NextResponse.json({
      success: true,
      message: `Tax details saved (${taxRegime} Tax Regime).`,
    });
  } catch (error) {
    console.error("Employee payroll PATCH error:", error);
    return NextResponse.json({ error: "Failed to save tax details." }, { status: 500 });
  }
}
