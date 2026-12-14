"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const STATUS_TABS = ["All", "Pending", "Approved", "Rejected", "Cancelled"];

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminLeavesPage() {
  const toast = useToast();
  const [leaves, setLeaves] = useState([]);
  const [policies, setPolicies] = useState({});
  const [overview, setOverview] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    onLeaveToday: 0,
  });
  const [employeeBalances, setEmployeeBalances] = useState([]);
  const [calendarLeaves, setCalendarLeaves] = useState([]);

  const [filter, setFilter] = useState("Pending");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  async function load(status = filter) {
    const qs = status && status !== "All" ? `?status=${encodeURIComponent(status)}` : "";
    const res = await fetch(`/api/admin/leaves${qs}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setLeaves(data.leaves || []);
      setPolicies(data.policies || {});
      if (data.overview) setOverview(data.overview);
      setEmployeeBalances(data.employeeBalances || []);
      setCalendarLeaves(data.calendarLeaves || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/leaves?status=Pending", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setLeaves(data.leaves || []);
        setPolicies(data.policies || {});
        if (data.overview) setOverview(data.overview);
        setEmployeeBalances(data.employeeBalances || []);
        setCalendarLeaves(data.calendarLeaves || []);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function decide(leave, status) {
    if (!window.confirm(`${status} ${leave.leaveType} for ${leave.employeeName}?`)) return;
    const res = await fetch(`/api/admin/leaves/${leave.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, adminNote: notes[leave.id] || "" }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Action Failed", data?.error || "Could not update leave.");
      return;
    }
    toast.success(`Leave ${status}`, data.message);
    await load(filter);
  }

  async function savePolicies(e) {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const res = await fetch("/api/admin/leaves", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policies }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Policy Error", data?.error || "Could not save leave policies.");
        return;
      }
      toast.success("Policies Updated", data.message);
      setPolicies(data.policies || policies);
    } finally {
      setSavingPolicy(false);
    }
  }

  const visibleLeaves = leaves.filter((l) => {
    if (typeFilter !== "All" && l.leaveType !== typeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        String(l.employeeName || "").toLowerCase().includes(q) ||
        String(l.employeeId || "").toLowerCase().includes(q) ||
        String(l.email || "").toLowerCase().includes(q)
      );
    }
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
        title="Leave Administration"
        subtitle="Overview, approve/reject employee leave requests, manage balances & policies, view leave calendar, and export reports."
      >
        <a
          href="/api/admin/leaves?format=csv"
          download="leave-report.csv"
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:from-indigo-500 hover:to-violet-500"
        >
          Export Leave Report (CSV)
        </a>
      </PageHeader>

      {/* Overview Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Total Requests", value: overview.total, cls: "text-indigo-600 dark:text-indigo-400" },
          { label: "Pending", value: overview.pending, cls: "text-amber-600 dark:text-amber-400" },
          { label: "Approved", value: overview.approved, cls: "text-emerald-600 dark:text-emerald-400" },
          { label: "Rejected", value: overview.rejected, cls: "text-rose-600 dark:text-rose-400" },
          { label: "On Leave Today", value: overview.onLeaveToday, cls: "text-sky-600 dark:text-sky-400" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className={`mt-1 text-2xl font-extrabold ${s.cls}`}>{s.value}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Leave Requests Queue */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Leave Applications ({visibleLeaves.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFilter(t);
                    load(t);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    filter === t
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Search by employee name, ID, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={inputCls}
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className={inputCls}
            >
              <option value="All">All Leave Types</option>
              {Object.keys(policies).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading leave requests...</p>
          ) : visibleLeaves.length === 0 ? (
            <p className="text-xs text-slate-500">No leave requests match this filter.</p>
          ) : (
            <div className="space-y-3">
              {visibleLeaves.map((l) => (
                <div
                  key={l.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {l.employeeName}{" "}
                        <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                          ({l.employeeId})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {l.email} &middot; {l.leaveType} &middot; {l.startDate} to {l.endDate} (
                        {l.days} {l.days === 1 ? "day" : "days"})
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeCls(
                        l.status
                      )}`}
                    >
                      {l.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    Reason: {l.reason}
                  </p>
                  {l.status === "Pending" && (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        placeholder="Optional HR remarks..."
                        value={notes[l.id] || ""}
                        onChange={(e) => setNotes((p) => ({ ...p, [l.id]: e.target.value }))}
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => decide(l, "Approved")}
                          className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => decide(l, "Rejected")}
                          className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Policies & Calendar */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-1 text-lg font-semibold text-slate-900 dark:text-white">
              Leave Policies
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Annual leave quotas per employee.
            </p>
            <form onSubmit={savePolicies} className="space-y-3">
              {Object.entries(policies).map(([type, days]) => (
                <div key={type} className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {type}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={days}
                    onChange={(e) =>
                      setPolicies((p) => ({ ...p, [type]: Number(e.target.value) }))
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={savingPolicy}
                className="mt-2 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white shadow-md hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
              >
                {savingPolicy ? "Saving..." : "Save Leave Policies"}
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
              Approved Leave Calendar
            </h2>
            {calendarLeaves.length === 0 ? (
              <p className="text-xs text-slate-500">No approved leaves scheduled.</p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
                {calendarLeaves.slice(0, 12).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/30"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {c.employeeName} ({c.employeeId})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {c.leaveType} &middot; {c.startDate} to {c.endDate}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Employee Leave Balances */}
      <section className="overflow-x-auto rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Employee Leave Balances
        </h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 text-slate-500 dark:border-slate-800">
            <tr>
              <th className="py-2 pr-4">Employee ID</th>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Department</th>
              <th className="py-2 pr-4">Allocated</th>
              <th className="py-2 pr-4">Used</th>
              <th className="py-2">Remaining</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {employeeBalances.map((eb) => (
              <tr key={eb.employeeId}>
                <td className="py-2.5 pr-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {eb.employeeId}
                </td>
                <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">
                  {eb.name}
                </td>
                <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{eb.department}</td>
                <td className="py-2.5 pr-4">{eb.allocated}</td>
                <td className="py-2.5 pr-4 text-rose-600">{eb.used}</td>
                <td className="py-2.5 font-bold text-emerald-600">{eb.remaining}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
