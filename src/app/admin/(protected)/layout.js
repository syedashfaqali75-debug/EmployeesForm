import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { getSessionUser } from "@/lib/session";
import { ADMIN_NAV } from "@/lib/nav";

// Route guard for every page inside /admin (except /admin/login).
// Not logged in -> admin login. Logged in as employee -> sent to the employee area.
export default async function AdminProtectedLayout({ children }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "ADMIN") redirect("/employee");

  return (
    <AppShell
      portal="Admin / HR"
      user={user}
      navItems={ADMIN_NAV}
      loginHref="/admin/login"
      showNotifications
    >
      {children}
    </AppShell>
  );
}
