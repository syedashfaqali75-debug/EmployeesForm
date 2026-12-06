"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

const INITIAL_FEED = [
  {
    id: 1,
    author: "People Operations",
    badge: "Announcement",
    time: "Today, 10:00 AM",
    text: "Q4 tax declaration window is open in Payroll. Review your New vs Old regime selection before Dec 20.",
  },
  {
    id: 2,
    author: "Admin Team",
    badge: "Holiday Notice",
    time: "Yesterday",
    text: "Christmas Day (Dec 25) is a paid public holiday. Apply for adjacent leaves early in the Leave tab.",
  },
];

const CELEBRATIONS = [
  { name: "Priya Sharma", event: "Birthday", date: "Dec 08" },
  { name: "Rahul Verma", event: "3-Year Anniversary", date: "Dec 12" },
  { name: "Ananya Iyer", event: "Birthday", date: "Dec 19" },
];

const UPCOMING_HOLIDAYS = [
  { date: "Dec 25", name: "Christmas Day" },
  { date: "Jan 01", name: "New Year's Day" },
  { date: "Jan 26", name: "Republic Day" },
];

const QUICK_LINKS = [
  { href: "/dashboard/profile", title: "Update Profile", desc: "Contacts & bank info" },
  { href: "/dashboard/leave", title: "Apply Leave", desc: "Balances & WFH" },
  { href: "/dashboard/attendance", title: "Punch In / Out", desc: "Geo & selfie check-in" },
  { href: "/dashboard/payroll", title: "Payslips & Tax", desc: "Form 16 & declarations" },
  { href: "/dashboard/expenses", title: "Claim Expense", desc: "Travel & receipts" },
];

export default function DashboardView() {
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showFullToken, setShowFullToken] = useState(false);
  const [feed, setFeed] = useState(INITIAL_FEED);
  const [postText, setPostText] = useState("");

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

  async function handleCopyToken() {
    if (!data?.jwtToken) return;
    try {
      await navigator.clipboard.writeText(data.jwtToken);
      toast.success("JWT Copied", "JWT token copied to clipboard.");
    } catch {
      toast.error("Copy Failed", "Could not copy token to clipboard.");
    }
  }

  function handleAddPost(e) {
    e.preventDefault();
    const trimmed = postText.trim();
    if (!trimmed) {
      toast.error("Empty Post", "Write a message before posting to the social feed.");
      return;
    }
    setFeed((prev) => [
      {
        id: Date.now(),
        author: data?.user?.name || "You",
        badge: "Update",
        time: "Just now",
        text: trimmed,
      },
      ...prev,
    ]);
    setPostText("");
    toast.success("Posted", "Your update was added to the team feed.");
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-8 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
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
      {/* Quick Links */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-indigo-800"
          >
            <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{item.title}</p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
          </Link>
        ))}
      </section>

      {/* Account Status & JWT Token Card */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Authenticated Account
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
              {user.name}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Account Status: {user.accountStatus}
          </div>
        </div>

        <div className="mt-5">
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
                className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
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
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-5 flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Employee Details
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registered profile linked to {user.email}
            </p>
          </div>
          {employee?.employeeId && (
            <span className="inline-flex w-fit items-center rounded-xl bg-indigo-50 px-3 py-1 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              {employee.employeeId}
            </span>
          )}
        </div>

        {!employee ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-950/40">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No employee registration found for {user.email}.
            </p>
            <Link
              href="/employee-form"
              className="mt-3 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Complete Employee Registration
            </Link>
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Employee ID</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                {employee.employeeId}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Full Name</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.name}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.phone}
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Gender</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.gender}
              </dd>
            </div>
            <div className="sm:col-span-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Address</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {employee.address}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Social Feed / Announcements + Holidays & Celebrations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Announcements &amp; Social Feed
          </h2>
          <form onSubmit={handleAddPost} className="mt-4 flex gap-2">
            <input
              type="text"
              placeholder="Share a quick team update..."
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Post
            </button>
          </form>

          <ul className="mt-5 space-y-3">
            {feed.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {item.author}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {item.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.text}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-400">{item.time}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Birthdays &amp; Anniversaries
            </h2>
            <ul className="mt-4 space-y-2.5">
              {CELEBRATIONS.map((c) => (
                <li
                  key={c.name}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{c.name}</p>
                    <p className="text-slate-500 dark:text-slate-400">{c.event}</p>
                  </div>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {c.date}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Holidays
            </h2>
            <ul className="mt-4 space-y-2.5">
              {UPCOMING_HOLIDAYS.map((h) => (
                <li
                  key={h.name}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <span className="font-semibold text-slate-900 dark:text-white">{h.name}</span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {h.date}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
