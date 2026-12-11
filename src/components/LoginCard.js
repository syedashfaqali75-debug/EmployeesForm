"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import ForgotPasswordPanel from "@/components/ForgotPasswordPanel";
import { saveClientJwt } from "@/lib/clientJwt";
import { validateEmail, validateEmployeeId } from "@/lib/validators";

const CONFIG = {
  admin: {
    badge: "Admin Console",
    title: "Admin Sign In",
    subtitle: "Only administrator accounts can sign in here.",
    endpoint: "/api/auth/admin/login",
    idLabel: "Admin Email",
    idPlaceholder: "admin@company.com",
    idType: "email",
    redirect: "/admin",
    otherHref: "/employee/login",
    otherText: "Are you an employee?",
    otherLink: "Employee Login",
    audience: "admin",
  },
  employee: {
    badge: "Employee Portal",
    title: "Employee Sign In",
    subtitle: "Sign in with your Employee ID or email.",
    endpoint: "/api/auth/employee/login",
    idLabel: "Employee ID or Email",
    idPlaceholder: "EMP-1001 or you@company.com",
    idType: "text",
    redirect: "/employee",
    otherHref: "/admin/login",
    otherText: "Are you an administrator?",
    otherLink: "Admin Login",
    audience: "employee",
  },
};

const inputBase =
  "w-full rounded-xl border bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-4 dark:bg-slate-950/80 dark:text-slate-100";

export default function LoginCard({ variant }) {
  const cfg = CONFIG[variant];
  const router = useRouter();
  const toast = useToast();

  const [view, setView] = useState("login"); // "login" | "forgot"
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [busy, setBusy] = useState(false);

  function validate() {
    const next = {};
    const cleanId = identifier.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
    if (variant === "admin") {
      next.identifier = validateEmail(cleanId);
    } else if (!cleanId) {
      next.identifier = "Employee ID or email is required.";
    } else {
      next.identifier = cleanId.includes("@")
        ? validateEmail(cleanId)
        : validateEmployeeId(cleanId);
    }
    next.password = password ? "" : "Password is required.";
    Object.keys(next).forEach((k) => !next[k] && delete next[k]);
    return next;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setApiError("");
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const cleanId = identifier.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
      const body =
        variant === "admin"
          ? { email: cleanId.toLowerCase(), password }
          : { identifier: cleanId, password };
      const res = await fetch(cfg.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error || "Sign in failed.";
        setApiError(msg);
        toast.error("Sign In Failed", msg);
        return;
      }
      if (data?.jwtToken) saveClientJwt(data.jwtToken);
      if (data?.user) {
        localStorage.setItem("hr_portal_user", JSON.stringify(data.user));
      }
      toast.success("Signed In", `Welcome, ${data.user?.name || "back"}!`);
      router.push(data.redirectTo || cfg.redirect);
      router.refresh();
    } catch {
      setApiError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const fieldCls = (hasError) =>
    `${inputBase} ${
      hasError
        ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20"
        : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-slate-700/80"
    }`;

  return (
    <section className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/85 bg-white/95 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85">
      <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-400" />
      <div className="p-6 sm:p-8">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
          {cfg.badge}
        </div>

        {view === "forgot" ? (
          <ForgotPasswordPanel
            initialEmail={identifier}
            audience={cfg.audience}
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
        ) : (
          <>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {cfg.title}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{cfg.subtitle}</p>

            {apiError && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {apiError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-id" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {cfg.idLabel} <span className="text-rose-500">*</span>
                </label>
                <input
                  id="login-id"
                  type={cfg.idType}
                  autoComplete="username"
                  placeholder={cfg.idPlaceholder}
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (errors.identifier) setErrors((p) => ({ ...p, identifier: "" }));
                  }}
                  className={fieldCls(errors.identifier)}
                />
                {errors.identifier && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.identifier}</p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((p) => ({ ...p, password: "" }));
                    }}
                    className={`${fieldCls(errors.password)} pr-16`}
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
                {errors.password && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.password}</p>
                )}
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setView("forgot")}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
              >
                {busy ? "Signing in..." : variant === "admin" ? "Sign In as Admin" : "Sign In as Employee"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
              {cfg.otherText}{" "}
              <Link href={cfg.otherHref} className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
                {cfg.otherLink}
              </Link>
            </p>
            {variant === "employee" && (
              <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                New here?{" "}
                <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
                  Create an account
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
