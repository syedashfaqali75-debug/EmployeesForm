import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str, toCsv } from "@/lib/apiHelpers";

const REPORTS = {
  employees: {
    title: "Employee Directory Report",
    columns: [
      { key: "employeeId", label: "Employee ID" },
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
      { key: "gender", label: "Gender" },
      { key: "department", label: "Department" },
      { key: "jobTitle", label: "Job Title" },
      { key: "address", label: "Address" },
    ],
  },
  departments: {
    title: "Department Headcount Report",
    columns: [
      { key: "name", label: "Department" },
      { key: "employeeCount", label: "Employees" },
      { key: "description", label: "Description" },
    ],
  },
  attendance: {
    title: "Attendance Report",
    columns: [
      { key: "date", label: "Date" },
      { key: "employeeId", label: "Employee ID" },
      { key: "name", label: "Name" },
      { key: "status", label: "Status" },
      { key: "punchIn", label: "Punch In" },
      { key: "punchOut", label: "Punch Out" },
      { key: "overtimeMinutes", label: "Overtime (min)" },
    ],
  },
  leaves: {
    title: "Leave Requests Report",
    columns: [
      { key: "employeeId", label: "Employee ID" },
      { key: "name", label: "Name" },
      { key: "leaveType", label: "Leave Type" },
      { key: "startDate", label: "From" },
      { key: "endDate", label: "To" },
      { key: "days", label: "Days" },
      { key: "status", label: "Status" },
      { key: "reason", label: "Reason" },
    ],
  },
};

async function buildRows(type) {
  if (type === "employees") {
    const list = await prisma.employee.findMany({ orderBy: { employeeId: "asc" } });
    return list.map((e) => ({ ...e, jobTitle: e.role }));
  }
  if (type === "departments") {
    const [departments, employees] = await Promise.all([
      prisma.department.findMany({ orderBy: { name: "asc" } }),
      prisma.employee.findMany({ select: { department: true } }),
    ]);
    return departments.map((d) => ({
      name: d.name,
      description: d.description || "",
      employeeCount: employees.filter((e) => e.department === d.name).length,
    }));
  }

  const employees = await prisma.employee.findMany();
  const byEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  const attach = (row) => {
    const emp = byEmail.get(row.email.toLowerCase());
    return { ...row, employeeId: emp?.employeeId || "—", name: emp?.name || row.email };
  };

  if (type === "attendance") {
    const list = await prisma.attendanceRecord.findMany({ orderBy: { date: "desc" }, take: 2000 });
    return list.map((r) => ({ ...attach(r), punchOut: r.punchOut || "" }));
  }
  const list = await prisma.leaveRequest.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
  return list.map(attach);
}

// GET /api/admin/reports?type=employees|departments|attendance|leaves&format=json|csv
export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const { searchParams } = new URL(request.url);
    const type = str(searchParams.get("type")) || "employees";
    const format = str(searchParams.get("format")) || "json";

    const report = REPORTS[type];
    if (!report) {
      return NextResponse.json(
        { error: "Unknown report type. Use employees, departments, attendance or leaves." },
        { status: 400 }
      );
    }

    const rows = await buildRows(type);

    if (format === "csv") {
      return new Response(toCsv(report.columns, rows), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${type}-report-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({ type, title: report.title, columns: report.columns, rows, total: rows.length });
  } catch (error) {
    console.error("Admin reports error:", error);
    return NextResponse.json({ error: "Failed to generate report." }, { status: 500 });
  }
}
