"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import { useToast } from "@/components/ToastProvider";
import { clearClientJwts } from "@/lib/clientJwt";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", short: "Overview" },
  { href: "/dashboard/profile", label: "Profile / Info", short: "Profile" },
  { href: "/dashboard/leave", label: "Leave", short: "Leave" },
  { href: "/dashboard/attendance", label: "Attendance", short: "Attendance" },
  { href: "/dashboard/payroll", label: "Payroll", short: "Payroll" },
  { href: "/dashboard/expenses", label: "Expenses & Travel", short: "Expenses" },
  { href: "/dashboard/performance", label: "Performance & Goals", short: "Performance" },
  { href: "/dashboard/learning", label: "Learning (LMS)", short: "Learning" },
  { href: "/dashboard/engagement", label: "Engagement", short: "Engagement" },
  { href: "/dashboard/directory", label: "Directory & Org Chart", short: "Directory" },
  { href: "/dashboard/helpdesk", label: "Helpdesk", short: "Helpdesk" },
  { href: "/dashboard/assistant", label: "AI Assistant", short: "AI Bot" },
];

export default function PortalShell({ title, subtitle, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();

  async function handleSignOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    localStorage.removeItem("hr_portal_user");
    clearClientJwts();
    toast.info("Signed Out", "You have been signed out.");
    router.push("/");
  }

  return (
    <div className="relative flex-1 overflow-x-hidden bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/15 via-violet-500/10 to-emerald-400/15 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Navbar */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-3 shadow-xs backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85">
          <Link href="/dashboard" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20">
              EF
            </span>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                EmployeesForm
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Employee Self-Service
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center rounded-full border border-slate-200/90 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-all hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-rose-900 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Nav */}
        <nav
          aria-label="Portal sections"
          className="mb-6 flex gap-2 overflow-x-auto pb-1 lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
                  active
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20"
                    : "border border-slate-200/80 bg-white/85 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300",
                ].join(" ")}
              >
                {item.short}
              </Link>
            );
          })}
        </nav>

        {/* Main Sidebar + Content */}
        <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:col-span-3 lg:block">
            <nav
              aria-label="Sidebar navigation"
              className="sticky top-6 space-y-1.5 rounded-3xl border border-slate-200/85 bg-white/90 p-3 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80"
            >
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={[
                      "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition-all",
                      active
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white",
                    ].join(" ")}
                  >
                    <span>{item.label}</span>
                    {active && <span className="h-2 w-2 rounded-full bg-emerald-300" />}
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* Page Body */}
          <main className="lg:col-span-9 space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
              )}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
