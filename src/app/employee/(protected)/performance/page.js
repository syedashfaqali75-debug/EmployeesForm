"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function EmployeePerformancePage() {
  const toast = useToast();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [selectedGoalId, setSelectedGoalId] = useState("");
  const [rating, setRating] = useState("4");
  const [progress, setProgress] = useState("80");
  const [selfAppraisal, setSelfAppraisal] = useState("");

  async function refresh() {
    const res = await fetch("/api/employee/performance", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setGoals(data.goals || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/performance", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        const list = data.goals || [];
        setGoals(list);
        if (list[0]) {
          setSelectedGoalId(list[0].id);
          setProgress(String(list[0].progress ?? 75));
        }
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmitSelfAppraisal(e) {
    e.preventDefault();
    if (!selectedGoalId) {
      toast.error("Select Goal", "Please select a goal for self-appraisal.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/employee/performance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: selectedGoalId,
          rating,
          progress: Number(progress),
          selfAppraisal,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Appraisal Error", data?.error || "Could not submit self-appraisal.");
        return;
      }
      toast.success("Self-Appraisal Saved", data.message);
      setSelfAppraisal("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Management"
        subtitle="View Goals and submit your Self-Appraisal."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* View Goals */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            View Goals ({goals.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading performance goals...</p>
          ) : goals.length === 0 ? (
            <p className="text-xs text-slate-500">No goals assigned yet.</p>
          ) : (
            <div className="space-y-4">
              {goals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="mr-2 rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {g.type}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {g.title}
                      </span>
                      <span className="ml-2 text-xs text-slate-400">{g.quarter}</span>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {g.progress}% &middot; {g.status}
                    </span>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                      style={{ width: `${g.progress}%` }}
                    />
                  </div>

                  {Array.isArray(g.feedback) && g.feedback.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-3 text-xs dark:border-slate-800">
                      {g.feedback.map((f, idx) => (
                        <li key={idx} className="text-slate-600 dark:text-slate-400">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            [{f.type}] {f.reviewer}:
                          </span>{" "}
                          {f.note}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Self-Appraisal */}
        <form
          onSubmit={handleSubmitSelfAppraisal}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Self-Appraisal</h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Goal *
            </label>
            <select
              value={selectedGoalId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedGoalId(id);
                const found = goals.find((item) => item.id === id);
                if (found) setProgress(String(found.progress ?? 0));
              }}
              className={inputCls}
            >
              <option value="">Choose a goal...</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.type}] {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Self Rating (1–5)
              </label>
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className={inputCls}
              >
                <option value="5">5 - Outstanding</option>
                <option value="4">4 - Exceeds Expectations</option>
                <option value="3">3 - Meets Expectations</option>
                <option value="2">2 - Developing</option>
                <option value="1">1 - Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Goal Completion (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Self-Appraisal Summary *
            </label>
            <textarea
              rows={4}
              value={selfAppraisal}
              onChange={(e) => setSelfAppraisal(e.target.value)}
              placeholder="Summarize your achievements, key deliverables, and outcomes..."
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Submitting..." : "Submit Self-Appraisal"}
          </button>
        </form>
      </div>
    </div>
  );
}
