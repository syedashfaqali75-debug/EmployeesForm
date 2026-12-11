"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminPerformancePage() {
  const toast = useToast();
  const [goals, setGoals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [targetEmail, setTargetEmail] = useState("global@employeesform.in");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("KPI");
  const [quarter, setQuarter] = useState("Q4 2026");

  const [reviewGoalId, setReviewGoalId] = useState("");
  const [rating, setRating] = useState("4");
  const [reviewNote, setReviewNote] = useState("");

  async function refresh() {
    const res = await fetch("/api/admin/performance", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      const list = data.goals || [];
      setGoals(list);
      setEmployees(data.employees || []);
      if (!reviewGoalId && list[0]) setReviewGoalId(list[0].id);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/performance", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        const list = data.goals || [];
        setGoals(list);
        setEmployees(data.employees || []);
        if (list[0]) setReviewGoalId(list[0].id);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSetKpi(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/performance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: targetEmail, title, type, quarter }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("KPI Error", data?.error || "Could not set KPI.");
      return;
    }
    toast.success("KPI Set", data.message);
    setTitle("");
    await refresh();
  }

  async function handleReviewAppraisal(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/performance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goalId: reviewGoalId, rating, reviewNote }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Review Error", data?.error || "Could not submit appraisal review.");
      return;
    }
    toast.success("Appraisal Reviewed", data.message);
    setReviewNote("");
    await refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Management"
        subtitle="Set KPIs & OKRs for employees and Review Appraisals."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Set KPIs */}
        <form
          onSubmit={handleSetKpi}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Set KPIs</h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Assign To
            </label>
            <select
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              className={inputCls}
            >
              <option value="global@employeesform.in">All Employees (Company-wide KPI)</option>
              {employees.map((e) => (
                <option key={e.id} value={e.email}>
                  {e.employeeId} — {e.name} ({e.department})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              KPI / Goal Title *
            </label>
            <input
              type="text"
              placeholder="e.g. Achieve 98% customer ticket SLA compliance"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
              <option value="KPI">KPI</option>
              <option value="OKR">OKR</option>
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
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white"
          >
            Set KPI
          </button>
        </form>

        {/* Review Appraisals */}
        <form
          onSubmit={handleReviewAppraisal}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Review Appraisals
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Employee KPI / Appraisal *
            </label>
            <select
              value={reviewGoalId}
              onChange={(e) => setReviewGoalId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select KPI / Goal...</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.employeeName}] {g.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              HR Appraisal Rating (1–5)
            </label>
            <select value={rating} onChange={(e) => setRating(e.target.value)} className={inputCls}>
              <option value="5">5 - Outstanding</option>
              <option value="4">4 - Exceeds Expectations</option>
              <option value="3">3 - Meets Expectations</option>
              <option value="2">2 - Developing</option>
              <option value="1">1 - Needs Improvement</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              HR Review Feedback *
            </label>
            <textarea
              rows={2}
              placeholder="Write official HR / Manager appraisal feedback..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Submit Appraisal Review
          </button>
        </form>
      </div>

      {/* KPIs & Self-Appraisals List */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          KPIs &amp; Employee Self-Appraisals ({goals.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading KPIs and appraisals...</p>
        ) : goals.length === 0 ? (
          <p className="text-xs text-slate-500">No KPIs set yet.</p>
        ) : (
          <div className="space-y-3.5">
            {goals.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="mr-2 rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {g.type}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">{g.title}</span>
                    <span className="ml-2 text-slate-500">
                      &middot; {g.employeeName} ({g.employeeId}) &middot; {g.quarter}
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {g.progress}% &middot; {g.status}
                  </span>
                </div>

                {Array.isArray(g.feedback) && g.feedback.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-slate-800">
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
    </div>
  );
}
