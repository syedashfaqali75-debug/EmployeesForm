"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function EmployeeProfilePage() {
  const toast = useToast();
  const [emp, setEmp] = useState(null);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [emergency, setEmergency] = useState({ name: "", relation: "", phone: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch("/api/employee/me", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data?.employee) {
        setEmp(data.employee);
        setPhone(data.employee.phone || "");
        setAddress(data.employee.address || "");
        setEmergency(data.employee.emergencyContact || { name: "", relation: "", phone: "" });
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/employee/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, address, emergencyContact: emergency }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Update Failed", data?.error || "Could not update profile.");
        return;
      }
      setEmp(data.employee);
      toast.success("Profile Updated", data.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        subtitle="View your official employee record and update your contact details."
      />

      {loading ? (
        <p className="text-xs text-slate-500">Loading profile...</p>
      ) : !emp ? (
        <p className="text-xs text-slate-500">Employee profile not found.</p>
      ) : (
        <>
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
              Official Details (Managed by Admin)
            </h2>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
                <dt className="text-slate-500">Employee ID</dt>
                <dd className="mt-0.5 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {emp.employeeId}
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{emp.name}</dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
                <dt className="text-slate-500">Work Email</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{emp.email}</dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
                <dt className="text-slate-500">Department</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {emp.department}
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
                <dt className="text-slate-500">Job Title</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {emp.jobTitle}
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/50">
                <dt className="text-slate-500">Gender</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{emp.gender}</dd>
              </div>
            </dl>
          </section>

          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80"
          >
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Editable Contact Information
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  value={emergency.name}
                  onChange={(e) => setEmergency((p) => ({ ...p, name: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Emergency Relation
                </label>
                <input
                  type="text"
                  value={emergency.relation}
                  onChange={(e) => setEmergency((p) => ({ ...p, relation: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Emergency Phone
                </label>
                <input
                  type="tel"
                  value={emergency.phone}
                  onChange={(e) => setEmergency((p) => ({ ...p, phone: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Residential Address *
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Contact Details"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
