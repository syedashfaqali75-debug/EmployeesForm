import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const [recognitions, surveys] = await Promise.all([
      prisma.recognition.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.engagementSurvey.findMany({ orderBy: { createdAt: "desc" } }),
    ]);

    return NextResponse.json({ recognitions, surveys });
  } catch (error) {
    console.error("Engagement GET error:", error);
    return NextResponse.json({ error: "Failed to load engagement data." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { name } = auth.payload;
    const body = await request.json();

    const toName = typeof body?.toName === "string" ? body.toName.trim() : "";
    const badge = typeof body?.badge === "string" ? body.badge.trim() : "Star Performer";
    const points = Math.min(500, Math.max(10, Number(body?.points) || 50));
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!toName || !message || message.length < 5) {
      return NextResponse.json(
        { error: "Recipient name and appreciation message (min 5 chars) are required." },
        { status: 400 }
      );
    }

    const recognition = await prisma.recognition.create({
      data: {
        fromName: name || "Team Member",
        toName,
        badge,
        points,
        message,
      },
    });

    return NextResponse.json(
      { success: true, message: `Sent ${badge} badge (+${points} pts) to ${toName}!`, recognition },
      { status: 201 }
    );
  } catch (error) {
    console.error("Engagement POST error:", error);
    return NextResponse.json({ error: "Failed to send recognition." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const body = await request.json();
    const surveyId = typeof body?.surveyId === "string" ? body.surveyId : "";
    const option = typeof body?.option === "string" ? body.option : "";
    const npsScore = typeof body?.npsScore === "number" ? body.npsScore : null;

    const survey = await prisma.engagementSurvey.findUnique({ where: { id: surveyId } });
    if (!survey) {
      return NextResponse.json({ error: "Survey not found." }, { status: 404 });
    }

    const votes = { ...(survey.votes || {}) };
    if (option) {
      votes[option] = (Number(votes[option]) || 0) + 1;
    }

    const npsScores = Array.isArray(survey.npsScores) ? [...survey.npsScores] : [];
    if (npsScore !== null && npsScore >= 0 && npsScore <= 10) {
      npsScores.push(npsScore);
    }

    const updated = await prisma.engagementSurvey.update({
      where: { id: survey.id },
      data: { votes, npsScores },
    });

    return NextResponse.json({
      success: true,
      message: npsScore !== null ? "e-NPS score recorded!" : "Poll vote recorded!",
      survey: updated,
    });
  } catch (error) {
    console.error("Engagement PATCH error:", error);
    return NextResponse.json({ error: "Failed to submit response." }, { status: 500 });
  }
}
