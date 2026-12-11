"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { saveClientJwt, saveRegistrationJwt } from "@/lib/clientJwt";

const SIGN_IN_INITIAL = {
  email: "",
  password: "",
};

const SIGN_UP_INITIAL = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const EMPTY_OTP = ["", "", "", "", "", ""];

function validateEmail(rawValue) {
  const value = typeof rawValue === "string" ? rawValue.trim() : "";
  if (!value) return "Email address is missing. Please enter your email.";
  if (/\s/.test(value)) return "Email address cannot contain spaces.";
  if (!value.includes("@")) return "Email is missing '@' (e.g. name@company.com).";
  const parts = value.split("@");
  if (parts.length > 2) return "Email cannot contain more than one '@'.";
  const [localPart, domainPart] = parts;
  if (!localPart) return "Email is missing the username before '@' (e.g. name@company.com).";
  if (!domainPart) return "Email is missing the domain after '@' (e.g. company.com).";
  if (!domainPart.includes(".")) return "Email domain is missing '.' and an extension (e.g. .com).";
  const domainSegments = domainPart.split(".");
  if (domainSegments.some((seg) => seg.length === 0)) {
    return "Email domain is incomplete (e.g. company.com).";
  }
  const tld = domainSegments[domainSegments.length - 1];
  if (tld.length < 2) return "Email domain extension is incomplete (e.g. .com, .in).";
  return "";
}

function validateAuthField(mode, field, rawValue, allValues) {
  const value = typeof rawValue === "string" ? rawValue : "";
  const trimmed = value.trim();

  switch (field) {
    case "fullName": {
      if (!trimmed) return "Full name is missing. Please enter your name.";
      if (!/^[A-Za-z\s'.-]+$/.test(trimmed)) {
        return "Invalid name. Use only letters, spaces, hyphens, or apostrophes.";
      }
      if (trimmed.length < 2) {
        return `Name is too short (${trimmed.length} character). Enter at least 2 characters.`;
      }
      return "";
    }
    case "email":
      return validateEmail(value);
    case "password": {
      if (!value) return "Password is missing. Please enter a password.";
      if (mode === "signin") {
        if (value.length < 6) {
          return `Password is too short (${value.length} chars). Enter at least 6 characters.`;
        }
        return "";
      }
      if (value.length < 8) {
        return `Password has only ${value.length} chars — ${8 - value.length} more needed (min 8 characters).`;
      }
      if (!/[A-Za-z]/.test(value)) {
        return "Password must include at least 1 letter.";
      }
      if (!/\d/.test(value)) {
        return "Password must include at least 1 number.";
      }
      return "";
    }
    case "confirmPassword": {
      if (!value) return "Please confirm your password.";
      if (value !== allValues.password) return "Passwords do not match.";
      return "";
    }
    default:
      return "";
  }
}

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export default function AuthForm() {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState("signin");
  const [values, setValues] = useState(SIGN_IN_INITIAL);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  // OTP Verification state (Sign Up)
  const [pendingUser, setPendingUser] = useState(null);
  const [otpDigits, setOtpDigits] = useState(EMPTY_OTP);
  const [otpError, setOtpError] = useState("");
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Forgot Password state
  const [forgotStep, setForgotStep] = useState("request"); // "request" | "reset"
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const fieldRefs = useRef({});
  const otpRefs = useRef([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const activeFields =
    mode === "signin"
      ? ["email", "password"]
      : ["fullName", "email", "password", "confirmPassword"];

  function switchMode(nextMode) {
    setMode(nextMode);
    setValues(nextMode === "signin" ? SIGN_IN_INITIAL : SIGN_UP_INITIAL);
    setTouched({});
    setErrors({});
    setSubmitAttempted(false);
    setShowPassword(false);
    setIsSubmitting(false);
    setIsVerifyingOtp(false);
    setIsResending(false);
    setApiError("");
    setStatusMessage("");
    setPendingUser(null);
    setOtpDigits(EMPTY_OTP);
    setOtpError("");
    setResendCooldown(0);
    setForgotStep("request");
    setResetEmail("");
    setResetOtp("");
    setNewPassword("");
    setConfirmNewPassword("");
    setIsResetting(false);
  }

  function handleChange(field, nextValue) {
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    if (statusMessage) setStatusMessage("");
    if (apiError) setApiError("");

    const hasInput = nextValue.length > 0;
    if (touched[field] || submitAttempted || hasInput) {
      const nextErrors = { ...errors };
      const err = validateAuthField(mode, field, nextValue, nextValues);
      if (err) nextErrors[field] = err;
      else delete nextErrors[field];

      if (
        mode === "signup" &&
        field === "password" &&
        (touched.confirmPassword || nextValues.confirmPassword)
      ) {
        const confirmErr = validateAuthField(
          mode,
          "confirmPassword",
          nextValues.confirmPassword,
          nextValues
        );
        if (confirmErr) nextErrors.confirmPassword = confirmErr;
        else delete nextErrors.confirmPassword;
      }

      setErrors(nextErrors);
    }
  }

  function handleBlur(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateAuthField(mode, field, values[field], values);
    setErrors((prev) => {
      const updated = { ...prev };
      if (err) updated[field] = err;
      else delete updated[field];
      return updated;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitAttempted(true);
    setApiError("");

    const allTouched = activeFields.reduce((acc, f) => ({ ...acc, [f]: true }), {});
    setTouched(allTouched);

    const nextErrors = {};
    for (const field of activeFields) {
      const err = validateAuthField(mode, field, values[field], values);
      if (err) nextErrors[field] = err;
    }
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStatusMessage("");
      toast.error(
        "Validation Error",
        `Please fix ${Object.keys(nextErrors).length} ${
          Object.keys(nextErrors).length === 1 ? "field" : "fields"
        } before continuing.`
      );
      const firstInvalid = activeFields.find((f) => nextErrors[f]);
      if (firstInvalid && fieldRefs.current[firstInvalid]) {
        fieldRefs.current[firstInvalid].focus();
      }
      return;
    }

    const email = values.email.trim().toLowerCase();

    if (mode === "signin") {
      setIsSubmitting(true);
      try {
        const response = await fetch("/api/auth/signin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password: values.password,
          }),
        });

        const data = await parseJsonSafe(response);
        if (!response.ok) {
          const msg = data?.error || "Invalid email or password.";
          setApiError(msg);
          toast.error("Sign In Failed", msg);
          return;
        }

        if (data?.jwtToken) saveClientJwt(data.jwtToken);
        localStorage.setItem("hr_portal_user", JSON.stringify(data.user));
        const dest = data.user?.role === "ADMIN" ? "/admin" : "/employee";
        setStatusMessage("Signed in! Redirecting...");
        toast.success("Signed In", `Welcome back, ${data.user.name}!`);
        router.push(dest);
        router.refresh();
      } catch {
        setApiError("Network error while signing in. Please try again.");
        toast.error("Network Error", "Unable to sign in. Please try again.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Sign Up: send 6-digit OTP email via Resend API route
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: values.fullName.trim(),
          email,
          password: values.password,
        }),
      });

      const data = await parseJsonSafe(response);
      if (!response.ok) {
        const msg = data?.error || "Failed to send OTP email.";
        setApiError(msg);
        toast.error("Sign Up Failed", msg);
        return;
      }

      setPendingUser({ name: values.fullName.trim(), email });
      setOtpDigits(EMPTY_OTP);
      setOtpError("");
      setResendCooldown(30);
      const msg = data?.message || `A 6-digit OTP was sent to ${email}.`;
      setStatusMessage(msg);
      toast.success("OTP Sent", msg);
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } catch {
      setApiError("Network error while sending OTP email. Please try again.");
      toast.error("Network Error", "Unable to send OTP email. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleOtpChange(index, rawVal) {
    const digit = rawVal.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    if (otpError) setOtpError("");
    if (apiError) setApiError("");

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index, event) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(event) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = [...EMPTY_OTP];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    setOtpError("");
    const focusIdx = Math.min(pasted.length, 5);
    otpRefs.current[focusIdx]?.focus();
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    if (!pendingUser || isVerifyingOtp) return;

    const code = otpDigits.join("");
    if (code.length === 0) {
      setOtpError("OTP code is missing. Please enter the 6-digit code sent to your email.");
      otpRefs.current[0]?.focus();
      return;
    }
    if (code.length < 6) {
      const missing = 6 - code.length;
      setOtpError(
        `OTP has only ${code.length} ${code.length === 1 ? "digit" : "digits"} — ${missing} more ${
          missing === 1 ? "digit" : "digits"
        } needed (6 digits required).`
      );
      const firstEmpty = otpDigits.findIndex((d) => !d);
      otpRefs.current[firstEmpty >= 0 ? firstEmpty : 5]?.focus();
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError("");
    setApiError("");

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: pendingUser.email,
          otp: code,
        }),
      });

      const data = await parseJsonSafe(response);
      if (!response.ok) {
        const msg = data?.error || "Invalid OTP code.";
        setOtpError(msg);
        toast.error("OTP Verification Failed", msg);
        return;
      }

      if (data?.registrationToken) saveRegistrationJwt(data.registrationToken);
      localStorage.setItem("hr_portal_user", JSON.stringify(pendingUser));
      setStatusMessage("Email verified! Redirecting to Employee Registration...");
      toast.success("Email Verified", "Account created and verified successfully.");
      router.push("/employee-form");
    } catch {
      setOtpError("Network error while verifying OTP. Please try again.");
      toast.error("Network Error", "Unable to verify OTP. Please try again.");
    } finally {
      setIsVerifyingOtp(false);
    }
  }

  async function handleResendOtp() {
    if (!pendingUser || isResending || resendCooldown > 0) return;
    setIsResending(true);
    setApiError("");
    setOtpError("");
    setStatusMessage("");

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: pendingUser.name,
          email: pendingUser.email,
          resend: true,
        }),
      });

      const data = await parseJsonSafe(response);
      if (!response.ok) {
        const msg = data?.error || "Unable to resend OTP.";
        setApiError(msg);
        toast.error("Resend Failed", msg);
        return;
      }

      setOtpDigits(EMPTY_OTP);
      setResendCooldown(30);
      const msg = data?.message || `A new 6-digit OTP was sent to ${pendingUser.email}.`;
      setStatusMessage(msg);
      toast.info("OTP Resent", msg);
      otpRefs.current[0]?.focus();
    } catch {
      setApiError("Network error while resending OTP. Please try again.");
      toast.error("Network Error", "Unable to resend OTP. Please try again.");
    } finally {
      setIsResending(false);
    }
  }

  async function handleForgotRequest(event) {
    event.preventDefault();
    setApiError("");
    setStatusMessage("");

    const emailErr = validateEmail(resetEmail);
    if (emailErr) {
      setApiError(emailErr);
      toast.error("Invalid Email", emailErr);
      return;
    }

    setIsResetting(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail.trim().toLowerCase() }),
      });
      const data = await parseJsonSafe(response);
      if (!response.ok) {
        const msg = data?.error || "Unable to send reset OTP.";
        setApiError(msg);
        toast.error("Reset Failed", msg);
        return;
      }

      setForgotStep("reset");
      setResendCooldown(30);
      const msg = data?.message || `Reset OTP sent to ${resetEmail.trim()}.`;
      setStatusMessage(msg);
      toast.success("Reset OTP Sent", msg);
    } catch {
      setApiError("Network error while sending reset OTP.");
      toast.error("Network Error", "Unable to send reset OTP.");
    } finally {
      setIsResetting(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setApiError("");
    setStatusMessage("");

    if (!/^\d{6}$/.test(resetOtp.trim())) {
      const msg = "Please enter the 6-digit OTP sent to your email.";
      setApiError(msg);
      toast.error("Invalid OTP", msg);
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      const msg = "New password must be at least 8 characters with a letter and a number.";
      setApiError(msg);
      toast.error("Weak Password", msg);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      const msg = "Passwords do not match.";
      setApiError(msg);
      toast.error("Mismatch", msg);
      return;
    }

    setIsResetting(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: resetEmail.trim().toLowerCase(),
          otp: resetOtp.trim(),
          newPassword,
        }),
      });
      const data = await parseJsonSafe(response);
      if (!response.ok) {
        const msg = data?.error || "Could not reset password.";
        setApiError(msg);
        toast.error("Reset Failed", msg);
        return;
      }

      toast.success("Password Updated", data?.message || "Password reset successfully!");
      switchMode("signin");
      setStatusMessage("Password updated! Sign in with your new password.");
    } catch {
      setApiError("Network error while resetting password.");
      toast.error("Network Error", "Unable to reset password.");
    } finally {
      setIsResetting(false);
    }
  }

  const isFieldValid = (field) =>
    (values[field] || "").trim().length > 0 &&
    validateAuthField(mode, field, values[field], values) === "";

  const inputClass = (field) => {
    const hasError = Boolean(errors[field]);
    const valid = isFieldValid(field);
    return [
      "w-full rounded-xl border bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-xs transition-all duration-150",
      "placeholder:text-slate-400 focus:outline-none focus:ring-4",
      "dark:bg-slate-950/80 dark:text-slate-100 dark:placeholder:text-slate-500",
      hasError
        ? "border-rose-500 ring-rose-500/15 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500/80"
        : valid
        ? "border-emerald-500/80 focus:border-emerald-500 focus:ring-emerald-500/15 dark:border-emerald-500/70"
        : "border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:hover:border-slate-600 dark:focus:border-indigo-400",
    ].join(" ");
  };

  const errorKeys = activeFields.filter((f) => Boolean(errors[f]));

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white/95 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85 dark:shadow-black/50">
      <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-400" />
      <div className="p-6 sm:p-8">
      {/* Mode Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="mb-7 grid grid-cols-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-950/80"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => switchMode("signin")}
          className={[
            "rounded-xl py-2.5 text-sm font-semibold transition-all duration-150",
            mode === "signin"
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
          ].join(" ")}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => switchMode("signup")}
          className={[
            "rounded-xl py-2.5 text-sm font-semibold transition-all duration-150",
            mode === "signup"
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
          ].join(" ")}
        >
          Sign Up
        </button>
      </div>

      {/* Heading */}
      <div className="mb-6">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
          Employee Portal
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {mode === "forgot"
            ? forgotStep === "request"
              ? "Forgot Password"
              : "Set New Password"
            : pendingUser
            ? "Verify your email"
            : mode === "signin"
            ? "Sign In"
            : "Create employee account"}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {mode === "forgot"
            ? forgotStep === "request"
              ? "Enter your registered email to receive a 6-digit reset OTP."
              : `Enter the 6-digit OTP sent to ${resetEmail} and choose a new password.`
            : pendingUser
            ? `Enter the 6-digit OTP sent to ${pendingUser.email}.`
            : mode === "signin"
            ? "Sign in with your email and password."
            : "Register an employee account and verify your email with a 6-digit OTP."}
        </p>
      </div>

      {/* Validation / API Error Summary */}
      {((submitAttempted && errorKeys.length > 0 && !pendingUser) || apiError || otpError) && (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <p className="font-semibold">
            {otpError ||
              apiError ||
              `Please fix ${errorKeys.length} ${errorKeys.length === 1 ? "field" : "fields"} to continue.`}
          </p>
        </div>
      )}

      {/* Email / Verification Status */}
      {statusMessage && (
        <div
          role="status"
          className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          {statusMessage}
        </div>
      )}

      {/* Forgot Password Flow */}
      {mode === "forgot" ? (
        forgotStep === "request" ? (
          <form onSubmit={handleForgotRequest} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Registered Email <span className="text-rose-500">*</span>
              </label>
              <input
                id="forgot-email"
                type="email"
                placeholder="you@company.com"
                value={resetEmail}
                onChange={(e) => {
                  setResetEmail(e.target.value);
                  if (apiError) setApiError("");
                }}
                className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={isResetting}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {isResetting ? "Sending Reset OTP..." : "Send Reset OTP"}
            </button>
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              &larr; Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="reset-otp"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                6-Digit Reset OTP <span className="text-rose-500">*</span>
              </label>
              <input
                id="reset-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit code"
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-center font-mono text-lg font-bold tracking-widest text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="reset-new-password"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                New Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Min 8 chars, letter & number"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 pr-16 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Confirm New Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="reset-confirm-password"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={isResetting}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {isResetting ? "Updating Password..." : "Reset Password"}
            </button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setForgotStep("request")}
                className="font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400"
              >
                &larr; Change email
              </button>
              <button
                type="button"
                onClick={handleForgotRequest}
                disabled={isResetting || resendCooldown > 0}
                className="font-semibold text-indigo-600 hover:text-indigo-500 disabled:text-slate-400 dark:text-indigo-400"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )
      ) : mode === "signup" && pendingUser ? (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-5">
          <div>
            <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              6-Digit Verification Code
            </label>
            <div className="grid grid-cols-6 gap-2 sm:gap-3" onPaste={handleOtpPaste}>
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  aria-label={`OTP digit ${index + 1}`}
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  className={[
                    "h-12 w-full rounded-xl border bg-white/95 text-center font-mono text-lg font-bold text-slate-900 shadow-xs transition-all focus:outline-none focus:ring-4 sm:h-14 sm:text-xl",
                    "dark:bg-slate-950/80 dark:text-white",
                    otpError
                      ? "border-rose-500 ring-rose-500/15 focus:border-rose-500 focus:ring-rose-500/20"
                      : digit
                      ? "border-indigo-500 ring-indigo-500/10 focus:border-indigo-500 focus:ring-indigo-500/20 dark:border-indigo-400"
                      : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-slate-700",
                  ].join(" ")}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={isVerifyingOtp}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/30 disabled:opacity-60"
          >
            {isVerifyingOtp ? "Verifying OTP..." : "Verify OTP & Continue"}
          </button>

          <div className="flex items-center justify-between gap-3 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setPendingUser(null);
                setOtpDigits(EMPTY_OTP);
                setOtpError("");
                setStatusMessage("");
                setApiError("");
              }}
              className="font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              &larr; Change email
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isResending || resendCooldown > 0}
              className="font-semibold text-indigo-600 hover:text-indigo-500 disabled:cursor-not-allowed disabled:text-slate-400 dark:text-indigo-400 dark:disabled:text-slate-600"
            >
              {isResending
                ? "Sending..."
                : resendCooldown > 0
                ? `Resend OTP in ${resendCooldown}s`
                : "Resend OTP"}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === "signup" && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="auth-fullName"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Full Name <span className="text-rose-500">*</span>
                </label>
                {isFieldValid("fullName") && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Valid
                  </span>
                )}
              </div>
              <input
                ref={(el) => {
                  fieldRefs.current.fullName = el;
                }}
                id="auth-fullName"
                name="fullName"
                type="text"
                placeholder="e.g. Priya Sharma"
                value={values.fullName || ""}
                onChange={(e) => handleChange("fullName", e.target.value)}
                onBlur={() => handleBlur("fullName")}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? "auth-fullName-error" : undefined}
                className={inputClass("fullName")}
              />
              {errors.fullName && (
                <p
                  id="auth-fullName-error"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {errors.fullName}
                </p>
              )}
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="auth-email"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Work Email <span className="text-rose-500">*</span>
              </label>
              {isFieldValid("email") && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Valid (@ verified)
                </span>
              )}
            </div>
            <input
              ref={(el) => {
                fieldRefs.current.email = el;
              }}
              id="auth-email"
              name="email"
              type="email"
              placeholder="you@company.com"
              value={values.email || ""}
              onChange={(e) => handleChange("email", e.target.value)}
              onBlur={() => handleBlur("email")}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "auth-email-error" : undefined}
              className={inputClass("email")}
            />
            {errors.email && (
              <p
                id="auth-email-error"
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="auth-password"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Password <span className="text-rose-500">*</span>
              </label>
              {isFieldValid("password") && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Valid
                </span>
              )}
            </div>
            <div className="relative">
              <input
                ref={(el) => {
                  fieldRefs.current.password = el;
                }}
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder={
                  mode === "signin" ? "Enter your password" : "Min 8 chars, letter & number"
                }
                value={values.password || ""}
                onChange={(e) => handleChange("password", e.target.value)}
                onBlur={() => handleBlur("password")}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "auth-password-error" : undefined}
                className={`${inputClass("password")} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && (
              <p
                id="auth-password-error"
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.password}
              </p>
            )}
            {mode === "signin" && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                >
                  Forgot Password?
                </button>
              </div>
            )}
          </div>

          {mode === "signup" && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="auth-confirmPassword"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                {isFieldValid("confirmPassword") && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Matches
                  </span>
                )}
              </div>
              <input
                ref={(el) => {
                  fieldRefs.current.confirmPassword = el;
                }}
                id="auth-confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={values.confirmPassword || ""}
                onChange={(e) => handleChange("confirmPassword", e.target.value)}
                onBlur={() => handleBlur("confirmPassword")}
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? "auth-confirmPassword-error" : undefined
                }
                className={inputClass("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p
                  id="auth-confirmPassword-error"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {errors.confirmPassword}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/30 active:scale-[0.99] disabled:opacity-60"
          >
            {isSubmitting
              ? mode === "signin"
                ? "Signing in..."
                : "Sending OTP to email..."
              : mode === "signin"
              ? "Sign In"
              : "Send Verification OTP"}
            {!isSubmitting && (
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
                  d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
                />
              </svg>
            )}
          </button>
        </form>
      )}

      <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
        {mode === "signin" ? "Don't have an account? " : "Already have an account? "}
        <button
          type="button"
          onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
          className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          {mode === "signin" ? "Sign Up" : "Sign In"}
        </button>
      </p>
      </div>
    </section>
  );
}
