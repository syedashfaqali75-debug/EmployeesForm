import Link from "next/link";
import EmployeeForm from "@/components/EmployeeForm";
import ThemeToggle from "@/components/ThemeToggle";
import { generateNextEmployeeId } from "@/lib/employeeId";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Employee Registration | EmployeeForm",
  description: "Register a new employee on EmployeeForm with full field validation.",
};

export default async function EmployeeFormPage() {
  const nextEmployeeId = await generateNextEmployeeId().catch(() => "");

  return (
    <div className="relative flex-1 overflow-hidden bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      {/* Ambient multi-tone glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-44 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-emerald-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 right-0 h-[380px] w-[480px] rounded-full bg-gradient-to-tl from-violet-500/15 via-indigo-500/10 to-transparent blur-3xl"
      />

      <main className="relative mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Top Bar */}
        <nav className="mb-8 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
              EF
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              EmployeeForm
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex items-center rounded-full border border-slate-200/90 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur transition-all hover:border-slate-300 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
            >
              Sign Out
            </Link>
          </div>
        </nav>

        {/* Page Header */}
        <header className="mb-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/85 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-xs backdrop-blur dark:border-indigo-900/70 dark:bg-slate-900/85 dark:text-indigo-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Step 2 &middot; Complete Employee Profile
          </div>
          <h1 className="mt-3.5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Employee Registration
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
            Fill in your employee details below. Every field is validated in real time before saving
            to the database.
          </p>
        </header>

        <EmployeeForm initialEmployeeId={nextEmployeeId} />
      </main>
    </div>
  );
}
