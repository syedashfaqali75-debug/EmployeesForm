"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const FILTERS = ["All", "Open", "Assigned", "In Progress", "Resolved"];
const ASSIGNEES = [
  "IT Support Engineer",
  "HR Operations Specialist",
  "Finance & Payroll Desk",
  "Facilities Coordinator",
];

export default function AdminServiceDeskPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState("All");
  const [selectedAssignees, setSelectedAssignees] = useState({});
  const [loading, setLoading] = useState(true);

  async function fetchTickets(statusFilter = filter) {
    const query = statusFilter === "All" ? "" : `?status=${statusFilter}`;
    const res = await fetch(`/api/admin/service-desk${query}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data) setTickets(data.tickets || []);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/service-desk", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!active) return;
      if (res.ok && data) setTickets(data.tickets || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleAssign(ticket) {
    const assignedTo = selectedAssignees[ticket.id] || ASSIGNEES[0];
    const res = await fetch("/api/admin/service-desk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: ticket.id, assignedTo }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Assign Failed", data?.error || "Could not assign ticket.");
      return;
    }
    toast.success("Ticket Assigned", data.message);
    await fetchTickets();
  }

  async function handleStatus(ticket, status) {
    const res = await fetch("/api/admin/service-desk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: ticket.id, status }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Update Failed", data?.error || "Could not update ticket.");
      return;
    }
    toast.success("Ticket Updated", data.message);
    await fetchTickets();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Desk Management"
        subtitle="Assign Tickets to support owners and Resolve Employee Issues."
      >
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                fetchTickets(f);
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
          <p className="text-xs text-slate-500">Loading service desk tickets...</p>
        ) : tickets.length === 0 ? (
          <p className="text-xs text-slate-500">No tickets found.</p>
        ) : (
          <div className="space-y-3.5">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {t.department}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.subject}
                      </span>
                      <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {t.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-500">
                      Raised by: <span className="font-semibold">{t.employeeName}</span> (
                      {t.employeeId}) &middot; Owner:{" "}
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {t.assignedTo}
                      </span>
                    </p>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-400">{t.description}</p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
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

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                  <select
                    value={selectedAssignees[t.id] ?? ASSIGNEES[0]}
                    onChange={(e) =>
                      setSelectedAssignees((p) => ({ ...p, [t.id]: e.target.value }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {ASSIGNEES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAssign(t)}
                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-500"
                  >
                    Assign Ticket
                  </button>
                  {t.status !== "In Progress" && t.status !== "Resolved" && (
                    <button
                      type="button"
                      onClick={() => handleStatus(t, "In Progress")}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Mark In Progress
                    </button>
                  )}
                  {t.status !== "Resolved" && (
                    <button
                      type="button"
                      onClick={() => handleStatus(t, "Resolved")}
                      className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-500"
                    >
                      Resolve Issue
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
