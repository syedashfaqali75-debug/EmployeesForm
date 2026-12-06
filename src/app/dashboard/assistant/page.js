"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

const SUGGESTIONS = [
  "How many leave requests do I have?",
  "When is salary credited and where is Form 16?",
  "How do I raise an IT VPN ticket?",
  "What are the travel and meal expense limits?",
  "What are the shift timings?",
];

export default function AssistantPage() {
  const router = useRouter();
  const toast = useToast();
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I'm your EmployeesForm AI Assistant. Ask me anything about HR leaves, Payroll & Form 16, IT Helpdesk tickets, Expenses, or Attendance.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  async function sendQuery(text) {
    const q = text.trim();
    if (!q || sending) return;

    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });

      if (res.status === 401) {
        router.replace("/");
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        toast.error("Assistant Error", data?.error || "Could not get response.");
        return;
      }

      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
    } catch {
      toast.error("Network Error", "Unable to reach AI Assistant.");
    } finally {
      setSending(false);
    }
  }

  return (
    <PortalShell
      title="AI Assistant"
      subtitle="Conversational bot for HR, IT, and Finance queries."
    >
      <section className="flex flex-col rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        {/* Quick Suggestion Chips */}
        <div className="mb-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => sendQuery(s)}
              className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Chat Messages */}
        <div className="mb-4 max-h-[400px] space-y-3 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={[
                  "max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-xs leading-relaxed",
                  m.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200",
                ].join(" ")}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuery(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            placeholder="Ask about leave, payroll, IT tickets, or expenses..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="submit"
            disabled={sending}
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {sending ? "..." : "Ask"}
          </button>
        </form>
      </section>
    </PortalShell>
  );
}
