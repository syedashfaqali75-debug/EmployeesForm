import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";

const STATUSES = ["On Time", "Late", "Present", "Absent", "Half Day", "Regularized"];

async function loadRecord(id) {
  if (!isValidObjectId(id)) return null;
  return prisma.attendanceRecord.findUnique({ where: { id } });
}

const notFound = () => NextResponse.json({ error: "Attendance record not found." }, { status: 404 });

export async function PATCH(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const record = await loadRecord(id);
    if (!record) return notFound();

    const body = (await request.json().catch(() => null)) || {};
    const data = {};
    if ("status" in body) {
      const status = str(body.status);
      if (!STATUSES.includes(status)) {
        return NextResponse.json({ error: "Invalid attendance status." }, { status: 400 });
      }
      data.status = status;
    }
    if ("punchIn" in body) data.punchIn = str(body.punchIn) || record.punchIn;
    if ("punchOut" in body) data.punchOut = str(body.punchOut) || null;
    if ("note" in body) data.regularizationNote = str(body.note).slice(0, 200) || null;

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }

    const updated = await prisma.attendanceRecord.update({ where: { id: record.id }, data });
    return NextResponse.json({ success: true, message: "Attendance updated.", record: updated });
  } catch (error) {
    console.error("Admin attendance PATCH error:", error);
    return NextResponse.json({ error: "Failed to update attendance." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const record = await loadRecord(id);
    if (!record) return notFound();

    await prisma.attendanceRecord.delete({ where: { id: record.id } });
    return NextResponse.json({ success: true, message: "Attendance record deleted." });
  } catch (error) {
    console.error("Admin attendance DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete attendance record." }, { status: 500 });
  }
}
