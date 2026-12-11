"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const FILTERS = ["All", "Pending", "Approved", "Rejected"];
const POLICY_KEYS = ["Casual Leave", "Sick Leave", "Earned Leave", "Comp-off", "WFH"];
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminLeavesPage() {
  const toast = useToast();
  const [leaves, setLeaves] = useState([]);
  const [policies, setPolicies] = useState({
    "Casual Leave": 12,
    "Sick Leave": 10,
    "Earned Leave": 15,
    "Comp-off": 10,
    WFH: 12,
  });
  const [filter, setFilter] = useState("All");
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  async function fetchLeaves(statusFilter = filter) {
    const query = statusFilter === "All" ? "" : `?status=${statusFilter}`;
    const res = await fetch(`/api/admin/leaves${query}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setLeaves(data.leaves || []);
      if (data.policies) setPolicies(data.policies);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/leaves", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setLeaves(data.leaves || []);
        if (data.policies) setPolicies(data.policies);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleDecision(leave, status) {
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
    toast.success("Leave Updated", data.message);
    await fetchLeaves();
  }

  async function handleSavePolicies(e) {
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
      toast.success("Policies Configured", data.message);
      if (data.policies) setPolicies(data.policies);
    } finally {
      setSavingPolicy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        subtitle="Approve / Reject Leaves and Configure Leave Policies."
      >
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                fetchLeaves(f);
              }}
              className={[
                "rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
                filter === f
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
              ].join(" ")}
            >
              {f}
            </button>
          ))}
        </div>
      </PageHeader>

      {/* Configure Leave Policies */}
      <form
        onSubmit={handleSavePolicies}
        className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Configure Leave Policies (Annual Days Quota)
            </h2>
            <p className="text-xs text-slate-500">
              Updated policy quotas apply immediately to Employee Portal leave balances.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingPolicy}
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            {savingPolicy ? "Saving..." : "Save Leave Policies"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {POLICY_KEYS.map((key) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {key}
              </label>
              <input
                type="number"
                min="0"
                max="365"
                value={policies[key] ?? 0}
                onChange={(e) => setPolicies((p) => ({ ...p, [key]: Number(e.target.value) }))}
                className={inputCls}
              />
            </div>
          ))}
        </div>
      </form>

      {/* Approve / Reject Leaves */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Approve / Reject Leave Requests ({leaves.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading leave requests...</p>
        ) : leaves.length === 0 ? (
          <p className="text-xs text-slate-500">No leave requests found.</p>
        ) : (
          <div className="space-y-3.5">
            {leaves.map((l) => (
              <div
                key={l.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {l.employeeName}{" "}
                      <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        ({l.employeeId})
                      </span>
                    </p>
                    <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">
                      {l.leaveType} &middot; {l.startDate} to {l.endDate} ({l.days}{" "}
                      {l.days === 1 ? "day" : "days"})
                    </p>
                    <p className="mt-1 text-slate-500 dark:text-slate-400">Reason: {l.reason}</p>
                    {l.adminNote && (
                      <p className="mt-1 text-indigo-600 dark:text-indigo-400">
                        HR Note: {l.adminNote}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
                      l.status === "Approved"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : l.status === "Rejected"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {l.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                  <input
                    type="text"
                    placeholder="Optional HR review note..."
                    value={notes[l.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [l.id]: e.target.value }))}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleDecision(l, "Approved")}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(l, "Rejected")}
                    className="rounded-xl bg-rose-600 px-3.5 py-1.5 font-semibold text-white hover:bg-rose-500"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
