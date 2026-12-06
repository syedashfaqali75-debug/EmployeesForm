"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

const CATEGORIES = ["Travel", "Lodging", "Meals", "Equipment", "Other"];

export default function ExpensesPage() {
  const router = useRouter();
  const toast = useToast();
  const [claims, setClaims] = useState([]);
  const [policyLimits, setPolicyLimits] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [claimType, setClaimType] = useState("Expense Claim");
  const [category, setCategory] = useState("Travel");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [notes, setNotes] = useState("");

  async function loadExpenses() {
    const res = await fetch("/api/expenses", { cache: "no-store" });
    if (res.status === 401) {
      router.replace("/");
      return;
    }
    const data = await res.json();
    setClaims(data.claims || []);
    setPolicyLimits(data.policyLimits || {});
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/expenses", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setClaims(data.claims || []);
      setPolicyLimits(data.policyLimits || {});
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claimType,
          category,
          title,
          amount: Number(amount),
          date,
          receiptName,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Claim Error", data?.error || "Could not submit claim.");
        return;
      }
      toast.success("Claim Submitted", data.message);
      setTitle("");
      setAmount("");
      setDate("");
      setReceiptName("");
      setNotes("");
      await loadExpenses();
    } catch {
      toast.error("Network Error", "Unable to submit claim.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

  return (
    <PortalShell
      title="Expenses & Travel"
      subtitle="Submit travel requisitions, upload receipts, run automatic policy checks, and track reimbursements."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Submit Claim Form */}
        <section className="lg:col-span-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            New Travel / Expense Claim
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {["Expense Claim", "Travel Requisition"].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setClaimType(type)}
                  className={[
                    "rounded-xl border py-2.5 text-xs font-semibold transition-all",
                    claimType === type
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200"
                      : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400",
                  ].join(" ")}
                >
                  {type}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Category (Limit: ₹{(policyLimits[category] || 0).toLocaleString()})
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={inputCls}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 2400"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Title / Purpose
                </label>
                <input
                  type="text"
                  placeholder="e.g. Client site cab & flight"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Receipt Upload / Capture
              </label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setReceiptName(e.target.files?.[0]?.name || "")}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              />
              {receiptName && (
                <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  Attached: {receiptName}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Additional trip or reimbursement details..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Claim"}
            </button>
          </form>
        </section>

        {/* Reimbursement Tracking */}
        <section className="lg:col-span-6 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Reimbursement Tracking
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading claims...</p>
          ) : claims.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No expense claims or travel requisitions yet.
            </p>
          ) : (
            <div className="space-y-3">
              {claims.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {c.title} &middot; ₹{c.amount.toLocaleString()}
                      </p>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {c.claimType} &middot; {c.category} &middot; {c.date}
                      </p>
                      {c.receiptName && (
                        <p className="mt-0.5 text-indigo-600 dark:text-indigo-400">
                          Receipt: {c.receiptName}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {c.status}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          c.policyStatus === "Within Policy"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {c.policyStatus}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
