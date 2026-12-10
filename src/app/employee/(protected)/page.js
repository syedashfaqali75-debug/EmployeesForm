"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";

export default function EmployeeOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch("/api/employee/me", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok) setData(json);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const emp = data?.employee;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Dashboard"
        subtitle="Your personal profile summary, attendance status, and leave tracking."
      />

      {/* Summary Cards */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">Employee ID</p>
          <p className="mt-1 font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
            {loading ? "—" : emp?.employeeId || "Not Linked"}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Attendance</p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {loading ? "—" : data?.todayAttendance?.status || "Not Punched"}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">Pending Leaves</p>
          <p className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
            {loading ? "—" : data?.leaveCounts?.Pending ?? 0}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">Approved Leaves</p>
          <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
            {loading ? "—" : data?.leaveCounts?.Approved ?? 0}
          </p>
        </div>
      </section>

      {/* Profile Summary */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Personal Profile
            </h2>
            <p className="text-xs text-slate-500">
              Account Status: {data?.user?.accountStatus || "Active"}
            </p>
          </div>
          <Link
            href="/employee/profile"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Edit Contact Info &rarr;
          </Link>
        </div>

        {!emp ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
            No employee profile record linked to {data?.user?.email}.{" "}
            <Link href="/employee-form" className="font-semibold text-indigo-600">
              Complete Registration
            </Link>
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
              <dt className="text-slate-500">Full Name</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{emp.name}</dd>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
              <dt className="text-slate-500">Department &amp; Role</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {emp.department} &middot; {emp.jobTitle}
              </dd>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
              <dt className="text-slate-500">Email &amp; Phone</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {emp.email} &middot; {emp.phone}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Quick Links */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {[
          { href: "/employee/profile", title: "My Profile", desc: "View & update phone or address" },
          { href: "/employee/attendance", title: "My Attendance", desc: "Punch in/out & view history" },
          { href: "/employee/leaves", title: "Apply Leave", desc: "Submit leave & check status" },
          { href: "/employee/password", title: "Change Password", desc: "Update your account password" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/80"
          >
            <p className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
