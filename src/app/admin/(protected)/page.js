"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";

const HR_MODULES = [
  {
    number: "01",
    href: "/admin",
    title: "Command Overview",
    capabilities: "Workforce KPIs, Pending Approvals & Live HR Metrics",
    accent: "from-slate-700 to-indigo-700",
  },
  {
    number: "02",
    href: "/admin/directory",
    title: "Employee & CRUD",
    capabilities: "Approve Registrations, Add / Edit / Delete Employees",
    accent: "from-teal-600 to-emerald-600",
  },
  {
    number: "03",
    href: "/admin/leaves",
    title: "Leave & Work From Home",
    capabilities: "Approve / Reject Leaves, WFH & Leave Policies",
    accent: "from-indigo-600 to-violet-600",
  },
  {
    number: "04",
    href: "/admin/attendance",
    title: "Attendance & Shifts",
    capabilities: "Monitor Attendance, Check-In Logs & Shift Schedules",
    accent: "from-emerald-600 to-teal-600",
  },
  {
    number: "05",
    href: "/admin/payroll",
    title: "Payroll & Tax",
    capabilities: "Process Monthly Payroll, Salary Config & Tax Regime",
    accent: "from-sky-600 to-indigo-600",
  },
  {
    number: "06",
    href: "/admin/payroll#bank",
    title: "Bank & Dependents",
    capabilities: "Employee Bank Details, Salary Split & Dependents",
    accent: "from-blue-600 to-cyan-600",
  },
  {
    number: "07",
    href: "/admin/travel-expense",
    title: "Travel & Expenses",
    capabilities: "Approve Travel Requests & Reimburse Expense Claims",
    accent: "from-amber-500 to-orange-600",
  },
  {
    number: "08",
    href: "/admin/performance",
    title: "Performance & OKRs",
    capabilities: "Set KPIs / OKRs & Review Employee Appraisals",
    accent: "from-violet-600 to-purple-600",
  },
  {
    number: "09",
    href: "/admin/learning",
    title: "LMS & Compliance",
    capabilities: "Create Courses, Compliance Training & Certifications",
    accent: "from-cyan-600 to-blue-600",
  },
  {
    number: "10",
    href: "/admin/engagement",
    title: "Reward & Pulse",
    capabilities: "Create Rewards, Recognition Wall & Pulse Surveys",
    accent: "from-pink-600 to-rose-600",
  },
  {
    number: "11",
    href: "/admin/directory#org-chart",
    title: "Org Chart",
    capabilities: "Interactive Reporting Lines & Department Hierarchy",
    accent: "from-emerald-600 to-green-600",
  },
  {
    number: "12",
    href: "/admin/service-desk",
    title: "HR / IT / Finance Desk",
    capabilities: "Assign Tickets, Track & Resolve Employee Requests",
    accent: "from-zinc-700 to-slate-800",
  },
];

export default function AdminHrModulesPage() {
  const [stats, setStats] = useState({
    totalEmployees: 0,
    pendingRegistrations: 0,
    pendingRequests: 0,
    approvedRequests: 0,
    rejectedRequests: 0,
  });

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        const [empRes, leaveRes, expRes] = await Promise.all([
          fetch("/api/admin/employees", { cache: "no-store" }),
          fetch("/api/admin/leaves", { cache: "no-store" }),
          fetch("/api/admin/travel-expense", { cache: "no-store" }),
        ]);
        const [empData, leaveData, expData] = await Promise.all([
          empRes.json().catch(() => null),
          leaveRes.json().catch(() => null),
          expRes.json().catch(() => null),
        ]);
        if (!active) return;
        const emps = empData?.employees || [];
        const leaves = leaveData?.leaves || [];
        const claims = expData?.claims || [];
        const allReqs = [...leaves, ...claims];
        setStats({
          totalEmployees: emps.length,
          pendingRegistrations: emps.filter((e) => e.approvalStatus === "Pending").length,
          pendingRequests: allReqs.filter((r) => ["Pending", "Submitted"].includes(r.status)).length,
          approvedRequests: allReqs.filter((r) => ["Approved", "Reimbursed"].includes(r.status)).length,
          rejectedRequests: allReqs.filter((r) => r.status === "Rejected").length,
        });
      } catch {
        // optional summary
      }
    }
    loadStats();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR / Admin Dashboard"
        subtitle="Admin and HR management modules for leaves, attendance & shifts, payroll, travel & expenses, performance KPIs, training, rewards, employee directory & org chart, and service desk tickets."
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Total Employees", value: stats.totalEmployees, tone: "text-indigo-600 dark:text-indigo-400" },
          { label: "Pending Registrations", value: stats.pendingRegistrations, tone: "text-amber-600 dark:text-amber-400" },
          { label: "Pending Requests", value: stats.pendingRequests, tone: "text-sky-600 dark:text-sky-400" },
          { label: "Approved Requests", value: stats.approvedRequests, tone: "text-emerald-600 dark:text-emerald-400" },
          { label: "Rejected Requests", value: stats.rejectedRequests, tone: "text-rose-600 dark:text-rose-400" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {s.label}
            </p>
            <p className={`mt-1 text-2xl font-extrabold ${s.tone}`}>{s.value}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {HR_MODULES.map((m) => (
          <Link
            key={m.number}
            href={m.href}
            className="group flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-lg shadow-slate-900/5 transition-all hover:-translate-y-0.5 hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div>
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br ${m.accent} font-mono text-xs font-bold text-white shadow-sm`}
                >
                  {m.number}
                </span>
                <span className="text-xs font-semibold text-indigo-600 transition-transform group-hover:translate-x-0.5 dark:text-indigo-400">
                  Manage &rarr;
                </span>
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                {m.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {m.capabilities}
              </p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
