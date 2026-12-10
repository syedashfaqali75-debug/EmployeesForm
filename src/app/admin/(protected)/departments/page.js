"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminDepartmentsPage() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState(null);

  async function refresh() {
    const res = await fetch("/api/admin/departments", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok) setDepartments(data.departments || []);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/departments", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok) setDepartments(data.departments || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const url = editing ? `/api/admin/departments/${editing.id}` : "/api/admin/departments";
    const method = editing ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Department Error", data?.error || "Could not save department.");
      return;
    }
    toast.success(editing ? "Department Updated" : "Department Created", data.message);
    setName("");
    setDescription("");
    setEditing(null);
    await refresh();
  }

  async function handleDelete(dept) {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    const res = await fetch(`/api/admin/departments/${dept.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Cannot Delete", data?.error || "Could not delete department.");
      return;
    }
    toast.success("Deleted", data.message);
    await refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        subtitle="Create, rename, and organize company departments."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editing ? `Edit "${editing.name}"` : "Add Department"}
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Department Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Product Design"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Team responsibilities..."
              className={inputCls}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              {editing ? "Save Changes" : "Create Department"}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setName("");
                  setDescription("");
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            All Departments ({departments.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading departments...</p>
          ) : (
            <div className="space-y-3">
              {departments.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{d.name}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {d.description || "No description"} &middot; {d.employeeCount}{" "}
                      {d.employeeCount === 1 ? "employee" : "employees"}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(d);
                        setName(d.name);
                        setDescription(d.description || "");
                      }}
                      className="rounded-lg bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
                    >
                      Rename / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(d)}
                      className="rounded-lg bg-rose-50 px-3 py-1 font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
