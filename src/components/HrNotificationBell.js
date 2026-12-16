"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";

const CATEGORY_STYLES = {
  Leaves: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300",
  "Travel & Expense": "bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300",
  "Service Desk": "bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300",
  Employees: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300",
  Attendance: "bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300",
  Performance: "bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300",
  Recognition: "bg-pink-100 text-pink-700 dark:bg-pink-950/80 dark:text-pink-300",
};

function formatRelativeTime(dateInput) {
  if (!dateInput) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function HrNotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef(null);
  const mobileSheetRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("all"); // "all" | "unread" | "action"
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [actionCount, setActionCount] = useState(0);
  const [loading, setLoading] = useState(true);

  async function fetchNotifications() {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount ?? 0);
        setActionCount(data.actionCount ?? 0);
      }
    } catch {
      // ignore transient network errors during background refresh
    } finally {
      setLoading(false);
    }
  }

  // Initial load + refresh on route change + periodic 25s live polling
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/admin/notifications", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (res.ok && data) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount ?? 0);
          setActionCount(data.actionCount ?? 0);
        }
      } catch {
        // silent fallback
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 25000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      const inContainer = containerRef.current && containerRef.current.contains(e.target);
      const inSheet = mobileSheetRef.current && mobileSheetRef.current.contains(e.target);
      if (!inContainer && !inSheet) {
        setOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleMarkAllRead() {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    setActionCount(0);

    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read", ids: unreadIds }),
    }).catch(() => null);
  }

  async function handleSelectNotification(item) {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      if (item.priority === "action") {
        setActionCount((c) => Math.max(0, c - 1));
      }

      fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_read", id: item.id }),
      }).catch(() => null);
    }

    setOpen(false);
    if (item.href) {
      router.push(item.href);
    }
  }

  const visibleItems = notifications.filter((n) => {
    if (tab === "unread") return !n.read;
    if (tab === "action") return n.priority === "action";
    return true;
  });

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="HR Notifications"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications();
        }}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-slate-700 shadow-xs transition-all hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
      >
        <svg
          className="h-[18px] w-[18px]"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.9}
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-pink-600 px-1 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Desktop / Tablet dropdown */}
          <div
            role="dialog"
            aria-label="HR Notifications Center"
            className="hidden sm:block sm:absolute sm:right-0 sm:z-50 sm:mt-2.5 sm:w-[390px] overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl shadow-slate-950/20 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  HR Notifications
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {unreadCount} unread &middot; {actionCount} needing action
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={fetchNotifications}
                  title="Refresh notifications"
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Refresh
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/50">
              {[
                { id: "all", label: `All (${notifications.length})` },
                { id: "unread", label: `Unread (${unreadCount})` },
                { id: "action", label: "Needs Action" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={[
                    "rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-all",
                    tab === t.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800",
                  ].join(" ")}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Notification Items */}
            <div className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
              {loading ? (
                <p className="p-5 text-center text-xs text-slate-500">
                  Loading employee alerts...
                </p>
              ) : visibleItems.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    All caught up!
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    No matching employee or HR alerts right now.
                  </p>
                </div>
              ) : (
                visibleItems.map((item) => {
                  const pillCls =
                    CATEGORY_STYLES[item.category] ||
                    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNotification(item)}
                      className={[
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60",
                        !item.read ? "bg-indigo-50/40 dark:bg-indigo-950/25" : "",
                      ].join(" ")}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          !item.read
                            ? item.priority === "action"
                              ? "bg-rose-500"
                              : "bg-indigo-600"
                            : "bg-slate-300 dark:bg-slate-700"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${pillCls}`}
                          >
                            {item.category}
                          </span>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                          {item.message}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Mobile Centered Modal via Portal (immune to parent backdrop-blur containing block) */}
          {typeof document !== "undefined" &&
            createPortal(
              <div
                className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs sm:hidden"
                onClick={() => setOpen(false)}
              >
                <div
                  ref={mobileSheetRef}
                  role="dialog"
                  aria-label="HR Notifications Center"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: "fixed",
                    left: "50%",
                    top: "50%",
                    transform: "translate(-50%, -50%)",
                    width: "calc(100vw - 32px)",
                    maxWidth: "420px",
                  }}
                  className="z-50 flex max-h-[82vh] flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        HR Notifications
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {unreadCount} unread &middot; {actionCount} needing action
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                        >
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={fetchNotifications}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Refresh
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/50">
                    {[
                      { id: "all", label: `All (${notifications.length})` },
                      { id: "unread", label: `Unread (${unreadCount})` },
                      { id: "action", label: "Needs Action" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={[
                          "rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-all",
                          tab === t.id
                            ? "bg-indigo-600 text-white"
                            : "text-slate-600 dark:text-slate-400",
                        ].join(" ")}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
                    {loading ? (
                      <p className="p-5 text-center text-xs text-slate-500">
                        Loading employee alerts...
                      </p>
                    ) : visibleItems.length === 0 ? (
                      <div className="p-6 text-center">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          All caught up!
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          No matching employee or HR alerts right now.
                        </p>
                      </div>
                    ) : (
                      visibleItems.map((item) => {
                        const pillCls =
                          CATEGORY_STYLES[item.category] ||
                          "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectNotification(item)}
                            className={[
                              "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 dark:active:bg-slate-800/60",
                              !item.read ? "bg-indigo-50/40 dark:bg-indigo-950/25" : "",
                            ].join(" ")}
                          >
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                !item.read
                                  ? item.priority === "action"
                                    ? "bg-rose-500"
                                    : "bg-indigo-600"
                                  : "bg-slate-300 dark:bg-slate-700"
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${pillCls}`}
                                >
                                  {item.category}
                                </span>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  {formatRelativeTime(item.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                                {item.message}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>,
              document.body
            )}
        </>
      )}
    </div>
  );
}
