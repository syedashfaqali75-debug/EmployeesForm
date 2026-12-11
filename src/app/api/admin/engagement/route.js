import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const [recognitions, employees] = await Promise.all([
      prisma.recognition.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      prisma.employee.findMany({
        orderBy: { employeeId: "asc" },
        select: { id: true, employeeId: true, name: true, department: true },
      }),
    ]);

    return NextResponse.json({ recognitions, employees });
  } catch (error) {
    console.error("Admin engagement GET error:", error);
    return NextResponse.json({ error: "Failed to load rewards & recognitions." }, { status: 500 });
  }
}

// POST /api/admin/engagement -> Create Rewards / Official HR Recognition
export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const toName = str(body.toName);
    const badge = str(body.badge) || "Employee of the Month";
    const points = Math.min(2000, Math.max(10, Number(body.points) || 100));
    const message = str(body.message);

    if (!toName || toName.length < 2) {
      return NextResponse.json({ error: "Recipient employee name is required." }, { status: 400 });
    }
    if (!message || message.length < 5) {
      return NextResponse.json(
        { error: "Reward citation message must be at least 5 characters." },
        { status: 400 }
      );
    }

    const recognition = await prisma.recognition.create({
      data: {
        fromName: `${guard.user.fullName || "HR Admin"} (HR)`,
        toName,
        badge,
        points,
        message,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Reward "${badge}" (+${points} pts) granted to ${toName}.`,
        recognition,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin engagement POST error:", error);
    return NextResponse.json({ error: "Failed to create reward." }, { status: 500 });
  }
}

// DELETE /api/admin/engagement?id=<recognitionId> -> Manage / Moderate Recognition
export async function DELETE(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const id = str(new URL(request.url).searchParams.get("id"));
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Valid recognition ID is required." }, { status: 400 });
    }

    const existing = await prisma.recognition.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Recognition not found." }, { status: 404 });
    }

    await prisma.recognition.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Recognition entry removed." });
  } catch (error) {
    console.error("Admin engagement DELETE error:", error);
    return NextResponse.json({ error: "Failed to remove recognition." }, { status: 500 });
  }
}
