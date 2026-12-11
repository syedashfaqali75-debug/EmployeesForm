import Link from "next/link";
import AuthLayout from "@/components/AuthLayout";

export const metadata = {
  title: "EmployeesForm | Employee Management System",
  description: "Choose Admin Login or Employee Login.",
};

const PORTALS = [
  {
    href: "/admin/login",
    title: "Admin / HR Login",
    desc: "Approve leaves, monitor attendance & shifts, process payroll, reimburse travel expenses, set KPIs, create courses, manage rewards, directory & org chart, and resolve tickets.",
    cta: "Continue as Admin / HR",
    accent: "from-indigo-600 to-violet-600",
  },
  {
    href: "/employee/login",
    title: "Employee Login",
    desc: "Manage leave, attendance, payroll, travel & expenses, performance, learning, recognition, directory, and service desk.",
    cta: "Continue as Employee",
    accent: "from-emerald-600 to-teal-600",
  },
];

export default function HomePage() {
  return (
    <AuthLayout wide>
      <div className="w-full">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Employee Management System
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Choose how you want to sign in.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {PORTALS.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="group flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl transition-all hover:-translate-y-1 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{p.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{p.desc}</p>
              </div>
              <span
                className={`mt-6 inline-flex w-fit items-center rounded-xl bg-gradient-to-r ${p.accent} px-5 py-2.5 text-xs font-semibold text-white shadow-md`}
              >
                {p.cta} &rarr;
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          New employee?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 dark:text-indigo-400">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
