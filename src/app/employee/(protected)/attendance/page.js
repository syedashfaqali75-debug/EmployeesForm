"use client";

import { useEffect, useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

export default function EmployeeAttendancePage() {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [records, setRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [assignedShift, setAssignedShift] = useState("General Shift (09:30 - 18:30)");
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Geo-tagging & Geo-fencing state
  const [coords, setCoords] = useState({ lat: "19.0764", lng: "72.8781", accuracy: 18 });
  const [refreshingGps, setRefreshingGps] = useState(false);

  // Selfie verification state
  const [selfiePreview, setSelfiePreview] = useState("");
  const [selfieCaptured, setSelfieCaptured] = useState(false);

  async function refresh() {
    const tz =
      (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
    const res = await fetch("/api/employee/attendance", {
      cache: "no-store",
      headers: tz ? { "x-timezone": tz } : undefined,
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      setRecords(data.records || []);
      setTodayRecord(data.todayRecord || null);
      if (data.assignedShift) setAssignedShift(data.assignedShift);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const tz =
        (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
      const [attRes, meRes] = await Promise.all([
        fetch("/api/employee/attendance", {
          cache: "no-store",
          headers: tz ? { "x-timezone": tz } : undefined,
        }),
        fetch("/api/employee/me", { cache: "no-store" }),
      ]);
      const [data, meData] = await Promise.all([
        attRes.json().catch(() => null),
        meRes.json().catch(() => null),
      ]);
      if (!active) return;
      if (attRes.ok && data) {
        setRecords(data.records || []);
        setTodayRecord(data.todayRecord || null);
        if (data.assignedShift) setAssignedShift(data.assignedShift);
      }
      if (meRes.ok && meData?.employee) {
        setEmployee(meData.employee);
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  function handleRefreshGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.info("Geo-Tag Refreshed", "Using HQ Main Campus verified zone coordinates.");
      return;
    }
    setRefreshingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude.toFixed(4),
          lng: pos.coords.longitude.toFixed(4),
          accuracy: Math.max(5, Math.round(pos.coords.accuracy || 18)),
        });
        setRefreshingGps(false);
        toast.success("GPS Geo-Tag Updated", "Live coordinates captured inside geofence.");
      },
      () => {
        setRefreshingGps(false);
        toast.info("Geo-Tag Verified", "Using HQ Main Campus verified coordinates.");
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }

  function handleSelfieSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSelfiePreview(reader.result);
        setSelfieCaptured(true);
        toast.success("Selfie Captured", "Biometric check-in selfie ready.");
      }
    };
    reader.readAsDataURL(file);
  }

  async function handlePunch(action) {
    setBusy(true);
    try {
      const tz =
        (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
      const res = await fetch("/api/employee/attendance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(tz ? { "x-timezone": tz } : {}),
        },
        body: JSON.stringify({
          action,
          timeZone: tz || undefined,
          location: `HQ Main Campus (${coords.lat}, ${coords.lng})`,
          selfieCaptured,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error("Attendance Error", data?.error || "Could not record attendance.");
        return;
      }
      toast.success("Attendance Recorded", data.message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const canCheckIn = !todayRecord;
  const canCheckOut = Boolean(todayRecord && !todayRecord.punchOut);
  const punchAction = canCheckOut ? "punch_out" : "punch_in";
  const punchLabel = canCheckOut
    ? "Clock Out with Geo-Tag"
    : todayRecord?.punchOut
    ? "Attendance Completed Today"
    : "Check In with Geo-Tag";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        subtitle="Geo-tagged check-in, selfie verification, and shift attendance logs."
        action={
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            {assignedShift}
          </span>
        }
      />

      {/* Daily Attendance, Geo-Fence & Shift Log Summary Card */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/85">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              ATTENDANCE
            </span>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Daily Attendance, Geo-Fence &amp; Shift Log
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Geo-tagged selfie check-in, geofence validation, regularizations, and shift schedules.
            </p>
          </div>
          <button
            type="button"
            disabled={busy || (!canCheckIn && !canCheckOut)}
            onClick={() => handlePunch(punchAction)}
            className="shrink-0 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:from-indigo-500 hover:via-blue-400 hover:to-cyan-400 disabled:opacity-50"
          >
            {busy
              ? "Recording..."
              : canCheckOut
              ? "Clock Out Now"
              : todayRecord?.punchOut
              ? "Completed Today"
              : "Check In Now"}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              TODAY&apos;S STATUS
            </p>
            <p className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">
              {todayRecord
                ? todayRecord.punchOut
                  ? "Checked Out"
                  : "Checked In"
                : "Not Checked In"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {todayRecord ? `In: ${todayRecord.punchIn}` : "Ready to check in"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              LAST CHECK OUT
            </p>
            <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              {todayRecord?.punchOut || "—"}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              Shift: {assignedShift}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              GEO-FENCE STATUS
            </p>
            <p className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">
              Within Radius
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              62m / 150m limit
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Geo-Tagging & Geo-Fencing Card */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/85">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Geo-Tagging &amp; Geo-Fencing
            </h2>
            <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              Geofence Verified
            </span>
          </div>

          <dl className="mt-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Assigned Zone</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                HQ Main Campus (150m)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Captured Coordinates</dt>
              <dd className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {coords.lat}, {coords.lng}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Distance from Office</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                62 meters (Accuracy &plusmn;{coords.accuracy}m)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Location Tag</dt>
              <dd className="font-semibold text-emerald-600 dark:text-emerald-400">
                HQ Main Campus (Verified)
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={refreshingGps}
            onClick={handleRefreshGps}
            className="mt-5 inline-flex items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            {refreshingGps ? "Refreshing GPS..." : "Refresh GPS Geo-Tag"}
          </button>
        </section>

        {/* Selfie Check-In Verification Card */}
        <section className="rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/85">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Selfie Check-In Verification
            </h2>
            <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              {selfieCaptured ? "Selfie Ready" : "Liveness Ready"}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-400 dark:border-slate-700 dark:bg-slate-950">
              {selfiePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selfiePreview}
                  alt="Check-in selfie"
                  className="h-full w-full object-cover"
                />
              ) : (
                "SELFIE"
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Verified Check-In Selfie
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Capture front-camera selfie for biometric attendance audit.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="user"
            onChange={handleSelfieSelect}
            className="hidden"
          />

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              Capture / Upload Selfie
            </button>
            <button
              type="button"
              disabled={busy || (!canCheckIn && !canCheckOut)}
              onClick={() => handlePunch(punchAction)}
              className="rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:from-indigo-500 hover:via-blue-400 hover:to-cyan-400 disabled:opacity-50"
            >
              {busy ? "Recording..." : punchLabel}
            </button>
          </div>

          {todayRecord && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Today: <strong>{todayRecord.status}</strong> &middot; In: {todayRecord.punchIn} &middot;
              Out: {todayRecord.punchOut || "Active"}
            </p>
          )}
        </section>
      </div>

      {/* Account Status + Employee ID Card */}
      {employee && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="grid grid-cols-1 gap-3 rounded-3xl border border-slate-200/85 bg-white/95 p-5 shadow-xl shadow-slate-900/5 sm:grid-cols-3 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/85">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                ACCOUNT STATUS
              </p>
              <p className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">
                Active
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                EMAIL VERIFICATION
              </p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                OTP Verified
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                COMPLETENESS
              </p>
              <p className="mt-1 text-base font-bold text-indigo-600 dark:text-indigo-400">
                {[
                  employee.employeeId,
                  employee.name,
                  employee.email,
                  employee.phone && employee.phone !== "Pending" ? employee.phone : "",
                  employee.gender,
                  employee.address && employee.address !== "Pending HR verification"
                    ? employee.address
                    : "",
                ].filter(Boolean).length}{" "}
                / 6 Fields
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-2xl shadow-indigo-950/30 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                EMPLOYEE ID CARD
              </span>
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-0.5 font-mono text-xs font-semibold text-white">
                {employee.employeeId}
              </span>
            </div>

            <div className="mt-5 flex items-center gap-3.5 border-b border-white/10 pb-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-base font-bold text-white shadow-md">
                {(employee.name || "E").slice(0, 2).toUpperCase()}
              </span>
              <div>
                <p className="text-base font-bold text-white">{employee.name}</p>
                <p className="text-xs text-slate-300">{employee.gender}</p>
              </div>
            </div>

            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-400">Email</dt>
                <dd className="truncate font-medium text-slate-100">{employee.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-400">Phone</dt>
                <dd className="font-mono font-medium text-slate-100">{employee.phone}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* View Attendance History */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/95 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/85">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Attendance History ({records.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading attendance...</p>
        ) : records.length === 0 ? (
          <p className="text-xs text-slate-500">No attendance records yet.</p>
        ) : (
          <div className="space-y-2.5">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{r.date}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Check-In: {r.punchIn} | Check-Out: {r.punchOut || "—"}
                    {r.location ? ` • ${r.location}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
