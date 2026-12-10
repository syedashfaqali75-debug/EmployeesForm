"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import {
  GENDERS,
  validateAddress,
  validateEmail,
  validateEmployeeId,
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
  department: "",
  jobTitle: "Software Engineer",
  password: "",
};

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminEmployeesPage() {
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");

  const [mode, setMode] = useState(null); // null | "create" | "edit" | "view"
  const [selected, setSelected] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  async function fetchEmployees(search = q, department = deptFilter, gender = genderFilter) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (department) params.set("department", department);
    if (gender) params.set("gender", gender);
    const res = await fetch(`/api/admin/employees?${params.toString()}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok) setEmployees(data.employees || []);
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
      if (empRes.ok) setEmployees(empData.employees || []);
      if (deptRes.ok) setDepartments(deptData.departments || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  function openCreate() {
    setSelected(null);
    setForm({ ...EMPTY_FORM, department: departments[0]?.name || "Engineering" });
    setFormErrors({});
    setShowPw(false);
    setMode("create");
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
      password: "",
    });
    setFormErrors({});
    setShowPw(false);
    setMode("edit");
  }

  async function openView(emp) {
    setSelected(emp);
    setDetailData(null);
    setMode("view");
    const res = await fetch(`/api/admin/employees/${emp.id}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok) setDetailData(data);
  }

  function validateForm() {
    const errs = {
      employeeId: mode === "create" ? validateEmployeeId(form.employeeId) : "",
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

  function handleFilterSubmit(e) {
    e.preventDefault();
    fetchEmployees(q, deptFilter, genderFilter);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        subtitle="Add, view, edit, delete, search, and filter employee accounts."
      >
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-violet-500"
        >
          + Add Employee
        </button>
      </PageHeader>

      {/* Search & Filters */}
      <form
        onSubmit={handleFilterSubmit}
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
            fetchEmployees(q, e.target.value, genderFilter);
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
          value={genderFilter}
          onChange={(e) => {
            setGenderFilter(e.target.value);
            fetchEmployees(q, deptFilter, e.target.value);
          }}
          className={`${inputCls} sm:col-span-2`}
        >
          <option value="">All Genders</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 sm:col-span-2"
        >
          Search
        </button>
      </form>

      {/* Create / Edit Drawer Card */}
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
                Employee ID *
              </label>
              <input
                type="text"
                disabled={mode === "edit"}
                value={form.employeeId}
                onChange={(e) => setForm((p) => ({ ...p, employeeId: e.target.value }))}
                placeholder="EMP-1050"
                className={`${inputCls} disabled:opacity-60`}
              />
              {formErrors.employeeId && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.employeeId}</p>
              )}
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
                Phone *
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
              <select
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className={inputCls}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              {formErrors.department && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.department}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Job Title *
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
              {formErrors.gender && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.gender}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {mode === "create" ? "Initial Login Password *" : "Reset Password (optional)"}
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={mode === "create" ? "Min 8 chars, letter & number" : "Leave blank to keep"}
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

      {/* View Employee Detail Panel */}
      {mode === "view" && selected && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {selected.name} ({selected.employeeId})
              </h2>
              <p className="text-xs text-slate-500">
                {selected.jobTitle} &middot; {selected.department}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
            >
              Close
            </button>
          </div>
          {!detailData ? (
            <p className="text-xs text-slate-500">Loading details...</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
                <p className="text-slate-500">Email</p>
                <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {detailData.employee.email}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
                <p className="text-slate-500">Phone</p>
                <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {detailData.employee.phone}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
                <p className="text-slate-500">Gender &amp; Login</p>
                <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {detailData.employee.gender} &middot;{" "}
                  {detailData.employee.hasLogin ? "Login Active" : "No Login"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 sm:col-span-3 dark:bg-slate-950/60">
                <p className="text-slate-500">Address</p>
                <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {detailData.employee.address}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 sm:col-span-3 dark:bg-slate-950/60">
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Recent Activity: {detailData.leaves?.length || 0} leave request(s),{" "}
                  {detailData.attendance?.length || 0} attendance record(s)
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Employees Table */}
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
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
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
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{emp.department}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{emp.email}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{emp.phone}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openView(emp)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                      >
                        View
                      </button>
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
