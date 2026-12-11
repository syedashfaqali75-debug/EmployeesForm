import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { parseCalendarDate } from "@/lib/validators";

const POLICY_LIMITS = {
  Travel: 25000,
  Lodging: 10000,
  Meals: 3000,
  Equipment: 15000,
  Other: 5000,
};

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const claims = await prisma.expenseClaim.findMany({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      claims,
      policyLimits: POLICY_LIMITS,
    });
  } catch (error) {
    console.error("Employee travel-expense GET error:", error);
    return NextResponse.json({ error: "Failed to load travel and expense items." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};

    const claimType =
      body?.claimType === "Travel Request" || body?.claimType === "Travel Requisition"
        ? "Travel Request"
        : "Bill / Expense Claim";
    const category = str(body.category);
    const title = str(body.title);
    const amount = Number(body.amount);
    const date = str(body.date);
    const receiptName = str(body.receiptName);
    const notes = str(body.notes);

    if (!category || !(category in POLICY_LIMITS)) {
      return NextResponse.json({ error: "Please select a valid expense category." }, { status: 400 });
    }
    if (!title || title.length < 3) {
      return NextResponse.json({ error: "Purpose / title must be at least 3 characters." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Please enter a valid positive amount." }, { status: 400 });
    }
    const parsedDate = parseCalendarDate(date);
    if (!parsedDate) {
      return NextResponse.json({ error: "Valid calendar date (YYYY-MM-DD) is required." }, { status: 400 });
    }

    const limit = POLICY_LIMITS[category];
    const policyStatus = amount > limit ? `Exceeds ₹${limit} limit` : "Within Policy";

    const created = await prisma.expenseClaim.create({
      data: {
        email,
        claimType,
        category,
        title,
        amount,
        date: parsedDate.iso,
        receiptName: receiptName || null,
        policyStatus,
        status: "Submitted",
        notes: notes || null,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `${claimType} submitted (${policyStatus}).`,
        claim: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee travel-expense POST error:", error);
    return NextResponse.json({ error: "Failed to submit travel/expense request." }, { status: 500 });
  }
}
