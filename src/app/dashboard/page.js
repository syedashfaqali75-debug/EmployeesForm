import DashboardView from "@/components/DashboardView";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = {
  title: "Employee Dashboard | EmployeesForm",
  description: "View your authenticated employee profile, account status, and JWT token.",
};

export default function DashboardPage() {
  return (
    <div className="relative flex-1 overflow-hidden bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/15 via-violet-500/10 to-emerald-400/15 blur-3xl"
      />

      <main className="relative mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/80 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-xs backdrop-blur dark:border-indigo-900/70 dark:bg-slate-900/80 dark:text-indigo-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              EmployeesForm
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Employee Dashboard
            </h1>
            <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Your verified employee record, account status, and active session token.
            </p>
          </div>

          <div className="shrink-0 sm:pt-1">
            <ThemeToggle />
          </div>
        </header>

        <DashboardView />
      </main>
    </div>
  );
}
