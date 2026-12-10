import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";

// PATCH /api/admin/leaves/:id  { status: "Approved" | "Rejected" | "Pending", adminNote? }
export async function PATCH(request, { params }) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
    }
    const leave = await prisma.leaveRequest.findUnique({ where: { id } });
    if (!leave) return NextResponse.json({ error: "Leave request not found." }, { status: 404 });

    const body = (await request.json().catch(() => null)) || {};
    const status = str(body.status);
    const adminNote = str(body.adminNote);

    if (!["Approved", "Rejected", "Pending"].includes(status)) {
      return NextResponse.json({ error: "Status must be Approved, Rejected or Pending." }, { status: 400 });
    }
    if (adminNote.length > 200) {
      return NextResponse.json({ error: "Note must be 200 characters or less." }, { status: 400 });
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: leave.id },
      data: { status, adminNote: adminNote || null, reviewedBy: guard.user.fullName },
    });

    return NextResponse.json({ success: true, message: `Leave ${status.toLowerCase()}.`, leave: updated });
  } catch (error) {
    console.error("Admin leave PATCH error:", error);
    return NextResponse.json({ error: "Failed to update leave request." }, { status: 500 });
  }
}
