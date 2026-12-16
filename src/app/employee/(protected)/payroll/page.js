"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function formatPaidDate(dateStr) {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatSlipCode(id) {
  if (!id) return "PS-2026-11";
  return String(id).replace(/^PAY-/, "PS-");
}

export default function EmployeePayrollPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("payslips");

  const [employee, setEmployee] = useState(null);
  const [payslips, setPayslips] = useState([]);
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [taxSummary, setTaxSummary] = useState(null);
  const [taxRegime, setTaxRegime] = useState("New");
  const [declarations, setDeclarations] = useState({
    section80C: "150000",
    section80D: "25000",
    hraRent: "18000",
  });

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/payroll", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setEmployee(data.employee || null);
        setPayslips(data.payslips || []);
        setSelectedSlip(data.payslips?.[0] || null);
        setTaxSummary(data.taxSummary || null);
        setTaxRegime(data.taxRegime || "New");
        if (data.taxDeclarations) setDeclarations(data.taxDeclarations);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveTax(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/employee/payroll", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taxRegime, taxDeclarations: declarations }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Save Failed", data?.error || "Could not update tax details.");
        return;
      }
      toast.success("Tax Details Saved", data.message);
    } finally {
      setSaving(false);
    }
  }

  function handleDownloadPayslip(slip) {
    if (!slip) return;
    const gross =
      Number(slip.basic || 0) + Number(slip.hra || 0) + Number(slip.specialAllowance || 0);
    const slipCode = formatSlipCode(slip.id);
    const lines = [
      "EMPLOYEEFORM — OFFICIAL PAYSLIP",
      "========================================",
      `Payslip ID      : ${slipCode}`,
      `Pay Period      : ${slip.month}`,
      `Paid On         : ${formatPaidDate(slip.paidOn)}`,
      `Status          : ${String(slip.status || "PAID").toUpperCase()}`,
      `Employee Name   : ${employee?.name || "Employee"}`,
      `Employee ID     : ${employee?.employeeId || "—"}`,
      `Department      : ${employee?.department || "—"}`,
      "",
      "EARNINGS",
      `  Basic Salary       : ${formatINR(slip.basic)}`,
      `  HRA                : ${formatINR(slip.hra)}`,
      `  Special Allowances : ${formatINR(slip.specialAllowance)}`,
      `  Gross Earnings     : ${formatINR(gross)}`,
      "",
      "DEDUCTIONS",
      `  Provident Fund (PF): ${formatINR(slip.pfDeduction)}`,
      `  Professional Tax   : ${formatINR(slip.professionalTax)}`,
      `  Income Tax (TDS)   : ${formatINR(slip.tds)}`,
      "",
      `NET TAKE-HOME        : ${formatINR(slip.netPay)}`,
      "========================================",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slipCode}-${slip.month.replace(/\s+/g, "-")}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Payslip Downloaded", `${slip.month} payslip saved.`);
  }

  const latestSlip = payslips[0] || null;
  const activeSlip = selectedSlip || latestSlip;
  const activeGross = activeSlip
    ? Number(activeSlip.basic || 0) +
      Number(activeSlip.hra || 0) +
      Number(activeSlip.specialAllowance || 0)
    : 0;
  const monthsProcessed = payslips.length || 0;
  const tdsPaidYtd = payslips.reduce((sum, s) => sum + Number(s.tds || 0), 0);
  const bank = employee?.bankDetails || null;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/85 bg-white/95 p-5 shadow-xl shadow-slate-900/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
        {/* Header */}
        <span className="inline-flex items-center rounded-full bg-emerald-100/80 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-700 uppercase dark:bg-emerald-950/70 dark:text-emerald-300">
          PAYROLL
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Payslips, Tax Computation &amp; Annual Statements
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Download monthly payslips, review FY tax computation sheets, and access annual
          statements.
        </p>

        {loading ? (
          <p className="mt-6 text-xs text-slate-500">Loading payroll details...</p>
        ) : (
          <>
            {/* 3 Summary Cards */}
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  LATEST NET PAY
                </p>
                <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINR(latestSlip?.netPay)}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {latestSlip?.month || "Current Cycle"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  TAX REGIME
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                  {taxRegime} Regime
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {taxSummary?.fy || "FY 2026–27"} Verified
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  TDS PAID YTD
                </p>
                <p className="mt-2 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {formatINR(tdsPaidYtd)}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {monthsProcessed} {monthsProcessed === 1 ? "month" : "months"} processed
                </p>
              </div>
            </div>

            {/* Sub-Tabs */}
            <div className="mt-6 flex flex-wrap gap-2.5 border-b border-slate-200/80 pb-5 dark:border-slate-800">
              {[
                { key: "payslips", label: "Payslips" },
                { key: "tax", label: "Tax Computation Sheets" },
                { key: "annual", label: "Annual Statements" },
              ].map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={[
                      "rounded-full px-4 py-2 text-xs font-semibold transition-all",
                      isActive
                        ? "bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-md shadow-indigo-500/20"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800",
                    ].join(" ")}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Payslips */}
            {activeTab === "payslips" && (
              <div className="mt-6 space-y-6">
                {/* Monthly Payslip Selector Rows */}
                <div className="space-y-3">
                  {payslips.map((slip) => {
                    const isSelected = activeSlip?.id === slip.id;
                    return (
                      <button
                        key={slip.id}
                        type="button"
                        onClick={() => setSelectedSlip(slip)}
                        className={[
                          "flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all",
                          isSelected
                            ? "border-indigo-400 bg-indigo-50/70 shadow-sm dark:border-indigo-500 dark:bg-indigo-950/35"
                            : "border-slate-200/85 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700",
                        ].join(" ")}
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {slip.month}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Paid on {formatPaidDate(slip.paidOn)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            {formatINR(slip.netPay)}
                          </p>
                          <p className="mt-0.5 text-[10px] font-bold tracking-wider text-emerald-600 uppercase dark:text-emerald-400">
                            {String(slip.status || "PAID").toUpperCase()}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Payslip Breakdown Card */}
                {activeSlip && (
                  <div className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                          {activeSlip.month} Payslip
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          ID: {formatSlipCode(activeSlip.id)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadPayslip(activeSlip)}
                        className="rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-opacity hover:opacity-95"
                      >
                        Download Payslip
                      </button>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                      {/* Earnings */}
                      <div>
                        <p className="text-xs font-bold tracking-wider text-emerald-600 uppercase dark:text-emerald-400">
                          EARNINGS
                        </p>
                        <div className="mt-3 space-y-2.5 text-sm">
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Basic Salary</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatINR(activeSlip.basic)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>HRA</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatINR(activeSlip.hra)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Special Allowances</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatINR(activeSlip.specialAllowance)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between border-t border-slate-200/80 pt-2.5 font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                            <span>Gross Earnings</span>
                            <span>{formatINR(activeGross)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Deductions */}
                      <div>
                        <p className="text-xs font-bold tracking-wider text-rose-600 uppercase dark:text-rose-400">
                          DEDUCTIONS
                        </p>
                        <div className="mt-3 space-y-2.5 text-sm">
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Provident Fund (PF)</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatINR(activeSlip.pfDeduction)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Professional Tax</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatINR(activeSlip.professionalTax)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Income Tax (TDS)</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatINR(activeSlip.tds)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between border-t border-slate-200/80 pt-2.5 font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                            <span>Net Take-Home</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {formatINR(activeSlip.netPay)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Linked Bank Account Card */}
                <div className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/40">
                  <p className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    LINKED BANK ACCOUNT
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Account Holder</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                        {bank?.accountHolder || "Not provided"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Bank Name</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                        {bank?.bankName || "Not provided"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Account Number</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                        {bank?.accountNumber || "Not provided"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        IFSC / Routing Code
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                        {bank?.ifscCode || "Not provided"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Tax Computation Sheets */}
            {activeTab === "tax" && (
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="rounded-2xl border border-slate-200/85 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/40">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {taxSummary?.fy || "FY 2026-27"} Tax Computation
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Computed from your annualized salary structure and declared exemptions.
                  </p>
                  {taxSummary && (
                    <div className="mt-4 space-y-3 text-sm">
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Annual Gross Salary</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatINR(taxSummary.grossAnnual)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Annual Deductions</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatINR(taxSummary.totalDeductions)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Estimated Taxable Income</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatINR(taxSummary.taxableIncome)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200/80 pt-3 font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                        <span>Estimated Annual TDS</span>
                        <span className="text-indigo-600 dark:text-indigo-400">
                          {formatINR(taxSummary.annualTds)}
                        </span>
                      </div>
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200/85 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950/40">
                  <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
                    Tax Regime &amp; Investment Declarations
                  </h2>
                  <form onSubmit={handleSaveTax} className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5">
                      {["New", "Old"].map((regime) => (
                        <button
                          key={regime}
                          type="button"
                          onClick={() => setTaxRegime(regime)}
                          className={[
                            "rounded-xl border py-2.5 text-xs font-semibold transition-all",
                            taxRegime === regime
                              ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200"
                              : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400",
                          ].join(" ")}
                        >
                          {regime} Tax Regime
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Section 80C (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={declarations.section80C}
                          onChange={(e) =>
                            setDeclarations((p) => ({ ...p, section80C: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Section 80D (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={declarations.section80D}
                          onChange={(e) =>
                            setDeclarations((p) => ({ ...p, section80D: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Monthly HRA Rent (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={declarations.hraRent}
                          onChange={(e) =>
                            setDeclarations((p) => ({ ...p, hraRent: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:opacity-95 disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Save Tax Details"}
                    </button>
                  </form>
                </section>
              </div>
            )}

            {/* Tab 3: Annual Statements */}
            {activeTab === "annual" && (
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Annual Compensation Statement — {taxSummary?.fy || "FY 2026-27"}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Consolidated earnings, PF contributions, and TDS summary for the financial
                        year.
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100/80 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      VERIFIED
                    </span>
                  </div>

                  {taxSummary && (
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Annual Gross Earnings
                        </p>
                        <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                          {formatINR(taxSummary.grossAnnual)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Total Annual Deductions
                        </p>
                        <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
                          {formatINR(taxSummary.totalDeductions)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Annual Net Take-Home
                        </p>
                        <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                          {formatINR(taxSummary.netAnnual)}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
