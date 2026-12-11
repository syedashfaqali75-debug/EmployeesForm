"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateString } from "@/lib/validators";

const STATUSES = ["On Time", "Late", "Present", "Absent", "Half Day", "Regularized"];
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminAttendancePage() {
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [loading, setLoading] = useState(true);

  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Manual attendance form
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(() => getTodayDateString());
  const [status, setStatus] = useState("Present");
  const [punchIn, setPunchIn] = useState("09:30");
  const [punchOut, setPunchOut] = useState("18:30");

  // Shift management form
  const [shiftName, setShiftName] = useState("");
  const [shiftStart, setShiftStart] = useState("09:00");
  const [shiftEnd, setShiftEnd] = useState("18:00");
  const [assignEmpId, setAssignEmpId] = useState("");
  const [selectedShiftLabel, setSelectedShiftLabel] = useState("");

  async function fetchRecords(d = dateFilter, s = statusFilter) {
    const params = new URLSearchParams();
    if (d) params.set("date", d);
    if (s) params.set("status", s);
    const res = await fetch(`/api/admin/attendance?${params.toString()}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setRecords(data.records || []);
      if (data.shiftConfig) {
        setShifts(data.shiftConfig.shifts || []);
        setAssignments(data.shiftConfig.assignments || {});
      }
    }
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
      if (recRes.ok && recData) {
        setRecords(recData.records || []);
        const shiftList = recData.shiftConfig?.shifts || [];
        setShifts(shiftList);
        setAssignments(recData.shiftConfig?.assignments || {});
        if (shiftList[0]) {
          setSelectedShiftLabel(
            `${shiftList[0].name} (${shiftList[0].startTime} - ${shiftList[0].endTime})`
          );
        }
      }
      if (empRes.ok && empData) {
        const list = empData.employees || [];
        setEmployees(list);
        if (list[0]) {
          setEmployeeId(list[0].employeeId);
          setAssignEmpId(list[0].employeeId);
        }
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

  async function handleAddShift(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/attendance", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_shift",
        name: shiftName,
        startTime: shiftStart,
        endTime: shiftEnd,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Shift Error", data?.error || "Could not create shift.");
      return;
    }
    toast.success("Shift Created", data.message);
    setShiftName("");
    if (data.shiftConfig) {
      setShifts(data.shiftConfig.shifts || []);
      setAssignments(data.shiftConfig.assignments || {});
    }
  }

  async function handleAssignShift(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/attendance", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "assign_shift",
        employeeId: assignEmpId,
        shiftLabel: selectedShiftLabel,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Assignment Error", data?.error || "Could not assign shift.");
      return;
    }
    toast.success("Shift Assigned", data.message);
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
        subtitle="Monitor Attendance daily and Manage Employee Shifts."
      />

      {/* Manage Shifts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAddShift}
          className="space-y-3 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Manage Shifts — Create Shift
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Shift Name (e.g. Night Shift)"
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              className={inputCls}
            />
            <input
              type="time"
              value={shiftStart}
              onChange={(e) => setShiftStart(e.target.value)}
              className={inputCls}
            />
            <input
              type="time"
              value={shiftEnd}
              onChange={(e) => setShiftEnd(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {shifts.map((sh) => (
              <span
                key={sh.id}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
              >
                {sh.name} ({sh.startTime} - {sh.endTime})
              </span>
            ))}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white"
          >
            + Add Shift
          </button>
        </form>

        <form
          onSubmit={handleAssignShift}
          className="space-y-3 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Assign Shift to Employee
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={assignEmpId}
              onChange={(e) => setAssignEmpId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select Employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.employeeId}>
                  {e.employeeId} — {e.name}
                </option>
              ))}
            </select>
            <select
              value={selectedShiftLabel}
              onChange={(e) => setSelectedShiftLabel(e.target.value)}
              className={inputCls}
            >
              {shifts.map((sh) => {
                const label = `${sh.name} (${sh.startTime} - ${sh.endTime})`;
                return (
                  <option key={sh.id} value={label}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>
          {Object.keys(assignments).length > 0 && (
            <p className="text-xs text-slate-500">
              Assigned shifts: {Object.keys(assignments).length} employee(s)
            </p>
          )}
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Assign Shift
          </button>
        </form>
      </section>

      {/* Monitor & Mark Attendance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleMark}
          className="space-y-3.5 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Record Employee Attendance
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
                Check-In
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
                Check-Out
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

        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Monitor Attendance ({records.length})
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
                      In: {r.punchIn} | Out: {r.punchOut || "—"} | Shift: {r.shift}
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
