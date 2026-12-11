"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const REWARD_BADGES = [
  "Employee of the Month",
  "Star Performer",
  "Leadership Excellence",
  "Innovation Award",
  "Customer Champion",
];

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminEngagementPage() {
  const toast = useToast();
  const [recognitions, setRecognitions] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [toName, setToName] = useState("");
  const [badge, setBadge] = useState("Employee of the Month");
  const [points, setPoints] = useState("200");
  const [message, setMessage] = useState("");

  async function refresh() {
    const res = await fetch("/api/admin/engagement", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setRecognitions(data.recognitions || []);
      setEmployees(data.employees || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/engagement", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setRecognitions(data.recognitions || []);
        const empList = data.employees || [];
        setEmployees(empList);
        if (empList[0]) setToName(empList[0].name);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateReward(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toName, badge, points: Number(points), message }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Reward Error", data?.error || "Could not create reward.");
      return;
    }
    toast.success("Reward Created", data.message);
    setMessage("");
    await refresh();
  }

  async function handleRemove(id) {
    const res = await fetch(`/api/admin/engagement?id=${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete Error", data?.error || "Could not remove recognition.");
      return;
    }
    toast.success("Removed", data.message);
    await refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Engagement & Recognition"
        subtitle="Create Rewards and Manage Employee Recognition."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create Rewards */}
        <form
          onSubmit={handleCreateReward}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Create Rewards</h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Recipient Employee *
            </label>
            {employees.length > 0 ? (
              <select
                value={toName}
                onChange={(e) => setToName(e.target.value)}
                className={inputCls}
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.name}>
                    {e.name} ({e.employeeId} — {e.department})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="Employee full name"
                value={toName}
                onChange={(e) => setToName(e.target.value)}
                className={inputCls}
              />
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reward Title
              </label>
              <select
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className={inputCls}
              >
                {REWARD_BADGES.map((b) => (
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
                max="2000"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Official Citation *
            </label>
            <textarea
              rows={3}
              placeholder="Write official HR recognition & reward citation..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white"
          >
            Issue Reward
          </button>
        </form>

        {/* Manage Recognition */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Manage Recognition ({recognitions.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading recognitions...</p>
          ) : recognitions.length === 0 ? (
            <p className="text-xs text-slate-500">No rewards or recognitions issued yet.</p>
          ) : (
            <div className="space-y-3">
              {recognitions.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {r.fromName} &rarr; {r.toName}
                      </span>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                        {r.badge} (+{r.points} pts)
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-400">{r.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(r.id)}
                    className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
