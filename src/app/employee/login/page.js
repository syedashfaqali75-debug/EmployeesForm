import { redirect } from "next/navigation";
import AuthLayout from "@/components/AuthLayout";
import LoginCard from "@/components/LoginCard";
import { getSessionUser } from "@/lib/session";

export const metadata = {
  title: "Employee Login | EmployeesForm",
  description: "Employee sign in for EmployeesForm.",
};

export default async function EmployeeLoginPage() {
  const user = await getSessionUser();
  if (user?.role === "EMPLOYEE") redirect("/employee");

  return (
    <AuthLayout>
      <LoginCard variant="employee" />
    </AuthLayout>
  );
}
