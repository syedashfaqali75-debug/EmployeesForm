"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

export default function PerformancePage() {
  const router = useRouter();
  const toast = useToast();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [type, setType] = useState("OKR");
  const [quarter, setQuarter] = useState("Q4 2026");

  const [feedbackGoalId, setFeedbackGoalId] = useState("");
  const [feedbackType, setFeedbackType] = useState("Continuous Feedback");
  const [feedbackNote, setFeedbackNote] = useState("");

  async function refreshGoals() {
    const res = await fetch("/api/performance", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setGoals(data.goals || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/performance", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setGoals(data.goals || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleCreateGoal(e) {
    e.preventDefault();
    const res = await fetch("/api/performance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, type, quarter }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Goal Error", data?.error || "Could not create goal.");
      return;
    }
    toast.success("Goal Added", data.message);
    setTitle("");
    await refreshGoals();
  }

  async function handleAddFeedback(e) {
    e.preventDefault();
    if (!feedbackGoalId || !feedbackNote.trim()) {
      toast.error("Missing Fields", "Select a goal and enter feedback.");
      return;
    }
    const res = await fetch("/api/performance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        goalId: feedbackGoalId,
        feedbackType,
        feedbackNote,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Feedback Error", data?.error || "Could not add feedback.");
      return;
    }
    toast.success("Feedback Saved", data.message);
    setFeedbackNote("");
    await refreshGoals();
  }

  async function handleProgressBump(goal) {
    const next = Math.min(100, goal.progress + 10);
    const res = await fetch("/api/performance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goalId: goal.id, progress: next }),
    });
    if (res.ok) {
      toast.success("Progress Updated", `Updated to ${next}%`);
      await refreshGoals();
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

  return (
    <PortalShell
      title="Performance & Goals"
      subtitle="Track OKRs and KPIs, continuous feedback, mid-year & annual appraisals, and peer/manager reviews."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add OKR / KPI */}
        <form
          onSubmit={handleCreateGoal}
          className="lg:col-span-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 space-y-4 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Create OKR / KPI
          </h2>
          <input
            type="text"
            placeholder="e.g. Reduce API latency by 30%"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />
          <div className="grid grid-cols-2 gap-3">
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
              <option value="OKR">OKR</option>
              <option value="KPI">KPI</option>
            </select>
            <input
              type="text"
              value={quarter}
              onChange={(e) => setQuarter(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Add Goal
          </button>
        </form>

        {/* Continuous Feedback & Appraisals */}
        <form
          onSubmit={handleAddFeedback}
          className="lg:col-span-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 space-y-4 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Feedback &amp; Appraisal Review
          </h2>
          <select
            value={feedbackGoalId}
            onChange={(e) => setFeedbackGoalId(e.target.value)}
            className={inputCls}
          >
            <option value="">Select goal...</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                [{g.type}] {g.title}
              </option>
            ))}
          </select>
          <select
            value={feedbackType}
            onChange={(e) => setFeedbackType(e.target.value)}
            className={inputCls}
          >
            <option value="Continuous Feedback">Continuous Feedback</option>
            <option value="Mid-Year Appraisal">Mid-Year Appraisal</option>
            <option value="Annual Appraisal">Annual Appraisal</option>
            <option value="Peer Review">Peer Review</option>
            <option value="Manager Review">Manager Review</option>
          </select>
          <input
            type="text"
            placeholder="Write review or feedback note..."
            value={feedbackNote}
            onChange={(e) => setFeedbackNote(e.target.value)}
            className={inputCls}
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Submit Review
          </button>
        </form>
      </div>

      {/* Goals List */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Active OKRs, KPIs &amp; Reviews
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading goals...</p>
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
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {g.progress}% &middot; {g.status}
                    </span>
                    {g.progress < 100 && (
                      <button
                        type="button"
                        onClick={() => handleProgressBump(g)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        +10%
                      </button>
                    )}
                  </div>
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
    </PortalShell>
  );
}
