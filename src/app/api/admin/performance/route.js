import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const [goals, employees] = await Promise.all([
      prisma.performanceGoal.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
      prisma.employee.findMany({
        orderBy: { employeeId: "asc" },
        select: { id: true, employeeId: true, name: true, email: true, department: true },
      }),
    ]);

    const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
    const enriched = goals.map((g) => {
      const emp = byEmail.get(g.email.toLowerCase());
      return {
        ...g,
        employeeName:
          g.email === "global@employeesform.in"
            ? "All Employees"
            : emp?.name || g.email,
        employeeId: g.email === "global@employeesform.in" ? "ALL" : emp?.employeeId || "—",
      };
    });

    return NextResponse.json({ goals: enriched, employees });
  } catch (error) {
    console.error("Admin performance GET error:", error);
    return NextResponse.json({ error: "Failed to load performance KPIs." }, { status: 500 });
  }
}

// POST /api/admin/performance -> Set KPIs / OKRs for an employee or all employees
export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const email = str(body.email).toLowerCase() || "global@employeesform.in";
    const title = str(body.title);
    const type = body.type === "OKR" ? "OKR" : "KPI";
    const quarter = str(body.quarter) || "Q4 2026";

    if (!title || title.length < 4) {
      return NextResponse.json(
        { error: "KPI / goal title must be at least 4 characters." },
        { status: 400 }
      );
    }

    const goal = await prisma.performanceGoal.create({
      data: {
        email,
        title,
        type,
        quarter,
        progress: 0,
        status: "Assigned",
        feedback: [],
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `${type} set successfully.`,
        goal,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin performance POST error:", error);
    return NextResponse.json({ error: "Failed to set KPI." }, { status: 500 });
  }
}

// PATCH /api/admin/performance -> Review Appraisals (add HR / Admin review & rating)
export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const goalId = str(body.goalId);
    const reviewNote = str(body.reviewNote);
    const rating = str(body.rating) || "4";

    if (!isValidObjectId(goalId)) {
      return NextResponse.json({ error: "Valid KPI / goal selection is required." }, { status: 400 });
    }
    if (!reviewNote || reviewNote.length < 4) {
      return NextResponse.json(
        { error: "Appraisal review note must be at least 4 characters." },
        { status: 400 }
      );
    }

    const goal = await prisma.performanceGoal.findUnique({ where: { id: goalId } });
    if (!goal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    const existingFeedback = Array.isArray(goal.feedback) ? goal.feedback : [];
    const updatedFeedback = [
      {
        reviewer: `${guard.user.fullName || "HR Admin"} (HR)`,
        type: `HR Appraisal Review (${rating}/5)`,
        note: reviewNote,
        submittedAt: new Date().toISOString().slice(0, 10),
      },
      ...existingFeedback,
    ];

    const updated = await prisma.performanceGoal.update({
      where: { id: goal.id },
      data: {
        status: "Reviewed",
        feedback: updatedFeedback,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Appraisal review recorded.",
      goal: updated,
    });
  } catch (error) {
    console.error("Admin performance PATCH error:", error);
    return NextResponse.json({ error: "Failed to review appraisal." }, { status: 500 });
  }
}
