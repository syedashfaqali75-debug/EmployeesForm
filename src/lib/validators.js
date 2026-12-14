// Shared validation rules.
// These are plain functions (no server-only code) so the SAME rules run in the
// browser (instant feedback) and on the server (real security).
// Each function returns "" when the value is valid, or an error message.

export const GENDERS = ["Male", "Female", "Non-binary", "Prefer not to say"];

export function validateEmail(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Email address is missing. Please enter an email address.";
  if (/\s/.test(value)) return "Email address cannot contain spaces.";
  if (!value.includes("@")) return "Email is missing '@' (e.g. your.name@gmail.com).";
  const parts = value.split("@");
  if (parts.length > 2) return "Email cannot contain more than one '@'.";
  const [localPart, domainPart] = parts;
  if (!localPart) return "Email is missing the username before '@' (e.g. your.name@gmail.com).";
  if (
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    !/^[A-Za-z0-9._%+-]+$/.test(localPart)
  ) {
    return "Email username before '@' contains invalid characters or dot placement.";
  }
  if (!domainPart) return "Email is missing the domain after '@' (e.g. gmail.com).";
  if (!domainPart.includes(".")) {
    return "Email domain is missing '.' and an extension (e.g. .com, .in).";
  }
  const segments = domainPart.split(".");
  if (segments.some((s) => s.length === 0)) {
    return "Email domain is incomplete (e.g. gmail.com).";
  }
  if (
    segments.some(
      (s) => s.startsWith("-") || s.endsWith("-") || !/^[A-Za-z0-9-]+$/.test(s)
    )
  ) {
    return "Email domain contains invalid characters (e.g. gmail.com).";
  }
  const tld = segments[segments.length - 1];
  if (tld.length < 2) return "Email domain extension is too short (e.g. .com, .in).";
  if (!/^[A-Za-z]{2,12}$/.test(tld)) {
    return "Email domain extension must contain letters only (e.g. .com, .in, .org).";
  }
  return "";
}

export function validatePassword(raw) {
  const value = typeof raw === "string" ? raw : "";
  if (!value) return "Password is required.";
  if (/\s/.test(value)) return "Password cannot contain spaces.";
  if (value.length < 8) return `Password needs ${8 - value.length} more character(s) (minimum 8).`;
  if (!/[A-Z]/.test(value)) return "Password must include at least one uppercase letter (A–Z).";
  if (!/[a-z]/.test(value)) return "Password must include at least one lowercase letter (a–z).";
  if (!/\d/.test(value)) return "Password must include at least one number (0–9).";
  return "";
}

export function validateName(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Full name is missing. Please enter the employee's full name.";
  if (/\d/.test(value)) return "Full name cannot contain numbers.";
  if (!/^[A-Za-z\s'.-]+$/.test(value)) {
    return "Invalid name. Use only letters, spaces, hyphens, or apostrophes.";
  }
  if (!/^[A-Za-z]/.test(value)) {
    return "Full name must start with a letter.";
  }
  const letterCount = (value.match(/[A-Za-z]/g) || []).length;
  if (value.length < 2 || letterCount < 2) {
    return `Name is too short (${letterCount} ${letterCount === 1 ? "letter" : "letters"}). Enter at least 2 letters.`;
  }
  if (value.length > 80) {
    return `Full name is too long (${value.length} chars). Maximum 80 characters allowed.`;
  }
  return "";
}

export function validatePhone(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Mobile number is missing. Please enter a 10-digit mobile number.";
  if (/[A-Za-z]/.test(value)) {
    return "Mobile number cannot contain letters. Enter 10 digits only (0–9).";
  }
  if (!/^\d+$/.test(value)) {
    return "Mobile number must contain digits only (0–9) without spaces, +, or symbols.";
  }
  if (value.length < 10) {
    const missing = 10 - value.length;
    return `Mobile number has only ${value.length} ${
      value.length === 1 ? "digit" : "digits"
    } — ${missing} more ${missing === 1 ? "digit" : "digits"} needed (exact 10 digits required).`;
  }
  if (value.length > 10) {
    const extra = value.length - 10;
    return `Mobile number has ${value.length} digits — remove ${extra} extra ${
      extra === 1 ? "digit" : "digits"
    } (only 10 digits allowed).`;
  }
  if (value.startsWith("0")) {
    return "Mobile number cannot start with 0. Enter a valid 10-digit mobile number.";
  }
  if (/^(\d)\1{9}$/.test(value)) {
    return "Invalid mobile number. All 10 digits cannot be identical.";
  }
  return "";
}

export function validateEmployeeId(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Employee ID is missing. Please enter an Employee ID (e.g. EMP-1001).";
  if (/\s/.test(value)) return "Employee ID cannot contain spaces.";
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    return "Wrong Employee ID format. Use only letters, numbers, hyphens, or underscores.";
  }
  if (value.length < 3) {
    return `Employee ID is too short (${value.length} chars). Enter at least 3 characters.`;
  }
  if (value.length > 20) {
    return `Employee ID is too long (${value.length} chars). Maximum 20 characters allowed.`;
  }
  if (!/[A-Za-z0-9]/.test(value)) {
    return "Employee ID must include letters or numbers.";
  }
  return "";
}

export function validateAddress(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Address is missing. Please enter the residential address.";
  if (value.length < 10) {
    return `Address is incomplete (${value.length} chars). Enter at least 10 characters (street, city, postal code).`;
  }
  if (value.length > 300) {
    return `Address is too long (${value.length} chars). Maximum 300 characters allowed.`;
  }
  const letterCount = (value.match(/[A-Za-z]/g) || []).length;
  if (letterCount < 3) {
    return "Address must include a valid street and city name (letters required, not only numbers or symbols).";
  }
  return "";
}

export function validateGender(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "Gender is missing. Please select a gender option.";
  return GENDERS.includes(value) ? "" : "Please select a valid gender option.";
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
