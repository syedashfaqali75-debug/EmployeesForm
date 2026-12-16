// Navigation links for each portal. Plain data, shared by server layouts.
export const ADMIN_NAV = [
  { href: "/admin", label: "Command Overview", short: "Overview", exact: true },
  { href: "/admin/directory", label: "Employee & CRUD", short: "Employee CRUD" },
  { href: "/admin/leaves", label: "Leave & Work From Home", short: "Leave & WFH" },
  { href: "/admin/attendance", label: "Attendance & Shifts", short: "Attendance" },
  { href: "/admin/payroll", label: "Payroll & Tax", short: "Payroll & Tax" },
  { href: "/admin/payroll#bank", label: "Bank & Dependents", short: "Bank & Dependents" },
  { href: "/admin/travel-expense", label: "Travel & Expenses", short: "Travel & Expenses" },
  { href: "/admin/performance", label: "Performance & OKRs", short: "Performance & OKRs" },
  { href: "/admin/learning", label: "LMS & Compliance", short: "LMS & Compliance" },
  { href: "/admin/engagement", label: "Reward & Pulse", short: "Reward & Pulse" },
  { href: "/admin/directory#org-chart", label: "Org Chart", short: "Org Chart" },
  { href: "/admin/service-desk", label: "HR / IT / Finance Desk", short: "Service Desk" },
];

export const EMPLOYEE_NAV = [
  { href: "/employee", label: "Dashboard", short: "Dashboard", exact: true },
  { href: "/employee/form", label: "Employee Form", short: "Employee Form" },
  { href: "/employee/attendance", label: "Attendance", short: "Attendance" },
  { href: "/employee/leaves", label: "Leave", short: "Leave" },
  { href: "/employee/payroll", label: "Payroll", short: "Payroll" },
  { href: "/employee/travel-expense", label: "Expenses & Travel", short: "Expenses & Travel" },
  { href: "/employee/performance", label: "Performance & Goals", short: "Performance & Goals" },
  { href: "/employee/learning", label: "Learning", short: "Learning" },
  { href: "/employee/engagement", label: "Engagement", short: "Engagement" },
  { href: "/employee/directory", label: "Directory / Org", short: "Directory / Org" },
  { href: "/employee/service-desk", label: "Helpdesk", short: "Helpdesk" },
];
