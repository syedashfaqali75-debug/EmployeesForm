"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateString, validateLeaveDates } from "@/lib/validators";

const LEAVE_TYPES = ["Casual Leave", "Sick Leave", "Earned Leave", "Comp-off", "WFH"];

export default function LeavePage() {
  const router = useRouter();
  const toast = useToast();
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [todayIso] = useState(() => getTodayDateString());
  const [leaveType, setLeaveType] = useState("Casual Leave");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [formErrors, setFormErrors] = useState({});

  async function loadLeaveData() {
    const res = await fetch("/api/leave", { cache: "no-store" });
    if (res.status === 401) {
      router.replace("/");
      return;
    }
    const data = await res.json();
    setBalances(data.balances || []);
    setRequests(data.requests || []);
    setHolidays(data.holidays || []);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/leave", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setBalances(data.balances || []);
      setRequests(data.requests || []);
      setHolidays(data.holidays || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(e) {
    e.preventDefault();
    const currentToday = getTodayDateString();
    const dateCheck = validateLeaveDates(startDate, endDate, { todayIso: currentToday });
    const nextErrors = { ...dateCheck.errors };
    if (!reason.trim() || reason.trim().length < 5) {
      nextErrors.reason = "Please provide a reason (at least 5 characters).";
    }
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error(
        "Leave Request Error",
        nextErrors.startDate || nextErrors.endDate || nextErrors.reason
      );
      return;
    }

    const clientTz =
      (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";

    setSubmitting(true);
    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(clientTz ? { "x-timezone": clientTz } : {}),
        },
        body: JSON.stringify({
          leaveType,
          startDate: dateCheck.startDate,
          endDate: dateCheck.endDate,
          reason: reason.trim(),
          timeZone: clientTz || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.errors) setFormErrors(data.errors);
        toast.error("Leave Request Error", data?.error || "Could not submit leave.");
        return;
      }
      toast.success("Leave Submitted", data.message);
      setStartDate("");
      setEndDate("");
      setReason("");
      setFormErrors({});
      await loadLeaveData();
    } catch {
      toast.error("Network Error", "Unable to submit leave request.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";
  const endDateMin = startDate && startDate > todayIso ? startDate : todayIso;

  return (
    <PortalShell
      title="Leave Management"
      subtitle="Check leave balances, apply for single/multi-day leave, comp-off or WFH, and view the holiday calendar."
    >
      {/* Balances */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {balances.map((b) => (
          <div
            key={b.type}
            className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{b.type}</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
              {b.remaining}
            </p>
            <p className="text-[11px] text-slate-400">
              {b.used} used of {b.total}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Apply Leave Form */}
        <section className="lg:col-span-7 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Apply for Leave / WFH / Comp-off
          </h2>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Leave Type
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className={inputCls}
              >
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Start Date
                </label>
                <input
                  type="date"
                  min={todayIso}
                  value={startDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStartDate(next);
                    if (endDate && next && endDate < next) setEndDate(next);
                  }}
                  className={inputCls}
                />
                {formErrors.startDate && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {formErrors.startDate}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  End Date
                </label>
                <input
                  type="date"
                  min={endDateMin}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputCls}
                />
                {formErrors.endDate && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {formErrors.endDate}
                  </p>
                )}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reason
              </label>
              <textarea
                rows={3}
                placeholder="Reason for leave or work-from-home..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={inputCls}
              />
              {formErrors.reason && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formErrors.reason}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        </section>

        {/* Holiday Calendar */}
        <section className="lg:col-span-5 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Holiday Calendar
          </h2>
          <ul className="space-y-2.5">
            {holidays.map((h) => (
              <li
                key={h.date}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{h.name}</p>
                  <p className="text-slate-500 dark:text-slate-400">{h.type}</p>
                </div>
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {h.date}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Leave History & Approvals */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Leave History &amp; Approval Status
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading history...</p>
        ) : requests.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No leave requests yet.</p>
        ) : (
          <div className="space-y-2.5">
            {requests.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {r.leaveType} &middot; {r.days} {r.days === 1 ? "day" : "days"}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {r.startDate} to {r.endDate} — {r.reason}
                  </p>
                </div>
                <span className="w-fit rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </PortalShell>
  );
}
