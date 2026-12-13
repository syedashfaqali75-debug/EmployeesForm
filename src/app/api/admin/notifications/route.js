import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { str } from "@/lib/apiHelpers";
import { getHrConfig, setHrConfig } from "@/lib/hrConfig";
import { DEFAULT_ORG_TIMEZONE, getTodayDateString } from "@/lib/validators";

function getReadKey(email) {
  return `notifications_read_${String(email || "admin").toLowerCase()}`;
}

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const readKey = getReadKey(guard.user.email);
    const recentCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const todayStr = getTodayDateString(DEFAULT_ORG_TIMEZONE);

    const [
      allEmployees,
      pendingApprovalUsers,
      pendingLeaves,
      submittedExpenses,
      activeTickets,
      todayAttendance,
      recentGoals,
      recentRecognitions,
      savedReadIds,
    ] = await Promise.all([
      prisma.employee.findMany({
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.user.findMany({
        where: { role: "EMPLOYEE_PENDING" },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.leaveRequest.findMany({
        where: { status: "Pending" },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.expenseClaim.findMany({
        where: { status: "Submitted" },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.helpdeskTicket.findMany({
        where: { status: { in: ["Open", "Assigned", "In Progress"] } },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.attendanceRecord.findMany({
        where: { date: todayStr },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.performanceGoal.findMany({
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
      prisma.recognition.findMany({
        where: { createdAt: { gte: recentCutoff } },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      getHrConfig(readKey, []),
    ]);

    const readSet = new Set(Array.isArray(savedReadIds) ? savedReadIds : []);
    const empByEmail = new Map(allEmployees.map((e) => [e.email.toLowerCase(), e]));
    const labelForEmail = (email) => {
      const emp = empByEmail.get(String(email || "").toLowerCase());
      return emp ? `${emp.name} (${emp.employeeId})` : email;
    };

    const items = [];

    // 0. Pending Employee Registration Approvals (Top Action Required)
    for (const u of pendingApprovalUsers) {
      const emp = empByEmail.get(String(u.email || "").toLowerCase());
      const id = `approval:${u.id}`;
      items.push({
        id,
        category: "Approvals",
        priority: "action",
        title: `Employee Registration Pending Approval — ${emp ? `${emp.name} (${emp.employeeId})` : u.fullName}`,
        message: `${u.email}${emp ? ` • ${emp.department} (${emp.role})` : ""} — Review & approve in Directory`,
        href: "/admin/directory",
        createdAt: emp?.createdAt || u.createdAt,
        read: readSet.has(id),
      });
    }

    // 1. Pending Leave Requests (Action Required)
    for (const l of pendingLeaves) {
      const id = `leave:${l.id}`;
      items.push({
        id,
        category: "Leaves",
        priority: "action",
        title: `Leave Approval Needed — ${labelForEmail(l.email)}`,
        message: `${l.leaveType} for ${l.days} ${l.days === 1 ? "day" : "days"} (${l.startDate} to ${l.endDate})`,
        href: "/admin/leaves",
        createdAt: l.createdAt,
        read: readSet.has(id),
      });
    }

    // 2. Travel & Expense Claims Awaiting Approval / Reimbursement
    for (const c of submittedExpenses) {
      const id = `expense:${c.id}`;
      items.push({
        id,
        category: "Travel & Expense",
        priority: "action",
        title: `${c.claimType} — ${labelForEmail(c.email)}`,
        message: `${c.title} • ₹${Number(c.amount || 0).toLocaleString()} (${c.policyStatus})`,
        href: "/admin/travel-expense",
        createdAt: c.createdAt,
        read: readSet.has(id),
      });
    }

    // 3. Open / Unresolved Service Desk Tickets
    for (const t of activeTickets) {
      const id = `ticket:${t.id}`;
      items.push({
        id,
        category: "Service Desk",
        priority: t.priority === "High" || t.status === "Open" ? "action" : "info",
        title: `[${t.department}] ${t.subject}`,
        message: `${labelForEmail(t.email)} • Priority: ${t.priority} • Status: ${t.status}`,
        href: "/admin/service-desk",
        createdAt: t.createdAt,
        read: readSet.has(id),
      });
    }

    // 4. Recent Employee Registrations (last 7 days)
    for (const emp of allEmployees.filter((e) => new Date(e.createdAt) >= recentCutoff).slice(0, 15)) {
      const id = `employee:${emp.id}`;
      items.push({
        id,
        category: "Employees",
        priority: "info",
        title: `New Employee Registered — ${emp.name}`,
        message: `${emp.employeeId} • ${emp.role} (${emp.department})`,
        href: "/admin/directory",
        createdAt: emp.createdAt,
        read: readSet.has(id),
      });
    }

    // 5. Today's Attendance Alerts (Late check-ins & fresh check-ins)
    for (const a of todayAttendance) {
      const id = `attendance:${a.id}:${a.status}`;
      items.push({
        id,
        category: "Attendance",
        priority: a.status === "Late" || a.status === "Absent" ? "action" : "info",
        title:
          a.status === "Late"
            ? `Late Check-In — ${labelForEmail(a.email)}`
            : `Checked In — ${labelForEmail(a.email)}`,
        message: `${a.date} • In: ${a.punchIn}${a.punchOut ? ` • Out: ${a.punchOut}` : ""} (${a.status})`,
        href: "/admin/attendance",
        createdAt: a.createdAt,
        read: readSet.has(id),
      });
    }

    // 6. Employee Self-Appraisals Awaiting HR Review
    for (const g of recentGoals) {
      const fb = Array.isArray(g.feedback) ? g.feedback : [];
      const latestSelf = fb.find((entry) => String(entry?.type || "").startsWith("Self-Appraisal"));
      if (latestSelf && g.status !== "Reviewed") {
        const id = `appraisal:${g.id}:${fb.length}`;
        items.push({
          id,
          category: "Performance",
          priority: "action",
          title: `Self-Appraisal Submitted — ${labelForEmail(g.email)}`,
          message: `${g.title} (${g.progress}%) — "${String(latestSelf.note || "").slice(0, 70)}"`,
          href: "/admin/performance",
          createdAt: g.updatedAt || g.createdAt,
          read: readSet.has(id),
        });
      }
    }

    // 7. Recent Peer Recognitions
    for (const r of recentRecognitions) {
      if (!String(r.fromName || "").includes("(HR)")) {
        const id = `recognition:${r.id}`;
        items.push({
          id,
          category: "Recognition",
          priority: "info",
          title: `Peer Recognition — ${r.fromName} → ${r.toName}`,
          message: `${r.badge} (+${r.points} pts): "${String(r.message || "").slice(0, 70)}"`,
          href: "/admin/engagement",
          createdAt: r.createdAt,
          read: readSet.has(id),
        });
      }
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const notifications = items.slice(0, 40);
    const unreadCount = notifications.filter((n) => !n.read).length;
    const actionCount = notifications.filter((n) => !n.read && n.priority === "action").length;

    return NextResponse.json({
      notifications,
      unreadCount,
      actionCount,
    });
  } catch (error) {
    console.error("Admin notifications GET error:", error);
    return NextResponse.json({ error: "Failed to load HR notifications." }, { status: 500 });
  }
}

// PATCH /api/admin/notifications -> mark one notification or all notifications as read
export async function PATCH(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const readKey = getReadKey(guard.user.email);
    const body = (await request.json().catch(() => null)) || {};
    const action = str(body.action);

    const existing = await getHrConfig(readKey, []);
    const readSet = new Set(Array.isArray(existing) ? existing : []);

    if (action === "mark_read") {
      const id = str(body.id);
      if (!id) {
        return NextResponse.json({ error: "Notification id is required." }, { status: 400 });
      }
      readSet.add(id);
    } else if (action === "mark_all_read") {
      const ids = Array.isArray(body.ids) ? body.ids : [];
      for (const rawId of ids) {
        const clean = str(rawId);
        if (clean) readSet.add(clean);
      }
    } else if (action === "clear_read") {
      readSet.clear();
    } else {
      return NextResponse.json({ error: "Invalid notification action." }, { status: 400 });
    }

    const saved = [...readSet].slice(-400);
    await setHrConfig(readKey, saved);

    return NextResponse.json({
      success: true,
      readCount: saved.length,
    });
  } catch (error) {
    console.error("Admin notifications PATCH error:", error);
    return NextResponse.json({ error: "Failed to update notifications." }, { status: 500 });
  }
}
