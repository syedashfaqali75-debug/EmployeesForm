"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

export default function DashboardView() {
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showFullToken, setShowFullToken] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const response = await fetch("/api/dashboard", { cache: "no-store" });
        const json = await response.json();

        if (!active) return;

        if (response.status === 401) {
          toast.error("Session Required", "Please sign in to view your dashboard.");
          router.replace("/");
          return;
        }

        if (!response.ok) {
          setError(json?.error || "Unable to load dashboard.");
          setLoading(false);
          return;
        }

        setData(json);
        setLoading(false);
      } catch {
        if (!active) return;
        setError("Network error while loading dashboard.");
        setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [router, toast]);

  async function handleSignOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    localStorage.removeItem("hr_portal_user");
    toast.info("Signed Out", "You have been signed out.");
    router.push("/");
  }

  async function handleCopyToken() {
    if (!data?.jwtToken) return;
    try {
      await navigator.clipboard.writeText(data.jwtToken);
      toast.success("JWT Copied", "JWT token copied to clipboard.");
    } catch {
      toast.error("Copy Failed", "Could not copy token to clipboard.");
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-8 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-24 w-full rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-40 w-full rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50/90 p-6 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
        <p className="font-semibold">{error}</p>
        <Link
          href="/"
          className="mt-3 inline-block text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Return to Sign In &rarr;
        </Link>
      </div>
    );
  }

  const { user, employee, jwtToken } = data;
  const maskedToken =
    jwtToken && jwtToken.length > 48
      ? `${jwtToken.slice(0, 28)}...${jwtToken.slice(-16)}`
      : jwtToken;

  return (
    <div className="space-y-6">
      {/* Top Status & JWT Card */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-black/40">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Authenticated Account
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
              {user.name}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Account Status: {user.accountStatus}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* JWT Token Box */}
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              JWT Token
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFullToken((prev) => !prev)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                {showFullToken ? "Compact" : "Show Full"}
              </button>
              <button
                type="button"
                onClick={handleCopyToken}
                className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
              >
                Copy Token
              </button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 font-mono text-xs text-slate-700 break-all dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-300">
            {showFullToken ? jwtToken : maskedToken}
          </div>
        </div>
      </section>

      {/* Employee Details Card */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-black/40">
        <div className="mb-6 flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Employee Details
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Registered profile linked to {user.email}
            </p>
          </div>
          {employee?.employeeId && (
            <span className="inline-flex w-fit items-center rounded-xl bg-indigo-50 px-3 py-1.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              {employee.employeeId}
            </span>
          )}
        </div>

        {!employee ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center dark:border-slate-800 dark:bg-slate-950/40">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No employee registration found for {user.email}.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Complete the Employee Registration form to link your details.
            </p>
            <Link
              href="/employee-form"
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-violet-500"
            >
              Go to Employee Registration
            </Link>
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Employee ID</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                {employee.employeeId}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Full Name</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.name}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Email Address
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.email}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Phone Number
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.phone}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Gender</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.gender}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Account Status
              </dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {user.accountStatus}
              </dd>
            </div>
            <div className="sm:col-span-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Residential Address
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.address}
              </dd>
            </div>
          </dl>
        )}
      </section>
    </div>
  );
}
