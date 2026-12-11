import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";
import { getHrConfig, setHrConfig } from "@/lib/hrConfig";

function computeSalary(emp) {
  const cfg = emp.bankDetails?.salaryConfig || {};
  const basic = Number(cfg.basic) > 0 ? Number(cfg.basic) : 45000;
  const hra = Number(cfg.hra) >= 0 && "hra" in cfg ? Number(cfg.hra) : Math.round(basic * 0.4);
  const allowance =
    Number(cfg.allowance) >= 0 && "allowance" in cfg ? Number(cfg.allowance) : 12000;
  const deductions =
    Number(cfg.deductions) >= 0 && "deductions" in cfg
      ? Number(cfg.deductions)
      : Math.round(basic * 0.12) + 200;
  const gross = basic + hra + allowance;
  const netPay = Math.max(0, gross - deductions);
  return { basic, hra, allowance, deductions, gross, netPay };
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const [employees, payrollRuns] = await Promise.all([
      prisma.employee.findMany({ orderBy: { employeeId: "asc" } }),
      getHrConfig("payroll_runs", []),
    ]);

    const rows = employees.map((emp) => {
      const salary = computeSalary(emp);
      return {
        id: emp.id,
        employeeId: emp.employeeId,
        name: emp.name,
        department: emp.department,
        role: emp.role,
        taxRegime: emp.taxRegime || "New",
        ...salary,
      };
    });

    return NextResponse.json({
      employees: rows,
      payrollRuns: Array.isArray(payrollRuns) ? payrollRuns : [],
    });
  } catch (error) {
    console.error("Admin payroll GET error:", error);
    return NextResponse.json({ error: "Failed to load payroll data." }, { status: 500 });
  }
}

// PUT /api/admin/payroll -> Salary Configuration for an employee
export async function PUT(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const employeeDbId = str(body.employeeDbId);
    if (!isValidObjectId(employeeDbId)) {
      return NextResponse.json({ error: "Valid employee selection is required." }, { status: 400 });
    }

    const basic = Number(body.basic);
    const hra = Number(body.hra ?? 0);
    const allowance = Number(body.allowance ?? 0);
    const deductions = Number(body.deductions ?? 0);

    if (
      !Number.isFinite(basic) ||
      basic <= 0 ||
      !Number.isFinite(hra) ||
      hra < 0 ||
      !Number.isFinite(allowance) ||
      allowance < 0 ||
      !Number.isFinite(deductions) ||
      deductions < 0
    ) {
      return NextResponse.json(
        { error: "Enter valid non-negative salary components (Basic must be > 0)." },
        { status: 400 }
      );
    }

    const emp = await prisma.employee.findUnique({ where: { id: employeeDbId } });
    if (!emp) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const nextBankDetails = {
      ...(emp.bankDetails && typeof emp.bankDetails === "object" ? emp.bankDetails : {}),
      salaryConfig: {
        basic: Math.round(basic),
        hra: Math.round(hra),
        allowance: Math.round(allowance),
        deductions: Math.round(deductions),
      },
    };

    await prisma.employee.update({
      where: { id: emp.id },
      data: { bankDetails: nextBankDetails },
    });

    return NextResponse.json({
      success: true,
      message: `Salary configuration saved for ${emp.name} (${emp.employeeId}).`,
    });
  } catch (error) {
    console.error("Admin payroll PUT error:", error);
    return NextResponse.json({ error: "Failed to update salary configuration." }, { status: 500 });
  }
}

// POST /api/admin/payroll -> Process Payroll for a selected month
export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const month = str(body.month);
    if (!month || month.length < 3) {
      return NextResponse.json({ error: "Payroll month is required (e.g. December 2026)." }, { status: 400 });
    }

    const employees = await prisma.employee.findMany();
    let totalGross = 0;
    let totalNet = 0;
    for (const emp of employees) {
      const s = computeSalary(emp);
      totalGross += s.gross;
      totalNet += s.netPay;
    }

    const existingRuns = await getHrConfig("payroll_runs", []);
    const runsList = Array.isArray(existingRuns) ? existingRuns : [];

    const run = {
      id: `PR-${Date.now().toString().slice(-6)}`,
      month,
      employeeCount: employees.length,
      totalGross,
      totalNet,
      processedBy: guard.user.email,
      processedAt: new Date().toISOString().slice(0, 10),
      status: "Processed",
    };

    const updated = [run, ...runsList.filter((r) => r.month !== month)].slice(0, 24);
    await setHrConfig("payroll_runs", updated);

    return NextResponse.json(
      {
        success: true,
        message: `Payroll processed for ${month} (${employees.length} employees, ₹${totalNet.toLocaleString()} net).`,
        run,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin payroll POST error:", error);
    return NextResponse.json({ error: "Failed to process payroll." }, { status: 500 });
  }
}
