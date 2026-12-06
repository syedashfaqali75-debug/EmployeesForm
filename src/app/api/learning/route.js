import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const courses = await prisma.learningCourse.findMany({
      orderBy: [{ isMandatory: "desc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ courses });
  } catch (error) {
    console.error("Learning GET error:", error);
    return NextResponse.json({ error: "Failed to load courses." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const body = await request.json();
    const courseId = typeof body?.courseId === "string" ? body.courseId : "";
    const progress = Math.min(100, Math.max(0, Number(body?.progress) || 0));

    const course = await prisma.learningCourse.findUnique({ where: { id: courseId } });
    if (!course) {
      return NextResponse.json({ error: "Course not found." }, { status: 404 });
    }

    const status =
      progress >= 100 ? "Completed" : progress > 0 ? "In Progress" : "Not Started";
    const certificateId =
      progress >= 100
        ? course.certificateId || `CERT-${course.category.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`
        : course.certificateId;

    const updated = await prisma.learningCourse.update({
      where: { id: course.id },
      data: { progress, status, certificateId },
    });

    return NextResponse.json({
      success: true,
      message:
        progress >= 100
          ? `Course completed! Certificate ${certificateId} issued.`
          : `Progress updated to ${progress}%.`,
      course: updated,
    });
  } catch (error) {
    console.error("Learning PATCH error:", error);
    return NextResponse.json({ error: "Failed to update course." }, { status: 500 });
  }
}
