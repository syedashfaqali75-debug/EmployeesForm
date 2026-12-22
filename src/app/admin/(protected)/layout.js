import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { getSessionUser } from "@/lib/session";
import { ADMIN_NAV } from "@/lib/nav";

// Route guard for every page inside /admin.
// Not logged in -> unified login (/). Logged in as employee -> sent to the employee area.
export default async function AdminProtectedLayout({ children }) {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "ADMIN") redirect("/employee");

  return (
    <AppShell
      portal="Admin / HR"
      user={user}
      navItems={ADMIN_NAV}
      loginHref="/"
      showNotifications
    >
      {children}
    </AppShell>
  );
}
