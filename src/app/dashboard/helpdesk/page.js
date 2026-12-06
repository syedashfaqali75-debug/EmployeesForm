"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

export default function HelpdeskPage() {
  const router = useRouter();
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [department, setDepartment] = useState("IT");
  const [priority, setPriority] = useState("Medium");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  async function refreshTickets() {
    const res = await fetch("/api/helpdesk", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/helpdesk", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setTickets(data.tickets || []);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleCreateTicket(e) {
    e.preventDefault();
    const res = await fetch("/api/helpdesk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ department, priority, subject, description }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Ticket Error", data?.error || "Could not create ticket.");
      return;
    }
    toast.success("Ticket Created", data.message);
    setSubject("");
    setDescription("");
    await refreshTickets();
  }

  async function handleResolve(ticketId) {
    const res = await fetch("/api/helpdesk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId, status: "Resolved" }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success("Ticket Resolved", data.message);
      await refreshTickets();
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

  return (
    <PortalShell
      title="Helpdesk Ticketing"
      subtitle="Raise and track HR, IT, and Finance support tickets."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* New Ticket Form */}
        <form
          onSubmit={handleCreateTicket}
          className="lg:col-span-5 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 space-y-4 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Raise a Support Ticket
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={inputCls}
            >
              <option value="HR">HR</option>
              <option value="IT">IT</option>
              <option value="Finance">Finance</option>
            </select>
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
          <input
            type="text"
            placeholder="Ticket Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={inputCls}
          />
          <textarea
            rows={3}
            placeholder="Describe your HR, IT, or Finance issue..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-semibold text-white"
          >
            Submit Ticket
          </button>
        </form>

        {/* Tickets List */}
        <section className="lg:col-span-7 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            Active &amp; Past Tickets
          </h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading tickets...</p>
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
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {t.status}
                      </span>
                      {t.status !== "Resolved" && (
                        <button
                          type="button"
                          onClick={() => handleResolve(t.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">{t.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
