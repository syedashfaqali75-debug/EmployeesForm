"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateString, parseCalendarDate } from "@/lib/validators";

const LEAVE_TYPES = [
  "Casual Leave",
  "Sick Leave",
  "Earned Leave",
  "Festival Leave",
  "Personal Leave",
  "Unpaid Leave",
  "Comp-off",
  "WFH",
];

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function EmployeeLeavesPage() {
  const toast = useToast();
  const [today] = useState(() => getTodayDateString());
  const [requests, setRequests] = useState([]);
  const [balances, setBalances] = useState([]);
  const [summary, setSummary] = useState({
    totalAllocated: 0,
    totalUsed: 0,
    totalRemaining: 0,
    pendingCount: 0,
  });
  const [notifications, setNotifications] = useState([]);
  const [leaveSettings, setLeaveSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  const [form, setForm] = useState({
    leaveType: "Casual Leave",
    startDate: today,
    endDate: today,
    reason: "",
  });

  async function load() {
    const res = await fetch("/api/employee/leaves", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setRequests(data.requests || []);
      setBalances(data.balances || []);
      if (data.summary) setSummary(data.summary);
      setNotifications(data.notifications || []);
      if (data.settings) setLeaveSettings(data.settings);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/leaves", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setRequests(data.requests || []);
        setBalances(data.balances || []);
        if (data.summary) setSummary(data.summary);
        setNotifications(data.notifications || []);
        if (data.settings) setLeaveSettings(data.settings);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const parsedStart = parseCalendarDate(form.startDate);
  const parsedEnd = parseCalendarDate(form.endDate);
  const calculatedDays =
    parsedStart && parsedEnd && parsedEnd.epochDays >= parsedStart.epochDays
      ? parsedEnd.epochDays - parsedStart.epochDays + 1
      : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.startDate || !form.endDate) {
      toast.error("Invalid Dates", "Please select both start date and end date.");
      return;
    }
    if (form.startDate < today || form.endDate < today) {
      toast.error(
        "Past Dates Not Allowed",
        `You cannot apply for leave in the past. Please select ${today} or a future date.`
      );
      return;
    }
    if (form.endDate < form.startDate) {
      toast.error("Invalid Date Range", "End date cannot be earlier than start date.");
      return;
    }
    if (!form.reason || form.reason.trim().length < 5) {
      toast.error("Invalid Reason", "Please enter a reason (at least 5 characters).");
      return;
    }

    setBusy(true);
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await fetch("/api/employee/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, timeZone }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Leave Request Error", data?.error || "Could not submit leave.");
        return;
      }
      toast.success("Leave Submitted", data.message);
      setForm({ leaveType: form.leaveType, startDate: today, endDate: today, reason: "" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(leaveId) {
    if (!window.confirm("Cancel this pending leave request?")) return;
    const res = await fetch("/api/employee/leaves", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leaveId, action: "cancel" }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Cancel Failed", data?.error || "Could not cancel leave request.");
      return;
    }
    toast.success("Cancelled", data.message);
    await load();
  }

  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== "All" && r.status !== statusFilter) return false;
    if (typeFilter !== "All" && r.leaveType !== typeFilter) return false;
    if (dateFilter && !(r.startDate <= dateFilter && r.endDate >= dateFilter)) return false;
    return true;
  });

  const badgeCls = (status) => {
    if (status === "Approved")
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    if (status === "Rejected")
      return "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    if (status === "Cancelled")
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
    return "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Leave Management"
        subtitle="Apply for leave, track balances, manage pending requests, and view HR/Admin remarks."
      />

      {/* Summary Balance Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Allocated
          </p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {summary.totalAllocated}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Used Leaves
          </p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
            {summary.totalUsed}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Remaining Leaves
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {summary.totalRemaining}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Pending Requests
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {summary.pendingCount}
          </p>
        </div>
      </section>

      {/* Leave Balances & Time Off */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mb-5">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            LEAVE MANAGEMENT
          </span>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Leave Balances &amp; Time Off
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            View balances, check holidays, apply for leave, Comp-Off or WFH, and track approvals.
          </p>
        </div>

        {/* Fixed Yearly, Monthly 2-Day & Festival Leave Policy Strip */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-indigo-200/70 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/25">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Fixed Yearly Leave
            </p>
            <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
              {summary.fixedYearlyLeaveDays ?? leaveSettings?.fixedYearlyLeaveDays ?? 24} Days
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Fixed annual company leave quota
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/25">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Monthly Leave Allowance
            </p>
            <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
              {summary.monthlyAllowance ?? leaveSettings?.monthlyLeaveAllowance ?? 2} Days / Month
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Used this month: <strong>{summary.usedThisMonth ?? 0}</strong> &middot; Remaining:{" "}
              <strong>{summary.remainingThisMonth ?? 2}</strong>
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Festival Leave
            </p>
            <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
              {summary.festivalLeaveDays ?? 6} Days / Year
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Dedicated festival leave &amp; holidays
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {balances.map((b, idx) => {
            const pendingDays = requests
              .filter((r) => r.leaveType === b.type && r.status === "Pending")
              .reduce((sum, r) => sum + (Number(r.days) || 0), 0);
            const valueColor =
              idx % 3 === 0
                ? "text-indigo-600 dark:text-indigo-400"
                : idx % 3 === 1
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-sky-600 dark:text-sky-400";
            return (
              <div
                key={b.type}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-950/60"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {b.type}
                </p>
                <p className={`mt-1.5 text-2xl font-extrabold ${valueColor}`}>
                  {b.type === "Unpaid Leave" ? "Unpaid" : `${b.remaining} Days`}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {b.type === "Unpaid Leave"
                    ? "Does not deduct paid balance"
                    : `Total entitlement: ${b.total} Days`}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Used: <strong className="text-slate-800 dark:text-white">{b.used}</strong>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Pending:{" "}
                    <strong className="text-amber-600 dark:text-amber-400">{pendingDays}</strong>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Accrued:{" "}
                    <strong className="text-slate-800 dark:text-white">
                      {b.type === "Unpaid Leave" ? 0 : b.total}
                    </strong>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Carry-fwd:{" "}
                    <strong className="text-slate-800 dark:text-white">
                      {b.type === "Unpaid Leave" ? 0 : leaveSettings?.carryForwardCap ?? 0}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {leaveSettings && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2 dark:border-slate-800">
            <div className="rounded-2xl bg-slate-50/80 p-3.5 dark:bg-slate-950/60">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Company Leave Rules
              </p>
              <p className="mt-1 text-slate-700 dark:text-slate-300">
                Location: <strong>{leaveSettings.location}</strong> &middot; Client Quota:{" "}
                <strong>{leaveSettings.clientSpecificDays}d</strong> &middot; Reporting Manager:{" "}
                <strong>{leaveSettings.reportingManager || "HR / Admin"}</strong> &middot; Joining:{" "}
                <strong>{leaveSettings.joiningDate || "—"}</strong> &middot; Prorata Leave Assignment:{" "}
                <strong>
                  {leaveSettings.proRataEnabled
                    ? `Active (${leaveSettings.proRataPercent || 100}%)`
                    : "Off"}
                </strong>
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50/80 p-3.5 dark:bg-slate-950/60">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Official Holiday Calendar
              </p>
              <p className="mt-1 truncate text-slate-700 dark:text-slate-300">
                {(leaveSettings.holidays || []).length > 0
                  ? leaveSettings.holidays.map((h) => `${h.date} (${h.name})`).join(" • ")
                  : "No holidays configured"}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Notifications from HR/Admin */}
      {notifications.length > 0 && (
        <section className="rounded-3xl border border-indigo-200/80 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
            Recent Leave Updates &amp; HR Remarks
          </h2>
          <div className="space-y-1.5 text-xs">
            {notifications.slice(0, 3).map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/70"
              >
                <span>
                  <strong className={n.status === "Approved" ? "text-emerald-600" : "text-rose-600"}>
                    {n.status}
                  </strong>{" "}
                  &middot; {n.leaveType} ({n.startDate} to {n.endDate})
                  {n.adminNote ? ` — "${n.adminNote}"` : ""}
                </span>
                <span className="text-[11px] text-slate-500">By {n.reviewedBy}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Apply Leave Form */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">Apply Leave</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Leave Type
              </label>
              <select
                value={form.leaveType}
                onChange={(e) => setForm((p) => ({ ...p, leaveType: e.target.value }))}
                className={inputCls}
              >
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Start Date *
                </label>
                <input
                  type="date"
                  min={today}
                  value={form.startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setForm((p) => ({
                      ...p,
                      startDate: nextStart,
                      endDate: p.endDate && p.endDate < nextStart ? nextStart : p.endDate,
                    }));
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  End Date *
                </label>
                <input
                  type="date"
                  min={form.startDate && form.startDate >= today ? form.startDate : today}
                  value={form.endDate}
                  onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-950/60">
              <span className="text-slate-500">Calculated Leave Days:</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                {calculatedDays} {calculatedDays === 1 ? "day" : "days"}
              </span>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reason *
              </label>
              <textarea
                rows={3}
                placeholder="Reason for leave..."
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {busy ? "Submitting..." : "Submit Leave Request"}
            </button>
          </form>
        </section>

        {/* Leave History & Filters */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Leave History ({filteredRequests.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="All">All Types</option>
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading leave requests...</p>
          ) : filteredRequests.length === 0 ? (
            <p className="text-xs text-slate-500">No leave requests match your filters.</p>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {r.leaveType} &middot; {r.startDate} to {r.endDate} ({r.days}{" "}
                      {r.days === 1 ? "day" : "days"})
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeCls(
                          r.status
                        )}`}
                      >
                        {r.status}
                      </span>
                      {r.status === "Pending" && (
                        <button
                          type="button"
                          onClick={() => handleCancel(r.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Reason: {r.reason}
                  </p>
                  {r.adminNote && (
                    <p className="mt-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      HR Remarks: {r.adminNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
