"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function AdminPayrollPage() {
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [basic, setBasic] = useState("45000");
  const [hra, setHra] = useState("18000");
  const [allowance, setAllowance] = useState("12000");
  const [deductions, setDeductions] = useState("7000");

  const [payrollMonth, setPayrollMonth] = useState("December 2026");

  async function refresh() {
    const res = await fetch("/api/admin/payroll", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setEmployees(data.employees || []);
      setPayrollRuns(data.payrollRuns || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/payroll", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        const list = data.employees || [];
        setEmployees(list);
        setPayrollRuns(data.payrollRuns || []);
        if (list[0]) {
          setSelectedEmpId(list[0].id);
          setBasic(String(list[0].basic));
          setHra(String(list[0].hra));
          setAllowance(String(list[0].allowance));
          setDeductions(String(list[0].deductions));
        }
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveSalaryConfig(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/payroll", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeDbId: selectedEmpId,
          basic: Number(basic),
          hra: Number(hra),
          allowance: Number(allowance),
          deductions: Number(deductions),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Configuration Error", data?.error || "Could not update salary.");
        return;
      }
      toast.success("Salary Configured", data.message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleProcessPayroll(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: payrollMonth }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Payroll Error", data?.error || "Could not process payroll.");
        return;
      }
      toast.success("Payroll Processed", data.message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll Management"
        subtitle="Process Monthly Payroll and manage Employee Salary Configuration."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Salary Configuration */}
        <form
          onSubmit={handleSaveSalaryConfig}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Salary Configuration
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Employee *
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedEmpId(id);
                const emp = employees.find((item) => item.id === id);
                if (emp) {
                  setBasic(String(emp.basic));
                  setHra(String(emp.hra));
                  setAllowance(String(emp.allowance));
                  setDeductions(String(emp.deductions));
                }
              }}
              className={inputCls}
            >
              <option value="">Select employee...</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeId} — {e.name} ({e.department})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Basic Pay (₹)
              </label>
              <input
                type="number"
                value={basic}
                onChange={(e) => setBasic(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                HRA (₹)
              </label>
              <input
                type="number"
                value={hra}
                onChange={(e) => setHra(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Allowances (₹)
              </label>
              <input
                type="number"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Total Deductions (₹)
              </label>
              <input
                type="number"
                value={deductions}
                onChange={(e) => setDeductions(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            Save Salary Configuration
          </button>
        </form>

        {/* Process Payroll */}
        <section className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Process Payroll</h2>
          <form onSubmit={handleProcessPayroll} className="flex flex-wrap gap-3">
            <input
              type="text"
              placeholder="e.g. December 2026"
              value={payrollMonth}
              onChange={(e) => setPayrollMonth(e.target.value)}
              className={`${inputCls} flex-1`}
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              Process Payroll
            </button>
          </form>

          <div className="space-y-2.5 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Processed Payroll Runs ({payrollRuns.length})
            </p>
            {payrollRuns.length === 0 ? (
              <p className="text-xs text-slate-500">No payroll runs processed yet.</p>
            ) : (
              payrollRuns.map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {run.month} ({run.employeeCount} employees)
                    </p>
                    <p className="text-slate-500">
                      Gross: ₹{Number(run.totalGross || 0).toLocaleString()} &middot; Processed on{" "}
                      {run.processedAt}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    ₹{Number(run.totalNet || 0).toLocaleString()} Net
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Workforce Salary Table */}
      <section className="overflow-x-auto rounded-3xl border border-slate-200/85 bg-white/90 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        {loading ? (
          <p className="p-6 text-xs text-slate-500">Loading employee salary structure...</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Basic</th>
                <th className="px-4 py-3 font-semibold">HRA + Allowances</th>
                <th className="px-4 py-3 font-semibold">Deductions</th>
                <th className="px-4 py-3 text-right font-semibold">Net Salary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employees.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {e.name}{" "}
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                      ({e.employeeId})
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{e.department}</td>
                  <td className="px-4 py-3">₹{e.basic.toLocaleString()}</td>
                  <td className="px-4 py-3">₹{(e.hra + e.allowance).toLocaleString()}</td>
                  <td className="px-4 py-3 text-rose-600">₹{e.deductions.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                    ₹{e.netPay.toLocaleString()}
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
