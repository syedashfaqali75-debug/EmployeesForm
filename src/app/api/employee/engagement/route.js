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
    const [recognitions, employees, myEmpRecord] = await Promise.all([
      prisma.recognition.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.employee.findMany({
        orderBy: { name: "asc" },
        select: { id: true, employeeId: true, name: true, email: true, department: true },
      }),
      prisma.employee.findFirst({
        where: { email },
        select: { name: true, employeeId: true },
      }),
    ]);

    const myNames = new Set(
      [guard.user.fullName, myEmpRecord?.name]
        .map((n) => String(n || "").trim().toLowerCase())
        .filter(Boolean)
    );

    const receivedPoints = recognitions
      .filter((r) => myNames.has(String(r.toName || "").trim().toLowerCase()))
      .reduce((sum, r) => sum + (Number(r.points) || 0), 0);

    const givenCount = recognitions.filter((r) =>
      myNames.has(String(r.fromName || "").trim().toLowerCase())
    ).length;

    const colleagues = employees.filter((e) => e.email.toLowerCase() !== email);

    return NextResponse.json({
      recognitions,
      colleagues,
      myRewards: {
        employeeName: myEmpRecord?.name || guard.user.fullName,
        receivedPoints,
        givenCount,
      },
    });
  } catch (error) {
    console.error("Employee engagement GET error:", error);
    return NextResponse.json({ error: "Failed to load recognition and rewards." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const toName = str(body.toName);
    const badge = str(body.badge) || "Star Performer";
    const points = Math.min(500, Math.max(10, Number(body.points) || 50));
    const message = str(body.message);

    if (!toName || toName.length < 2) {
      return NextResponse.json({ error: "Recipient employee name is required." }, { status: 400 });
    }

    const myEmpRecord = await prisma.employee.findFirst({
      where: { email },
      select: { name: true },
    });
    const senderName = myEmpRecord?.name || guard.user.fullName || "Colleague";
    const myNames = new Set(
      [guard.user.fullName, myEmpRecord?.name]
        .map((n) => String(n || "").trim().toLowerCase())
        .filter(Boolean)
    );

    if (myNames.has(toName.toLowerCase())) {
      return NextResponse.json(
        { error: "You cannot give recognition points to yourself." },
        { status: 400 }
      );
    }

    if (!message || message.length < 5) {
      return NextResponse.json(
        { error: "Appreciation message must be at least 5 characters." },
        { status: 400 }
      );
    }

    const recognition = await prisma.recognition.create({
      data: {
        fromName: senderName,
        toName,
        badge,
        points,
        message,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Sent "${badge}" (+${points} reward points) to ${toName}!`,
        recognition,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee engagement POST error:", error);
    return NextResponse.json({ error: "Failed to give recognition." }, { status: 500 });
  }
}
