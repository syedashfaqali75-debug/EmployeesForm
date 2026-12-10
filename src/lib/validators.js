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
