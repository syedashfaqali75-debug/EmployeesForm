import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const tickets = await prisma.helpdeskTicket.findMany({
      where: {
        OR: [{ email }, { email: "global@employeesform.in" }],
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ tickets });
  } catch (error) {
    console.error("Helpdesk GET error:", error);
    return NextResponse.json({ error: "Failed to load tickets." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = await request.json();

    const department = ["HR", "IT", "Finance"].includes(body?.department)
      ? body.department
      : "HR";
    const priority = ["Low", "Medium", "High"].includes(body?.priority)
      ? body.priority
      : "Medium";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : "";

    if (!subject || subject.length < 4) {
      return NextResponse.json(
        { error: "Subject must be at least 4 characters." },
        { status: 400 }
      );
    }
    if (!description || description.length < 8) {
      return NextResponse.json(
        { error: "Description must be at least 8 characters." },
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
      { success: true, message: `${department} ticket created.`, ticket },
      { status: 201 }
    );
  } catch (error) {
    console.error("Helpdesk POST error:", error);
    return NextResponse.json({ error: "Failed to create ticket." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const body = await request.json();
    const ticketId = typeof body?.ticketId === "string" ? body.ticketId : "";
    const status = ["Open", "In Progress", "Resolved"].includes(body?.status)
      ? body.status
      : "Resolved";

    const updated = await prisma.helpdeskTicket.update({
      where: { id: ticketId },
      data: { status },
    });

    return NextResponse.json({
      success: true,
      message: `Ticket marked as ${status}.`,
      ticket: updated,
    });
  } catch (error) {
    console.error("Helpdesk PATCH error:", error);
    return NextResponse.json({ error: "Failed to update ticket." }, { status: 500 });
  }
}
