// Navigation links for each portal. Plain data, shared by server layouts.
export const ADMIN_NAV = [
  { href: "/admin", label: "Overview", short: "Overview", exact: true },
  { href: "/admin/employees", label: "Employees", short: "Employees" },
  { href: "/admin/departments", label: "Departments", short: "Departments" },
  { href: "/admin/attendance", label: "Attendance", short: "Attendance" },
  { href: "/admin/leaves", label: "Leave Requests", short: "Leaves" },
  { href: "/admin/reports", label: "Reports", short: "Reports" },
  { href: "/admin/password", label: "Change Password", short: "Password" },
];

export const EMPLOYEE_NAV = [
  { href: "/employee", label: "My Dashboard", short: "Dashboard", exact: true },
  { href: "/employee/profile", label: "My Profile", short: "Profile" },
  { href: "/employee/attendance", label: "My Attendance", short: "Attendance" },
  { href: "/employee/leaves", label: "Leave", short: "Leave" },
  { href: "/employee/password", label: "Change Password", short: "Password" },
];
