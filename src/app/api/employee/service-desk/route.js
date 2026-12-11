import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { getHrConfig } from "@/lib/hrConfig";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const [tickets, assigneesMap] = await Promise.all([
      prisma.helpdeskTicket.findMany({
        where: { email },
        orderBy: { createdAt: "desc" },
      }),
      getHrConfig("ticket_assignees", {}),
    ]);

    const enriched = tickets.map((t) => ({
      ...t,
      assignedTo: assigneesMap?.[t.id] || "Pending Assignment",
    }));

    return NextResponse.json({ tickets: enriched });
  } catch (error) {
    console.error("Employee service-desk GET error:", error);
    return NextResponse.json({ error: "Failed to load tickets." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};

    const department = ["HR", "IT", "Finance", "Facilities"].includes(body.department)
      ? body.department
      : "IT";
    const priority = ["Low", "Medium", "High"].includes(body.priority)
      ? body.priority
      : "Medium";
    const subject = str(body.subject);
    const description = str(body.description);

    if (!subject || subject.length < 4) {
      return NextResponse.json(
        { error: "Ticket subject must be at least 4 characters." },
        { status: 400 }
      );
    }
    if (!description || description.length < 8) {
      return NextResponse.json(
        { error: "Complaint / issue description must be at least 8 characters." },
        { status: 400 }
      );
    }

    const ticket = await prisma.helpdeskTicket.create({
      data: {
        email,
        department,
        subject,
        description,
        priority,
        status: "Open",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `${department} ticket raised successfully.`,
        ticket: { ...ticket, assignedTo: "Pending Assignment" },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee service-desk POST error:", error);
    return NextResponse.json({ error: "Failed to raise ticket." }, { status: 500 });
  }
}
