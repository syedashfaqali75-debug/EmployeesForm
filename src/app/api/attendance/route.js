import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const records = await prisma.attendanceRecord.findMany({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    const today = new Date().toISOString().slice(0, 10);
    const todayRecord = records.find((r) => r.date === today) || null;

    return NextResponse.json({
      records,
      todayRecord,
      shift: {
        name: "General Shift",
        startTime: "09:30 AM",
        endTime: "06:30 PM",
        graceMinutes: 15,
      },
    });
  } catch (error) {
    console.error("Attendance GET error:", error);
    return NextResponse.json({ error: "Failed to load attendance records." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = await request.json();
    const action = body?.action; // "punch_in" | "punch_out"
    const location = typeof body?.location === "string" ? body.location.trim() : "Office / Remote";
    const selfieCaptured = Boolean(body?.selfieCaptured);

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const existingToday = await prisma.attendanceRecord.findFirst({
      where: { email, date: today },
      orderBy: { createdAt: "desc" },
    });

    if (action === "punch_in") {
      if (existingToday && !existingToday.punchOut) {
        return NextResponse.json(
          { error: "You are already punched in for today." },
          { status: 400 }
        );
      }

      const hour = now.getHours();
      const minute = now.getMinutes();
      const isLate = hour > 9 || (hour === 9 && minute > 45);

      const record = await prisma.attendanceRecord.create({
        data: {
          email,
          date: today,
          punchIn: timeStr,
          location,
          selfieCaptured,
          status: isLate ? "Late" : "On Time",
        },
      });

      return NextResponse.json(
        {
          success: true,
          message: `Punched in at ${timeStr} (${record.status}).`,
          record,
        },
        { status: 201 }
      );
    }

    if (action === "punch_out") {
      if (!existingToday) {
        return NextResponse.json(
          { error: "No punch-in record found for today. Punch in first." },
          { status: 400 }
        );
      }
      if (existingToday.punchOut) {
        return NextResponse.json(
          { error: "You have already punched out for today." },
          { status: 400 }
        );
      }

      const overtimeMinutes = now.getHours() >= 19 ? (now.getHours() - 18) * 60 + now.getMinutes() : 0;

      const updated = await prisma.attendanceRecord.update({
        where: { id: existingToday.id },
        data: {
          punchOut: timeStr,
          overtimeMinutes,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Punched out at ${timeStr}.`,
        record: updated,
      });
    }

    return NextResponse.json({ error: "Invalid attendance action." }, { status: 400 });
  } catch (error) {
    console.error("Attendance POST error:", error);
    return NextResponse.json({ error: "Failed to record attendance." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = await request.json();
    const recordId = typeof body?.recordId === "string" ? body.recordId : "";
    const note = typeof body?.note === "string" ? body.note.trim() : "";

    if (!recordId || !note || note.length < 5) {
      return NextResponse.json(
        { error: "Record ID and regularization reason (min 5 chars) are required." },
        { status: 400 }
      );
    }

    const record = await prisma.attendanceRecord.findFirst({
      where: { id: recordId, email },
    });

    if (!record) {
      return NextResponse.json({ error: "Attendance record not found." }, { status: 404 });
    }

    const updated = await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        status: "Regularized",
        regularizationNote: note,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Regularization request submitted.",
      record: updated,
    });
  } catch (error) {
    console.error("Attendance PATCH error:", error);
    return NextResponse.json({ error: "Failed to submit regularization." }, { status: 500 });
  }
}
