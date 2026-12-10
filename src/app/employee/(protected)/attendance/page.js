"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

export default function EmployeeAttendancePage() {
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const res = await fetch("/api/employee/attendance", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok) {
      setRecords(data.records || []);
      setTodayRecord(data.todayRecord || null);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/attendance", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok) {
        setRecords(data.records || []);
        setTodayRecord(data.todayRecord || null);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handlePunch(action) {
    setBusy(true);
    try {
      const res = await fetch("/api/employee/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Attendance Error", data?.error || "Could not record attendance.");
        return;
      }
      toast.success("Attendance Recorded", data.message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        subtitle="Punch in and punch out for today, and review your attendance history."
      />

      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Today&apos;s Check-In
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {todayRecord
                ? `Status: ${todayRecord.status} | In: ${todayRecord.punchIn} | Out: ${
                    todayRecord.punchOut || "Active"
                  }`
                : "You have not punched in yet today."}
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={busy || Boolean(todayRecord)}
              onClick={() => handlePunch("punch_in")}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Punch In
            </button>
            <button
              type="button"
              disabled={busy || !todayRecord || Boolean(todayRecord.punchOut)}
              onClick={() => handlePunch("punch_out")}
              className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Punch Out
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Attendance History ({records.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading attendance...</p>
        ) : records.length === 0 ? (
          <p className="text-xs text-slate-500">No attendance records yet.</p>
        ) : (
          <div className="space-y-2.5">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{r.date}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Punch In: {r.punchIn} | Punch Out: {r.punchOut || "—"}
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
