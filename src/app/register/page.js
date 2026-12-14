import AuthForm from "@/components/AuthForm";
import AuthLayout from "@/components/AuthLayout";

export const metadata = {
  title: "Create Account | EmployeeForm",
  description: "Create an EmployeeForm account and verify your email with a 6-digit OTP.",
};

// The original sign up + OTP flow, kept exactly as before.
export default function RegisterPage() {
  return (
    <AuthLayout>
      <div className="w-full max-w-md">
        <AuthForm />
      </div>
    </AuthLayout>
  );
}
