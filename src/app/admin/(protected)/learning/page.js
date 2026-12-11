"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminLearningPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Technical");
  const [duration, setDuration] = useState("3h 00m");
  const [isMandatory, setIsMandatory] = useState(false);

  const [courseId, setCourseId] = useState("");
  const [assignee, setAssignee] = useState("All Employees");
  const [dueDate, setDueDate] = useState("");

  async function refresh() {
    const res = await fetch("/api/admin/learning", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setCourses(data.courses || []);
      setEmployees(data.employees || []);
      setAssignments(data.assignments || []);
      if (!courseId && data.courses?.[0]) setCourseId(data.courses[0].id);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/learning", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        const list = data.courses || [];
        setCourses(list);
        setEmployees(data.employees || []);
        setAssignments(data.assignments || []);
        if (list[0]) setCourseId(list[0].id);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateCourse(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/learning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, category, duration, isMandatory }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Course Error", data?.error || "Could not create course.");
      return;
    }
    toast.success("Course Created", data.message);
    setTitle("");
    await refresh();
  }

  async function handleAssignTraining(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/learning", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, assignee, dueDate }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Assignment Error", data?.error || "Could not assign training.");
      return;
    }
    toast.success("Training Assigned", data.message);
    await refresh();
  }

  async function handleDeleteCourse(id) {
    const res = await fetch(`/api/admin/learning?id=${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete Error", data?.error || "Could not delete course.");
      return;
    }
    toast.success("Deleted", data.message);
    await refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning & Development"
        subtitle="Create Courses and Assign Training to employees."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create Courses */}
        <form
          onSubmit={handleCreateCourse}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Create Courses</h2>
          <input
            type="text"
            placeholder="Course Title (e.g. Cloud Architecture Bootcamp)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={inputCls}
            >
              <option value="Technical">Technical</option>
              <option value="Compliance">Compliance</option>
              <option value="Leadership">Leadership</option>
              <option value="Onboarding">Onboarding</option>
            </select>
            <input
              type="text"
              placeholder="Duration (e.g. 3h 30m)"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={inputCls}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isMandatory}
              onChange={(e) => setIsMandatory(e.target.checked)}
              className="rounded border-slate-300"
            />
            Mandatory Compliance Training
          </label>
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white"
          >
            Create Course
          </button>
        </form>

        {/* Assign Training */}
        <form
          onSubmit={handleAssignTraining}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Assign Training</h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Course *
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className={inputCls}
            >
              <option value="">Choose course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.category})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Assign To *
              </label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className={inputCls}
              >
                <option value="All Employees">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={`${e.name} (${e.employeeId})`}>
                    {e.employeeId} — {e.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Completion Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Assign Training
          </button>

          {assignments.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Recent Assignments ({assignments.length})
              </p>
              {assignments.slice(0, 4).map((a) => (
                <p key={a.id} className="text-slate-500">
                  &bull; <span className="font-medium text-slate-800 dark:text-slate-200">{a.courseTitle}</span>{" "}
                  &rarr; {a.assignee} (Due: {a.dueDate})
                </p>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Course Catalog */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Training Catalog ({courses.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading courses...</p>
        ) : courses.length === 0 ? (
          <p className="text-xs text-slate-500">No training courses created yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {courses.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{c.title}</p>
                  <p className="mt-0.5 text-slate-500">
                    {c.category} &middot; {c.duration} &middot; {c.status} ({c.progress}%)
                  </p>
                  {c.isMandatory && (
                    <span className="mt-1.5 inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      Mandatory
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCourse(c.id)}
                  className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
