import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const goals = await prisma.performanceGoal.findMany({
      where: {
        OR: [{ email }, { email: "global@employeesform.in" }],
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ goals });
  } catch (error) {
    console.error("Performance GET error:", error);
    return NextResponse.json({ error: "Failed to load performance goals." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email } = auth.payload;
    const body = await request.json();

    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const type = body?.type === "KPI" ? "KPI" : "OKR";
    const quarter = typeof body?.quarter === "string" ? body.quarter.trim() : "Q4 2026";
    const progress = Math.min(100, Math.max(0, Number(body?.progress) || 0));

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
      { success: true, message: `${type} added.`, goal },
      { status: 201 }
    );
  } catch (error) {
    console.error("Performance POST error:", error);
    return NextResponse.json({ error: "Failed to create goal." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { name } = auth.payload;
    const body = await request.json();
    const goalId = typeof body?.goalId === "string" ? body.goalId : "";

    const goal = await prisma.performanceGoal.findUnique({ where: { id: goalId } });
    if (!goal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    const nextProgress =
      typeof body?.progress === "number"
        ? Math.min(100, Math.max(0, body.progress))
        : goal.progress;

    const existingFeedback = Array.isArray(goal.feedback) ? goal.feedback : [];
    const newNote = typeof body?.feedbackNote === "string" ? body.feedbackNote.trim() : "";
    const feedbackType = typeof body?.feedbackType === "string" ? body.feedbackType : "Continuous Feedback";

    const updatedFeedback = newNote
      ? [
          {
            reviewer: name || "Team Member",
            type: feedbackType,
            note: newNote,
          },
          ...existingFeedback,
        ]
      : existingFeedback;

    const updated = await prisma.performanceGoal.update({
      where: { id: goal.id },
      data: {
        progress: nextProgress,
        status: nextProgress >= 100 ? "Completed" : nextProgress >= 70 ? "On Track" : "In Progress",
        feedback: updatedFeedback,
      },
    });

    return NextResponse.json({
      success: true,
      message: newNote ? "Feedback added." : "Progress updated.",
      goal: updated,
    });
  } catch (error) {
    console.error("Performance PATCH error:", error);
    return NextResponse.json({ error: "Failed to update goal." }, { status: 500 });
  }
}
