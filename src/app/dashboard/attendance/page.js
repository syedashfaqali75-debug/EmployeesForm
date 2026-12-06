"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

export default function AttendancePage() {
  const router = useRouter();
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [shift, setShift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [geoLocation, setGeoLocation] = useState("Not captured yet");
  const [selfieCaptured, setSelfieCaptured] = useState(false);
  const [regRecordId, setRegRecordId] = useState("");
  const [regNote, setRegNote] = useState("");

  async function loadAttendance() {
    const res = await fetch("/api/attendance", { cache: "no-store" });
    if (res.status === 401) {
      router.replace("/");
      return;
    }
    const data = await res.json();
    setRecords(data.records || []);
    setTodayRecord(data.todayRecord || null);
    setShift(data.shift || null);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/attendance", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      setRecords(data.records || []);
      setTodayRecord(data.todayRecord || null);
      setShift(data.shift || null);
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  function captureGeoLocation() {
    if (!navigator.geolocation) {
      setGeoLocation("Geolocation unavailable in browser");
      toast.error("Unavailable", "Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
        setGeoLocation(coords);
        toast.success("Location Tagged", `Coordinates: ${coords}`);
      },
      () => {
        setGeoLocation("Permission denied (Remote)");
        toast.info("Location Fallback", "Using Remote tag since GPS permission was denied.");
      }
    );
  }

  async function handlePunch(action) {
    setActionLoading(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          location: geoLocation,
          selfieCaptured,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Attendance Error", data?.error || "Failed to record punch.");
        return;
      }
      toast.success("Attendance Updated", data.message);
      await loadAttendance();
    } catch {
      toast.error("Network Error", "Unable to record attendance.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRegularize(e) {
    e.preventDefault();
    if (!regRecordId || !regNote.trim()) {
      toast.error("Missing Details", "Select a record and enter a regularization reason.");
      return;
    }
    const res = await fetch("/api/attendance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordId: regRecordId, note: regNote }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Regularization Failed", data?.error || "Unable to regularize.");
      return;
    }
    toast.success("Regularized", data.message);
    setRegRecordId("");
    setRegNote("");
    await loadAttendance();
  }

  return (
    <PortalShell
      title="Attendance & Shift Tracking"
      subtitle="Punch in/out with geo-tagging and selfie check-in, view shift schedules, and submit regularizations."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Punch In / Out Card */}
        <section className="lg:col-span-7 rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Daily Punch In / Punch Out
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Geo-tag: <span className="font-mono font-semibold">{geoLocation}</span>
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={captureGeoLocation}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Capture Geo-Location
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={selfieCaptured}
                onChange={(e) => setSelfieCaptured(e.target.checked)}
                className="accent-indigo-600"
              />
              Selfie Check-In Verified
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={actionLoading || (todayRecord && !todayRecord.punchOut)}
              onClick={() => handlePunch("punch_in")}
              className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 disabled:opacity-50"
            >
              Punch In
            </button>
            <button
              type="button"
              disabled={actionLoading || !todayRecord || Boolean(todayRecord.punchOut)}
              onClick={() => handlePunch("punch_out")}
              className="rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-rose-500/20 disabled:opacity-50"
            >
              Punch Out
            </button>
          </div>

          {todayRecord && (
            <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/40">
              <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                Today ({todayRecord.date}) &middot; Status: {todayRecord.status}
              </p>
              <p className="mt-1 text-indigo-700 dark:text-indigo-300">
                Punch In: {todayRecord.punchIn} | Punch Out: {todayRecord.punchOut || "Active"}
              </p>
            </div>
          )}
        </section>

        {/* Shift & Regularization */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Shift Schedule
            </h2>
            {shift && (
              <dl className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <dt>Shift:</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{shift.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Timings:</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {shift.startTime} – {shift.endTime}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>Grace Period:</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {shift.graceMinutes} mins
                  </dd>
                </div>
              </dl>
            )}
          </div>

          <form
            onSubmit={handleRegularize}
            className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80 space-y-3"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Regularization Request
            </h2>
            <select
              value={regRecordId}
              onChange={(e) => setRegRecordId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">Select attendance date...</option>
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.date} ({r.status} - {r.punchIn})
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Reason (e.g. Client visit / missed punch)"
              value={regNote}
              onChange={(e) => setRegNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Submit Regularization
            </button>
          </form>
        </section>
      </div>

      {/* Attendance Log */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Attendance History
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading attendance...</p>
        ) : records.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No attendance punches yet.</p>
        ) : (
          <div className="space-y-2.5">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {r.date} &middot; In: {r.punchIn} | Out: {r.punchOut || "—"}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Location: {r.location || "N/A"} | Overtime: {r.overtimeMinutes} mins
                    {r.regularizationNote ? ` | Note: ${r.regularizationNote}` : ""}
                  </p>
                </div>
                <span className="w-fit rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </PortalShell>
  );
}
