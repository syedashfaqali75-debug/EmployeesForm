"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

export default function EmployeeAttendancePage() {
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [assignedShift, setAssignedShift] = useState("General Shift (09:30 - 18:30)");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const tz =
      (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
    const res = await fetch("/api/employee/attendance", {
      cache: "no-store",
      headers: tz ? { "x-timezone": tz } : undefined,
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setRecords(data.records || []);
      setTodayRecord(data.todayRecord || null);
      if (data.assignedShift) setAssignedShift(data.assignedShift);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const tz =
        (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
      const res = await fetch("/api/employee/attendance", {
        cache: "no-store",
        headers: tz ? { "x-timezone": tz } : undefined,
      });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setRecords(data.records || []);
        setTodayRecord(data.todayRecord || null);
        if (data.assignedShift) setAssignedShift(data.assignedShift);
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
      const tz =
        (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
      const res = await fetch("/api/employee/attendance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(tz ? { "x-timezone": tz } : {}),
        },
        body: JSON.stringify({ action, timeZone: tz || undefined }),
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
        title="Attendance Management"
        subtitle="Check-In, Check-Out, and View Attendance logs."
      />

      {/* Check-In / Check-Out */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Daily Check-In &amp; Check-Out
              </h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                {assignedShift}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {todayRecord
                ? `Status: ${todayRecord.status} | Check-In: ${todayRecord.punchIn} | Check-Out: ${
                    todayRecord.punchOut || "Active"
                  }`
                : "You have not checked in yet today."}
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={busy || Boolean(todayRecord)}
              onClick={() => handlePunch("punch_in")}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Check-In
            </button>
            <button
              type="button"
              disabled={busy || !todayRecord || Boolean(todayRecord.punchOut)}
              onClick={() => handlePunch("punch_out")}
              className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              Check-Out
            </button>
          </div>
        </div>
      </section>

      {/* View Attendance */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          View Attendance ({records.length})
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
                    Check-In: {r.punchIn} | Check-Out: {r.punchOut || "—"}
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
