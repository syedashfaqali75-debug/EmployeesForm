"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const STATUSES = ["On Time", "Late", "Present", "Absent", "Half Day", "Regularized"];
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminAttendancePage() {
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState("Present");
  const [punchIn, setPunchIn] = useState("09:30");
  const [punchOut, setPunchOut] = useState("18:30");

  async function fetchRecords(d = dateFilter, s = statusFilter) {
    const params = new URLSearchParams();
    if (d) params.set("date", d);
    if (s) params.set("status", s);
    const res = await fetch(`/api/admin/attendance?${params.toString()}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok) setRecords(data.records || []);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const [recRes, empRes] = await Promise.all([
        fetch("/api/admin/attendance", { cache: "no-store" }),
        fetch("/api/admin/employees", { cache: "no-store" }),
      ]);
      const recData = await recRes.json().catch(() => null);
      const empData = await empRes.json().catch(() => null);
      if (!active) return;
      if (recRes.ok) setRecords(recData.records || []);
      if (empRes.ok) {
        const list = empData.employees || [];
        setEmployees(list);
        if (list[0]) setEmployeeId(list[0].employeeId);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleMark(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId, date, status, punchIn, punchOut }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Attendance Error", data?.error || "Could not record attendance.");
      return;
    }
    toast.success("Attendance Recorded", data.message);
    await fetchRecords();
  }

  async function handleStatusChange(rec, nextStatus) {
    const res = await fetch(`/api/admin/attendance/${rec.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Update Failed", data?.error || "Could not update status.");
      return;
    }
    toast.success("Updated", data.message);
    await fetchRecords();
  }

  async function handleDelete(rec) {
    if (!window.confirm(`Delete attendance record for ${rec.employeeName} on ${rec.date}?`)) return;
    const res = await fetch(`/api/admin/attendance/${rec.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete Failed", data?.error || "Could not delete record.");
      return;
    }
    toast.success("Deleted", data.message);
    await fetchRecords();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        subtitle="Mark daily attendance, adjust statuses, and review employee check-ins."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Manual Mark Form */}
        <form
          onSubmit={handleMark}
          className="space-y-3.5 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Mark Attendance
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Employee *
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.employeeId}>
                  {e.employeeId} — {e.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={inputCls}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Punch In
              </label>
              <input
                type="text"
                value={punchIn}
                onChange={(e) => setPunchIn(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Punch Out
              </label>
              <input
                type="text"
                value={punchOut}
                onChange={(e) => setPunchOut(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white"
          >
            Save Attendance
          </button>
        </form>

        {/* Attendance List & Filters */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Attendance Log ({records.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  fetchRecords(e.target.value, statusFilter);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  fetchRecords(dateFilter, e.target.value);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading attendance...</p>
          ) : records.length === 0 ? (
            <p className="text-xs text-slate-500">No attendance records found.</p>
          ) : (
            <div className="space-y-2.5">
              {records.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {r.employeeName} ({r.employeeId}) &middot; {r.date}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      In: {r.punchIn} | Out: {r.punchOut || "—"} | {r.location || "Office"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={r.status}
                      onChange={(e) => handleStatusChange(r, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
