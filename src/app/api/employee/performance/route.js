import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";
import { DEFAULT_ORG_TIMEZONE, getTodayDateString } from "@/lib/validators";

const DEFAULT_GOALS = [
  {
    title: "Deliver assigned sprint tasks on schedule with high code quality",
    type: "OKR",
    quarter: "Q4 2026",
    progress: 70,
    status: "On Track",
  },
  {
    title: "Maintain 95%+ on-time project milestone completion",
    type: "KPI",
    quarter: "Q4 2026",
    progress: 80,
    status: "On Track",
  },
];

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const [ownGoals, globalGoals] = await Promise.all([
      prisma.performanceGoal.findMany({
        where: { email },
        orderBy: { createdAt: "desc" },
      }),
      prisma.performanceGoal.findMany({
        where: { email: "global@employeesform.in" },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    let personal = ownGoals;
    if (personal.length === 0 && globalGoals.length === 0) {
      await prisma.performanceGoal.createMany({
        data: DEFAULT_GOALS.map((g) => ({
          ...g,
          email,
          feedback: [],
        })),
      });
      personal = await prisma.performanceGoal.findMany({
        where: { email },
        orderBy: { createdAt: "desc" },
      });
    }

    // Deduplicate company-wide KPIs once an employee has created their personal self-appraisal copy
    const personalTitles = new Set(personal.map((g) => `${g.type}:${g.title}:${g.quarter}`));
    const remainingGlobal = globalGoals.filter(
      (g) => !personalTitles.has(`${g.type}:${g.title}:${g.quarter}`)
    );

    return NextResponse.json({ goals: [...personal, ...remainingGlobal] });
  } catch (error) {
    console.error("Employee performance GET error:", error);
    return NextResponse.json({ error: "Failed to load performance goals." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};

    const title = str(body.title);
    const type = body.type === "KPI" ? "KPI" : "OKR";
    const quarter = str(body.quarter) || "Q4 2026";
    const progress = Math.min(100, Math.max(0, Number(body.progress) || 0));

    if (!title || title.length < 4) {
      return NextResponse.json(
        { error: "Goal title must be at least 4 characters." },
        { status: 400 }
      );
    }

    const goal = await prisma.performanceGoal.create({
      data: {
        email,
        title,
        type,
        quarter,
        progress,
        status: progress >= 100 ? "Completed" : progress >= 70 ? "On Track" : "In Progress",
        feedback: [],
      },
    });

    return NextResponse.json(
      { success: true, message: `${type} goal created.`, goal },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee performance POST error:", error);
    return NextResponse.json({ error: "Failed to create goal." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const goalId = str(body.goalId);
    if (!isValidObjectId(goalId)) {
      return NextResponse.json({ error: "Valid goal selection is required." }, { status: 400 });
    }

    const goal = await prisma.performanceGoal.findUnique({ where: { id: goalId } });
    if (!goal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    const goalEmail = goal.email.toLowerCase();
    if (goalEmail !== email && goalEmail !== "global@employeesform.in") {
      return NextResponse.json(
        { error: "Forbidden. You can only submit self-appraisals for your own goals." },
        { status: 403 }
      );
    }

    const nextProgress =
      typeof body.progress === "number" && Number.isFinite(body.progress)
        ? Math.min(100, Math.max(0, Math.round(body.progress)))
        : goal.progress;

    const existingFeedback = Array.isArray(goal.feedback) ? goal.feedback : [];
    const selfAppraisal = str(body.selfAppraisal || body.feedbackNote);
    const rating = str(body.rating);

    if ("selfAppraisal" in body && selfAppraisal.length < 5) {
      return NextResponse.json(
        { error: "Self-appraisal comment must be at least 5 characters." },
        { status: 400 }
      );
    }

    const updatedFeedback = selfAppraisal
      ? [
          {
            reviewer: guard.user.fullName || "Self",
            type: rating ? `Self-Appraisal (${rating}/5)` : "Self-Appraisal",
            note: selfAppraisal,
            submittedAt: getTodayDateString(DEFAULT_ORG_TIMEZONE),
          },
          ...existingFeedback,
        ]
      : existingFeedback;

    const nextStatus =
      nextProgress >= 100 ? "Completed" : nextProgress >= 70 ? "On Track" : "In Progress";

    // If this was a company-wide KPI template, create an isolated employee copy so we
    // never overwrite other employees' progress on the shared template.
    let updated;
    if (goalEmail === "global@employeesform.in") {
      updated = await prisma.performanceGoal.create({
        data: {
          email,
          title: goal.title,
          type: goal.type,
          quarter: goal.quarter,
          progress: nextProgress,
          status: nextStatus,
          feedback: updatedFeedback,
        },
      });
    } else {
      updated = await prisma.performanceGoal.update({
        where: { id: goal.id },
        data: {
          progress: nextProgress,
          status: nextStatus,
          feedback: updatedFeedback,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: selfAppraisal ? "Self-appraisal submitted." : "Goal progress updated.",
      goal: updated,
    });
  } catch (error) {
    console.error("Employee performance PATCH error:", error);
    return NextResponse.json({ error: "Failed to submit self-appraisal." }, { status: 500 });
  }
}
