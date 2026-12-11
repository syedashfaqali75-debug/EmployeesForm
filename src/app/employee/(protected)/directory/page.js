"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";

export default function EmployeeDirectoryPage() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/directory", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setEmployees(data.employees || []);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      e.employeeId.toLowerCase().includes(q) ||
      e.department.toLowerCase().includes(q) ||
      e.role.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Directory"
        subtitle="View Employees and their Contact Details across departments."
      />

      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Employees &amp; Contact Details ({filtered.length})
          </h2>
          <input
            type="text"
            placeholder="Search by name, ID, email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 sm:max-w-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {loading ? (
          <p className="text-xs text-slate-500">Loading employee directory...</p>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-slate-500">No matching employees found.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {filtered.map((emp) => (
              <div
                key={emp.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {emp.name}
                  </span>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {emp.employeeId}
                  </span>
                </div>
                <p className="mt-1 font-medium text-slate-600 dark:text-slate-300">
                  {emp.role} &middot; {emp.department}
                </p>
                <div className="mt-2.5 space-y-1 border-t border-slate-200/70 pt-2 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Email:</span>{" "}
                    {emp.email}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Phone:</span>{" "}
                    {emp.phone}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
