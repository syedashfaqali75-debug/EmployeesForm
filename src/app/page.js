import AuthForm from "@/components/AuthForm";
import ThemeToggle from "@/components/ThemeToggle";

export default function LandingPage() {
  return (
    <div className="relative flex-1 overflow-hidden bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      {/* Subtle dot grid pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-45 dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] dark:opacity-50"
      />

      {/* Ambient multi-tone gradient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-44 left-1/2 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-emerald-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 right-0 h-[420px] w-[540px] rounded-full bg-gradient-to-tl from-violet-500/20 via-indigo-500/10 to-transparent blur-3xl"
      />

      <main className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Top Navigation Bar */}
        <nav className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3 shadow-xs backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/75">
          <div className="inline-flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
              EF
            </span>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                EmployeesForm
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Employee Registration System
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              JWT &amp; OTP Secured
            </span>
            <ThemeToggle />
          </div>
        </nav>

        {/* Centered Login / Sign Up Card */}
        <div className="my-auto flex w-full justify-center py-10">
          <div className="w-full max-w-md">
            <AuthForm />
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-col items-center justify-between gap-2 border-t border-slate-200/70 pt-5 text-xs text-slate-500 sm:flex-row dark:border-slate-800/80 dark:text-slate-500">
          <span>EmployeesForm &middot; Employee Registration System</span>
          <span>Secured with MongoDB, Resend OTP &amp; HS256 JWT</span>
        </footer>
      </main>
    </div>
  );
}
