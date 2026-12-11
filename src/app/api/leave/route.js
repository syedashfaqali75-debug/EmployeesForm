import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { DEFAULT_ORG_TIMEZONE, validateLeaveDates } from "@/lib/validators";

const BASE_BALANCES = {
  "Casual Leave": 12,
  "Sick Leave": 8,
  "Earned Leave": 15,
  "Comp-off": 2,
  WFH: 10,
};

const HOLIDAYS = [
  { date: "2026-12-25", name: "Christmas Day", type: "Public Holiday" },
  { date: "2027-01-01", name: "New Year's Day", type: "Public Holiday" },
  { date: "2027-01-26", name: "Republic Day", type: "National Holiday" },
  { date: "2027-03-04", name: "Holi", type: "Optional Holiday" },
];

function resolveRequestTimeZone(request, body) {
  const raw =
    (typeof body?.timeZone === "string" ? body.timeZone.trim() : "") ||
    (request.headers.get("x-timezone") || "").trim() ||
    (request.headers.get("x-vercel-ip-timezone") || "").trim() ||
    process.env.ORG_TIMEZONE ||
    DEFAULT_ORG_TIMEZONE;
  try {
    Intl.DateTimeFormat("en-CA", { timeZone: raw });
    return raw;
  } catch {
    return DEFAULT_ORG_TIMEZONE;
  }
}

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const requests = await prisma.leaveRequest.findMany({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    const used = {};
    for (const req of requests) {
      if (req.status !== "Rejected") {
        used[req.leaveType] = (used[req.leaveType] || 0) + req.days;
      }
    }

    const balances = Object.entries(BASE_BALANCES).map(([type, total]) => ({
      type,
      total,
      used: used[type] || 0,
      remaining: Math.max(0, total - (used[type] || 0)),
    }));

    return NextResponse.json({
      requests,
      balances,
      holidays: HOLIDAYS,
    });
  } catch (error) {
    console.error("Leave GET error:", error);
    return NextResponse.json({ error: "Failed to load leave data." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = (await request.json().catch(() => null)) || {};

    const leaveType = typeof body?.leaveType === "string" ? body.leaveType.trim() : "";
    const rawStartDate = typeof body?.startDate === "string" ? body.startDate.trim() : "";
    const rawEndDate = typeof body?.endDate === "string" ? body.endDate.trim() : "";
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

    if (!leaveType || !(leaveType in BASE_BALANCES)) {
      return NextResponse.json({ error: "Please select a valid leave type." }, { status: 400 });
    }

    const timeZone = resolveRequestTimeZone(request, body);
    const dateCheck = validateLeaveDates(rawStartDate, rawEndDate, { timeZone });
    if (!dateCheck.valid) {
      return NextResponse.json(
        { error: dateCheck.error, errors: dateCheck.errors },
        { status: 400 }
      );
    }

    if (!reason || reason.length < 5) {
      return NextResponse.json(
        { error: "Please provide a reason (at least 5 characters)." },
        { status: 400 }
      );
    }

    const { startDate, endDate, days } = dateCheck;

    const created = await prisma.leaveRequest.create({
      data: {
        email,
        leaveType,
        startDate,
        endDate,
        days,
        reason,
        status: "Pending",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `${leaveType} request for ${days} ${days === 1 ? "day" : "days"} submitted.`,
        request: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Leave POST error:", error);
    return NextResponse.json({ error: "Failed to submit leave request." }, { status: 500 });
  }
}
