"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";

const REPORT_TYPES = [
  { key: "employees", label: "Employees Directory" },
  { key: "departments", label: "Departments Headcount" },
  { key: "attendance", label: "Attendance Log" },
  { key: "leaves", label: "Leave Requests" },
];

export default function AdminReportsPage() {
  const [type, setType] = useState("employees");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const res = await fetch(`/api/admin/reports?type=${type}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok) setReport(data);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [type]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Export"
        subtitle="Preview live workforce reports and download CSV spreadsheets."
      >
        <a
          href={`/api/admin/reports?type=${type}&format=csv`}
          className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20"
        >
          Download CSV
        </a>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setType(t.key)}
            className={[
              "rounded-xl px-4 py-2 text-xs font-semibold transition-all",
              type === t.key
                ? "bg-indigo-600 text-white"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="overflow-x-auto rounded-3xl border border-slate-200/85 bg-white/90 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        {loading ? (
          <p className="p-6 text-xs text-slate-500">Generating report...</p>
        ) : !report || report.rows.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">No rows available for this report.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                {report.columns.map((col) => (
                  <th key={col.key} className="px-4 py-3 font-semibold">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-950/40">
                  {report.columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {row[col.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
