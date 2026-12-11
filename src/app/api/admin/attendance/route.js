import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { badRequest, hasErrors, str } from "@/lib/apiHelpers";
import { DEFAULT_SHIFTS, getHrConfig, setHrConfig } from "@/lib/hrConfig";

const ATTENDANCE_STATUSES = ["On Time", "Late", "Present", "Absent", "Half Day", "Regularized"];

async function attendanceWithEmployee(records, shiftConfig) {
  const emails = [...new Set(records.map((r) => r.email.toLowerCase()))];
  const employees = await prisma.employee.findMany({ where: { email: { in: emails } } });
  const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  const assignments = shiftConfig?.assignments || {};
  return records.map((r) => {
    const emp = byEmail.get(r.email.toLowerCase());
    const empId = emp?.employeeId || "—";
    return {
      ...r,
      employeeName: emp?.name || r.email,
      employeeId: empId,
      shift: assignments[empId] || "General Shift (09:30 - 18:30)",
    };
  });
}

// GET /api/admin/attendance?date=YYYY-MM-DD&status=Late
export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { searchParams } = new URL(request.url);
    const date = str(searchParams.get("date"));
    const status = str(searchParams.get("status"));

    const where = {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) where.date = date;
    if (ATTENDANCE_STATUSES.includes(status)) where.status = status;

    const [records, shiftConfig] = await Promise.all([
      prisma.attendanceRecord.findMany({
        where,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 300,
      }),
      getHrConfig("shifts", DEFAULT_SHIFTS),
    ]);

    return NextResponse.json({
      records: await attendanceWithEmployee(records, shiftConfig),
      shiftConfig: {
        shifts: shiftConfig?.shifts || DEFAULT_SHIFTS.shifts,
        assignments: shiftConfig?.assignments || {},
      },
    });
  } catch (error) {
    console.error("Admin attendance GET error:", error);
    return NextResponse.json({ error: "Failed to load attendance." }, { status: 500 });
  }
}

// POST /api/admin/attendance -> admin marks attendance manually for an employee
export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const employeeId = str(body.employeeId);
    const date = str(body.date);
    const status = str(body.status) || "Present";
    const punchIn = str(body.punchIn) || "—";
    const punchOut = str(body.punchOut);

    const errors = {
      employeeId: employeeId ? "" : "Employee ID is required.",
      date:
        /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(date).getTime())
          ? ""
          : "Date must be YYYY-MM-DD.",
      status: ATTENDANCE_STATUSES.includes(status) ? "" : "Invalid attendance status.",
    };
    if (hasErrors(errors)) return badRequest(errors);

    const employee = await prisma.employee.findUnique({ where: { employeeId } });
    if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });

    const email = employee.email.toLowerCase();
    if (await prisma.attendanceRecord.findFirst({ where: { email, date } })) {
      return NextResponse.json(
        { error: "Attendance for this employee and date already exists." },
        { status: 409 }
      );
    }

    const record = await prisma.attendanceRecord.create({
      data: {
        email,
        date,
        status,
        punchIn,
        punchOut: punchOut || null,
        location: "Marked by admin",
      },
    });
    return NextResponse.json(
      { success: true, message: "Attendance recorded.", record },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin attendance POST error:", error);
    return NextResponse.json({ error: "Failed to record attendance." }, { status: 500 });
  }
}

// PUT /api/admin/attendance -> manage shifts (create shift schedule or assign employee to shift)
export async function PUT(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const current = await getHrConfig("shifts", DEFAULT_SHIFTS);
    const shifts = Array.isArray(current?.shifts) ? [...current.shifts] : [...DEFAULT_SHIFTS.shifts];
    const assignments = { ...(current?.assignments || {}) };

    if (body.action === "add_shift") {
      const name = str(body.name);
      const startTime = str(body.startTime);
      const endTime = str(body.endTime);
      if (!name || name.length < 2 || !startTime || !endTime) {
        return NextResponse.json(
          { error: "Shift name, start time, and end time are required." },
          { status: 400 }
        );
      }
      const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;
      shifts.push({ id, name, startTime, endTime });
      const updated = await setHrConfig("shifts", { shifts, assignments });
      return NextResponse.json({
        success: true,
        message: `Shift "${name}" (${startTime} - ${endTime}) added.`,
        shiftConfig: updated,
      });
    }

    if (body.action === "assign_shift") {
      const employeeId = str(body.employeeId);
      const shiftLabel = str(body.shiftLabel);
      if (!employeeId || !shiftLabel) {
        return NextResponse.json(
          { error: "Employee and shift selection are required." },
          { status: 400 }
        );
      }
      assignments[employeeId] = shiftLabel;
      const updated = await setHrConfig("shifts", { shifts, assignments });
      return NextResponse.json({
        success: true,
        message: `Assigned ${employeeId} to ${shiftLabel}.`,
        shiftConfig: updated,
      });
    }

    return NextResponse.json({ error: "Invalid shift management action." }, { status: 400 });
  } catch (error) {
    console.error("Admin shifts PUT error:", error);
    return NextResponse.json({ error: "Failed to save shift settings." }, { status: 500 });
  }
}
