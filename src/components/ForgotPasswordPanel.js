"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { validateEmail, validatePassword } from "@/lib/validators";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100";

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Forgot-password flow used on the Admin and Employee login pages.
// Step 1: enter email -> server emails a 6-digit single-use code (valid 10 min)
// Step 2: enter code + new password -> server checks code and saves the new hash
export default function ForgotPasswordPanel({ audience, onBack, onDone }) {
  const toast = useToast();
  const [step, setStep] = useState("request");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function requestOtp(e) {
    if (e) e.preventDefault();
    setError("");
    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), audience }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setError(data?.error || "Could not send reset code.");
        return;
      }
      setStep("reset");
      setCooldown(30);
      toast.success("Code Sent", data?.message || "Reset code sent to your email.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    const pwError = validatePassword(newPassword);
    if (pwError) {
      setError(pwError);
      return;
    }
    if (newPassword !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim(), newPassword }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setError(data?.error || "Could not reset password.");
        return;
      }
      toast.success("Password Updated", "Sign in with your new password.");
      onDone();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
        {step === "request" ? "Forgot password" : "Set a new password"}
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {step === "request"
          ? "Enter your registered email and we will send a 6-digit code."
          : `Enter the code sent to ${email} and choose a new password.`}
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
        <form onSubmit={requestOtp} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Registered Email
            </label>
            <input
              id="fp-email"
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
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 disabled:opacity-60"
          >
            {busy ? "Sending..." : "Send Reset Code"}
          </button>
        </form>
      ) : (
        <form onSubmit={resetPassword} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="fp-otp" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              6-Digit Code
            </label>
            <input
              id="fp-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className={`${inputCls} text-center font-mono text-lg font-bold tracking-widest`}
            />
          </div>
          <div>
            <label htmlFor="fp-new" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              New Password
            </label>
            <div className="relative">
              <input
                id="fp-new"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, letter & number"
                className={`${inputCls} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-slate-500"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="fp-confirm" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Confirm New Password
            </label>
            <input
              id="fp-confirm"
              type={showPassword ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 disabled:opacity-60"
          >
            {busy ? "Updating..." : "Reset Password"}
          </button>
          <button
            type="button"
            onClick={requestOtp}
            disabled={busy || cooldown > 0}
            className="w-full text-center text-xs font-semibold text-indigo-600 disabled:text-slate-400 dark:text-indigo-400"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={onBack}
        className="mt-4 w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
      >
        &larr; Back to Sign In
      </button>
    </div>
  );
}
