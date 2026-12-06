import PortalShell from "@/components/PortalShell";
import DashboardView from "@/components/DashboardView";

export const metadata = {
  title: "Employee Dashboard | EmployeesForm",
  description: "Unified employee dashboard with profile, announcements, holidays, and JWT status.",
};

export default function DashboardPage() {
  return (
    <PortalShell
      title="Unified Dashboard"
      subtitle="Your active profile, JWT session token, announcements, upcoming holidays, and quick links."
    >
      <DashboardView />
    </PortalShell>
  );
}
