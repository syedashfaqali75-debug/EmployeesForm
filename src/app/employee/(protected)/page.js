"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";

const MODULES = [
  {
    number: "01",
    href: "/employee/leaves",
    title: "Leave Management",
    capabilities: "Apply Leave, Leave Balance, Leave Status",
    accent: "from-indigo-600 to-violet-600",
  },
  {
    number: "02",
    href: "/employee/attendance",
    title: "Attendance Management",
    capabilities: "Check-In, Check-Out, View Attendance",
    accent: "from-emerald-600 to-teal-600",
  },
  {
    number: "03",
    href: "/employee/payroll",
    title: "Payroll Management",
    capabilities: "View Salary Slip, Payslip, Tax Details",
    accent: "from-sky-600 to-indigo-600",
  },
  {
    number: "04",
    href: "/employee/travel-expense",
    title: "Travel & Expense",
    capabilities: "Submit Travel Request, Upload Bills",
    accent: "from-amber-500 to-orange-600",
  },
  {
    number: "05",
    href: "/employee/performance",
    title: "Performance Management",
    capabilities: "View Goals, Self-Appraisal",
    accent: "from-violet-600 to-purple-600",
  },
  {
    number: "06",
    href: "/employee/learning",
    title: "Learning & Development",
    capabilities: "Enroll Courses, Track Progress",
    accent: "from-cyan-600 to-blue-600",
  },
  {
    number: "07",
    href: "/employee/engagement",
    title: "Engagement & Recognition",
    capabilities: "Give Recognition, View Reward",
    accent: "from-pink-600 to-rose-600",
  },
  {
    number: "08",
    href: "/employee/directory",
    title: "Employee Directory",
    capabilities: "View Employees, Contact Details",
    accent: "from-teal-600 to-emerald-600",
  },
  {
    number: "09",
    href: "/employee/service-desk",
    title: "Service Desk",
    capabilities: "Raise Tickets, Track Complaints",
    accent: "from-slate-700 to-indigo-700",
  },
];

export default function EmployeePortalModulesPage() {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/employee/me", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (active && res.ok && json) {
          setProfile(json);
        }
      } catch {
        // profile summary card optional on transient network hiccup
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const emp = profile?.employee || null;
  const user = profile?.user || null;
  const empId = emp?.employeeId || user?.employeeId || "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Dashboard"
        subtitle="Welcome to your personal workspace. Only your own profile and authorized records are displayed here."
        action={
          empId ? (
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 font-mono text-xs font-bold text-indigo-700 dark:border-indigo-900/70 dark:bg-indigo-950/60 dark:text-indigo-300">
              ID: {empId}
            </span>
          ) : null
        }
      />

      {/* Authenticated Employee's Isolated Personal Profile */}
      {(emp || user) && (
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-lg shadow-slate-900/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-base font-bold text-white shadow-md shadow-indigo-500/20">
                {(emp?.name?.[0] || user?.name?.[0] || "E").toUpperCase()}
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {emp?.name || user?.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {emp?.jobTitle || "Employee"} &middot; {emp?.department || "General"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {empId && (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-xs font-semibold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
                  {empId}
                </span>
              )}
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                {user?.approvalStatus || "Approved"} &bull; Active
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Registered Email
              </p>
              <p className="mt-1 truncate font-semibold text-slate-900 dark:text-white">
                {emp?.email || user?.email}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Phone &amp; Gender
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {emp?.phone || "—"} {emp?.gender ? `• ${emp.gender}` : ""}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Today&apos;s Attendance
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {profile?.todayAttendance
                  ? `Checked In (${profile.todayAttendance.punchIn})`
                  : "Not Checked In Yet"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                My Leave Requests
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {profile?.leaveCounts?.Approved || 0} Approved &middot;{" "}
                {profile?.leaveCounts?.Pending || 0} Pending
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => (
          <Link
            key={m.href}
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
                  Open &rarr;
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
