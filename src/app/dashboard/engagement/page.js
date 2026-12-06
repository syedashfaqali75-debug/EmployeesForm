"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

const BADGES = ["Star Performer", "Team Player", "Innovator", "Customer Hero"];

export default function EngagementPage() {
  const router = useRouter();
  const toast = useToast();
  const [recognitions, setRecognitions] = useState([]);
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);

  const [toName, setToName] = useState("");
  const [badge, setBadge] = useState("Star Performer");
  const [points, setPoints] = useState("50");
  const [message, setMessage] = useState("");

  async function refreshEngagement() {
    const res = await fetch("/api/engagement", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRecognitions(data.recognitions || []);
      setSurveys(data.surveys || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/engagement", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setRecognitions(data.recognitions || []);
      setSurveys(data.surveys || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleGiveRecognition(e) {
    e.preventDefault();
    const res = await fetch("/api/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toName, badge, points: Number(points), message }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Error", data?.error || "Could not send recognition.");
      return;
    }
    toast.success("Badge Sent", data.message);
    setToName("");
    setMessage("");
    await refreshEngagement();
  }

  async function handleVote(surveyId, option) {
    const res = await fetch("/api/engagement", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ surveyId, option }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success("Voted", data.message);
      await refreshEngagement();
    }
  }

  async function handleNps(surveyId, npsScore) {
    const res = await fetch("/api/engagement", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ surveyId, npsScore }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success("e-NPS Recorded", data.message);
      await refreshEngagement();
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

  return (
    <PortalShell
      title="Engagement, Rewards & e-NPS"
      subtitle="Give recognition badges and reward points, vote in pulse surveys, and submit e-NPS feedback."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Give Recognition */}
        <form
          onSubmit={handleGiveRecognition}
          className="lg:col-span-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 space-y-4 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Give Recognition &amp; Badge
          </h2>
          <input
            type="text"
            placeholder="Colleague Name (e.g. Priya Sharma)"
            value={toName}
            onChange={(e) => setToName(e.target.value)}
            className={inputCls}
          />
          <div className="grid grid-cols-2 gap-3">
            <select value={badge} onChange={(e) => setBadge(e.target.value)} className={inputCls}>
              {BADGES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Points"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              className={inputCls}
            />
          </div>
          <textarea
            rows={2}
            placeholder="Write an appreciation note..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={inputCls}
          />
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Send Recognition
          </button>
        </form>

        {/* Surveys & e-NPS */}
        <section className="lg:col-span-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 space-y-4 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Pulse Survey &amp; e-NPS
          </h2>
          {surveys.map((s) => (
            <div key={s.id} className="space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {s.question}
              </p>
              <div className="space-y-2">
                {(s.options || []).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleVote(s.id, opt)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-medium text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-200"
                  >
                    <span>{opt}</span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {s.votes?.[opt] || 0} votes
                    </span>
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <p className="mb-2 text-xs font-semibold text-slate-500">
                  Rate e-NPS (0–10):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[0, 2, 4, 6, 8, 9, 10].map((score) => (
                    <button
                      key={score}
                      type="button"
                      onClick={() => handleNps(s.id, score)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>

      {/* Recognition Wall */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Recognition &amp; Badges Wall
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading recognitions...</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {recognitions.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex items-center justify-between">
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
    </PortalShell>
  );
}
