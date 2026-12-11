"use client";

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { buildJwtHeaders, clearClientJwts } from "@/lib/clientJwt";

const INITIAL_VALUES = {
  employeeId: "",
  name: null,
  email: null,
  phone: "",
  gender: "",
  address: "",
};

function subscribeUser(callback) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

let cachedRawUser = undefined;
let cachedParsedUser = null;

function getUserSnapshot() {
  const raw = localStorage.getItem("hr_portal_user");
  if (raw === cachedRawUser) return cachedParsedUser;
  cachedRawUser = raw;
  try {
    cachedParsedUser = raw ? JSON.parse(raw) : null;
  } catch {
    cachedParsedUser = null;
  }
  return cachedParsedUser;
}

function getUserServerSnapshot() {
  return null;
}

const GENDER_OPTIONS = [
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
  { value: "Non-binary", label: "Non-binary" },
  { value: "Prefer not to say", label: "Prefer not to say" },
];

const FIELD_ORDER = ["name", "email", "phone", "gender", "address"];

const FIELD_LABELS = {
  employeeId: "Employee ID",
  name: "Full Name",
  email: "Email Address",
  phone: "Phone Number",
  gender: "Gender",
  address: "Address",
};

/**
 * Validates a single employee form field and returns a specific error message or "".
 */
function validateField(field, rawValue) {
  const value = typeof rawValue === "string" ? rawValue.trim() : "";

  switch (field) {
    case "employeeId": {
      if (!value) {
        return "Employee ID is missing. Please enter an Employee ID (e.g. EMP-1042).";
      }
      if (/\s/.test(value)) {
        return "Employee ID cannot contain spaces.";
      }
      if (!/^[A-Za-z0-9_-]+$/.test(value)) {
        return "Wrong Employee ID format. Use only letters, numbers, hyphens, or underscores.";
      }
      if (value.length < 3) {
        return `Employee ID is too short (${value.length} chars). Enter at least 3 characters (e.g. EMP-101).`;
      }
      if (value.length > 20) {
        return `Employee ID is too long (${value.length} chars). Maximum 20 characters allowed.`;
      }
      if (!/[A-Za-z0-9]/.test(value)) {
        return "Wrong Employee ID. It must include letters or numbers (e.g. EMP-1042).";
      }
      return "";
    }
    case "name": {
      if (!value) {
        return "Full name is missing. Please enter the employee's full name.";
      }
      if (!/^[A-Za-z\s'.-]+$/.test(value)) {
        return "Invalid name. Use only letters, spaces, hyphens, or apostrophes.";
      }
      if (value.length < 2) {
        return `Name is too short (${value.length} character). Enter at least 2 characters.`;
      }
      return "";
    }
    case "email": {
      if (!value) {
        return "Email address is missing. Please enter an email address.";
      }
      if (/\s/.test(value)) {
        return "Email address cannot contain spaces.";
      }
      if (!value.includes("@")) {
        return "Email is missing '@' (e.g. name@company.com).";
      }
      const parts = value.split("@");
      if (parts.length > 2) {
        return "Email cannot contain more than one '@'.";
      }
      const [localPart, domainPart] = parts;
      if (!localPart) {
        return "Email is missing the username before '@' (e.g. name@company.com).";
      }
      if (!domainPart) {
        return "Email is missing the domain after '@' (e.g. company.com).";
      }
      if (!domainPart.includes(".")) {
        return "Email domain is missing '.' and an extension (e.g. .com, .org).";
      }
      const domainSegments = domainPart.split(".");
      if (domainSegments.some((seg) => seg.length === 0)) {
        return "Email domain is incomplete (e.g. company.com).";
      }
      const tld = domainSegments[domainSegments.length - 1];
      if (tld.length < 2) {
        return "Email domain extension is incomplete (e.g. .com, .in).";
      }
      return "";
    }
    case "phone": {
      if (!value) {
        return "Phone number is missing. Please enter a 10-digit phone number.";
      }
      if (!/^[+\d\s().-]+$/.test(value)) {
        return "Phone number contains invalid characters. Use digits only (or +, -, spaces).";
      }
      const digitsOnly = value.replace(/\D/g, "");
      if (digitsOnly.length === 0) {
        return "Phone number is missing digits. Please enter a 10-digit phone number.";
      }
      if (digitsOnly.length < 10) {
        const missing = 10 - digitsOnly.length;
        return `Phone number has only ${digitsOnly.length} ${
          digitsOnly.length === 1 ? "digit" : "digits"
        } — ${missing} more ${missing === 1 ? "digit" : "digits"} needed (10 digits required).`;
      }
      if (digitsOnly.length > 15) {
        return `Phone number is too long (${digitsOnly.length} digits). Maximum 15 digits allowed.`;
      }
      return "";
    }
    case "gender": {
      if (!value) {
        return "Gender is missing. Please select a gender option.";
      }
      return "";
    }
    case "address": {
      if (!value) {
        return "Address is missing. Please enter the residential address.";
      }
      if (value.length < 10) {
        return `Address is incomplete (${value.length} chars). Enter at least 10 characters (street, city, postal code).`;
      }
      return "";
    }
    default:
      return "";
  }
}

function validateAll(values) {
  const nextErrors = {};
  for (const field of FIELD_ORDER) {
    const error = validateField(field, values[field]);
    if (error) nextErrors[field] = error;
  }
  return nextErrors;
}

function ValidPill({ label = "Valid" }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
      <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
          clipRule="evenodd"
        />
      </svg>
      {label}
    </span>
  );
}

export default function EmployeeForm({ initialEmployeeId = "" }) {
  const router = useRouter();
  const toast = useToast();
  const signedInUser = useSyncExternalStore(
    subscribeUser,
    getUserSnapshot,
    getUserServerSnapshot
  );

  const [values, setValues] = useState(INITIAL_VALUES);
  const [autoEmployeeId, setAutoEmployeeId] = useState(initialEmployeeId || "Generating...");
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");
  const [submittedSuccess, setSubmittedSuccess] = useState(null);

  const fieldRefs = useRef({});

  useEffect(() => {
    let active = true;
    async function fetchNextId() {
      try {
        const res = await fetch("/api/employees/next-id", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (active && res.ok && data?.employeeId) {
          setAutoEmployeeId(data.employeeId);
        }
      } catch {
        // fallback label remains EMP-AUTO; server generates exact ID on submit
      }
    }
    fetchNextId();
    return () => {
      active = false;
    };
  }, []);

  const effectiveValues = {
    ...values,
    name: values.name !== null ? values.name : signedInUser?.name || "",
    email: values.email !== null ? values.email : signedInUser?.email || "",
  };

  const completedCount = FIELD_ORDER.filter(
    (field) => validateField(field, effectiveValues[field]) === ""
  ).length;
  const progressPercent = Math.round((completedCount / FIELD_ORDER.length) * 100);

  function handleChange(field, nextValue) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (submittedSuccess) setSubmittedSuccess(null);
    if (apiError) setApiError("");

    const hasInput = typeof nextValue === "string" && nextValue.trim().length > 0;
    if (touched[field] || submitAttempted || hasInput) {
      const error = validateField(field, nextValue);
      setErrors((prev) => {
        const updated = { ...prev };
        if (error) updated[field] = error;
        else delete updated[field];
        return updated;
      });
    }
  }

  function handleBlur(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const error = validateField(field, effectiveValues[field]);
    setErrors((prev) => {
      const updated = { ...prev };
      if (error) updated[field] = error;
      else delete updated[field];
      return updated;
    });
  }

  function handleReset() {
    setValues({
      employeeId: "",
      name: "",
      email: "",
      phone: "",
      gender: "",
      address: "",
    });
    setTouched({});
    setErrors({});
    setSubmitAttempted(false);
    setApiError("");
    setSubmittedSuccess(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitAttempted(true);
    setApiError("");

    const allTouched = FIELD_ORDER.reduce((acc, f) => ({ ...acc, [f]: true }), {});
    setTouched(allTouched);

    const nextErrors = validateAll(effectiveValues);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setSubmittedSuccess(null);
      toast.error(
        "Missing or Invalid Fields",
        `Please fix ${Object.keys(nextErrors).length} ${
          Object.keys(nextErrors).length === 1 ? "field" : "fields"
        } before submitting.`
      );
      const firstInvalid = FIELD_ORDER.find((f) => nextErrors[f]);
      if (firstInvalid && fieldRefs.current[firstInvalid]) {
        fieldRefs.current[firstInvalid].focus();
      }
      return;
    }

    const payload = {
      name: effectiveValues.name.trim(),
      email: effectiveValues.email.trim(),
      phone: effectiveValues.phone.trim(),
      gender: effectiveValues.gender,
      address: effectiveValues.address.trim(),
    };

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/employees", {
        method: "POST",
        headers: buildJwtHeaders({ "Content-Type": "application/json" }, true),
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        const msg = data?.error || "Failed to save employee record.";
        setApiError(msg);
        toast.error("Registration Failed", msg);
        return;
      }

      const assignedId = data?.employee?.employeeId || autoEmployeeId;
      setSubmittedSuccess({ ...payload, employeeId: assignedId });
      toast.success(
        "Employee Registered",
        `Your Employee ID is ${assignedId}. Redirecting to Employee Login...`,
        6000
      );
      clearClientJwts();
      setValues(INITIAL_VALUES);
      setTouched({});
      setErrors({});
      setSubmitAttempted(false);
      router.push("/employee/login");
    } catch {
      setApiError("Network error while saving employee. Please try again.");
      toast.error("Network Error", "Unable to save employee. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const errorKeys = FIELD_ORDER.filter((f) => Boolean(errors[f]));

  const isFieldValid = (field) =>
    effectiveValues[field].trim().length > 0 &&
    validateField(field, effectiveValues[field]) === "";

  const inputWithIconClass = (field) => {
    const hasError = Boolean(errors[field]);
    const valid = isFieldValid(field);
    return [
      "w-full rounded-xl border bg-white/95 py-3 pl-10 pr-4 text-sm text-slate-900 shadow-xs transition-all duration-150",
      "placeholder:text-slate-400 focus:outline-none focus:ring-4",
      "dark:bg-slate-950/85 dark:text-slate-100 dark:placeholder:text-slate-500",
      hasError
        ? "border-rose-500 ring-rose-500/15 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500/80"
        : valid
        ? "border-emerald-500/80 focus:border-emerald-500 focus:ring-emerald-500/15 dark:border-emerald-500/70"
        : "border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-slate-700/80 dark:hover:border-slate-600 dark:focus:border-indigo-400",
    ].join(" ");
  };

  const iconColorClass = (field) => {
    if (errors[field]) return "text-rose-500";
    if (isFieldValid(field)) return "text-emerald-500";
    return "text-slate-400 group-focus-within:text-indigo-500 dark:text-slate-500 dark:group-focus-within:text-indigo-400";
  };

  const userInitial = (signedInUser?.name?.[0] || signedInUser?.email?.[0] || "U").toUpperCase();

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85 dark:shadow-black/50">
      {/* Top Gradient Accent Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-400" />

      <div className="p-6 sm:p-8">
        {/* Card Header & Progress */}
        <div className="mb-7 flex flex-col gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Employee Details
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              All fields marked with <span className="font-semibold text-rose-500">*</span> are
              required.
            </p>
            {signedInUser?.email && (
              <div className="mt-3 inline-flex items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 dark:border-indigo-900/60 dark:bg-indigo-950/50">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">
                  {userInitial}
                </span>
                <span className="text-xs font-medium text-indigo-800 dark:text-indigo-200">
                  Pre-filled from <span className="font-semibold">{signedInUser.email}</span>
                </span>
              </div>
            )}
          </div>

          <div className="min-w-[200px] rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-500 dark:text-slate-400">Form Progress</span>
              <span className="text-indigo-600 dark:text-indigo-400">
                {completedCount} / {FIELD_ORDER.length} valid
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Validation / Server Error Banner */}
        {((submitAttempted && errorKeys.length > 0) || apiError) && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-rose-500"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              {apiError ? (
                <p className="font-semibold">{apiError}</p>
              ) : (
                <>
                  <p className="font-semibold">
                    Please fix {errorKeys.length} {errorKeys.length === 1 ? "field" : "fields"}{" "}
                    before submitting:
                  </p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-rose-700 dark:text-rose-300">
                    {errorKeys.map((key) => (
                      <li key={key}>
                        <span className="font-semibold">{FIELD_LABELS[key]}:</span> {errors[key]}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        )}

        {/* Success Banner */}
        {submittedSuccess && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <p className="font-semibold">Employee registered successfully</p>
              <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                {submittedSuccess.name} ({submittedSuccess.employeeId}) passed all validation checks.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Row 1: EmployeeID & Name */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="employeeId"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Employee ID
                </label>
                <ValidPill label="Auto-Generated" />
              </div>
              <div className="group relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-500">
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z"
                    />
                  </svg>
                </span>
                <input
                  id="employeeId"
                  name="employeeId"
                  type="text"
                  readOnly
                  value={autoEmployeeId}
                  className="w-full cursor-not-allowed rounded-xl border border-emerald-500/70 bg-slate-50/90 py-3 pl-10 pr-4 font-mono text-sm font-semibold text-indigo-700 shadow-xs focus:outline-none dark:border-emerald-500/60 dark:bg-slate-950/70 dark:text-indigo-300"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="name"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Full Name <span className="text-rose-500">*</span>
                </label>
                {isFieldValid("name") && <ValidPill />}
              </div>
              <div className="group relative">
                <span
                  className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${iconColorClass(
                    "name"
                  )}`}
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                    />
                  </svg>
                </span>
                <input
                  ref={(el) => {
                    fieldRefs.current.name = el;
                  }}
                  id="name"
                  name="name"
                  type="text"
                  placeholder="e.g. Priya Sharma"
                  value={effectiveValues.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  onBlur={() => handleBlur("name")}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                  className={inputWithIconClass("name")}
                />
              </div>
              {errors.name && (
                <p
                  id="name-error"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {errors.name}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Email & Phone */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="email"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Email Address <span className="text-rose-500">*</span>
                </label>
                {isFieldValid("email") && <ValidPill />}
              </div>
              <div className="group relative">
                <span
                  className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${iconColorClass(
                    "email"
                  )}`}
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
                    />
                  </svg>
                </span>
                <input
                  ref={(el) => {
                    fieldRefs.current.email = el;
                  }}
                  id="email"
                  name="email"
                  type="email"
                  placeholder="priya.sharma@company.com"
                  value={effectiveValues.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  onBlur={() => handleBlur("email")}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={inputWithIconClass("email")}
                />
              </div>
              {errors.email && (
                <p
                  id="email-error"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="phone"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                {isFieldValid("phone") && <ValidPill />}
              </div>
              <div className="group relative">
                <span
                  className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${iconColorClass(
                    "phone"
                  )}`}
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                    />
                  </svg>
                </span>
                <input
                  ref={(el) => {
                    fieldRefs.current.phone = el;
                  }}
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="9876543210"
                  value={effectiveValues.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  onBlur={() => handleBlur("phone")}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                  className={inputWithIconClass("phone")}
                />
              </div>
              {errors.phone && (
                <p
                  id="phone-error"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {errors.phone}
                </p>
              )}
            </div>
          </div>

          {/* Row 3: Gender */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span
                id="gender-label"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Gender <span className="text-rose-500">*</span>
              </span>
              {isFieldValid("gender") && <ValidPill label="Selected" />}
            </div>
            <div
              role="radiogroup"
              aria-labelledby="gender-label"
              aria-invalid={Boolean(errors.gender)}
              aria-describedby={errors.gender ? "gender-error" : undefined}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              {GENDER_OPTIONS.map((option, idx) => {
                const selected = effectiveValues.gender === option.value;
                return (
                  <label
                    key={option.value}
                    className={[
                      "relative flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 text-center text-sm font-medium transition-all duration-150",
                      selected
                        ? "border-indigo-500 bg-gradient-to-br from-indigo-50 to-violet-50 text-indigo-700 shadow-sm ring-2 ring-indigo-500/25 dark:border-indigo-400 dark:from-indigo-950/70 dark:to-violet-950/50 dark:text-indigo-200"
                        : errors.gender
                        ? "border-rose-400 bg-white/80 text-slate-700 hover:border-rose-500 dark:border-rose-700/80 dark:bg-slate-950/60 dark:text-slate-300"
                        : "border-slate-200 bg-white/80 text-slate-700 hover:border-indigo-200 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:border-slate-600",
                    ].join(" ")}
                  >
                    <input
                      ref={
                        idx === 0
                          ? (el) => {
                              fieldRefs.current.gender = el;
                            }
                          : undefined
                      }
                      type="radio"
                      name="gender"
                      value={option.value}
                      checked={selected}
                      onChange={(e) => handleChange("gender", e.target.value)}
                      onBlur={() => handleBlur("gender")}
                      className="sr-only"
                    />
                    <span
                      className={`h-2 w-2 rounded-full transition-colors ${
                        selected ? "bg-indigo-600 dark:bg-indigo-400" : "bg-slate-300 dark:bg-slate-600"
                      }`}
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
            {errors.gender && (
              <p
                id="gender-error"
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.gender}
              </p>
            )}
          </div>

          {/* Row 4: Address */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="address"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Residential Address <span className="text-rose-500">*</span>
              </label>
              {isFieldValid("address") && <ValidPill />}
            </div>
            <div className="group relative">
              <span
                className={`pointer-events-none absolute left-3.5 top-3.5 transition-colors ${iconColorClass(
                  "address"
                )}`}
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                  />
                </svg>
              </span>
              <textarea
                ref={(el) => {
                  fieldRefs.current.address = el;
                }}
                id="address"
                name="address"
                rows={3}
                placeholder="Street address, apartment/suite, city, state, and postal code"
                value={effectiveValues.address}
                onChange={(e) => handleChange("address", e.target.value)}
                onBlur={() => handleBlur("address")}
                aria-invalid={Boolean(errors.address)}
                aria-describedby={errors.address ? "address-error" : undefined}
                className={`${inputWithIconClass("address")} resize-y min-h-[100px]`}
              />
            </div>
            {errors.address && (
              <p
                id="address-error"
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.address}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-end dark:border-slate-800">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/80"
            >
              Reset Form
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:from-indigo-500 hover:via-violet-500 hover:to-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/30 active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting ? "Saving Employee..." : "Register Employee"}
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
          </div>
        </form>
      </div>
    </section>
  );
}
