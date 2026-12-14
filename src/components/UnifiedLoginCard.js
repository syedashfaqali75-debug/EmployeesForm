"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import ForgotPasswordPanel from "@/components/ForgotPasswordPanel";
import { useToast } from "@/components/ToastProvider";
import { saveClientJwt } from "@/lib/clientJwt";
import {
  validateEmail,
  validateEmployeeId,
  validateName,
  validatePassword,
} from "@/lib/validators";

const SIGNUP_INITIAL = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const inputCls =
  "w-full rounded-xl border border-slate-200/80 bg-white/90 py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-blue-500/25 dark:bg-slate-950/75 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-purple-400 dark:focus:ring-purple-500/20";

export default function UnifiedLoginCard() {
  const router = useRouter();
  const toast = useToast();

  // "login" | "signup" | "forgot"
  const [view, setView] = useState("login");
  // "employee" | "admin"
  const [role, setRole] = useState("employee");

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginErrors, setLoginErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [busy, setBusy] = useState(false);

  // Sign Up state
  const [signup, setSignup] = useState(SIGNUP_INITIAL);
  const [signupErrors, setSignupErrors] = useState({});
  const [signupSuccess, setSignupSuccess] = useState("");

  function validateLogin() {
    const errs = {};
    const clean = identifier.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
    if (role === "admin") {
      errs.identifier = validateEmail(clean);
    } else if (!clean) {
      errs.identifier = "Email address or Employee ID is required.";
    } else {
      errs.identifier = clean.includes("@") ? validateEmail(clean) : validateEmployeeId(clean);
    }
    errs.password = password ? "" : "Password is required.";
    Object.keys(errs).forEach((k) => !errs[k] && delete errs[k]);
    return errs;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setApiError("");
    const errs = validateLogin();
    setLoginErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    try {
      const clean = identifier.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
      const endpoint = role === "admin" ? "/api/auth/admin/login" : "/api/auth/employee/login";
      const payload =
        role === "admin"
          ? { email: clean.toLowerCase(), password, rememberMe }
          : { identifier: clean, password, rememberMe };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error || "Sign in failed.";
        if (res.status === 403 && data?.approvalStatus === "Pending") {
          setIdentifier("");
          setPassword("");
          setLoginErrors({});
          setApiError("Please wait for HR approval.");
          toast.info("Waiting for HR Approval", "Please wait for HR approval.");
          return;
        }
        setApiError(msg);
        toast.error("Sign In Failed", msg);
        if (role === "employee" && res.status === 401) {
          if (clean.includes("@") && !validateEmail(clean)) {
            setSignup((p) => ({ ...p, email: clean.toLowerCase() }));
          }
          setApiError(`${msg} New user? Please Sign Up first to submit your registration for HR approval.`);
        }
        return;
      }

      if (data?.jwtToken) saveClientJwt(data.jwtToken);
      if (data?.user) localStorage.setItem("hr_portal_user", JSON.stringify(data.user));
      toast.success("Welcome Back", `Signed in as ${data?.user?.name || "User"}`);
      router.push(data?.redirectTo || (role === "admin" ? "/admin" : "/employee"));
      router.refresh();
    } catch {
      setApiError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function validateSignupField(field, nextState) {
    switch (field) {
      case "fullName":
        return validateName(nextState.fullName);
      case "email":
        return validateEmail(nextState.email);
      case "password":
        return validatePassword(nextState.password);
      case "confirmPassword":
        return !nextState.confirmPassword
          ? "Please confirm your password."
          : nextState.password !== nextState.confirmPassword
          ? "Passwords do not match."
          : "";
      default:
        return "";
    }
  }

  function handleSignupChange(field, value) {
    const nextState = { ...signup, [field]: value };
    setSignup(nextState);
    if (apiError) setApiError("");
    const err = validateSignupField(field, nextState);
    setSignupErrors((prev) => {
      const updated = { ...prev };
      if (err) updated[field] = err;
      else delete updated[field];
      if (field === "password" && nextState.confirmPassword) {
        const confirmErr = validateSignupField("confirmPassword", nextState);
        if (confirmErr) updated.confirmPassword = confirmErr;
        else delete updated.confirmPassword;
      }
      return updated;
    });
  }

  function validateSignup() {
    const errs = {
      fullName: validateName(signup.fullName),
      email: validateEmail(signup.email),
      password: validatePassword(signup.password),
      confirmPassword: !signup.confirmPassword
        ? "Please confirm your password."
        : signup.password !== signup.confirmPassword
        ? "Passwords do not match."
        : "",
    };
    Object.keys(errs).forEach((k) => !errs[k] && delete errs[k]);
    return errs;
  }

  async function handleSignupSubmit(e) {
    e.preventDefault();
    setApiError("");
    setSignupSuccess("");
    const errs = validateSignup();
    setSignupErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: signup.fullName,
          email: signup.email,
          password: signup.password,
          confirmPassword: signup.confirmPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error || "Registration failed.";
        setApiError(msg);
        if (data?.errors) setSignupErrors(data.errors);
        toast.error("Registration Failed", msg);
        return;
      }
      setIdentifier(signup.email.trim().toLowerCase());
      setPassword("");
      setSignupSuccess("");
      setSignup(SIGNUP_INITIAL);
      setSignupErrors({});
      setView("login");
      toast.success("Sign Up Complete", "Please sign in with your email and password.");
    } catch {
      setApiError("Network error while submitting registration.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-slate-100 text-slate-900 transition-colors duration-300 dark:bg-[#060918] dark:text-slate-100">
      {/* Dark navy & blue-purple gradient ambient backdrop with subtle glow orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(59,130,246,0.22),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(147,51,234,0.25),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.34),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(126,34,206,0.36),transparent_55%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 right-1/4 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl dark:bg-blue-500/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 left-1/4 h-72 w-72 rounded-full bg-purple-500/15 blur-3xl dark:bg-purple-500/20"
      />

      <main className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-3 shadow-sm backdrop-blur-xl dark:border-blue-500/20 dark:bg-slate-900/60">
          <div className="inline-flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-sm font-bold text-white shadow-md shadow-blue-500/30">
              EF
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              EmployeeForm
            </span>
          </div>
          <ThemeToggle />
        </header>

        {/* Centered Glassmorphism Card */}
        <div className="my-auto flex w-full justify-center py-8">
          <section className="w-full max-w-md rounded-3xl bg-gradient-to-br from-blue-500/50 via-indigo-500/40 to-purple-500/50 p-[1.5px] shadow-2xl shadow-blue-950/25 dark:shadow-black/60">
            <div className="rounded-[22px] bg-white/95 p-6 backdrop-blur-2xl sm:p-8 dark:bg-[#0b1026]/90">
              {view === "forgot" ? (
                <ForgotPasswordPanel
                  initialEmail={identifier}
                  audience={role}
                  onBack={() => {
                    setApiError("");
                    setView("login");
                  }}
                  onDone={(updatedEmail) => {
                    if (updatedEmail) setIdentifier(updatedEmail);
                    setPassword("");
                    setApiError("");
                    setView("login");
                  }}
                />
              ) : view === "signup" ? (
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                      New Employee Registration
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setApiError("");
                        setSignupSuccess("");
                        setView("login");
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                    >
                      &larr; Back to Login
                    </button>
                  </div>

                  <h1 className="bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-600 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent dark:from-blue-400 dark:via-indigo-300 dark:to-purple-400">
                    Create Account
                  </h1>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Submit your details for HR approval.
                  </p>

                  {apiError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                    >
                      <p>{apiError}</p>
                      {role === "employee" && apiError.includes("Sign Up first") && (
                        <button
                          type="button"
                          onClick={() => {
                            setApiError("");
                            setSignupSuccess("");
                            setView("signup");
                          }}
                          className="mt-2 inline-flex items-center rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-500"
                        >
                          Sign Up First &rarr;
                        </button>
                      )}
                    </div>
                  )}

                  {signupSuccess && (
                    <div
                      role="status"
                      className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                    >
                      {signupSuccess}
                    </div>
                  )}

                  {signupSuccess && (
                    <div
                      role="status"
                      className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                    >
                      {signupSuccess}
                    </div>
                  )}

                  <form onSubmit={handleSignupSubmit} noValidate className="mt-5 space-y-4">
                    <div>
                      <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-300">
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                          </svg>
                        </span>
                        Full Name *
                      </label>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                          </svg>
                        </span>
                        <input
                          type="text"
                          placeholder="Enter your full name"
                          value={signup.fullName}
                          onChange={(e) => handleSignupChange("fullName", e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      {signupErrors.fullName && (
                        <p className="mt-1 text-xs text-rose-500">{signupErrors.fullName}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300">
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                          </svg>
                        </span>
                        Email *
                      </label>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                          </svg>
                        </span>
                        <input
                          type="email"
                          placeholder="you@gmail.com"
                          value={signup.email}
                          onChange={(e) => handleSignupChange("email", e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      {signupErrors.email && (
                        <p className="mt-1 text-xs text-rose-500">{signupErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/70 dark:text-purple-300">
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                        </span>
                        Create New Password *
                      </label>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-purple-500">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                        </span>
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Min 8 chars, upper, lower & number"
                          value={signup.password}
                          onChange={(e) => handleSignupChange("password", e.target.value)}
                          className={`${inputCls} pr-16`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                      {signupErrors.password && (
                        <p className="mt-1 text-xs text-rose-500">{signupErrors.password}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                          </svg>
                        </span>
                        Confirm Password *
                      </label>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                        </span>
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Re-enter your password"
                          value={signup.confirmPassword}
                          onChange={(e) => handleSignupChange("confirmPassword", e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      {signupErrors.confirmPassword && (
                        <p className="mt-1 text-xs text-rose-500">
                          {signupErrors.confirmPassword}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 disabled:opacity-60"
                    >
                      {busy ? "Submitting..." : "Submit Registration"}
                    </button>
                  </form>
                </div>
              ) : (
                <div>
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                    EmployeeForm Portal
                  </div>

                  <h1 className="bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-600 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent dark:from-blue-400 dark:via-indigo-300 dark:to-purple-400">
                    Welcome Back
                  </h1>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Sign in to access your EmployeeForm workspace.
                  </p>

                  {/* Single-Form Role Selector */}
                  <div
                    role="tablist"
                    aria-label="Login Role"
                    className="mt-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-950/80"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={role === "employee"}
                      onClick={() => {
                        setRole("employee");
                        setApiError("");
                        setLoginErrors({});
                      }}
                      className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                        role === "employee"
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      Employee
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={role === "admin"}
                      onClick={() => {
                        setRole("admin");
                        setApiError("");
                        setLoginErrors({});
                      }}
                      className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                        role === "admin"
                          ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      HR / Admin
                    </button>
                  </div>

                  {apiError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                    >
                      <p>{apiError}</p>
                      {role === "employee" && apiError.includes("Sign Up first") && (
                        <button
                          type="button"
                          onClick={() => {
                            setApiError("");
                            setSignupSuccess("");
                            setView("signup");
                          }}
                          className="mt-2 inline-flex items-center rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-500"
                        >
                          Sign Up First &rarr;
                        </button>
                      )}
                    </div>
                  )}

                  {signupSuccess && (
                    <div
                      role="status"
                      className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                    >
                      {signupSuccess}
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} noValidate className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="unified-email"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                      >
                        Email Address
                      </label>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-blue-500 dark:text-slate-500 dark:group-focus-within:text-purple-400">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                          </svg>
                        </span>
                        <input
                          id="unified-email"
                          type={role === "admin" ? "email" : "text"}
                          autoComplete="username"
                          placeholder={
                            role === "admin" ? "admin@company.com" : "you@gmail.com or EMP-1001"
                          }
                          value={identifier}
                          onChange={(e) => {
                            const val = e.target.value;
                            setIdentifier(val);
                            if (apiError) setApiError("");
                            const clean = val.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
                            const err =
                              role === "admin"
                                ? validateEmail(clean)
                                : !clean
                                ? "Email address or Employee ID is required."
                                : clean.includes("@")
                                ? validateEmail(clean)
                                : validateEmployeeId(clean);
                            setLoginErrors((p) => ({ ...p, identifier: err }));
                          }}
                          className={inputCls}
                        />
                      </div>
                      {loginErrors.identifier && (
                        <p className="mt-1.5 text-xs font-medium text-rose-500">
                          {loginErrors.identifier}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="unified-password"
                          className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setApiError("");
                            setView("forgot");
                          }}
                          className="text-xs font-semibold text-blue-600 transition-colors hover:text-blue-500 dark:text-blue-400"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-blue-500 dark:text-slate-500 dark:group-focus-within:text-purple-400">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                        </span>
                        <input
                          id="unified-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPassword(val);
                            if (apiError) setApiError("");
                            const err = !val
                              ? "Password is required."
                              : /\s/.test(val)
                              ? "Password cannot contain spaces."
                              : val.length < 6
                              ? `Password is too short (${val.length}/6 chars minimum).`
                              : "";
                            setLoginErrors((p) => ({ ...p, password: err }));
                          }}
                          className={`${inputCls} pr-16`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                      {loginErrors.password && (
                        <p className="mt-1.5 text-xs font-medium text-rose-500">
                          {loginErrors.password}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        Remember Me
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 disabled:opacity-60"
                    >
                      {busy
                        ? "Signing in..."
                        : role === "admin"
                        ? "Login as HR / Admin"
                        : "Login"}
                    </button>
                  </form>

                  <div className="mt-6 border-t border-slate-200/80 pt-5 text-center dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      New here? Create your account to get started
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setApiError("");
                        setSignupSuccess("");
                        setView("signup");
                      }}
                      className="mt-2.5 inline-flex w-full items-center justify-center rounded-xl border border-blue-500/35 bg-blue-500/10 px-4 py-2.5 text-xs font-semibold text-blue-700 transition-all hover:bg-blue-500/20 dark:border-purple-400/35 dark:bg-purple-500/10 dark:text-purple-300 dark:hover:bg-purple-500/20"
                    >
                      Sign Up
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className="border-t border-slate-200/70 pt-5 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          Powered by EmployeeForm &bull; Secure &amp; Reliable.
        </footer>
      </main>
    </div>
  );
}
