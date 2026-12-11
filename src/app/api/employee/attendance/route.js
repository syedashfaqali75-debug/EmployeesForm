import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { DEFAULT_SHIFTS, getHrConfig } from "@/lib/hrConfig";
import { DEFAULT_ORG_TIMEZONE, getTodayDateString } from "@/lib/validators";

function resolveTz(request, body) {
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

function getLocalTime24(now, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    const formatted = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    return { hour, minute, formatted };
  } catch {
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      hour,
      minute,
      formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    };
  }
}

function parseShiftStartMinutes(shiftLabel) {
  const match = /(\d{1,2}):(\d{2})/.exec(String(shiftLabel || ""));
  if (!match) return 9 * 60 + 30; // Default 09:30
  return Number(match[1]) * 60 + Number(match[2]);
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const timeZone = resolveTz(request, null);
    const email = guard.user.email.toLowerCase();

    const [records, empRecord, shiftConfig] = await Promise.all([
      prisma.attendanceRecord.findMany({
        where: { email },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 60,
      }),
      prisma.employee.findFirst({
        where: { email },
        select: { employeeId: true },
      }),
      getHrConfig("shifts", DEFAULT_SHIFTS),
    ]);

    const today = getTodayDateString(timeZone);
    const todayRecord = records.find((r) => r.date === today) || null;
    const empId = empRecord?.employeeId || guard.user.employeeId || "";
    const assignedShift =
      (empId && shiftConfig?.assignments?.[empId]) || "General Shift (09:30 - 18:30)";

    return NextResponse.json({ records, todayRecord, assignedShift, today });
  } catch (error) {
    console.error("Employee attendance GET error:", error);
    return NextResponse.json({ error: "Failed to load attendance." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const action = str(body.action);
    const location = str(body.location) || "Employee Portal";
    const timeZone = resolveTz(request, body);

    const now = new Date();
    const today = getTodayDateString(timeZone, now);
    const { hour, minute, formatted: timeStr } = getLocalTime24(now, timeZone);

    const [existing, empRecord, shiftConfig] = await Promise.all([
      prisma.attendanceRecord.findFirst({
        where: { email, date: today },
        orderBy: { createdAt: "desc" },
      }),
      prisma.employee.findFirst({
        where: { email },
        select: { employeeId: true },
      }),
      getHrConfig("shifts", DEFAULT_SHIFTS),
    ]);

    const empId = empRecord?.employeeId || guard.user.employeeId || "";
    const assignedShift =
      (empId && shiftConfig?.assignments?.[empId]) || "General Shift (09:30 - 18:30)";

    if (action === "punch_in") {
      if (existing) {
        return NextResponse.json(
          { error: "Attendance for today is already recorded." },
          { status: 409 }
        );
      }
      // Allow a 15-minute grace window from the employee's assigned shift start time
      const shiftStartMins = parseShiftStartMinutes(assignedShift);
      const currentMins = hour * 60 + minute;
      const isLate = currentMins > shiftStartMins + 15;

      const record = await prisma.attendanceRecord.create({
        data: {
          email,
          date: today,
          punchIn: timeStr,
          location,
          status: isLate ? "Late" : "On Time",
        },
      });
      return NextResponse.json(
        { success: true, message: `Checked in at ${timeStr}.`, record },
        { status: 201 }
      );
    }

    if (action === "punch_out") {
      if (!existing) {
        return NextResponse.json({ error: "Check in first before checking out." }, { status: 400 });
      }
      if (existing.punchOut) {
        return NextResponse.json({ error: "Already checked out for today." }, { status: 409 });
      }
      const updated = await prisma.attendanceRecord.update({
        where: { id: existing.id },
        data: { punchOut: timeStr },
      });
      return NextResponse.json({
        success: true,
        message: `Checked out at ${timeStr}.`,
        record: updated,
      });
    }

    return NextResponse.json({ error: "Action must be punch_in or punch_out." }, { status: 400 });
  } catch (error) {
    console.error("Employee attendance POST error:", error);
    return NextResponse.json({ error: "Failed to record attendance." }, { status: 500 });
  }
}
