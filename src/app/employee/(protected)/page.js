"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { buildJwtHeaders, getClientJwt } from "@/lib/clientJwt";

const MODULES = [
  {
    href: "/employee/attendance",
    title: "Attendance",
    badge: "Geo-Fence Active",
    cta: "Open Attendance",
    items: ["Geo-tagging & Geo-fencing", "Selfie Check-In", "Regularization & Shifts"],
  },
  {
    href: "/employee/leaves",
    title: "Leave",
    badge: "Balances & WFH",
    cta: "Open Leave",
    items: ["Balances & Holiday Calendar", "Apply Leave / Comp-Off / WFH", "Track Approvals"],
  },
  {
    href: "/employee/payroll",
    title: "Payroll",
    badge: "Form 16 Ready",
    cta: "Open Payroll",
    items: ["Monthly Payslips", "Tax Computation Sheets", "Annual Statements"],
  },
  {
    href: "/employee/travel-expense",
    title: "Expenses & Travel",
    badge: "Instant Claims",
    cta: "Open Expenses & Travel",
    items: ["Travel Requisitions", "Receipt Upload", "Reimbursement Claims"],
  },
  {
    href: "/employee/performance",
    title: "Performance & Goals",
    badge: "Q4 Cycle",
    cta: "Open Performance",
    items: ["OKRs & KPIs", "Continuous Feedback", "Appraisals & 360° Reviews"],
  },
  {
    href: "/employee/learning",
    title: "Learning",
    badge: "LMS Portal",
    cta: "Open Learning",
    items: ["Built-in LMS Courses", "Compliance Training", "Certifications"],
  },
  {
    href: "/employee/engagement",
    title: "Engagement",
    badge: "Pulse Active",
    cta: "Open Engagement",
    items: ["Recognition & Badges", "Surveys & Polls", "e-NPS Feedback"],
  },
  {
    href: "/employee/directory",
    title: "Directory / Org",
    badge: "Org Tree",
    cta: "Open Directory",
    items: ["Employee Directory", "Interactive Org Chart", "Department Reporting"],
  },
  {
    href: "/employee/service-desk",
    title: "Helpdesk",
    badge: "24/7 Support",
    cta: "Open Helpdesk",
    items: ["HR Ticketing", "IT Support Tickets", "Finance Queries"],
  },
];

export default function EmployeePortalModulesPage() {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [jwtSession, setJwtSession] = useState(null);
  const [showJwt, setShowJwt] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [meRes, jwtRes] = await Promise.all([
          fetch("/api/employee/me", { cache: "no-store" }),
          fetch("/api/auth/session", { cache: "no-store", headers: buildJwtHeaders() }),
        ]);
        const [meJson, jwtJson] = await Promise.all([
          meRes.json().catch(() => null),
          jwtRes.json().catch(() => null),
        ]);
        if (!active) return;
        if (meRes.ok && meJson) setProfile(meJson);
        if (jwtRes.ok && jwtJson?.authenticated) setJwtSession(jwtJson);
      } catch {
        // optional summary
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const emp = profile?.employee || null;
  const user = profile?.user || null;
  const empId = emp?.employeeId || user?.employeeId || "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Dashboard"
        subtitle="Welcome to your personal workspace. Only your own profile and authorized records are displayed here."
        action={
          empId ? (
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 font-mono text-xs font-bold text-indigo-700 dark:border-indigo-900/70 dark:bg-indigo-950/60 dark:text-indigo-300">
              ID: {empId}
            </span>
          ) : null
        }
      />

      {/* Authenticated Employee's Isolated Personal Profile */}
      {(emp || user) && (
        <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 shadow-lg shadow-slate-900/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-base font-bold text-white shadow-md shadow-indigo-500/20">
                {(emp?.name?.[0] || user?.name?.[0] || "E").toUpperCase()}
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {emp?.name || user?.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {emp?.jobTitle || "Employee"} &middot; {emp?.department || "General"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {empId && (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-xs font-semibold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
                  {empId}
                </span>
              )}
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                {user?.approvalStatus || "Approved"} &bull; Active
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Registered Email
              </p>
              <p className="mt-1 truncate font-semibold text-slate-900 dark:text-white">
                {emp?.email || user?.email}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Phone &amp; Gender
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {emp?.phone || "—"} {emp?.gender ? `• ${emp.gender}` : ""}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Today&apos;s Attendance
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {profile?.todayAttendance
                  ? `Checked In (${profile.todayAttendance.punchIn})`
                  : "Not Checked In Yet"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                My Leave Requests
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {profile?.leaveCounts?.Approved || 0} Approved &middot;{" "}
                {profile?.leaveCounts?.Pending || 0} Pending
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Workspace Modules & Quick Access */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/95 p-5 shadow-xl shadow-slate-900/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Workspace Modules &amp; Quick Access
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-slate-400">
            Jump directly into Attendance, Leave, Payroll, Expenses, Performance, Learning, Engagement, Directory, or Helpdesk.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{m.title}</h3>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    {m.badge}
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {m.items.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <span className="mt-4 inline-flex items-center text-xs font-semibold text-indigo-600 transition-transform group-hover:translate-x-0.5 dark:text-indigo-400">
                {m.cta} &rarr;
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* JWT Token Card Below Employee Dashboard */}
      {jwtSession && (
        <section className="rounded-3xl border border-emerald-200/80 bg-white/90 p-5 shadow-lg shadow-emerald-950/5 sm:p-6 dark:border-emerald-900/60 dark:bg-slate-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                JWT Token &amp; Session Status
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowJwt((prev) => !prev)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {showJwt ? "Hide Token" : "Show Token"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const raw = getClientJwt() || jwtSession.tokenPreview || "";
                  try {
                    await navigator.clipboard.writeText(raw);
                    toast.success("JWT Copied", "Your JWT token has been copied to clipboard.");
                  } catch {
                    toast.error("Copy Failed", "Could not access clipboard.");
                  }
                }}
                className="rounded-xl bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
              >
                Copy JWT
              </button>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                HS256 Verified &bull; Active
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Account Status
              </p>
              <p className="mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
                {jwtSession.user?.accountStatus || "Active"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Role Claim
              </p>
              <p className="mt-1 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {jwtSession.user?.role || "EMPLOYEE"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                JWT Token
              </p>
              <p className="mt-1 truncate font-mono text-[11px] text-slate-700 dark:text-slate-300">
                {showJwt
                  ? getClientJwt() || jwtSession.tokenPreview
                  : "••••••••••••••••••••••••••••"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Session Expires
              </p>
              <p className="mt-1 font-semibold text-slate-700 dark:text-slate-300">
                {jwtSession.expiresAt
                  ? new Date(jwtSession.expiresAt).toLocaleString()
                  : "Active"}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
