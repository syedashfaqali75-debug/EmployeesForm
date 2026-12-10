import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { badRequest, hasErrors, str } from "@/lib/apiHelpers";

const ATTENDANCE_STATUSES = ["On Time", "Late", "Present", "Absent", "Half Day", "Regularized"];

async function attendanceWithEmployee(records) {
  const emails = [...new Set(records.map((r) => r.email.toLowerCase()))];
  const employees = await prisma.employee.findMany({ where: { email: { in: emails } } });
  const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  return records.map((r) => {
    const emp = byEmail.get(r.email.toLowerCase());
    return { ...r, employeeName: emp?.name || r.email, employeeId: emp?.employeeId || "—" };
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

    const records = await prisma.attendanceRecord.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 300,
    });
    return NextResponse.json({ records: await attendanceWithEmployee(records) });
  } catch (error) {
    console.error("Admin attendance GET error:", error);
    return NextResponse.json({ error: "Failed to load attendance." }, { status: 500 });
  }
}

// POST /api/admin/attendance  -> admin marks attendance manually for an employee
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
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(date).getTime()) ? "" : "Date must be YYYY-MM-DD.",
      status: ATTENDANCE_STATUSES.includes(status) ? "" : "Invalid attendance status.",
    };
    if (hasErrors(errors)) return badRequest(errors);

    const employee = await prisma.employee.findUnique({ where: { employeeId } });
    if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });

    const email = employee.email.toLowerCase();
    if (await prisma.attendanceRecord.findFirst({ where: { email, date } })) {
      return NextResponse.json({ error: "Attendance for this employee and date already exists." }, { status: 409 });
    }

    const record = await prisma.attendanceRecord.create({
      data: { email, date, status, punchIn, punchOut: punchOut || null, location: "Marked by admin" },
    });
    return NextResponse.json({ success: true, message: "Attendance recorded.", record }, { status: 201 });
  } catch (error) {
    console.error("Admin attendance POST error:", error);
    return NextResponse.json({ error: "Failed to record attendance." }, { status: 500 });
  }
}
