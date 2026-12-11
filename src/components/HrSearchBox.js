"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buildJwtHeaders } from "@/lib/clientJwt";

const BADGE_COLORS = {
  Employee: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300",
  Module: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300",
  Leave: "bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300",
  "Service Desk": "bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300",
  "Travel & Expense": "bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300",
  Learning: "bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300",
  Performance: "bg-pink-100 text-pink-700 dark:bg-pink-950/80 dark:text-pink-300",
};

export default function HrSearchBox() {
  const router = useRouter();
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  // Keyboard shortcut: Ctrl+K or Cmd+K focuses the HR search input
  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  // Debounced live search when dropdown is open
  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        const res = await fetch(`/api/admin/search?${params.toString()}`, {
          cache: "no-store",
          headers: buildJwtHeaders(),
        });
        const data = await res.json().catch(() => null);
        if (active && res.ok && data) {
          setResults(data.results || []);
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  function handleSelect(item) {
    setOpen(false);
    setQuery("");
    if (item?.href) {
      router.push(item.href);
    }
  }

  return (
    <div ref={wrapperRef} className="relative w-full sm:w-60 md:w-72 lg:w-80">
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 text-slate-400 dark:text-slate-500">
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
        </span>

        <input
          ref={inputRef}
          type="search"
          aria-label="Search HR Portal"
          placeholder="Search employees, ID, leaves..."
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          className="h-9 w-full rounded-full border border-slate-200/90 bg-white/95 pl-9 pr-14 text-xs text-slate-900 shadow-xs transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            &times;
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2.5 hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400 sm:inline-block dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500">
            Ctrl K
          </kbd>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          aria-label="HR Portal Search Results"
          className="absolute left-0 right-0 z-50 mt-2 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl shadow-slate-950/20 backdrop-blur-xl sm:right-auto sm:w-[370px] dark:border-slate-800 dark:bg-slate-900/95"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>{query.trim() ? `Results for "${query.trim()}"` : "Quick Jump — HR Modules"}</span>
            {loading && <span className="text-indigo-600 dark:text-indigo-400">Searching...</span>}
          </div>

          <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
            {!loading && results.length === 0 ? (
              <p className="p-5 text-center text-xs text-slate-500">
                No employees, tickets, leaves, or modules match &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              results.map((item) => {
                const badgeCls =
                  BADGE_COLORS[item.category] ||
                  "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className="flex w-full items-start justify-between gap-2.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                        >
                          {item.category}
                        </span>
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                      </div>
                      {item.subtitle && (
                        <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <span className="mt-1 shrink-0 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      &rarr;
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
