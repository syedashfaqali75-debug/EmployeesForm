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

// Secure OTP-verified Forgot Password flow:
// 1. Pre-fills the same email typed on the login form and sends a 6-digit single-use OTP
//    to that email inbox (only if the email belongs to the matching portal role).
// 2. Requires the 6-digit OTP + New Password + Confirm Password to update the password,
//    so an employee (or anyone without inbox access) can never reset the admin password.
export default function ForgotPasswordPanel({ initialEmail = "", audience, onBack, onDone }) {
  const toast = useToast();
  const [step, setStep] = useState("request"); // "request" | "reset"
  const [email, setEmail] = useState(() =>
    typeof initialEmail === "string" && initialEmail.includes("@") ? initialEmail.trim() : ""
  );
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

  async function handleSendOtp(e) {
    if (e) e.preventDefault();
    setError("");

    const cleanEmail = email.replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
    const emailError = validateEmail(cleanEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, audience }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        const msg = data?.error || "Could not send verification OTP.";
        setError(msg);
        toast.error("OTP Failed", msg);
        return;
      }
      setEmail(cleanEmail);
      setStep("reset");
      setCooldown(30);
      toast.success("OTP Sent", data?.message || `6-digit OTP sent to ${cleanEmail}.`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyAndReset(e) {
    e.preventDefault();
    setError("");

    const cleanEmail = email.replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit OTP code sent to your email.");
      return;
    }

    const pwError = validatePassword(newPassword);
    if (pwError) {
      setError(pwError);
      toast.error("Invalid Password", pwError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      toast.error("Mismatch", "Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          otp: otp.trim(),
          newPassword,
          confirmPassword,
          audience,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        const msg = data?.error || "Could not verify OTP.";
        setError(msg);
        toast.error("Reset Failed", msg);
        return;
      }
      toast.success("Password Updated", "OTP verified! Sign in with your new password.");
      onDone(cleanEmail);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
        {step === "request" ? "Forgot Password" : "Verify OTP & Reset Password"}
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {step === "request"
          ? `Send a 6-digit OTP to your registered ${audience === "admin" ? "admin" : "employee"} email.`
          : `Enter the 6-digit OTP sent to ${email}, then re-enter and confirm your new password.`}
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
        <form onSubmit={handleSendOtp} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="fp-email"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Registered Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="fp-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={audience === "admin" ? "admin@company.com" : "your.name@gmail.com"}
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
          >
            {busy ? "Sending 6-Digit OTP..." : "Send Verification OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyAndReset} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="fp-email-readonly"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Registered Email
            </label>
            <input
              id="fp-email-readonly"
              type="email"
              value={email}
              readOnly
              className={`${inputCls} opacity-75`}
            />
          </div>

          <div>
            <label
              htmlFor="fp-otp"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              6-Digit Email OTP <span className="text-rose-500">*</span>
            </label>
            <input
              id="fp-otp"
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
              htmlFor="fp-new"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              New Password <span className="text-rose-500">*</span>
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
            <label
              htmlFor="fp-confirm"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Confirm Password <span className="text-rose-500">*</span>
            </label>
            <input
              id="fp-confirm"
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
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
          >
            {busy ? "Verifying OTP..." : "Verify OTP & Update Password"}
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
              onClick={handleSendOtp}
              disabled={busy || cooldown > 0}
              className="font-semibold text-indigo-600 disabled:text-slate-400 dark:text-indigo-400"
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
        &larr; Back to Sign In
      </button>
    </div>
  );
}
