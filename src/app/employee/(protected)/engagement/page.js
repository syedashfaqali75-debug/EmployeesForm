"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const BADGES = ["Star Performer", "Team Player", "Innovator", "Customer Hero"];
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function EmployeeEngagementPage() {
  const toast = useToast();
  const [recognitions, setRecognitions] = useState([]);
  const [colleagues, setColleagues] = useState([]);
  const [myRewards, setMyRewards] = useState({ receivedPoints: 0, givenCount: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [toName, setToName] = useState("");
  const [badge, setBadge] = useState("Star Performer");
  const [points, setPoints] = useState("50");
  const [message, setMessage] = useState("");

  async function refresh() {
    const res = await fetch("/api/employee/engagement", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setRecognitions(data.recognitions || []);
      setColleagues(data.colleagues || []);
      if (data.myRewards) setMyRewards(data.myRewards);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/engagement", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setRecognitions(data.recognitions || []);
        setColleagues(data.colleagues || []);
        if (data.myRewards) setMyRewards(data.myRewards);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleGiveRecognition(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/employee/engagement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toName, badge, points: Number(points), message }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Error", data?.error || "Could not send recognition.");
        return;
      }
      toast.success("Recognition Sent", data.message);
      setToName("");
      setMessage("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Engagement & Recognition"
        subtitle="Give Recognition to colleagues and View Rewards."
      />

      {/* View Rewards Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">My Reward Points Earned</p>
          <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {myRewards.receivedPoints} pts
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">Recognitions Given by Me</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {myRewards.givenCount}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-medium text-slate-500">Team Recognitions Wall</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {recognitions.length}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Give Recognition */}
        <form
          onSubmit={handleGiveRecognition}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Give Recognition
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Colleague Name *
            </label>
            <input
              type="text"
              list="colleague-suggestions"
              placeholder="Select or type colleague name..."
              value={toName}
              onChange={(e) => setToName(e.target.value)}
              className={inputCls}
            />
            <datalist id="colleague-suggestions">
              {colleagues.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.employeeId} — {c.department}
                </option>
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Award Badge
              </label>
              <select
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className={inputCls}
              >
                {BADGES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reward Points
              </label>
              <input
                type="number"
                min="10"
                max="500"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Appreciation Message *
            </label>
            <textarea
              rows={3}
              placeholder="Share why this colleague deserves recognition..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Sending..." : "Give Recognition"}
          </button>
        </form>

        {/* View Rewards & Recognitions */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            View Rewards &amp; Recognition Wall
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading rewards...</p>
          ) : recognitions.length === 0 ? (
            <p className="text-xs text-slate-500">No recognitions posted yet.</p>
          ) : (
            <div className="space-y-3">
              {recognitions.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {r.fromName} &rarr; {r.toName}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      {r.badge} (+{r.points} pts)
                    </span>
                  </div>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">{r.message}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
