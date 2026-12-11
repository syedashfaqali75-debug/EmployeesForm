// Shared validation rules.
// These are plain functions (no server-only code) so the SAME rules run in the
// browser (instant feedback) and on the server (real security).
// Each function returns "" when the value is valid, or an error message.

export const GENDERS = ["Male", "Female", "Non-binary", "Prefer not to say"];

export function validateEmail(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Email address is required.";
  if (/\s/.test(value)) return "Email address cannot contain spaces.";
  if (!value.includes("@")) return "Email is missing '@' (e.g. name@company.com).";
  const parts = value.split("@");
  if (parts.length !== 2 || !parts[0]) return "Email must have a username before '@'.";
  if (!parts[1] || !parts[1].includes(".")) return "Email domain is incomplete (e.g. company.com).";
  const segments = parts[1].split(".");
  if (segments.some((s) => s.length === 0)) return "Email domain is incomplete (e.g. company.com).";
  if (segments[segments.length - 1].length < 2) return "Email extension is too short (e.g. .com).";
  return "";
}

export function validatePassword(raw) {
  const value = typeof raw === "string" ? raw : "";
  if (!value) return "Password is required.";
  if (value.length < 8) return `Password needs ${8 - value.length} more character(s) (minimum 8).`;
  if (!/[A-Za-z]/.test(value)) return "Password must include at least one letter.";
  if (!/\d/.test(value)) return "Password must include at least one number.";
  return "";
}

export function validateName(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Name is required.";
  if (value.length < 2) return "Name must be at least 2 characters.";
  if (!/^[A-Za-z\s'.-]+$/.test(value)) return "Name can only contain letters, spaces, . ' and -.";
  return "";
}

export function validatePhone(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Phone number is required.";
  if (!/^[+\d\s().-]+$/.test(value)) return "Phone number contains invalid characters.";
  const digits = value.replace(/\D/g, "");
  if (digits.length < 10) return `Phone has only ${digits.length} digit(s); 10 are required.`;
  if (digits.length > 15) return "Phone number is too long (max 15 digits).";
  return "";
}

export function validateEmployeeId(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Employee ID is required.";
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(value)) {
    return "Employee ID must be 3-20 characters: letters, numbers, - or _.";
  }
  return "";
}

export function validateAddress(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Address is required.";
  if (value.length < 10) return "Address must be at least 10 characters.";
  return "";
}

export function validateGender(raw) {
  return GENDERS.includes(raw) ? "" : "Please select a valid gender.";
}

export function validateRequiredText(raw, label, min = 2) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return `${label} is required.`;
  if (value.length < min) return `${label} must be at least ${min} characters.`;
  return "";
}

// Returns the FIRST error found in an object of { field: errorMessage }, or "".
export function firstError(errors) {
  const keys = Object.keys(errors);
  for (const key of keys) {
    if (errors[key]) return errors[key];
  }
  return "";
}

// Default HR organization timezone for server-side calendar date checks (India Standard Time)
export const DEFAULT_ORG_TIMEZONE = "Asia/Kolkata";

// Returns today's calendar date as "YYYY-MM-DD" in the given IANA timezone (or browser local timezone).
export function getTodayDateString(timeZone, now = new Date()) {
  try {
    const resolvedTz =
      timeZone ||
      (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "") ||
      DEFAULT_ORG_TIMEZONE;
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: resolvedTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Fallback to local calendar components
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Parses "YYYY-MM-DD" or "DD-MM-YYYY" strictly into normalized "YYYY-MM-DD" + UTC midnight epoch ms.
// Rejects non-existent calendar dates like 2026-02-30.
export function parseCalendarDate(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return null;

  let yearStr = "";
  let monthStr = "";
  let dayStr = "";

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const dmyMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);

  if (isoMatch) {
    [, yearStr, monthStr, dayStr] = isoMatch;
  } else if (dmyMatch) {
    [, dayStr, monthStr, yearStr] = dmyMatch;
  } else {
    return null;
  }

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { iso, epochDays: Math.floor(utcDate.getTime() / 86400000) };
}

// Validates leave start & end dates against today's calendar date and range rules.
// Applies identically to Sick Leave, Casual Leave, Earned Leave, Comp-off, WFH, etc.
export function validateLeaveDates(rawStartDate, rawEndDate, options = {}) {
  const todayIso = options.todayIso || getTodayDateString(options.timeZone);
  const todayParsed = parseCalendarDate(todayIso);

  const startTrimmed = typeof rawStartDate === "string" ? rawStartDate.trim() : "";
  const endTrimmed = typeof rawEndDate === "string" ? rawEndDate.trim() : "";

  const errors = {};

  if (!startTrimmed) {
    errors.startDate = "Start date is required.";
  }
  if (!endTrimmed) {
    errors.endDate = "End date is required.";
  }
  if (errors.startDate || errors.endDate) {
    return { valid: false, error: firstError(errors), errors };
  }

  const start = parseCalendarDate(startTrimmed);
  const end = parseCalendarDate(endTrimmed);

  if (!start) {
    errors.startDate = "Invalid start date format. Use YYYY-MM-DD.";
  }
  if (!end) {
    errors.endDate = "Invalid end date format. Use YYYY-MM-DD.";
  }
  if (errors.startDate || errors.endDate) {
    return { valid: false, error: firstError(errors), errors };
  }

  if (todayParsed && start.iso < todayParsed.iso) {
    errors.startDate = `Start date (${start.iso}) cannot be in the past. Please select today (${todayParsed.iso}) or a future date.`;
  }
  if (todayParsed && end.iso < todayParsed.iso) {
    errors.endDate = `End date (${end.iso}) cannot be in the past. Please select today (${todayParsed.iso}) or a future date.`;
  }
  if (errors.startDate || errors.endDate) {
    return { valid: false, error: firstError(errors), errors };
  }

  if (end.epochDays < start.epochDays) {
    errors.endDate = "End date cannot be earlier than start date.";
    return { valid: false, error: errors.endDate, errors };
  }

  const days = end.epochDays - start.epochDays + 1;
  return {
    valid: true,
    error: "",
    errors: {},
    startDate: start.iso,
    endDate: end.iso,
    days,
  };
}
