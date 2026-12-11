"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function EmployeeServiceDeskPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [department, setDepartment] = useState("IT");
  const [priority, setPriority] = useState("Medium");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  async function refresh() {
    const res = await fetch("/api/employee/service-desk", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setTickets(data.tickets || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/employee/service-desk", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) {
        setTickets(data.tickets || []);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleRaiseTicket(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/employee/service-desk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department, priority, subject, description }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Ticket Error", data?.error || "Could not raise ticket.");
        return;
      }
      toast.success("Ticket Raised", data.message);
      setSubject("");
      setDescription("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Desk"
        subtitle="Raise Tickets and Track Complaints with HR, IT, Finance, or Facilities."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Raise Ticket */}
        <form
          onSubmit={handleRaiseTicket}
          className="space-y-4 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Raise Ticket</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Support Desk
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={inputCls}
              >
                <option value="IT">IT Support</option>
                <option value="HR">HR Desk</option>
                <option value="Finance">Finance Desk</option>
                <option value="Facilities">Facilities</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={inputCls}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Subject / Issue Title *
            </label>
            <input
              type="text"
              placeholder="e.g. Laptop VPN connection issue"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Complaint / Ticket Details *
            </label>
            <textarea
              rows={4}
              placeholder="Describe your issue or complaint in detail..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Submitting..." : "Raise Ticket"}
          </button>
        </form>

        {/* Track Complaints */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Track Complaints &amp; Tickets ({tickets.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading your tickets...</p>
          ) : tickets.length === 0 ? (
            <p className="text-xs text-slate-500">You have not raised any tickets yet.</p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {t.department}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {t.subject}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {t.priority}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          t.status === "Resolved"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : t.status === "Assigned" || t.status === "In Progress"
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Assigned Handler:{" "}
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {t.assignedTo || "Pending Assignment"}
                    </span>
                  </p>
                  <p className="mt-1.5 text-slate-600 dark:text-slate-400">{t.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
