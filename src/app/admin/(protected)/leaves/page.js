"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const STATUS_TABS = ["All", "Pending", "Approved", "Rejected", "Cancelled"];

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminLeavesPage() {
  const toast = useToast();
  const [leaves, setLeaves] = useState([]);
  const [policies, setPolicies] = useState({});
  const [settings, setSettings] = useState({
    location: "HQ Main Campus",
    carryForwardCap: 10,
    clientSpecificDays: 24,
    proRataEnabled: true,
    holidays: [],
  });
  const [newHoliday, setNewHoliday] = useState({ date: "", name: "" });
  const [overview, setOverview] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    onLeaveToday: 0,
  });
  const [employeeBalances, setEmployeeBalances] = useState([]);
  const [calendarLeaves, setCalendarLeaves] = useState([]);

  const [filter, setFilter] = useState("Pending");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [assigningEmp, setAssigningEmp] = useState({
    employeeId: "",
    name: "",
    email: "",
    reportingManager: "HR / Admin",
    joiningDate: "",
    proRataEnabled: true,
    customAllocated: "",
  });
  const [savingAssignment, setSavingAssignment] = useState(false);

  function selectEmpForAssignment(eb) {
    if (!eb) return;
    setAssigningEmp({
      employeeId: eb.employeeId,
      name: eb.name,
      email: eb.email,
      reportingManager: eb.reportingManager || "HR / Admin",
      joiningDate: eb.joiningDate || "",
      proRataEnabled: eb.proRataEnabled !== false,
      customAllocated:
        eb.customAllocated !== null && eb.customAllocated !== undefined
          ? String(eb.customAllocated)
          : "",
    });
  }

  async function saveAssignment(e) {
    e.preventDefault();
    if (!assigningEmp?.email) {
      toast.error("Select Employee", "Please select an employee first.");
      return;
    }
    setSavingAssignment(true);
    try {
      const res = await fetch("/api/admin/leaves", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: assigningEmp.email,
          reportingManager: assigningEmp.reportingManager,
          joiningDate: assigningEmp.joiningDate,
          proRataEnabled: assigningEmp.proRataEnabled,
          customAllocated: assigningEmp.customAllocated,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Assignment Failed", data?.error || "Could not save assignment.");
        return;
      }
      toast.success("Prorata Leave Assignment Saved", data.message);
      await load();
    } finally {
      setSavingAssignment(false);
    }
  }

  async function load(status = filter) {
    const qs = status && status !== "All" ? `?status=${encodeURIComponent(status)}` : "";
    const res = await fetch(`/api/admin/leaves${qs}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setLeaves(data.leaves || []);
      setPolicies(data.policies || {});
      if (data.settings) setSettings(data.settings);
      if (data.overview) setOverview(data.overview);
      setEmployeeBalances(data.employeeBalances || []);
      if (!assigningEmp.email && data.employeeBalances?.length > 0) {
        selectEmpForAssignment(data.employeeBalances[0]);
      }
      setCalendarLeaves(data.calendarLeaves || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/leaves?status=Pending", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setLeaves(data.leaves || []);
        setPolicies(data.policies || {});
        if (data.settings) setSettings(data.settings);
        if (data.overview) setOverview(data.overview);
        setEmployeeBalances(data.employeeBalances || []);
        if (data.employeeBalances?.length > 0) {
          const first = data.employeeBalances[0];
          setAssigningEmp({
            employeeId: first.employeeId,
            name: first.name,
            email: first.email,
            reportingManager: first.reportingManager || "HR / Admin",
            joiningDate: first.joiningDate || "",
            proRataEnabled: first.proRataEnabled !== false,
            customAllocated:
              first.customAllocated !== null && first.customAllocated !== undefined
                ? String(first.customAllocated)
                : "",
          });
        }
        setCalendarLeaves(data.calendarLeaves || []);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function decide(leave, status) {
    if (!window.confirm(`${status} ${leave.leaveType} for ${leave.employeeName}?`)) return;
    const res = await fetch(`/api/admin/leaves/${leave.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, adminNote: notes[leave.id] || "" }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Action Failed", data?.error || "Could not update leave.");
      return;
    }
    toast.success(`Leave ${status}`, data.message);
    await load(filter);
  }

  async function savePolicies(e) {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const res = await fetch("/api/admin/leaves", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policies, settings }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Policy Error", data?.error || "Could not save leave policies.");
        return;
      }
      toast.success("Policies & Rules Updated", data.message);
      if (data.policies) setPolicies(data.policies);
      if (data.settings) setSettings(data.settings);
    } finally {
      setSavingPolicy(false);
    }
  }

  const visibleLeaves = leaves.filter((l) => {
    if (typeFilter !== "All" && l.leaveType !== typeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        String(l.employeeName || "").toLowerCase().includes(q) ||
        String(l.employeeId || "").toLowerCase().includes(q) ||
        String(l.email || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const badgeCls = (status) => {
    if (status === "Approved")
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    if (status === "Rejected")
      return "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    if (status === "Cancelled")
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
    return "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Administration"
        subtitle="Overview, approve/reject employee leave requests, manage balances & policies, view leave calendar, and export reports."
      >
        <a
          href="/api/admin/leaves?format=csv"
          download="leave-report.csv"
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:from-indigo-500 hover:to-violet-500"
        >
          Export Leave Report (CSV)
        </a>
      </PageHeader>

      {/* Overview Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Total Requests", value: overview.total, cls: "text-indigo-600 dark:text-indigo-400" },
          { label: "Pending", value: overview.pending, cls: "text-amber-600 dark:text-amber-400" },
          { label: "Approved", value: overview.approved, cls: "text-emerald-600 dark:text-emerald-400" },
          { label: "Rejected", value: overview.rejected, cls: "text-rose-600 dark:text-rose-400" },
          { label: "On Leave Today", value: overview.onLeaveToday, cls: "text-sky-600 dark:text-sky-400" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className={`mt-1 text-2xl font-extrabold ${s.cls}`}>{s.value}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Leave Requests Queue */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Leave Applications ({visibleLeaves.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFilter(t);
                    load(t);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    filter === t
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Search by employee name, ID, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={inputCls}
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className={inputCls}
            >
              <option value="All">All Leave Types</option>
              {Object.keys(policies).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading leave requests...</p>
          ) : visibleLeaves.length === 0 ? (
            <p className="text-xs text-slate-500">No leave requests match this filter.</p>
          ) : (
            <div className="space-y-3">
              {visibleLeaves.map((l) => (
                <div
                  key={l.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {l.employeeName}{" "}
                        <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                          ({l.employeeId})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {l.email} &middot; {l.leaveType} &middot; {l.startDate} to {l.endDate} (
                        {l.days} {l.days === 1 ? "day" : "days"})
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeCls(
                        l.status
                      )}`}
                    >
                      {l.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    Reason: {l.reason}
                  </p>
                  {l.status === "Pending" && (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        placeholder="Optional HR remarks..."
                        value={notes[l.id] || ""}
                        onChange={(e) => setNotes((p) => ({ ...p, [l.id]: e.target.value }))}
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => decide(l, "Approved")}
                          className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => decide(l, "Rejected")}
                          className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Policies & Calendar */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-1 text-lg font-semibold text-slate-900 dark:text-white">
              Leave Policies &amp; Rules
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Leave types, location, holidays, client-specific quota, carry forward &amp; prorata leave assignment.
            </p>
            <form onSubmit={savePolicies} className="space-y-3">
              {Object.entries(policies).map(([type, days]) => (
                <div key={type} className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {type}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={days}
                    onChange={(e) =>
                      setPolicies((p) => ({ ...p, [type]: Number(e.target.value) }))
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              ))}

              <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Location
                  </label>
                  <input
                    type="text"
                    value={settings.location}
                    onChange={(e) => setSettings((s) => ({ ...s, location: e.target.value }))}
                    className="w-40 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Fixed Yearly Leave (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={settings.fixedYearlyLeaveDays ?? 24}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        fixedYearlyLeaveDays: Number(e.target.value),
                      }))
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Monthly Leave (Days/Mo)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={31}
                    value={settings.monthlyLeaveAllowance ?? 2}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        monthlyLeaveAllowance: Number(e.target.value),
                      }))
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Client Specific (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={settings.clientSpecificDays}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, clientSpecificDays: Number(e.target.value) }))
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Carry Forward Cap
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={settings.carryForwardCap}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, carryForwardCap: Number(e.target.value) }))
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <label className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Joining Prorata Leave Assignment</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.proRataEnabled)}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, proRataEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                </label>

                <div className="pt-1">
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Holidays ({(settings.holidays || []).length})
                  </p>
                  <div className="mb-2 flex gap-1.5">
                    <input
                      type="date"
                      value={newHoliday.date}
                      onChange={(e) => setNewHoliday((h) => ({ ...h, date: e.target.value }))}
                      className="w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Holiday name"
                      value={newHoliday.name}
                      onChange={(e) => setNewHoliday((h) => ({ ...h, name: e.target.value }))}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newHoliday.date || !newHoliday.name.trim()) return;
                        setSettings((s) => ({
                          ...s,
                          holidays: [...(s.holidays || []), { ...newHoliday, name: newHoliday.name.trim() }],
                        }));
                        setNewHoliday({ date: "", name: "" });
                      }}
                      className="rounded-lg bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Add
                    </button>
                  </div>
                  <div className="max-h-24 space-y-1 overflow-y-auto text-[11px]">
                    {(settings.holidays || []).map((h, i) => (
                      <div key={`${h.date}-${i}`} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span>{h.date} &middot; {h.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSettings((s) => ({
                              ...s,
                              holidays: (s.holidays || []).filter((_, idx) => idx !== i),
                            }))
                          }
                          className="text-rose-500 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPolicy}
                className="mt-2 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white shadow-md hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
              >
                {savingPolicy ? "Saving..." : "Save Leave Policies & Rules"}
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
              Approved Leave Calendar
            </h2>
            {calendarLeaves.length === 0 ? (
              <p className="text-xs text-slate-500">No approved leaves scheduled.</p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
                {calendarLeaves.slice(0, 12).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/30"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {c.employeeName} ({c.employeeId})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {c.leaveType} &middot; {c.startDate} to {c.endDate}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Reporting Manager -> Emp -> Joining -> Prorata Leave Assignment */}
      <section className="overflow-x-auto rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              REPORTING MANAGER &rarr; EMP &rarr; JOINING &rarr; PRORATA LEAVE ASSIGNMENT
            </span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
              Reporting Manager &amp; Prorata Leave Assignment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select Reporting Manager, Emp, Joining Date, and Prorata Leave Assignment to calculate and assign leave balance.
            </p>
          </div>
        </div>

        <form
          onSubmit={saveAssignment}
          className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-indigo-900/60 dark:bg-indigo-950/30"
        >
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              1. Reporting Manager
            </label>
            <input
              type="text"
              value={assigningEmp.reportingManager}
              onChange={(e) =>
                setAssigningEmp((p) => ({ ...p, reportingManager: e.target.value }))
              }
              placeholder="e.g. Syed Ashfaq Ali"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              2. Emp
            </label>
            <select
              value={assigningEmp.email}
              onChange={(e) => {
                const found = employeeBalances.find((eb) => eb.email === e.target.value);
                if (found) selectEmpForAssignment(found);
              }}
              className={inputCls}
            >
              {employeeBalances.length === 0 ? (
                <option value="">No employees loaded</option>
              ) : (
                employeeBalances.map((eb) => (
                  <option key={eb.employeeId} value={eb.email}>
                    {eb.name} ({eb.employeeId})
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              3. Joining
            </label>
            <input
              type="date"
              value={assigningEmp.joiningDate}
              onChange={(e) =>
                setAssigningEmp((p) => ({ ...p, joiningDate: e.target.value }))
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              4. Prorata Leave Assignment (Days)
            </label>
            <input
              type="number"
              min={0}
              max={365}
              value={assigningEmp.customAllocated}
              onChange={(e) =>
                setAssigningEmp((p) => ({ ...p, customAllocated: e.target.value }))
              }
              placeholder="Auto Prorata"
              className={inputCls}
            />
          </div>
          <div className="flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(assigningEmp.proRataEnabled)}
                onChange={(e) =>
                  setAssigningEmp((p) => ({ ...p, proRataEnabled: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Prorata Leave Assignment
            </label>
            <button
              type="submit"
              disabled={savingAssignment || !assigningEmp.email}
              className="w-full rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {savingAssignment ? "Assigning..." : "Save Prorata Leave Assignment"}
            </button>
          </div>
        </form>

        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 text-slate-500 dark:border-slate-800">
            <tr>
              <th className="py-2 pr-4">Employee ID</th>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Department</th>
              <th className="py-2 pr-4">Reporting Manager</th>
              <th className="py-2 pr-4">Joining Date</th>
              <th className="py-2 pr-4">Prorata Leave Assignment</th>
              <th className="py-2 pr-4">Allocated</th>
              <th className="py-2 pr-4">Used</th>
              <th className="py-2 pr-4">Remaining</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {employeeBalances.map((eb) => (
              <tr key={eb.employeeId}>
                <td className="py-2.5 pr-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {eb.employeeId}
                </td>
                <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">
                  {eb.name}
                </td>
                <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{eb.department}</td>
                <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                  {eb.reportingManager || "HR / Admin"}
                </td>
                <td className="py-2.5 pr-4 font-mono text-slate-600 dark:text-slate-400">
                  {eb.joiningDate || "—"}
                </td>
                <td className="py-2.5 pr-4">
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {eb.proRataEnabled ? `${eb.proRataPercent || 100}%` : "Off"}
                  </span>
                </td>
                <td className="py-2.5 pr-4">{eb.allocated}</td>
                <td className="py-2.5 pr-4 text-rose-600">{eb.used}</td>
                <td className="py-2.5 pr-4 font-bold text-emerald-600">{eb.remaining}</td>
                <td className="py-2.5">
                  <button
                    type="button"
                    onClick={() => selectEmpForAssignment(eb)}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                  >
                    Assign
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
