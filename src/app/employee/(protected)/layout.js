import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { getSessionUser } from "@/lib/session";
import { EMPLOYEE_NAV } from "@/lib/nav";

// Route guard for every page inside /employee (except /employee/login).
// Admins are sent to the admin area, so the two portals never mix.
export default async function EmployeeProtectedLayout({ children }) {
  const user = await getSessionUser();
  if (!user) redirect("/employee/login");
  if (user.role !== "EMPLOYEE") redirect("/admin");

  return (
    <AppShell portal="Employee" user={user} navItems={EMPLOYEE_NAV} loginHref="/employee/login">
      {children}
    </AppShell>
  );
}
