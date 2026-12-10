"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";

const QUICK_CARDS = [
  { href: "/admin/employees", title: "Manage Employees", desc: "Add, view, edit, search & remove staff" },
  { href: "/admin/departments", title: "Departments", desc: "Create, rename & organize teams" },
  { href: "/admin/attendance", title: "Attendance", desc: "Track daily check-ins & mark records" },
  { href: "/admin/leaves", title: "Leave Approvals", desc: "Approve or reject leave requests" },
  { href: "/admin/reports", title: "Reports & CSV", desc: "Generate & export organization reports" },
];

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok) setStats(data);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const maxDept = Math.max(1, ...(stats?.departmentStats?.map((d) => d.count) || [1]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Organization overview, workforce metrics, and department statistics."
      />

      {/* Metric Cards */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Employees</p>
          <p className="mt-1 text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {loading ? "—" : stats?.totalEmployees ?? 0}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Departments</p>
          <p className="mt-1 text-3xl font-extrabold text-violet-600 dark:text-violet-400">
            {loading ? "—" : stats?.totalDepartments ?? 0}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Attendance Today</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {loading ? "—" : stats?.attendanceToday ?? 0}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Leaves</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-600 dark:text-amber-400">
            {loading ? "—" : stats?.leaveStatus?.Pending ?? 0}
          </p>
        </div>
      </section>

      {/* Department Statistics + Leave Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Department Statistics
            </h2>
            <Link
              href="/admin/departments"
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Manage &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading department statistics...</p>
          ) : (
            <div className="space-y-3.5">
              {(stats?.departmentStats || []).map((dept) => {
                const pct = Math.round((dept.count / maxDept) * 100);
                return (
                  <div key={dept.name}>
                    <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-800 dark:text-slate-200">{dept.name}</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {dept.count} {dept.count === 1 ? "employee" : "employees"}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                        style={{ width: `${Math.max(pct, dept.count > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Leave Request Summary
          </h2>
          <div className="space-y-3 text-xs">
            {[
              { key: "Pending", color: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
              { key: "Approved", color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
              { key: "Rejected", color: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">{item.key}</span>
                <span className={`rounded-full px-3 py-1 font-bold ${item.color}`}>
                  {stats?.leaveStatus?.[item.key] ?? 0}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Quick Actions */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {QUICK_CARDS.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80"
          >
            <p className="text-sm font-bold text-slate-900 dark:text-white">{card.title}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
