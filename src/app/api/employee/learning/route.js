import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";
import { getHrConfig, setHrConfig } from "@/lib/hrConfig";

const DEFAULT_COURSES = [
  {
    title: "Workplace Security & Data Protection",
    category: "Compliance",
    duration: "2h 30m",
    isMandatory: true,
    progress: 0,
    status: "Not Started",
  },
  {
    title: "Full-Stack Web Engineering Fundamentals",
    category: "Technical",
    duration: "6h 00m",
    isMandatory: false,
    progress: 0,
    status: "Not Started",
  },
  {
    title: "Effective Team Communication & Leadership",
    category: "Leadership",
    duration: "3h 15m",
    isMandatory: false,
    progress: 0,
    status: "Not Started",
  },
];

function progressConfigKey(email) {
  return `learning_progress_${String(email || "").toLowerCase()}`;
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    let courses = await prisma.learningCourse.findMany({
      orderBy: [{ isMandatory: "desc" }, { createdAt: "asc" }],
    });

    if (courses.length === 0) {
      for (const c of DEFAULT_COURSES) {
        await prisma.learningCourse.upsert({
          where: { title: c.title },
          update: {},
          create: c,
        });
      }
      courses = await prisma.learningCourse.findMany({
        orderBy: [{ isMandatory: "desc" }, { createdAt: "asc" }],
      });
    }

    const [personalProgress, assignments, empRecord] = await Promise.all([
      getHrConfig(progressConfigKey(email), {}),
      getHrConfig("training_assignments", []),
      prisma.employee.findFirst({
        where: { email },
        select: { employeeId: true, name: true },
      }),
    ]);

    const empId = (empRecord?.employeeId || guard.user.employeeId || "").toLowerCase();
    const empName = (empRecord?.name || guard.user.fullName || "").toLowerCase();
    const assignmentList = Array.isArray(assignments) ? assignments : [];

    const personalized = courses.map((c) => {
      const entry = personalProgress?.[c.id];
      const progress = typeof entry?.progress === "number" ? entry.progress : 0;
      const status =
        progress >= 100
          ? "Completed"
          : progress > 0
          ? "Enrolled / In Progress"
          : "Not Started";
      const certificateId = progress >= 100 ? entry?.certificateId || null : null;

      const matchedAssignment = assignmentList.find((a) => {
        if (a.courseId !== c.id) return false;
        const target = String(a.assignee || "").toLowerCase();
        return (
          target === "all employees" ||
          (empId && target.includes(empId)) ||
          (empName && target.includes(empName))
        );
      });

      return {
        ...c,
        progress,
        status,
        certificateId,
        assignedByHr: Boolean(matchedAssignment),
        dueDate: matchedAssignment?.dueDate || null,
      };
    });

    return NextResponse.json({ courses: personalized });
  } catch (error) {
    console.error("Employee learning GET error:", error);
    return NextResponse.json({ error: "Failed to load courses." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const body = (await request.json().catch(() => null)) || {};
    const courseId = str(body.courseId);
    if (!isValidObjectId(courseId)) {
      return NextResponse.json({ error: "Valid course ID is required." }, { status: 400 });
    }

    const course = await prisma.learningCourse.findUnique({ where: { id: courseId } });
    if (!course) {
      return NextResponse.json({ error: "Course not found." }, { status: 404 });
    }

    const key = progressConfigKey(email);
    const existingMap = (await getHrConfig(key, {})) || {};
    const prevEntry = existingMap[course.id] || { progress: 0, certificateId: null };

    const action = str(body.action);
    const rawProgress =
      action === "enroll"
        ? Math.max(10, prevEntry.progress || 0)
        : Math.min(100, Math.max(0, Number(body.progress) || 0));

    const status =
      rawProgress >= 100
        ? "Completed"
        : rawProgress > 0
        ? "Enrolled / In Progress"
        : "Not Started";
    const certificateId =
      rawProgress >= 100
        ? prevEntry.certificateId ||
          `CERT-${course.category.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`
        : prevEntry.certificateId || null;

    const nextMap = {
      ...existingMap,
      [course.id]: {
        progress: rawProgress,
        status,
        certificateId,
        updatedAt: new Date().toISOString(),
      },
    };
    await setHrConfig(key, nextMap);

    return NextResponse.json({
      success: true,
      message:
        action === "enroll"
          ? `Enrolled in "${course.title}".`
          : rawProgress >= 100
          ? `Course completed! Certificate ${certificateId} earned.`
          : `Course progress updated to ${rawProgress}%.`,
      course: {
        ...course,
        progress: rawProgress,
        status,
        certificateId,
      },
    });
  } catch (error) {
    console.error("Employee learning PATCH error:", error);
    return NextResponse.json({ error: "Failed to update course progress." }, { status: 500 });
  }
}
