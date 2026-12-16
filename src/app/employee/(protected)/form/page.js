"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EmployeeForm from "@/components/EmployeeForm";

export default function EmployeePortalFormPage() {
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState(null);
  const [showEdit, setShowEdit] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/employee/me", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (active && res.ok && json?.employee) {
          setEmployee(json.employee);
        }
      } catch {
        // fallback to form
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const isCompleted = Boolean(
    employee &&
      employee.phone &&
      employee.phone !== "Pending" &&
      employee.address &&
      employee.address !== "Pending HR verification"
  );

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200/85 bg-white/95 p-6 text-xs text-slate-500 shadow-xl dark:border-slate-800 dark:bg-slate-900/90">
        Loading employee form status...
      </div>
    );
  }

  if (isCompleted && !showEdit) {
    return (
      <section className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-xl shadow-slate-900/5 sm:p-8 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
          COMPLETED
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Employee Form Already Submitted
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Your employee details ({employee.employeeId}) are verified and saved. You can view them in
          the Dashboard overview.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/employee"
            className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:from-indigo-500 hover:via-blue-400 hover:to-cyan-400"
          >
            View Submitted Details
          </Link>
          <button
            type="button"
            onClick={() => setShowEdit(true)}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Update Details
          </button>
        </div>
      </section>
    );
  }

  return <EmployeeForm initialEmployeeId={employee?.employeeId || ""} />;
}
