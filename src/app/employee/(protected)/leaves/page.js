"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateString, validateLeaveDates } from "@/lib/validators";

const LEAVE_TYPES = ["Casual Leave", "Sick Leave", "Earned Leave", "Comp-off", "WFH"];

function fieldClass(hasError) {
  return [
    "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-white",
    hasError
      ? "border-rose-500 focus:border-rose-500 dark:border-rose-500"
      : "border-slate-200 focus:border-indigo-500 dark:border-slate-700",
  ].join(" ");
}

export default function EmployeeLeavesPage() {
  const toast = useToast();
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [todayIso] = useState(() => getTodayDateString());
  const [leaveType, setLeaveType] = useState("Casual Leave");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [formErrors, setFormErrors] = useState({});

  async function refresh() {
    const res = await fetch("/api/employee/leaves", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setBalances(data.balances || []);
      setRequests(data.requests || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/leaves", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setBalances(data.balances || []);
        setRequests(data.requests || []);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  function runDateCheck(nextStart, nextEnd) {
    const currentToday = getTodayDateString();
    const nextErrors = { ...formErrors };
    delete nextErrors.startDate;
    delete nextErrors.endDate;

    if (nextStart && nextStart < currentToday) {
      nextErrors.startDate = `Start date (${nextStart}) cannot be in the past. Select today (${currentToday}) or a future date.`;
    }
    if (nextEnd && nextEnd < currentToday) {
      nextErrors.endDate = `End date (${nextEnd}) cannot be in the past. Select today (${currentToday}) or a future date.`;
    }
    if (!nextErrors.startDate && !nextErrors.endDate && nextStart && nextEnd) {
      const result = validateLeaveDates(nextStart, nextEnd, { todayIso: currentToday });
      if (!result.valid) {
        Object.assign(nextErrors, result.errors);
      }
    }
    setFormErrors(nextErrors);
  }

  function handleStartDateChange(value) {
    setStartDate(value);
    const adjustedEnd = endDate && value && endDate < value ? value : endDate;
    if (adjustedEnd !== endDate) setEndDate(adjustedEnd);
    runDateCheck(value, adjustedEnd);
  }

  function handleEndDateChange(value) {
    setEndDate(value);
    runDateCheck(startDate, value);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const currentToday = getTodayDateString();
    const dateCheck = validateLeaveDates(startDate, endDate, { todayIso: currentToday });
    const nextErrors = { ...dateCheck.errors };

    if (!reason.trim() || reason.trim().length < 5) {
      nextErrors.reason = "Reason must be at least 5 characters.";
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstMsg = nextErrors.startDate || nextErrors.endDate || nextErrors.reason;
      toast.error("Invalid Leave Application", firstMsg);
      return;
    }

    const clientTz =
      (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";

    setBusy(true);
    try {
      const res = await fetch("/api/employee/leaves", {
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
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) setFormErrors(data.errors);
        toast.error("Leave Request Error", data?.error || "Could not submit leave.");
        return;
      }
      toast.success("Request Sent", data.message);
      setStartDate("");
      setEndDate("");
      setReason("");
      setFormErrors({});
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const endDateMin = startDate && startDate > todayIso ? startDate : todayIso;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        subtitle="Apply Leave, check Leave Balance, and track Leave Status."
      />

      {/* Leave Balance */}
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Leave Balance
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {balances.map((b) => (
            <div
              key={b.type}
              className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
            >
              <p className="text-xs font-medium text-slate-500">{b.type}</p>
              <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {b.remaining}
              </p>
              <p className="text-[11px] text-slate-400">
                {b.used} used of {b.total}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Apply Leave */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Apply Leave</h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className={fieldClass(false)}
            >
              {LEAVE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Start Date *
              </label>
              <input
                type="date"
                min={todayIso}
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                aria-invalid={Boolean(formErrors.startDate)}
                className={fieldClass(Boolean(formErrors.startDate))}
              />
              {formErrors.startDate && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formErrors.startDate}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                End Date *
              </label>
              <input
                type="date"
                min={endDateMin}
                value={endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                aria-invalid={Boolean(formErrors.endDate)}
                className={fieldClass(Boolean(formErrors.endDate))}
              />
              {formErrors.endDate && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formErrors.endDate}
                </p>
              )}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Past dates are disabled. You can apply starting from today ({todayIso}) onward.
          </p>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Reason *
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => {
                const v = e.target.value;
                setReason(v);
                if (formErrors.reason && v.trim().length >= 5) {
                  setFormErrors((prev) => {
                    const next = { ...prev };
                    delete next.reason;
                    return next;
                  });
                }
              }}
              aria-invalid={Boolean(formErrors.reason)}
              placeholder="Explain the reason for your leave..."
              className={fieldClass(Boolean(formErrors.reason))}
            />
            {formErrors.reason && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {formErrors.reason}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Submitting..." : "Apply Leave"}
          </button>
        </form>

        {/* Leave Status */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Leave Status ({requests.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading leave status...</p>
          ) : requests.length === 0 ? (
            <p className="text-xs text-slate-500">You have not applied for any leaves yet.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {r.leaveType} &middot; {r.startDate} to {r.endDate} ({r.days}{" "}
                      {r.days === 1 ? "day" : "days"})
                    </p>
                    <span
                      className={`rounded-full px-3 py-1 font-bold ${
                        r.status === "Approved"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : r.status === "Rejected"
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-500 dark:text-slate-400">Reason: {r.reason}</p>
                  {r.adminNote && (
                    <p className="mt-1 font-medium text-indigo-600 dark:text-indigo-400">
                      Admin Note ({r.reviewedBy || "Admin"}): {r.adminNote}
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
