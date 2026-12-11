import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";

const VALID_DECISIONS = ["Approved", "Rejected", "Reimbursed"];

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const status = str(new URL(request.url).searchParams.get("status"));
    const where = status && status !== "All" ? { status } : {};

    const claims = await prisma.expenseClaim.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    const emails = [...new Set(claims.map((c) => c.email.toLowerCase()))];
    const employees = await prisma.employee.findMany({ where: { email: { in: emails } } });
    const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));

    const enriched = claims.map((c) => {
      const emp = byEmail.get(c.email.toLowerCase());
      return {
        ...c,
        employeeName: emp?.name || c.email,
        employeeId: emp?.employeeId || "—",
      };
    });

    return NextResponse.json({ claims: enriched });
  } catch (error) {
    console.error("Admin travel-expense GET error:", error);
    return NextResponse.json({ error: "Failed to load travel and expense requests." }, { status: 500 });
  }
}

// PATCH /api/admin/travel-expense -> Approve Requests, Reject, or Reimburse Expenses
export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const claimId = str(body.claimId);
    const status = str(body.status);

    if (!isValidObjectId(claimId)) {
      return NextResponse.json({ error: "Valid claim ID is required." }, { status: 400 });
    }
    if (!VALID_DECISIONS.includes(status)) {
      return NextResponse.json(
        { error: "Status must be Approved, Rejected, or Reimbursed." },
        { status: 400 }
      );
    }

    const existing = await prisma.expenseClaim.findUnique({ where: { id: claimId } });
    if (!existing) {
      return NextResponse.json({ error: "Expense claim not found." }, { status: 404 });
    }

    const updated = await prisma.expenseClaim.update({
      where: { id: claimId },
      data: { status },
    });

    return NextResponse.json({
      success: true,
      message:
        status === "Reimbursed"
          ? `Expense reimbursed (₹${existing.amount.toLocaleString()}).`
          : `Request marked as ${status}.`,
      claim: updated,
    });
  } catch (error) {
    console.error("Admin travel-expense PATCH error:", error);
    return NextResponse.json({ error: "Failed to update travel/expense request." }, { status: 500 });
  }
}
