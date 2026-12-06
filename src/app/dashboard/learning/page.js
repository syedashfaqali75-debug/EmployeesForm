"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

export default function LearningPage() {
  const router = useRouter();
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  async function refreshCourses() {
    const res = await fetch("/api/learning", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCourses(data.courses || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/learning", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setCourses(data.courses || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  async function updateProgress(course, nextProgress) {
    const res = await fetch("/api/learning", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course.id, progress: nextProgress }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Update Failed", data?.error || "Could not update course.");
      return;
    }
    toast.success("Learning Updated", data.message);
    await refreshCourses();
  }

  return (
    <PortalShell
      title="Learning (LMS)"
      subtitle="Complete courses, mandatory compliance training, and earn verified certifications."
    >
      {loading ? (
        <p className="text-sm text-slate-500">Loading courses...</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {courses.map((c) => (
            <section
              key={c.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                    {c.category}
                  </span>
                  {c.isMandatory && (
                    <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      Mandatory
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  {c.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Duration: {c.duration} &middot; Status: {c.status}
                </p>

                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs font-medium">
                    <span className="text-slate-500">Progress</span>
                    <span className="text-indigo-600 dark:text-indigo-400">{c.progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                      style={{ width: `${c.progress}%` }}
                    />
                  </div>
                </div>

                {c.certificateId && (
                  <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 font-mono text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Certificate: {c.certificateId}
                  </p>
                )}
              </div>

              <div className="mt-5 flex gap-2">
                {c.progress < 100 && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateProgress(c, Math.min(100, c.progress + 25))}
                      className="flex-1 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      +25% Progress
                    </button>
                    <button
                      type="button"
                      onClick={() => updateProgress(c, 100)}
                      className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2 text-xs font-semibold text-white"
                    >
                      Complete
                    </button>
                  </>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
