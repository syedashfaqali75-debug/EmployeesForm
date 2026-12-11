"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const FILTERS = ["All", "Submitted", "Approved", "Reimbursed", "Rejected"];

export default function AdminTravelExpensePage() {
  const toast = useToast();
  const [claims, setClaims] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  async function fetchClaims(statusFilter = filter) {
    const query = statusFilter === "All" ? "" : `?status=${statusFilter}`;
    const res = await fetch(`/api/admin/travel-expense${query}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) setClaims(data.claims || []);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/travel-expense", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) setClaims(data.claims || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleAction(claimId, status) {
    const res = await fetch("/api/admin/travel-expense", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claimId, status }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Action Failed", data?.error || "Could not update claim.");
      return;
    }
    toast.success("Updated", data.message);
    await fetchClaims();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Travel & Expense Management"
        subtitle="Approve Travel Requests and Reimburse Employee Expenses."
      >
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                fetchClaims(f);
              }}
              className={[
                "rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
                filter === f
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
              ].join(" ")}
            >
              {f}
            </button>
          ))}
        </div>
      </PageHeader>

      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        {loading ? (
          <p className="text-xs text-slate-500">Loading travel &amp; expense requests...</p>
        ) : claims.length === 0 ? (
          <p className="text-xs text-slate-500">No travel or expense requests found.</p>
        ) : (
          <div className="space-y-3.5">
            {claims.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {c.employeeName}{" "}
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        ({c.employeeId})
                      </span>{" "}
                      &middot; ₹{c.amount.toLocaleString()}
                    </p>
                    <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">
                      {c.title} &middot; {c.claimType} ({c.category}) &middot; {c.date}
                    </p>
                    <p className="mt-1 text-slate-500">
                      Policy Check: <span className="font-semibold">{c.policyStatus}</span>
                      {c.receiptName ? ` | Bill: ${c.receiptName}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
                      c.status === "Reimbursed"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : c.status === "Approved"
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : c.status === "Rejected"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleAction(c.id, "Approved")}
                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-500"
                  >
                    Approve Request
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(c.id, "Reimbursed")}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    Reimburse Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(c.id, "Rejected")}
                    className="rounded-xl bg-rose-600 px-3.5 py-1.5 font-semibold text-white hover:bg-rose-500"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
