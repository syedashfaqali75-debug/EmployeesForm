import { NextResponse } from "next/server";

export function isValidObjectId(id) {
  return typeof id === "string" && /^[a-f\d]{24}$/i.test(id);
}

export const str = (v) => (typeof v === "string" ? v.trim() : "");

export function badRequest(errors) {
  const first = Object.values(errors).find(Boolean) || "Invalid request.";
  return NextResponse.json({ error: first, errors }, { status: 400 });
}

export function hasErrors(errors) {
  return Object.values(errors).some(Boolean);
}

// Turns rows into CSV text. Cells starting with = + - @ are prefixed with a quote
// so spreadsheet programs cannot run them as formulas (CSV injection protection).
export function toCsv(columns, rows) {
  const escape = (value) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const lines = rows.map((row) => columns.map((c) => escape(row[c.key])).join(","));
  return [header, ...lines].join("\n");
}

export function serializeEmployee(emp, hasLogin = false, approvalStatus = "Approved") {
  return {
    id: emp.id,
    employeeId: emp.employeeId,
    name: emp.name,
    email: emp.email,
    phone: emp.phone,
    gender: emp.gender,
    address: emp.address,
    department: emp.department,
    jobTitle: emp.role,
    managerId: emp.managerId || null,
    createdAt: emp.createdAt,
    hasLogin,
    approvalStatus,
  };
}
