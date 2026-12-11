import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";
import { getHrConfig, setHrConfig } from "@/lib/hrConfig";

const VALID_STATUSES = ["Open", "Assigned", "In Progress", "Resolved"];

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const status = str(new URL(request.url).searchParams.get("status"));
    const where = VALID_STATUSES.includes(status) ? { status } : {};

    const [tickets, assigneesMap, employees] = await Promise.all([
      prisma.helpdeskTicket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      getHrConfig("ticket_assignees", {}),
      prisma.employee.findMany({
        select: { employeeId: true, name: true, email: true, department: true },
      }),
    ]);

    const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
    const enriched = tickets.map((t) => {
      const emp = byEmail.get(t.email.toLowerCase());
      return {
        ...t,
        employeeName: emp?.name || t.email,
        employeeId: emp?.employeeId || "—",
        assignedTo: assigneesMap?.[t.id] || "Unassigned",
      };
    });

    return NextResponse.json({ tickets: enriched });
  } catch (error) {
    console.error("Admin service-desk GET error:", error);
    return NextResponse.json({ error: "Failed to load service desk tickets." }, { status: 500 });
  }
}

// PATCH /api/admin/service-desk -> Assign Ticket & Resolve Issues
export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const ticketId = str(body.ticketId);
    if (!isValidObjectId(ticketId)) {
      return NextResponse.json({ error: "Valid ticket ID is required." }, { status: 400 });
    }

    const ticket = await prisma.helpdeskTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    }

    const assignedTo = "assignedTo" in body ? str(body.assignedTo) : undefined;
    let nextStatus = "status" in body ? str(body.status) : ticket.status;
    if (assignedTo && nextStatus === "Open") {
      nextStatus = "Assigned";
    }
    if (!VALID_STATUSES.includes(nextStatus)) {
      return NextResponse.json({ error: "Invalid ticket status." }, { status: 400 });
    }

    const updated = await prisma.helpdeskTicket.update({
      where: { id: ticketId },
      data: { status: nextStatus },
    });

    if (assignedTo !== undefined) {
      const current = await getHrConfig("ticket_assignees", {});
      const nextMap = { ...(current || {}), [ticketId]: assignedTo || "Unassigned" };
      await setHrConfig("ticket_assignees", nextMap);
    }

    return NextResponse.json({
      success: true,
      message:
        nextStatus === "Resolved"
          ? "Ticket resolved."
          : assignedTo
          ? `Ticket assigned to ${assignedTo}.`
          : `Ticket marked as ${nextStatus}.`,
      ticket: updated,
    });
  } catch (error) {
    console.error("Admin service-desk PATCH error:", error);
    return NextResponse.json({ error: "Failed to update ticket." }, { status: 500 });
  }
}
