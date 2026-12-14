import { redirect } from "next/navigation";
import AuthLayout from "@/components/AuthLayout";
import LoginCard from "@/components/LoginCard";
import { getSessionUser } from "@/lib/session";

export const metadata = {
  title: "Admin Login | EmployeeForm",
  description: "Administrator sign in for EmployeeForm.",
};

export default async function AdminLoginPage() {
  // Already signed in? Skip the form and go straight to the right dashboard.
  const user = await getSessionUser();
  if (user?.role === "ADMIN") redirect("/admin");

  return (
    <AuthLayout>
      <LoginCard variant="admin" />
    </AuthLayout>
  );
}
