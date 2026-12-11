import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";

const MODULE_SHORTCUTS = [
  {
    id: "mod:leaves",
    category: "Module",
    title: "Leave Management",
    subtitle: "Approve / Reject Leaves, Configure Policies",
    href: "/admin/leaves",
    keywords: "leave leaves vacation sick casual earned wfh policy approve reject",
  },
  {
    id: "mod:attendance",
    category: "Module",
    title: "Attendance Management",
    subtitle: "Monitor Attendance, Manage Shifts",
    href: "/admin/attendance",
    keywords: "attendance check-in check-out punch shift shifts late present",
  },
  {
    id: "mod:payroll",
    category: "Module",
    title: "Payroll Management",
    subtitle: "Process Payroll, Salary Configuration",
    href: "/admin/payroll",
    keywords: "payroll salary slip payslip hra basic tds deductions",
  },
  {
    id: "mod:travel",
    category: "Module",
    title: "Travel & Expense",
    subtitle: "Approve Requests, Reimburse Expenses",
    href: "/admin/travel-expense",
    keywords: "travel expense reimbursement bill receipt claim",
  },
  {
    id: "mod:performance",
    category: "Module",
    title: "Performance Management",
    subtitle: "Set KPIs, Review Appraisals",
    href: "/admin/performance",
    keywords: "performance kpi okr goal appraisal review rating",
  },
  {
    id: "mod:learning",
    category: "Module",
    title: "Learning & Development",
    subtitle: "Create Courses, Assign Training",
    href: "/admin/learning",
    keywords: "learning course courses training mandatory certificate",
  },
  {
    id: "mod:engagement",
    category: "Module",
    title: "Engagement & Recognition",
    subtitle: "Create Rewards, Manage Recognition",
    href: "/admin/engagement",
    keywords: "engagement recognition reward badge points appreciation",
  },
  {
    id: "mod:directory",
    category: "Module",
    title: "Employee Directory & Org Chart",
    subtitle: "Add / Edit / Delete Employees, Org Chart",
    href: "/admin/directory",
    keywords: "employee employees directory org chart add edit delete department",
  },
  {
    id: "mod:service-desk",
    category: "Module",
    title: "Service Desk",
    subtitle: "Assign Ticket, Resolve Issues",
    href: "/admin/service-desk",
    keywords: "service desk helpdesk ticket complaint issue it hr finance",
  },
];

// GET /api/admin/search?q=<query>
export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const q = str(new URL(request.url).searchParams.get("q"));
    if (!q) {
      return NextResponse.json({
        results: MODULE_SHORTCUTS.slice(0, 6),
      });
    }

    const lower = q.toLowerCase();

    const matchedModules = MODULE_SHORTCUTS.filter(
      (m) =>
        m.title.toLowerCase().includes(lower) ||
        m.subtitle.toLowerCase().includes(lower) ||
        m.keywords.includes(lower)
    );

    const [employees, leaves, tickets, claims, courses, goals] = await Promise.all([
      prisma.employee.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { employeeId: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { department: { contains: q, mode: "insensitive" } },
            { role: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
          ],
        },
        orderBy: { employeeId: "asc" },
        take: 8,
      }),
      prisma.leaveRequest.findMany({
        where: {
          OR: [
            { email: { contains: q, mode: "insensitive" } },
            { leaveType: { contains: q, mode: "insensitive" } },
            { reason: { contains: q, mode: "insensitive" } },
            { status: { contains: q, mode: "insensitive" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.helpdeskTicket.findMany({
        where: {
          OR: [
            { subject: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { department: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.expenseClaim.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { category: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.learningCourse.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { category: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 4,
      }),
      prisma.performanceGoal.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
    ]);

    const results = [
      ...employees.map((e) => ({
        id: `emp:${e.id}`,
        category: "Employee",
        title: `${e.name} (${e.employeeId})`,
        subtitle: `${e.role} • ${e.department} • ${e.email}`,
        href: "/admin/directory",
      })),
      ...matchedModules.map(({ id, category, title, subtitle, href }) => ({
        id,
        category,
        title,
        subtitle,
        href,
      })),
      ...leaves.map((l) => ({
        id: `leave:${l.id}`,
        category: "Leave",
        title: `${l.leaveType} (${l.status}) — ${l.email}`,
        subtitle: `${l.startDate} to ${l.endDate} (${l.days}d) • ${l.reason}`,
        href: "/admin/leaves",
      })),
      ...tickets.map((t) => ({
        id: `ticket:${t.id}`,
        category: "Service Desk",
        title: `[${t.department}] ${t.subject} (${t.status})`,
        subtitle: `${t.email} • Priority: ${t.priority}`,
        href: "/admin/service-desk",
      })),
      ...claims.map((c) => ({
        id: `claim:${c.id}`,
        category: "Travel & Expense",
        title: `${c.title} • ₹${Number(c.amount || 0).toLocaleString()}`,
        subtitle: `${c.claimType} (${c.status}) • ${c.email}`,
        href: "/admin/travel-expense",
      })),
      ...courses.map((c) => ({
        id: `course:${c.id}`,
        category: "Learning",
        title: c.title,
        subtitle: `${c.category} • ${c.duration}`,
        href: "/admin/learning",
      })),
      ...goals.map((g) => ({
        id: `goal:${g.id}`,
        category: "Performance",
        title: `[${g.type}] ${g.title}`,
        subtitle: `${g.email} • ${g.progress}% (${g.status})`,
        href: "/admin/performance",
      })),
    ].slice(0, 18);

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Admin global search GET error:", error);
    return NextResponse.json({ error: "Search failed." }, { status: 500 });
  }
}
