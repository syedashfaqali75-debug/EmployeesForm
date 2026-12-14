import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

// Shared page frame (background + top bar) for all public/login pages.
export default function AuthLayout({ children, wide = false }) {
  return (
    <div className="relative flex-1 overflow-x-hidden bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-45 dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] dark:opacity-50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-44 left-1/2 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-emerald-400/15 blur-3xl"
      />

      <main
        className={`relative mx-auto flex min-h-screen flex-col px-4 py-6 sm:px-6 sm:py-8 ${
          wide ? "max-w-4xl" : "max-w-5xl"
        }`}
      >
        <nav className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3 shadow-xs backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/75">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
              EF
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              EmployeeForm
            </span>
          </Link>
          <ThemeToggle />
        </nav>

        <div className="my-auto flex w-full justify-center py-10">{children}</div>

        <footer className="border-t border-slate-200/70 pt-5 text-center text-xs text-slate-500 dark:border-slate-800/80">
          Powered by EmployeeForm &bull; Secure &amp; Reliable.
        </footer>
      </main>
    </div>
  );
}
