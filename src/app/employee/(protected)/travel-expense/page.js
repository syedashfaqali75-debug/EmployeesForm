"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const CATEGORIES = ["Travel", "Lodging", "Meals", "Equipment", "Other"];
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function EmployeeTravelExpensePage() {
  const toast = useToast();
  const [claims, setClaims] = useState([]);
  const [policyLimits, setPolicyLimits] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [claimType, setClaimType] = useState("Travel Request");
  const [category, setCategory] = useState("Travel");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [notes, setNotes] = useState("");

  async function refresh() {
    const res = await fetch("/api/employee/travel-expense", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setClaims(data.claims || []);
      setPolicyLimits(data.policyLimits || {});
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/travel-expense", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setClaims(data.claims || []);
        setPolicyLimits(data.policyLimits || {});
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/employee/travel-expense", {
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
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Submission Error", data?.error || "Could not submit request.");
        return;
      }
      toast.success("Submitted", data.message);
      setTitle("");
      setAmount("");
      setDate("");
      setReceiptName("");
      setNotes("");
      await refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Travel & Expense"
        subtitle="Submit Travel Requests, Upload Bills, and track expense claims."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Submit Travel Request / Upload Bills */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Submit Travel Request &amp; Upload Bills
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {["Travel Request", "Bill / Expense Claim"].map((type) => (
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
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  placeholder="e.g. 3200"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Purpose / Trip Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Client visit flight & hotel"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Date *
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
                Upload Bill / Receipt
              </label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setReceiptName(e.target.files?.[0]?.name || "")}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              />
              {receiptName && (
                <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  Uploaded Bill: {receiptName}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Travel itinerary or bill details..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Submitting..." : `Submit ${claimType}`}
            </button>
          </form>
        </section>

        {/* Submitted Requests & Bills */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Submitted Travel Requests &amp; Bills ({claims.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading travel &amp; expense records...</p>
          ) : claims.length === 0 ? (
            <p className="text-xs text-slate-500">
              No travel requests or bills uploaded yet.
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
                        <p className="mt-0.5 font-medium text-indigo-600 dark:text-indigo-400">
                          Bill: {c.receiptName}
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
    </div>
  );
}
