import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { isValidObjectId, str } from "@/lib/apiHelpers";
import { getHrConfig, setHrConfig } from "@/lib/hrConfig";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const [courses, employees, assignments] = await Promise.all([
      prisma.learningCourse.findMany({
        orderBy: [{ isMandatory: "desc" }, { createdAt: "desc" }],
      }),
      prisma.employee.findMany({
        orderBy: { employeeId: "asc" },
        select: { id: true, employeeId: true, name: true, department: true },
      }),
      getHrConfig("training_assignments", []),
    ]);

    return NextResponse.json({
      courses,
      employees,
      assignments: Array.isArray(assignments) ? assignments : [],
    });
  } catch (error) {
    console.error("Admin learning GET error:", error);
    return NextResponse.json({ error: "Failed to load learning courses." }, { status: 500 });
  }
}

// POST /api/admin/learning -> Create Course
export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const title = str(body.title);
    const category = str(body.category) || "Technical";
    const duration = str(body.duration) || "2h 00m";
    const isMandatory = Boolean(body.isMandatory);

    if (!title || title.length < 3) {
      return NextResponse.json(
        { error: "Course title must be at least 3 characters." },
        { status: 400 }
      );
    }

    const exists = await prisma.learningCourse.findUnique({ where: { title } });
    if (exists) {
      return NextResponse.json(
        { error: "A course with this title already exists." },
        { status: 409 }
      );
    }

    const course = await prisma.learningCourse.create({
      data: {
        title,
        category,
        duration,
        isMandatory,
        progress: 0,
        status: "Not Started",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Course "${title}" created.`,
        course,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin learning POST error:", error);
    return NextResponse.json({ error: "Failed to create course." }, { status: 500 });
  }
}

// PUT /api/admin/learning -> Assign Training to Employee or Department
export async function PUT(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const courseId = str(body.courseId);
    const assignee = str(body.assignee);
    const dueDate = str(body.dueDate) || "";

    if (!isValidObjectId(courseId) || !assignee) {
      return NextResponse.json(
        { error: "Please select a course and an employee/team to assign." },
        { status: 400 }
      );
    }

    const course = await prisma.learningCourse.findUnique({ where: { id: courseId } });
    if (!course) {
      return NextResponse.json({ error: "Course not found." }, { status: 404 });
    }

    const current = await getHrConfig("training_assignments", []);
    const list = Array.isArray(current) ? current : [];
    const assignment = {
      id: `TRN-${Date.now().toString().slice(-6)}`,
      courseId: course.id,
      courseTitle: course.title,
      assignee,
      dueDate: dueDate || "No due date",
      assignedAt: new Date().toISOString().slice(0, 10),
    };

    await setHrConfig("training_assignments", [assignment, ...list].slice(0, 100));

    return NextResponse.json({
      success: true,
      message: `Assigned "${course.title}" to ${assignee}.`,
      assignment,
    });
  } catch (error) {
    console.error("Admin learning PUT error:", error);
    return NextResponse.json({ error: "Failed to assign training." }, { status: 500 });
  }
}

// DELETE /api/admin/learning?id=<courseId> -> Remove course
export async function DELETE(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const id = str(new URL(request.url).searchParams.get("id"));
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Valid course ID is required." }, { status: 400 });
    }

    await prisma.learningCourse.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Course removed." });
  } catch (error) {
    console.error("Admin learning DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete course." }, { status: 500 });
  }
}
