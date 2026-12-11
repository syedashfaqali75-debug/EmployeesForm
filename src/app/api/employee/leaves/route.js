import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { DEFAULT_LEAVE_POLICIES, getHrConfig } from "@/lib/hrConfig";
import { DEFAULT_ORG_TIMEZONE, getTodayDateString, validateLeaveDates } from "@/lib/validators";

function resolveRequestTimeZone(request, body) {
  const candidate =
    str(body?.timeZone) ||
    str(request.headers.get("x-timezone")) ||
    str(request.headers.get("x-vercel-ip-timezone")) ||
    process.env.ORG_TIMEZONE ||
    DEFAULT_ORG_TIMEZONE;

  try {
    Intl.DateTimeFormat("en-CA", { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_ORG_TIMEZONE;
  }
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const timeZone = resolveRequestTimeZone(request, null);
    const currentYear = getTodayDateString(timeZone).slice(0, 4);
    const email = guard.user.email.toLowerCase();

    const [requests, savedPolicies] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { email },
        orderBy: { createdAt: "desc" },
      }),
      getHrConfig("leave_policies", DEFAULT_LEAVE_POLICIES),
    ]);
    const policyQuotas = { ...DEFAULT_LEAVE_POLICIES, ...(savedPolicies || {}) };

    const used = {};
    for (const req of requests) {
      if (req.status !== "Rejected" && String(req.startDate || "").startsWith(currentYear)) {
        used[req.leaveType] = (used[req.leaveType] || 0) + (Number(req.days) || 0);
      }
    }

    const balances = Object.entries(policyQuotas).map(([type, total]) => ({
      type,
      total,
      used: used[type] || 0,
      remaining: Math.max(0, total - (used[type] || 0)),
    }));

    return NextResponse.json({ requests, balances });
  } catch (error) {
    console.error("Employee leaves GET error:", error);
    return NextResponse.json({ error: "Failed to load leaves." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const leaveType = str(body.leaveType);
    const rawStartDate = str(body.startDate);
    const rawEndDate = str(body.endDate);
    const reason = str(body.reason);

    if (!leaveType || !(leaveType in DEFAULT_LEAVE_POLICIES)) {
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
        { error: "Reason must be at least 5 characters." },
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
        message: `${leaveType} request (${days} ${days === 1 ? "day" : "days"}) submitted for HR approval.`,
        leave: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee leaves POST error:", error);
    return NextResponse.json({ error: "Failed to submit leave request." }, { status: 500 });
  }
}
