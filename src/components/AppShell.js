"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import HrNotificationBell from "@/components/HrNotificationBell";
import HrSearchBox from "@/components/HrSearchBox";
import { useToast } from "@/components/ToastProvider";
import { buildJwtHeaders, clearClientJwts } from "@/lib/clientJwt";

// Shared layout for the Admin/HR and Employee dashboards:
// top bar (with live JWT session status) + sidebar (desktop) + scrollable tab strip (mobile).
export default function AppShell({
  portal,
  user,
  navItems,
  loginHref,
  showNotifications = false,
  children,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const jwtBoxRef = useRef(null);

  const [jwtOpen, setJwtOpen] = useState(false);
  const [jwtInfo, setJwtInfo] = useState(null);
  const [activeHash, setActiveHash] = useState("");

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash || "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  const isActive = (item) => {
    const [basePath, itemHash] = item.href.split("#");
    const hasMatchingHashSibling = navItems.some((other) => {
      const [otherBase, otherHash] = other.href.split("#");
      return otherHash && pathname === otherBase && activeHash === `#${otherHash}`;
    });

    if (itemHash) {
      return pathname === basePath && activeHash === `#${itemHash}`;
    }
    if (hasMatchingHashSibling) return false;
    return item.exact
      ? pathname === basePath
      : pathname === basePath || pathname.startsWith(`${basePath}/`);
  };

  useEffect(() => {
    let active = true;
    async function verifySessionJwt() {
      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          headers: buildJwtHeaders(),
        });
        if (res.status === 401) {
          clearClientJwts();
          router.replace(loginHref);
          return;
        }
        const data = await res.json().catch(() => null);
        if (active && res.ok && data?.authenticated) {
          setJwtInfo(data);
        }
      } catch {
        // ignore transient network errors
      }
    }
    verifySessionJwt();
    return () => {
      active = false;
    };
  }, [pathname, loginHref, router]);

  useEffect(() => {
    if (!jwtOpen) return undefined;
    function onOutside(e) {
      if (jwtBoxRef.current && !jwtBoxRef.current.contains(e.target)) {
        setJwtOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [jwtOpen]);

  async function handleSignOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    localStorage.removeItem("hr_portal_user");
    clearClientJwts();
    toast.info("Signed Out", "Your JWT session has been signed out.");
    router.push(loginHref);
    router.refresh();
  }

  return (
    <div className="relative flex-1 overflow-x-hidden bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/15 via-violet-500/10 to-emerald-400/15 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-3 shadow-xs backdrop-blur-xl sm:mb-6 sm:gap-3 sm:px-4 dark:border-slate-800 dark:bg-slate-900/85">
          <Link
            href={portal.toLowerCase().startsWith("admin") ? "/admin" : "/employee"}
            className="order-1 inline-flex shrink-0 items-center gap-2.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20">
              EF
            </span>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                EmployeeForm
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {portal} Portal
              </span>
            </div>
          </Link>

          {showNotifications && (
            <div className="order-2 ml-auto shrink-0 sm:order-4 sm:ml-0">
              <HrNotificationBell />
            </div>
          )}

          {showNotifications && (
            <div className="order-4 w-full sm:order-2 sm:ml-auto sm:w-auto">
              <HrSearchBox />
            </div>
          )}

          <div className="order-3 flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:gap-2.5">
            {/* JWT Active Session Badge & Inspector */}
            <div ref={jwtBoxRef} className="relative">
              <button
                type="button"
                onClick={() => setJwtOpen((prev) => !prev)}
                title="View active JWT session details"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 shadow-xs transition-all hover:border-emerald-300 hover:bg-emerald-100/80 dark:border-emerald-900/70 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="sm:hidden">JWT</span>
                <span className="hidden sm:inline">JWT Active</span>
              </button>

              {jwtOpen && (
                <div className="fixed inset-x-4 top-20 z-50 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-72 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="font-bold text-slate-900 dark:text-white">
                      JWT Session Verified
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      {jwtInfo?.user?.accountStatus || "Active"}
                    </span>
                  </div>
                  <dl className="mt-2.5 space-y-1.5 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Role Claim</dt>
                      <dd className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {jwtInfo?.user?.role || user.role}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Algorithm</dt>
                      <dd className="font-mono text-slate-700 dark:text-slate-300">HS256</dd>
                    </div>
                    {jwtInfo?.tokenPreview && (
                      <div>
                        <dt className="text-slate-500">Signed Token</dt>
                        <dd className="mt-0.5 truncate rounded-lg bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                          {jwtInfo.tokenPreview}
                        </dd>
                      </div>
                    )}
                    {jwtInfo?.expiresAt && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Expires</dt>
                        <dd className="text-slate-700 dark:text-slate-300">
                          {new Date(jwtInfo.expiresAt).toLocaleString()}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}
            </div>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{user.name}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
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

        {portal === "Employee" ? (
          <>
            {/* Employee Profile + Horizontal Right-Slide Tab Strip (matches reference) */}
            <section className="mb-6 overflow-hidden rounded-3xl border border-slate-200/85 bg-white/95 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90">
              <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-400" />
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-500 to-cyan-500 text-sm font-bold text-white shadow-md shadow-blue-500/25">
                    {(user?.name || user?.email || "E").slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {user?.name || "Employee"}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Active
                    </p>
                  </div>
                </div>

                <nav
                  aria-label="Employee Sections"
                  className="mt-3.5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {navItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        const [, h] = item.href.split("#");
                        setActiveHash(h ? `#${h}` : "");
                      }}
                      className={[
                        "shrink-0 rounded-2xl px-4 py-2 text-xs font-semibold transition-all",
                        isActive(item)
                          ? "bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-500 text-white shadow-md shadow-blue-500/25"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white",
                      ].join(" ")}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </section>

            <main className="min-w-0 flex-1 space-y-6">{children}</main>
          </>
        ) : (
          <>
            <nav
              aria-label="Sections"
              className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    const [, h] = item.href.split("#");
                    setActiveHash(h ? `#${h}` : "");
                  }}
                  className={[
                    "shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
                    isActive(item)
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20"
                      : "border border-slate-200/80 bg-white/85 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300",
                  ].join(" ")}
                >
                  {item.short}
                </Link>
              ))}
            </nav>

            <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <aside className="hidden lg:col-span-3 lg:block">
                <nav
                  aria-label="Sidebar"
                  className="sticky top-6 space-y-1.5 rounded-3xl border border-slate-200/85 bg-white/90 p-3 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80"
                >
                  {navItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        const [, h] = item.href.split("#");
                        setActiveHash(h ? `#${h}` : "");
                      }}
                      className={[
                        "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition-all",
                        isActive(item)
                          ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                          : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white",
                      ].join(" ")}
                    >
                      <span>{item.label}</span>
                      {isActive(item) && <span className="h-2 w-2 rounded-full bg-emerald-300" />}
                    </Link>
                  ))}
                </nav>
              </aside>

              <main className="min-w-0 space-y-6 lg:col-span-9">{children}</main>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
