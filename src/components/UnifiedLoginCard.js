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
  "w-full rounded-xl border border-emerald-200/80 bg-white/95 py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition-all duration-200 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/20 dark:border-emerald-500/25 dark:bg-[#06130f]/85 dark:text-emerald-50 dark:placeholder:text-emerald-200/35 dark:focus:border-emerald-400 dark:focus:ring-emerald-500/20";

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
    const cleanPassword = password.replace(/[\u200B-\u200D\uFEFF]/g, "");
    errs.password = !cleanPassword
      ? "Password is required."
      : /\s/.test(cleanPassword)
      ? "Password cannot contain spaces (remove any space at the end)."
      : "";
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
      const cleanPassword = password.replace(/[\u200B-\u200D\uFEFF]/g, "");
      const endpoint = role === "admin" ? "/api/auth/admin/login" : "/api/auth/employee/login";
      const payload =
        role === "admin"
          ? { email: clean.toLowerCase(), password: cleanPassword, rememberMe }
          : { identifier: clean, password: cleanPassword, rememberMe };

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
    <div className="relative min-h-screen overflow-x-hidden bg-[#f4fbf8] text-slate-900 transition-colors duration-300 dark:bg-[#040c09] dark:text-emerald-50">
      {/* Royal Emerald & Platinum ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.14),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(20,184,166,0.12),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.22),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(20,184,166,0.18),transparent_55%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 right-1/4 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl dark:bg-emerald-500/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 left-1/4 h-72 w-72 rounded-full bg-teal-500/15 blur-3xl dark:bg-teal-500/15"
      />

      <main className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-700 text-white shadow-lg shadow-emerald-500/30">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
              </svg>
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
                EmployeeForm
              </span>
              <span className="block text-xs text-slate-500 dark:text-emerald-200/60">
                Complete employee registration and verification
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => {
                const nextRole = role === "admin" ? "employee" : "admin";
                setRole(nextRole);
                setView("login");
                setPassword("");
                setApiError("");
                setLoginErrors({});
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                role === "admin"
                  ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:text-emerald-200"
              }`}
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
              {role === "admin" ? "Employee Login" : "Admin Portal"}
            </button>
          </div>
        </header>

        {/* Centered Tab Switcher + Royal Emerald Glass Card */}
        <div className="my-auto flex w-full flex-col items-center py-6 sm:py-8">
          <div
            role="tablist"
            aria-label="Authentication Mode"
            className="mb-5 grid w-full max-w-md grid-cols-2 rounded-2xl border border-emerald-200/80 bg-white/85 p-1 shadow-sm backdrop-blur-xl dark:border-emerald-500/20 dark:bg-[#081913]/85"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view !== "signup"}
              onClick={() => {
                setView("login");
                setApiError("");
                setSignupSuccess("");
              }}
              className={`rounded-xl py-2.5 text-xs font-semibold transition-all ${
                view !== "signup"
                  ? "bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500 text-white shadow-md shadow-emerald-500/25"
                  : "text-slate-600 hover:text-slate-900 dark:text-emerald-200/65 dark:hover:text-white"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "signup"}
              onClick={() => {
                setRole("employee");
                setView("signup");
                setApiError("");
                setSignupSuccess("");
              }}
              className={`rounded-xl py-2.5 text-xs font-semibold transition-all ${
                view === "signup"
                  ? "bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500 text-white shadow-md shadow-emerald-500/25"
                  : "text-slate-600 hover:text-slate-900 dark:text-emerald-200/65 dark:hover:text-white"
              }`}
            >
              Sign Up
            </button>
          </div>

          <section className="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-200/80 bg-white/95 shadow-2xl shadow-emerald-950/15 backdrop-blur-2xl dark:border-emerald-500/25 dark:bg-[#081913]/95 dark:shadow-black/70">
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-lime-400" />
            <div className="p-6 sm:p-8">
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
                      {role === "employee" && apiError.includes("Admin Login") && (
                        <button
                          type="button"
                          onClick={() => {
                            setRole("admin");
                            setApiError("");
                            setLoginErrors({});
                          }}
                          className="mt-2 inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          Switch to Admin Login &rarr;
                        </button>
                      )}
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
                      className="w-full rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition-all hover:from-emerald-500 hover:via-teal-400 hover:to-emerald-400 disabled:opacity-60"
                    >
                      {busy ? "Submitting..." : "Submit Registration"}
                    </button>
                  </form>
                </div>
              ) : (
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {role === "admin" ? "ADMIN PORTAL" : "MEMBER ACCESS"}
                    </div>
                    <div className="inline-flex rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-0.5 dark:border-emerald-500/25 dark:bg-[#06130f]">
                      <button
                        type="button"
                        onClick={() => {
                          setRole("employee");
                          setPassword("");
                          setApiError("");
                          setLoginErrors({});
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                          role === "employee"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 dark:text-emerald-200/70"
                        }`}
                      >
                        Employee
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRole("admin");
                          setPassword("");
                          setApiError("");
                          setLoginErrors({});
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                          role === "admin"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 dark:text-emerald-200/70"
                        }`}
                      >
                        Admin
                      </button>
                    </div>
                  </div>

                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {role === "admin" ? "Admin Log In" : "Log In"}
                  </h1>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {role === "admin"
                      ? "Sign in to manage employee approvals and HR modules."
                      : "Sign in to view your account registration status."}
                  </p>

                  {apiError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                    >
                      <p>{apiError}</p>
                      {role === "employee" && apiError.includes("Admin Login") && (
                        <button
                          type="button"
                          onClick={() => {
                            setRole("admin");
                            setApiError("");
                            setLoginErrors({});
                          }}
                          className="mt-2 inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          Switch to Admin Login &rarr;
                        </button>
                      )}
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

                  <form key={role} onSubmit={handleLoginSubmit} noValidate className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="unified-email"
                        className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                      >
                        <svg className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                        </svg>
                        EMAIL ID <span className="text-rose-500">*</span>
                      </label>
                      <div className="group relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-blue-500 dark:text-slate-500 dark:group-focus-within:text-purple-400">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                          </svg>
                        </span>
                        <input
                          id="unified-email"
                          name={role === "admin" ? "admin-email" : "employee-identifier"}
                          type={role === "admin" ? "email" : "text"}
                          autoComplete={role === "admin" ? "email" : "username"}
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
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
                      {/@(?:mail\.com|gmal\.com|gmial\.com|gamil\.com|gmail\.con)$/i.test(
                        identifier.trim()
                      ) && (
                        <p className="mt-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                          Did you mean{" "}
                          <button
                            type="button"
                            onClick={() => {
                              const fixed = identifier
                                .trim()
                                .replace(
                                  /@(?:mail\.com|gmal\.com|gmial\.com|gamil\.com|gmail\.con)$/i,
                                  "@gmail.com"
                                );
                              setIdentifier(fixed);
                              setApiError("");
                              setLoginErrors((p) => ({ ...p, identifier: "" }));
                            }}
                            className="underline font-bold"
                          >
                            {identifier
                              .trim()
                              .replace(
                                /@(?:mail\.com|gmal\.com|gmial\.com|gamil\.com|gmail\.con)$/i,
                                "@gmail.com"
                              )}
                          </button>
                          ? Tap to fix typo.
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="unified-password"
                          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                        >
                          <svg className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                          PASSWORD <span className="text-rose-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setApiError("");
                            setView("forgot");
                          }}
                          className="text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-600 dark:text-emerald-400"
                        >
                          Forgot password?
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
                          name={role === "admin" ? "admin-password" : "employee-password"}
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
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
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-white"
                        >
                          {showPassword ? (
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                          )}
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
                      className="w-full rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition-all hover:from-emerald-500 hover:via-teal-400 hover:to-emerald-400 disabled:opacity-60"
                    >
                      {busy
                        ? "Logging in..."
                        : role === "admin"
                        ? "Log In as Admin"
                        : "Log In"}
                    </button>
                  </form>

                  <p className="mt-5 text-center text-xs text-slate-500 dark:text-emerald-200/60">
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setRole("employee");
                        setApiError("");
                        setSignupSuccess("");
                        setView("signup");
                      }}
                      className="font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400"
                    >
                      Sign up now
                    </button>
                  </p>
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
