"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import {
  GENDERS,
  validateAddress,
  validateEmail,
  validateGender,
  validateName,
  validatePassword,
  validatePhone,
  validateRequiredText,
} from "@/lib/validators";

const EMPTY_FORM = {
  employeeId: "",
  name: "",
  email: "",
  phone: "",
  gender: "Male",
  address: "",
  department: "Engineering",
  jobTitle: "Software Engineer",
  managerId: "",
  password: "",
};

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

function formatRegistrationDate(raw) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminDirectoryPage() {
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [approvalBusyId, setApprovalBusyId] = useState("");

  const [mode, setMode] = useState(null); // null | "create" | "edit"
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [nextPreviewId, setNextPreviewId] = useState("Auto-generating...");
  const [formErrors, setFormErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  async function fetchEmployees(
    search = q,
    department = deptFilter,
    approvalStatus = statusFilter
  ) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (department) params.set("department", department);
    if (approvalStatus) params.set("approvalStatus", approvalStatus);
    const res = await fetch(`/api/admin/employees?${params.toString()}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) setEmployees(data.employees || []);
  }

  async function handleApprovalDecision(emp, nextStatus) {
    let rejectionReason = "";
    if (nextStatus === "Rejected") {
      const reason = window.prompt(
        `Optional rejection reason for ${emp.name} (${emp.employeeId}):`,
        ""
      );
      if (reason === null) return;
      rejectionReason = reason.trim();
    }
    setApprovalBusyId(emp.id);
    try {
      const res = await fetch(`/api/admin/employees/${emp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus: nextStatus, rejectionReason }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Approval Update Failed", data?.error || "Could not update approval status.");
        return;
      }
      toast.success(
        nextStatus === "Approved" ? "Employee Approved" : "Registration Rejected",
        data?.message || `${emp.name} marked as ${nextStatus}.`
      );
      await fetchEmployees();
    } catch {
      toast.error("Network Error", "Could not update approval status.");
    } finally {
      setApprovalBusyId("");
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const [empRes, deptRes] = await Promise.all([
        fetch("/api/admin/employees", { cache: "no-store" }),
        fetch("/api/admin/departments", { cache: "no-store" }),
      ]);
      const empData = await empRes.json().catch(() => null);
      const deptData = await deptRes.json().catch(() => null);
      if (!active) return;
      if (empRes.ok && empData) setEmployees(empData.employees || []);
      if (deptRes.ok && deptData) setDepartments(deptData.departments || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function openCreate() {
    setSelected(null);
    setForm({
      ...EMPTY_FORM,
      department: departments[0]?.name || "Engineering",
    });
    setNextPreviewId("Auto-generating...");
    setFormErrors({});
    setShowPw(false);
    setMode("create");
    const res = await fetch("/api/employees/next-id", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data?.employeeId) setNextPreviewId(data.employeeId);
  }

  function openEdit(emp) {
    setSelected(emp);
    setForm({
      employeeId: emp.employeeId,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      gender: emp.gender,
      address: emp.address,
      department: emp.department,
      jobTitle: emp.jobTitle,
      managerId: emp.managerId || "",
      password: "",
    });
    setFormErrors({});
    setShowPw(false);
    setMode("edit");
  }

  function validateForm() {
    const errs = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      phone: validatePhone(form.phone),
      gender: validateGender(form.gender),
      address: validateAddress(form.address),
      department: validateRequiredText(form.department, "Department"),
      jobTitle: validateRequiredText(form.jobTitle, "Job title"),
      password:
        mode === "create"
          ? validatePassword(form.password)
          : form.password
          ? validatePassword(form.password)
          : "",
    };
    Object.keys(errs).forEach((k) => !errs[k] && delete errs[k]);
    return errs;
  }

  async function handleSave(e) {
    e.preventDefault();
    const errs = validateForm();
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    try {
      const url = mode === "create" ? "/api/admin/employees" : `/api/admin/employees/${selected.id}`;
      const method = mode === "create" ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Save Failed", data?.error || "Could not save employee.");
        if (data?.errors) setFormErrors(data.errors);
        return;
      }
      toast.success(mode === "create" ? "Employee Added" : "Employee Updated", data.message);
      setMode(null);
      await fetchEmployees();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(emp) {
    if (!window.confirm(`Delete employee ${emp.name} (${emp.employeeId})?`)) return;
    const res = await fetch(`/api/admin/employees/${emp.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete Failed", data?.error || "Could not delete employee.");
      return;
    }
    toast.success("Deleted", data.message);
    if (selected?.id === emp.id) setMode(null);
    await fetchEmployees();
  }

  const pendingApprovals = employees.filter((e) => e.approvalStatus === "Pending");
  const activeOrgEmployees = employees.filter((e) => e.approvalStatus !== "Rejected");

  // Org Chart grouping: roots have no managerId or a managerId not matching any current employee
  const empIdSet = new Set(activeOrgEmployees.map((e) => e.employeeId));
  const roots = activeOrgEmployees.filter((e) => !e.managerId || !empIdSet.has(e.managerId));
  const getDirectReports = (managerEmpId) =>
    activeOrgEmployees.filter((e) => e.managerId === managerEmpId && e.employeeId !== managerEmpId);

  const statusBadgeClass = (status) => {
    if (status === "Pending") {
      return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300";
    }
    if (status === "Rejected") {
      return "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300";
    }
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Directory & Org Chart"
        subtitle="Approve or reject self-registered employees, add/edit/delete profiles, and manage the Organization Chart."
      >
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-violet-500"
        >
          + Add Employee
        </button>
      </PageHeader>

      {/* Pending Employee Registration Approvals */}
      {pendingApprovals.length > 0 && (
        <section className="rounded-3xl border border-amber-300/80 bg-amber-50/75 p-5 shadow-lg shadow-amber-900/5 dark:border-amber-900/70 dark:bg-amber-950/25">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-amber-950 dark:text-amber-200">
                Pending Employee Registration Approvals ({pendingApprovals.length})
              </h2>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/80">
                These employees verified their email via OTP and are waiting for Admin approval before they can access their Employee Dashboard.
              </p>
            </div>
          </div>
          <div className="space-y-2.5">
            {pendingApprovals.map((emp) => (
              <div
                key={emp.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-white/95 p-4 sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-slate-900/90"
              >
                <div className="space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{emp.name}</span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                      {emp.employeeId}
                    </span>
                    <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Pending Approval
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {emp.email} &middot; {emp.phone} &middot; {emp.department} ({emp.jobTitle})
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Gender: {emp.gender} &middot; Registered: {formatRegistrationDate(emp.createdAt)} &middot; Address: {emp.address}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={approvalBusyId === emp.id}
                    onClick={() => handleApprovalDecision(emp, "Approved")}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {approvalBusyId === emp.id ? "Updating..." : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={approvalBusyId === emp.id}
                    onClick={() => handleApprovalDecision(emp, "Rejected")}
                    className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add / Edit Employee Drawer */}
      {(mode === "create" || mode === "edit") && (
        <section className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-xl dark:border-indigo-900/70 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {mode === "create" ? "Add New Employee" : `Edit ${selected?.name}`}
            </h2>
            <button
              type="button"
              onClick={() => setMode(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
            >
              Close
            </button>
          </div>
          <form onSubmit={handleSave} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Employee ID (Auto-Generated)
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={mode === "create" ? nextPreviewId : form.employeeId}
                className={`${inputCls} font-mono font-semibold opacity-75`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Full Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
              {formErrors.name && <p className="mt-1 text-xs text-rose-600">{formErrors.name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Email *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className={inputCls}
              />
              {formErrors.email && <p className="mt-1 text-xs text-rose-600">{formErrors.email}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Mobile Number (10 digits) *
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className={inputCls}
              />
              {formErrors.phone && <p className="mt-1 text-xs text-rose-600">{formErrors.phone}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Department *
              </label>
              <input
                type="text"
                list="dept-options"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                placeholder="e.g. Engineering, HR, Finance"
                className={inputCls}
              />
              <datalist id="dept-options">
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
              {formErrors.department && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.department}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Job Title / Role *
              </label>
              <input
                type="text"
                value={form.jobTitle}
                onChange={(e) => setForm((p) => ({ ...p, jobTitle: e.target.value }))}
                className={inputCls}
              />
              {formErrors.jobTitle && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.jobTitle}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reporting Manager (Org Chart)
              </label>
              <select
                value={form.managerId}
                onChange={(e) => setForm((p) => ({ ...p, managerId: e.target.value }))}
                className={inputCls}
              >
                <option value="">Top-Level / No Manager</option>
                {employees
                  .filter((e) => e.employeeId !== form.employeeId)
                  .map((e) => (
                    <option key={e.id} value={e.employeeId}>
                      {e.name} ({e.employeeId} — {e.jobTitle})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Gender *
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                className={inputCls}
              >
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {mode === "create" ? "Initial Login Password *" : "Reset Password (optional)"}
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={
                    mode === "create" ? "Min 8 chars, letter & number" : "Leave blank to keep"
                  }
                  className={`${inputCls} pr-16`}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500"
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
              {formErrors.password && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.password}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Address *
              </label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className={inputCls}
              />
              {formErrors.address && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.address}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setMode(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Saving..." : mode === "create" ? "Create Employee" : "Save Changes"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Interactive Organization Chart */}
      <section
        id="org-chart"
        className="scroll-mt-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80"
      >
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">Org Chart</h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading org chart...</p>
        ) : roots.length === 0 ? (
          <p className="text-xs text-slate-500">No employees in the organization chart yet.</p>
        ) : (
          <div className="space-y-4">
            {roots.map((root) => {
              const reports = getDirectReports(root.employeeId);
              return (
                <div key={root.id} className="space-y-2.5">
                  <div className="flex max-w-md items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/80 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/50">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {root.name}
                      </p>
                      <p className="text-xs text-indigo-700 dark:text-indigo-300">
                        {root.jobTitle} &middot; {root.department}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {root.employeeId}
                    </span>
                  </div>
                  {reports.length > 0 && (
                    <div className="ml-6 grid grid-cols-1 gap-2.5 border-l-2 border-indigo-200 pl-5 sm:grid-cols-3 dark:border-indigo-900">
                      {reports.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <p className="font-bold text-slate-900 dark:text-white">{rep.name}</p>
                          <p className="text-[11px] text-slate-500">{rep.jobTitle}</p>
                          <p className="mt-1 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                            {rep.department} &middot; {rep.employeeId}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Search & Filter Directory */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchEmployees(q, deptFilter, statusFilter);
        }}
        className="grid grid-cols-1 gap-3 rounded-3xl border border-slate-200/85 bg-white/90 p-4 shadow-xs sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/80"
      >
        <input
          type="text"
          placeholder="Search by name, Employee ID, email, or phone..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={`${inputCls} sm:col-span-5`}
        />
        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            fetchEmployees(q, e.target.value, statusFilter);
          }}
          className={`${inputCls} sm:col-span-3`}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            fetchEmployees(q, deptFilter, e.target.value);
          }}
          className={`${inputCls} sm:col-span-2`}
        >
          <option value="">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 sm:col-span-2"
        >
          Search
        </button>
      </form>

      {/* Employees Table (Add / Edit / Delete) */}
      <section className="overflow-x-auto rounded-3xl border border-slate-200/85 bg-white/90 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        {loading ? (
          <p className="p-6 text-xs text-slate-500">Loading employees...</p>
        ) : employees.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">No employees match your filter.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Approval</th>
                <th className="px-4 py-3 font-semibold">Department &amp; Role</th>
                <th className="px-4 py-3 font-semibold">Reports To</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Registered</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-950/40">
                  <td className="px-4 py-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {emp.employeeId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {emp.name}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                        emp.approvalStatus || "Approved"
                      )}`}
                    >
                      {emp.approvalStatus || "Approved"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {emp.department} &middot; {emp.jobTitle}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {emp.managerId || "Top-Level"}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    {emp.email} &middot; {emp.phone}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {formatRegistrationDate(emp.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {emp.approvalStatus !== "Approved" && (
                        <button
                          type="button"
                          disabled={approvalBusyId === emp.id}
                          onClick={() => handleApprovalDecision(emp, "Approved")}
                          className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60 dark:bg-emerald-950/70 dark:text-emerald-300"
                        >
                          Approve
                        </button>
                      )}
                      {emp.approvalStatus === "Pending" && (
                        <button
                          type="button"
                          disabled={approvalBusyId === emp.id}
                          onClick={() => handleApprovalDecision(emp, "Rejected")}
                          className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:bg-amber-950/70 dark:text-amber-300"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(emp)}
                        className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(emp)}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
