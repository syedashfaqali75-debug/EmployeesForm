import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

const POLICY_LIMITS = {
  Travel: 25000,
  Lodging: 10000,
  Meals: 3000,
  Equipment: 15000,
  Other: 5000,
};

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const claims = await prisma.expenseClaim.findMany({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      claims,
      policyLimits: POLICY_LIMITS,
    });
  } catch (error) {
    console.error("Expenses GET error:", error);
    return NextResponse.json({ error: "Failed to load expenses." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = await request.json();

    const claimType =
      body?.claimType === "Travel Requisition" ? "Travel Requisition" : "Expense Claim";
    const category = typeof body?.category === "string" ? body.category.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const amount = Number(body?.amount);
    const date = typeof body?.date === "string" ? body.date.trim() : "";
    const receiptName = typeof body?.receiptName === "string" ? body.receiptName.trim() : "";
    const notes = typeof body?.notes === "string" ? body.notes.trim() : "";

    if (!category || !(category in POLICY_LIMITS)) {
      return NextResponse.json({ error: "Please select a valid category." }, { status: 400 });
    }
    if (!title || title.length < 3) {
      return NextResponse.json({ error: "Title must be at least 3 characters." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Please enter a valid positive amount." }, { status: 400 });
    }
    if (!date) {
      return NextResponse.json({ error: "Date is required." }, { status: 400 });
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
        date,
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
    console.error("Expenses POST error:", error);
    return NextResponse.json({ error: "Failed to submit claim." }, { status: 500 });
  }
}
