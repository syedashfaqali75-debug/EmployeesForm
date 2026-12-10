import crypto from "node:crypto";
import {
  Client,
  prisma,
  hashPassword,
  check,
  section,
  loginAdmin,
  loginEmployee,
  ensureTestEmployee,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  TEST_EMP,
} from "./helpers.mjs";

export async function run() {
  await ensureTestEmployee();

  section("1. Admin login (valid, case/whitespace normalization, invalid, nonexistent, employee)");
  {
    const c = new Client();
    const ok = await c.post("/api/auth/admin/login", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    check(
      "admin can log in with valid email and password",
      ok.status === 200 && ok.data?.user?.role === "ADMIN"
    );
    check("httpOnly session cookie is set after admin login", c.jar.has("hr_auth_token"));
    check("admin login redirects to /admin", ok.data?.redirectTo === "/admin");

    const mixedCase = await new Client().post("/api/auth/admin/login", {
      email: `  ${ADMIN_EMAIL.toUpperCase()}  `,
      password: ADMIN_PASSWORD,
    });
    check(
      "admin login succeeds with uppercase + surrounding whitespace in email",
      mixedCase.status === 200 && mixedCase.data?.user?.role === "ADMIN"
    );

    const wrong = await new Client().post("/api/auth/admin/login", {
      email: ADMIN_EMAIL,
      password: "WrongPassword999",
    });
    check("invalid admin password -> 401", wrong.status === 401);

    const unknown = await new Client().post("/api/auth/admin/login", {
      email: "nonexistent.admin@example.com",
      password: "WhateverPassword123",
    });
    check(
      "nonexistent admin email -> 401 (identical message, no account enumeration)",
      unknown.status === 401 && unknown.data?.error === wrong.data?.error
    );

    const badEmail = await new Client().post("/api/auth/admin/login", {
      email: "not-an-email",
      password: "x",
    });
    check("invalid email format -> 400", badEmail.status === 400);

    const noPassword = await new Client().post("/api/auth/admin/login", {
      email: ADMIN_EMAIL,
      password: "",
    });
    check("missing password -> 400", noPassword.status === 400);

    const asEmployee = await new Client().post("/api/auth/admin/login", {
      email: TEST_EMP.email,
      password: TEST_EMP.password,
    });
    check(
      "employee attempting admin login -> 403 Forbidden",
      asEmployee.status === 403
    );
  }

  section("2. Employee login");
  {
    const byEmail = new Client();
    const r1 = await byEmail.post("/api/auth/employee/login", {
      identifier: TEST_EMP.email,
      password: TEST_EMP.password,
    });
    check(
      "employee can log in with email",
      r1.status === 200 && r1.data?.user?.role === "EMPLOYEE"
    );
    check("employee is redirected to /employee", r1.data?.redirectTo === "/employee");

    const byId = await new Client().post("/api/auth/employee/login", {
      identifier: TEST_EMP.employeeId.toLowerCase(),
      password: TEST_EMP.password,
    });
    check("employee can log in with Employee ID (case-insensitive)", byId.status === 200);

    const wrong = await new Client().post("/api/auth/employee/login", {
      identifier: TEST_EMP.email,
      password: "WrongPassword999",
    });
    check("wrong employee password -> 401", wrong.status === 401);

    const unknownId = await new Client().post("/api/auth/employee/login", {
      identifier: "TEST-0000",
      password: "WhateverPassword123",
    });
    check("unknown Employee ID -> 401", unknownId.status === 401);

    const badId = await new Client().post("/api/auth/employee/login", {
      identifier: "a b",
      password: "x",
    });
    check("invalid Employee ID format -> 400", badId.status === 400);

    const asAdmin = await new Client().post("/api/auth/employee/login", {
      identifier: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    check("admin credentials rejected on employee login -> 403", asAdmin.status === 403);
  }

  section("3. Brute-force protection");
  {
    const c = new Client();
    const email = `brute${Date.now()}@example.com`;
    let last = 0;
    for (let i = 0; i < 6; i += 1) {
      const r = await c.post("/api/auth/admin/login", { email, password: "WrongPassword999" });
      last = r.status;
    }
    check("6th failed attempt is blocked -> 429", last === 429);
  }

  section("4. Admin session persistence & logout");
  {
    const admin = await loginAdmin();

    const p1 = await admin.get("/admin");
    const p2 = await admin.get("/admin/employees");
    const p3 = await admin.get("/admin/password");
    const api1 = await admin.get("/api/admin/stats");
    const loginWhileAuthed = await admin.get("/admin/login");

    check(
      "admin session persists across multiple protected pages",
      p1.status === 200 && p2.status === 200 && p3.status === 200
    );
    check("admin session persists for protected API requests", api1.status === 200);
    check(
      "authenticated admin visiting /admin/login redirects to /admin",
      [307, 308].includes(loginWhileAuthed.status) &&
        loginWhileAuthed.location.includes("/admin") &&
        !loginWhileAuthed.location.includes("/admin/login")
    );

    const out = await admin.post("/api/auth/signout");
    check("signout returns 200 and clears cookie", out.status === 200 && !admin.jar.has("hr_auth_token"));

    const pageAfter = await admin.get("/admin");
    const apiAfter = await admin.get("/api/admin/stats");
    check(
      "after logout, /admin redirects to /admin/login",
      [307, 308].includes(pageAfter.status) && pageAfter.location.includes("/admin/login")
    );
    check("after logout, /api/admin/stats -> 401", apiAfter.status === 401);
  }

  section("5. Unauthorized access to Admin Dashboard");
  {
    const anon = new Client();
    const a = await anon.get("/admin");
    check(
      "anonymous -> /admin redirects to /admin/login",
      [307, 308].includes(a.status) && a.location.includes("/admin/login")
    );
    const e = await anon.get("/employee");
    check(
      "anonymous -> /employee redirects to /employee/login",
      [307, 308].includes(e.status) && e.location.includes("/employee/login")
    );

    const emp = await loginEmployee();
    const empToAdmin = await emp.get("/admin");
    check(
      "employee cannot open /admin (redirected to /employee)",
      [307, 308].includes(empToAdmin.status) &&
        !empToAdmin.location.includes("/admin/login") &&
        empToAdmin.location.includes("/employee")
    );
    const empOwn = await emp.get("/employee");
    check("employee can open /employee", empOwn.status === 200);

    const admin = await loginAdmin();
    const adminToEmp = await admin.get("/employee");
    check(
      "admin is redirected away from /employee",
      [307, 308].includes(adminToEmp.status) && adminToEmp.location.includes("/admin")
    );

    for (const path of ["/", "/admin/login", "/employee/login", "/register"]) {
      const r = await anon.get(path);
      check(`public page ${path} loads`, r.status === 200);
    }
  }

  section("6. Admin password reset & change-password end-to-end");
  {
    const c = new Client();
    const bad = await c.post("/api/auth/forgot-password", { email: "bad" });
    check("forgot-password invalid email -> 400", bad.status === 400);
    const wrongPortal = await c.post("/api/auth/forgot-password", {
      email: TEST_EMP.email,
      audience: "admin",
    });
    check("employee email cannot request an ADMIN reset code -> 404", wrongPortal.status === 404);
    const noReset = await c.post("/api/auth/reset-password", {
      email: TEST_EMP.email,
      otp: "123456",
      newPassword: "ValidPassword123",
    });
    check("reset with no active code -> 400", noReset.status === 400);
    const weak = await c.post("/api/auth/reset-password", {
      email: TEST_EMP.email,
      otp: "123456",
      newPassword: "weak",
    });
    check("reset with weak password -> 400", weak.status === 400);

    // End-to-end single-use reset token verification on a dedicated test admin
    const resetAdminEmail = "test.admin.reset@example.com";
    const initialPw = `InitAdm1_${crypto.randomBytes(6).toString("hex")}`;
    const updatedPw = `NextAdm2_${crypto.randomBytes(6).toString("hex")}`;
    const rotatedPw = `RotAdm3_${crypto.randomBytes(6).toString("hex")}`;

    await prisma.user.upsert({
      where: { email: resetAdminEmail },
      update: { passwordHash: hashPassword(initialPw), role: "ADMIN", verified: true },
      create: {
        fullName: "Reset Test Admin",
        email: resetAdminEmail,
        passwordHash: hashPassword(initialPw),
        role: "ADMIN",
        verified: true,
      },
    });

    const otp = "654321";
    const secret = process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-reset-secret";
    const otpHash = crypto
      .createHmac("sha256", secret)
      .update(`${resetAdminEmail}:${otp}`)
      .digest("hex");

    await prisma.passwordResetToken.create({
      data: {
        email: resetAdminEmail,
        otpHash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        used: false,
      },
    });

    const badOtp = await c.post("/api/auth/reset-password", {
      email: resetAdminEmail,
      otp: "000000",
      newPassword: updatedPw,
    });
    check("wrong reset OTP rejected -> 400", badOtp.status === 400);

    const okReset = await c.post("/api/auth/reset-password", {
      email: resetAdminEmail.toUpperCase(),
      otp,
      newPassword: updatedPw,
    });
    check("valid reset OTP updates admin password -> 200", okReset.status === 200);

    const reuseOtp = await c.post("/api/auth/reset-password", {
      email: resetAdminEmail,
      otp,
      newPassword: rotatedPw,
    });
    check("single-use reset OTP cannot be reused -> 400", reuseOtp.status === 400);

    const oldAdminLogin = await new Client().post("/api/auth/admin/login", {
      email: resetAdminEmail,
      password: initialPw,
    });
    check("old admin password rejected after reset -> 401", oldAdminLogin.status === 401);

    const tempAdminClient = new Client();
    const newAdminLogin = await tempAdminClient.post("/api/auth/admin/login", {
      email: resetAdminEmail,
      password: updatedPw,
    });
    check("new admin password logs in after reset -> 200", newAdminLogin.status === 200);

    const changeRes = await tempAdminClient.post("/api/admin/change-password", {
      currentPassword: updatedPw,
      newPassword: rotatedPw,
      confirmPassword: rotatedPw,
    });
    check("authenticated admin change-password -> 200", changeRes.status === 200);

    const rotatedLogin = await new Client().post("/api/auth/admin/login", {
      email: resetAdminEmail,
      password: rotatedPw,
    });
    check("rotated admin password logs in -> 200", rotatedLogin.status === 200);
  }
}
