"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

export default function PayrollPage() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [payslips, setPayslips] = useState([]);
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [annual, setAnnual] = useState(null);
  const [taxRegime, setTaxRegime] = useState("New");
  const [declarations, setDeclarations] = useState({
    section80C: "150000",
    section80D: "25000",
    hraRent: "18000",
  });

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch("/api/payroll", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setPayslips(data.payslips || []);
      setSelectedSlip(data.payslips?.[0] || null);
      setAnnual(data.annualStatement || null);
      setTaxRegime(data.taxRegime || "New");
      if (data.taxDeclarations) setDeclarations(data.taxDeclarations);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSaveTax(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/payroll", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taxRegime, taxDeclarations: declarations }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Save Failed", data?.error || "Could not update tax settings.");
        return;
      }
      toast.success("Tax Settings Saved", data.message);
    } catch {
      toast.error("Network Error", "Unable to save tax settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PortalShell
      title="Payroll, Payslips & Tax"
      subtitle="View monthly payslips, payment history, Form 16 annual statements, and switch tax regimes."
    >
      {loading ? (
        <p className="text-sm text-slate-500">Loading payroll...</p>
      ) : (
        <div className="space-y-6">
          {/* Annual Statement & Form 16 */}
          {annual && (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500">Financial Year</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{annual.fy}</p>
              </div>
              <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500">Annual Gross</p>
                <p className="mt-1 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  ₹{annual.grossAnnual.toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500">Annual Net Pay</p>
                <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  ₹{annual.netAnnual.toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500">Form 16</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {annual.form16Status}
                </p>
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Payslips List & Breakdown */}
            <section className="lg:col-span-7 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
                Payslips &amp; Payment History
              </h2>
              <div className="mb-4 flex flex-wrap gap-2">
                {payslips.map((slip) => (
                  <button
                    key={slip.id}
                    type="button"
                    onClick={() => setSelectedSlip(slip)}
                    className={[
                      "rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
                      selectedSlip?.id === slip.id
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                    ].join(" ")}
                  >
                    {slip.month}
                  </button>
                ))}
              </div>

              {selectedSlip && (
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-3 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {selectedSlip.month}
                      </p>
                      <p className="text-slate-500">Paid on {selectedSlip.paidOn}</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {selectedSlip.status}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">Earnings</p>
                      <div className="flex justify-between">
                        <span>Basic</span>
                        <span>₹{selectedSlip.basic.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>HRA</span>
                        <span>₹{selectedSlip.hra.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Special Allowance</span>
                        <span>₹{selectedSlip.specialAllowance.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">Deductions</p>
                      <div className="flex justify-between">
                        <span>PF</span>
                        <span>₹{selectedSlip.pfDeduction.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Prof. Tax</span>
                        <span>₹{selectedSlip.professionalTax.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>TDS</span>
                        <span>₹{selectedSlip.tds.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                    <span>Net Take-Home Pay</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      ₹{selectedSlip.netPay.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Tax Regime & Declarations */}
            <section className="lg:col-span-5 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
                Tax Regime &amp; Declarations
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

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Section 80C Investments (₹)
                  </label>
                  <input
                    type="number"
                    value={declarations.section80C}
                    onChange={(e) =>
                      setDeclarations((p) => ({ ...p, section80C: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Section 80D Health Insurance (₹)
                  </label>
                  <input
                    type="number"
                    value={declarations.section80D}
                    onChange={(e) =>
                      setDeclarations((p) => ({ ...p, section80D: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Monthly HRA Rent Paid (₹)
                  </label>
                  <input
                    type="number"
                    value={declarations.hraRent}
                    onChange={(e) =>
                      setDeclarations((p) => ({ ...p, hraRent: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Tax Declarations"}
                </button>
              </form>
            </section>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
