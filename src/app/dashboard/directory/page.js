"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";

export default function DirectoryPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/directory", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setEmployees(data.employees || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      e.employeeId.toLowerCase().includes(q) ||
      e.department.toLowerCase().includes(q) ||
      e.role.toLowerCase().includes(q)
    );
  });

  const roots = employees.filter((e) => !e.managerId);
  const getReports = (managerEmpId) =>
    employees.filter((e) => e.managerId === managerEmpId);

  return (
    <PortalShell
      title="Directory & Interactive Org Chart"
      subtitle="Browse the employee directory and explore reporting lines."
    >
      {/* Interactive Org Chart */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Interactive Org Chart
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading org chart...</p>
        ) : roots.length === 0 ? (
          <p className="text-xs text-slate-500">No org hierarchy records found.</p>
        ) : (
          <div className="space-y-4">
            {roots.map((root) => {
              const reports = getReports(root.employeeId);
              return (
                <div key={root.id} className="space-y-3">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedId(selectedId === root.employeeId ? null : root.employeeId)
                    }
                    className="flex w-full max-w-sm items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-left dark:border-indigo-900/60 dark:bg-indigo-950/50"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {root.name}
                      </p>
                      <p className="text-xs text-indigo-700 dark:text-indigo-300">
                        {root.role} &middot; {root.department}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {root.employeeId}
                    </span>
                  </button>

                  {reports.length > 0 && (
                    <div className="ml-6 grid grid-cols-1 gap-3 border-l-2 border-indigo-200 pl-5 sm:grid-cols-3 dark:border-indigo-900">
                      {reports.map((rep) => (
                        <button
                          key={rep.id}
                          type="button"
                          onClick={() =>
                            setSelectedId(
                              selectedId === rep.employeeId ? null : rep.employeeId
                            )
                          }
                          className={[
                            "rounded-2xl border p-3.5 text-left transition-all",
                            selectedId === rep.employeeId
                              ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40"
                              : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50",
                          ].join(" ")}
                        >
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {rep.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {rep.role}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                            {rep.department} &middot; {rep.employeeId}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Searchable Employee Directory */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Employee Directory ({filtered.length})
          </h2>
          <input
            type="text"
            placeholder="Search by name, ID, role, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 sm:max-w-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((emp) => (
            <div
              key={emp.id}
              className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">{emp.name}</span>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {emp.employeeId}
                </span>
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                {emp.role} &middot; {emp.department}
              </p>
              <p className="mt-1 text-slate-500">{emp.email}</p>
            </div>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
