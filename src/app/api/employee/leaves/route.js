import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";

const BASE_BALANCES = {
  "Casual Leave": 12,
  "Sick Leave": 8,
  "Earned Leave": 15,
  "Comp-off": 2,
  WFH: 10,
};

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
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
    const startDate = str(body.startDate);
    const endDate = str(body.endDate);
    const reason = str(body.reason);

    if (!leaveType || !(leaveType in BASE_BALANCES)) {
      return NextResponse.json({ error: "Please select a valid leave type." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      return NextResponse.json(
        { error: "Start date and end date are required (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      return NextResponse.json(
        { error: "End date cannot be earlier than start date." },
        { status: 400 }
      );
    }
    if (!reason || reason.length < 5) {
      return NextResponse.json(
        { error: "Reason must be at least 5 characters." },
        { status: 400 }
      );
    }

    const days = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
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
        message: `${leaveType} request (${days} ${days === 1 ? "day" : "days"}) submitted.`,
        leave: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee leaves POST error:", error);
    return NextResponse.json({ error: "Failed to submit leave request." }, { status: 500 });
  }
}
