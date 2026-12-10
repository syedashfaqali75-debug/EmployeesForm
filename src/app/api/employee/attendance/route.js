import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const records = await prisma.attendanceRecord.findMany({
      where: { email },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 60,
    });

    const today = new Date().toISOString().slice(0, 10);
    const todayRecord = records.find((r) => r.date === today) || null;

    return NextResponse.json({ records, todayRecord });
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

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const existing = await prisma.attendanceRecord.findFirst({
      where: { email, date: today },
      orderBy: { createdAt: "desc" },
    });

    if (action === "punch_in") {
      if (existing) {
        return NextResponse.json(
          { error: "Attendance for today is already recorded." },
          { status: 409 }
        );
      }
      const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 45);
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
        { success: true, message: `Punched in at ${timeStr}.`, record },
        { status: 201 }
      );
    }

    if (action === "punch_out") {
      if (!existing) {
        return NextResponse.json({ error: "Punch in first before punching out." }, { status: 400 });
      }
      if (existing.punchOut) {
        return NextResponse.json({ error: "Already punched out for today." }, { status: 409 });
      }
      const updated = await prisma.attendanceRecord.update({
        where: { id: existing.id },
        data: { punchOut: timeStr },
      });
      return NextResponse.json({
        success: true,
        message: `Punched out at ${timeStr}.`,
        record: updated,
      });
    }

    return NextResponse.json({ error: "Action must be punch_in or punch_out." }, { status: 400 });
  } catch (error) {
    console.error("Employee attendance POST error:", error);
    return NextResponse.json({ error: "Failed to record attendance." }, { status: 500 });
  }
}
