"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { saveClientJwt } from "@/lib/clientJwt";
import { validateEmail, validatePassword } from "@/lib/validators";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-xs focus:border-cyan-500 focus:outline-none focus:ring-4 focus:ring-cyan-500/15 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100";

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export default function ActivateAccountPanel({ initialEmail = "", onBack }) {
  const router = useRouter();
  const toast = useToast();

  const [step, setStep] = useState("request"); // "request" | "verify"
  const [email, setEmail] = useState(() =>
    typeof initialEmail === "string" && initialEmail.includes("@") ? initialEmail.trim() : ""
  );
  const [employeeId, setEmployeeId] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleRequestOtp(e) {
    if (e) e.preventDefault();
    setError("");

    const cleanEmail = email.replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
    const emailErr = validateEmail(cleanEmail);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/employee/activate/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        const msg = data?.error || "Could not send activation OTP.";
        setError(msg);
        toast.error("Activation Blocked", msg);
        return;
      }

      setEmail(cleanEmail);
      if (data?.employeeId) setEmployeeId(data.employeeId);
      setStep("verify");
      setCooldown(30);
      toast.success("Activation OTP Sent", data?.message || `6-digit OTP sent to ${cleanEmail}.`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyAndActivate(e) {
    e.preventDefault();
    setError("");

    const cleanEmail = email.replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Please enter the 6-digit activation OTP sent to your registered email.");
      return;
    }

    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      setError(pwErr);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/employee/activate/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          otp: otp.trim(),
          newPassword,
          confirmPassword,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        const msg = data?.error || "Account activation failed.";
        setError(msg);
        toast.error("Activation Failed", msg);
        return;
      }

      if (data?.jwtToken) saveClientJwt(data.jwtToken);
      if (data?.user) {
        localStorage.setItem("hr_portal_user", JSON.stringify(data.user));
      }
      toast.success("Account Activated", "Your password has been created. Welcome to the Employee Portal!");
      router.push(data?.redirectTo || "/employee");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
        {step === "request" ? "Activate Employee Account" : "Verify OTP & Create Password"}
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {step === "request"
          ? "Enter the work email registered by HR/Admin to receive a 6-digit activation OTP."
          : `Enter the 6-digit OTP sent to ${email}${employeeId ? ` (${employeeId})` : ""} and create your password.`}
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {step === "request" ? (
        <form onSubmit={handleRequestOtp} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="activate-email"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Registered Employee Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="activate-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 hover:from-indigo-500 hover:via-blue-500 hover:to-cyan-400 disabled:opacity-60"
          >
            {busy ? "Sending 6-Digit OTP..." : "Send Activation OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyAndActivate} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="activate-email-readonly"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Registered Email {employeeId ? `(${employeeId})` : ""}
            </label>
            <input
              id="activate-email-readonly"
              type="email"
              value={email}
              readOnly
              className={`${inputCls} opacity-75`}
            />
          </div>

          <div>
            <label
              htmlFor="activate-otp"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              6-Digit Email OTP <span className="text-rose-500">*</span>
            </label>
            <input
              id="activate-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className={`${inputCls} text-center font-mono text-lg font-bold tracking-widest`}
            />
          </div>

          <div>
            <label
              htmlFor="activate-new-pw"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Create Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="activate-new-pw"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, letter & number"
                className={`${inputCls} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="activate-confirm-pw"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Confirm Password <span className="text-rose-500">*</span>
            </label>
            <input
              id="activate-confirm-pw"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 hover:from-indigo-500 hover:via-blue-500 hover:to-cyan-400 disabled:opacity-60"
          >
            {busy ? "Activating Account..." : "Activate Account & Sign In"}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setOtp("");
                setError("");
              }}
              className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
            >
              Change email
            </button>
            <button
              type="button"
              onClick={handleRequestOtp}
              disabled={busy || cooldown > 0}
              className="font-semibold text-cyan-600 disabled:text-slate-400 dark:text-cyan-400"
            >
              {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      )}

      <button
        type="button"
        onClick={onBack}
        className="mt-4 w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
      >
        &larr; Back to Employee Sign In
      </button>
    </div>
  );
}
