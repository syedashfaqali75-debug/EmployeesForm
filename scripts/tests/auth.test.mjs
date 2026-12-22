import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import {
  BASE,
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

  section("3. No 10-minute login lockout after wrong attempts");
  {
    const c = new Client();
    let last = 0;
    for (let i = 0; i < 6; i += 1) {
      const r = await c.post("/api/auth/admin/login", {
        email: ADMIN_EMAIL,
        password: "WrongPassword999",
      });
      last = r.status;
    }
    check("repeated wrong attempts return 401 (no 10-minute 429 lockout)", last === 401);

    const immediateSuccess = await c.post("/api/auth/admin/login", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    check(
      "correct password succeeds immediately after multiple wrong attempts",
      immediateSuccess.status === 200
    );
  }

  section("4. Admin session persistence & logout");
  {
    const admin = await loginAdmin();

    const p1 = await admin.get("/admin");
    const p2 = await admin.get("/admin/directory");
    const p3 = await admin.get("/admin/leaves");
    const api1 = await admin.get("/api/admin/leaves");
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
    const apiAfter = await admin.get("/api/admin/leaves");
    check(
      "after logout, /admin redirects to /",
      [307, 308].includes(pageAfter.status) && new URL(pageAfter.location, "http://localhost").pathname === "/"
    );
    check("after logout, /api/admin/leaves -> 401", apiAfter.status === 401);
  }

  section("5. Unauthorized access to Admin Dashboard");
  {
    const anon = new Client();
    const a = await anon.get("/admin");
    check(
      "anonymous -> /admin redirects to /",
      [307, 308].includes(a.status) && new URL(a.location, "http://localhost").pathname === "/"
    );
    const oldLogin = await anon.get("/admin/login");
    check(
      "removed /admin/login redirects anonymous user to /",
      [307, 308].includes(oldLogin.status) && new URL(oldLogin.location, "http://localhost").pathname === "/"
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

    for (const path of ["/", "/employee/login", "/register"]) {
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

    // Ensure OTP cannot be bypassed and employees cannot reset via Admin Login
    const bypassAttempt = await c.post("/api/auth/reset-password", {
      email: resetAdminEmail,
      newPassword: `Bypass1_${crypto.randomBytes(6).toString("hex")}`,
      confirmPassword: `Bypass1_${crypto.randomBytes(6).toString("hex")}`,
      audience: "admin",
      directReset: true,
    });
    check("reset without 6-digit OTP is strictly rejected -> 400", bypassAttempt.status === 400);

    const empOnAdminReset = await c.post("/api/auth/reset-password", {
      email: TEST_EMP.email,
      otp: "123456",
      newPassword: rotatedPw,
      confirmPassword: rotatedPw,
      audience: "admin",
    });
    check("employee email rejected on admin reset endpoint -> 403", empOnAdminReset.status === 403);

    // Employee Registration Form (/api/employees) auto-generates Employee ID
    const regFormRes = await c.post("/api/employees", {
      name: "Auto Form User",
      email: "test.autoform@example.com",
      phone: "9876501234",
      gender: "Male",
      address: "100 Auto Form Street, Bengaluru 560001",
    });
    const assignedAutoId = regFormRes.data?.employee?.employeeId || "";
    check(
      "POST /api/employees auto-generates sequential EMP-XXXX ID -> 201",
      regFormRes.status === 201 && /^EMP-\d{4,}$/.test(assignedAutoId)
    );
    if (regFormRes.data?.employee?.id) {
      await prisma.employee.delete({ where: { id: regFormRes.data.employee.id } });
    }
  }

  section("7. JWT Token Verification (Bearer Header, Session Inspector, Tampering & Expiry)");
  {
    // Admin login returns signed JWT token + Bearer metadata
    const adminLogin = await new Client().post("/api/auth/admin/login", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    const adminJwt = adminLogin.data?.jwtToken || "";
    check(
      "Admin login returns signed HS256 JWT token",
      typeof adminJwt === "string" && adminJwt.split(".").length === 3
    );

    // Employee login returns signed JWT token + Bearer metadata
    const empLogin = await new Client().post("/api/auth/employee/login", {
      identifier: TEST_EMP.employeeId,
      password: TEST_EMP.password,
    });
    const empJwt = empLogin.data?.jwtToken || "";
    check(
      "Employee login returns signed HS256 JWT token",
      typeof empJwt === "string" && empJwt.split(".").length === 3
    );

    // Stateless Authorization: Bearer <jwt> works without cookies on /api/auth/session and protected APIs
    const sessionViaBearer = await fetch(`${BASE}/api/auth/session`, {
      headers: { Authorization: `Bearer ${adminJwt}` },
    });
    const sessionJson = await sessionViaBearer.json().catch(() => null);
    check(
      "GET /api/auth/session authenticates via Authorization: Bearer <jwt> -> 200",
      sessionViaBearer.status === 200 &&
        sessionJson?.authenticated === true &&
        sessionJson?.authSource === "bearer" &&
        sessionJson?.user?.role === "ADMIN"
    );

    const adminLeavesViaBearer = await fetch(`${BASE}/api/admin/leaves`, {
      headers: { Authorization: `Bearer ${adminJwt}` },
    });
    check(
      "Protected Admin API accepts stateless Authorization: Bearer <adminJwt> -> 200",
      adminLeavesViaBearer.status === 200
    );

    const empLeavesViaBearer = await fetch(`${BASE}/api/employee/leaves`, {
      headers: { Authorization: `Bearer ${empJwt}` },
    });
    check(
      "Protected Employee API accepts stateless Authorization: Bearer <empJwt> -> 200",
      empLeavesViaBearer.status === 200
    );

    // Cross-role Bearer JWT blocked (Employee Bearer token cannot access Admin API)
    const empBearerOnAdmin = await fetch(`${BASE}/api/admin/leaves`, {
      headers: { Authorization: `Bearer ${empJwt}` },
    });
    check(
      "Employee Bearer JWT rejected on Admin API -> 403",
      empBearerOnAdmin.status === 403
    );

    // Tampered JWT payload rejected -> 401
    const [hdr, , sig] = adminJwt.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: "000000000000000000000000", role: "ADMIN", exp: 9999999999 }),
      "utf8"
    ).toString("base64url");
    const tamperedRes = await fetch(`${BASE}/api/auth/session`, {
      headers: { Authorization: `Bearer ${hdr}.${forgedPayload}.${sig}` },
    });
    check("Tampered JWT payload rejected -> 401", tamperedRes.status === 401);

    // Expired JWT rejected -> 401
    const jwtSecret =
      process.env.JWT_SECRET || process.env.RESEND_API_KEY || "dev-jwt-fallback-secret";
    const expHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url"
    );
    const expBody = Buffer.from(
      JSON.stringify({
        sub: adminLogin.data?.user?.id,
        email: ADMIN_EMAIL,
        role: "ADMIN",
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 60,
      })
    ).toString("base64url");
    const expSig = crypto
      .createHmac("sha256", jwtSecret)
      .update(`${expHeader}.${expBody}`)
      .digest("base64url");
    const expiredRes = await fetch(`${BASE}/api/auth/session`, {
      headers: { Authorization: `Bearer ${expHeader}.${expBody}.${expSig}` },
    });
    check("Expired JWT token rejected -> 401", expiredRes.status === 401);
  }

  section("8. Employee First-Time Account Activation (HR-Created Only + Email OTP + bcrypt + JWT)");
  {
    const c = new Client();

    // 1. Non-HR email cannot activate -> 404
    const noEmp = await c.post("/api/auth/employee/activate/request", {
      email: "not.created.by.hr@example.com",
    });
    check("Non-HR email blocked from activating account -> 404", noEmp.status === 404);

    // 2. Admin email cannot activate via Employee Portal -> 403
    const adminAct = await c.post("/api/auth/employee/activate/request", {
      email: ADMIN_EMAIL,
    });
    check("Admin email blocked from employee activation -> 403", adminAct.status === 403);

    // 3. HR-created employee without login activates with 6-digit OTP -> bcrypt password + JWT
    const actEmail = "test.activate9050@example.com";
    const actEmpId = "TEST-9050";
    const actPassword = "Activate@1234";

    await prisma.employee.upsert({
      where: { employeeId: actEmpId },
      update: { email: actEmail, name: "New Hire Activation" },
      create: {
        employeeId: actEmpId,
        name: "New Hire Activation",
        email: actEmail,
        phone: "9876543211",
        gender: "Female",
        address: "50 Activation Way, Bengaluru 560001",
        role: "Analyst",
        department: "Engineering",
      },
    });
    await prisma.user.deleteMany({ where: { email: actEmail } });

    const otp = "482910";
    const secret = process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-reset-secret";
    const otpHash = crypto
      .createHmac("sha256", secret)
      .update(`activate:${actEmail}:${otp}`)
      .digest("hex");

    await prisma.passwordResetToken.create({
      data: {
        email: `activate:${actEmail}`,
        otpHash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        used: false,
      },
    });

    const wrongOtp = await c.post("/api/auth/employee/activate/verify", {
      email: actEmail,
      otp: "000000",
      newPassword: actPassword,
      confirmPassword: actPassword,
    });
    check("Wrong activation OTP rejected -> 400", wrongOtp.status === 400);

    const okActivate = await c.post("/api/auth/employee/activate/verify", {
      email: actEmail,
      otp,
      newPassword: actPassword,
      confirmPassword: actPassword,
    });
    check(
      "Valid activation OTP activates employee and returns JWT -> 200",
      okActivate.status === 200 &&
        typeof okActivate.data?.jwtToken === "string" &&
        okActivate.data?.jwtToken.split(".").length === 3 &&
        okActivate.data?.redirectTo === "/employee"
    );

    const savedUser = await prisma.user.findUnique({ where: { email: actEmail } });
    check(
      "Activated employee password is stored securely using bcrypt ($2a$/$2b$)",
      Boolean(savedUser?.passwordHash) && /^\$2[aby]\$\d{2}\$/.test(savedUser.passwordHash)
    );

    const reuseOtp = await c.post("/api/auth/employee/activate/verify", {
      email: actEmail,
      otp,
      newPassword: "Another@1234",
      confirmPassword: "Another@1234",
    });
    check("Single-use activation OTP cannot be reused -> 400", reuseOtp.status === 400);

    const loginAfter = await new Client().post("/api/auth/employee/login", {
      identifier: actEmpId,
      password: actPassword,
    });
    check("Activated employee can log in with Employee ID and new bcrypt password -> 200", loginAfter.status === 200);

    // Clean up activation test artifacts
    await prisma.passwordResetToken.deleteMany({ where: { email: `activate:${actEmail}` } });
    await prisma.user.deleteMany({ where: { email: actEmail } });
    await prisma.employee.deleteMany({ where: { employeeId: actEmpId } });
  }

  section("9. Dynamic Multi-Employee Gmail Registration, OTP, Admin Approval/Rejection & Data Isolation");
  {
    // Generate 3 completely unique, runtime-random Gmail accounts, passwords, names & phones
    // (zero hardcoded emails, passwords, or Employee IDs).
    const makeDynamicRegistrant = (index) => {
      const hex = crypto.randomBytes(6).toString("hex");
      const letters = Array.from(crypto.randomBytes(6), (b) =>
        String.fromCharCode(97 + (b % 26))
      ).join("");
      const capitalized = letters[0].toUpperCase() + letters.slice(1);
      const otp = String(crypto.randomInt(100000, 1000000));
      const phoneTail = String(crypto.randomInt(100000000, 999999999));
      return {
        fullName: `${capitalized} Emp${String.fromCharCode(65 + index)}`,
        email: `emp.${letters}.${hex}@gmail.com`,
        password: `Sec#${crypto.randomBytes(8).toString("base64url")}9A`,
        otp,
        phone: `9${phoneTail}`,
        gender: index % 2 === 0 ? "Female" : "Male",
        address: `${100 + index} Dynamic Registration Blvd, Sector ${index + 1}, 560001`,
      };
    };

    const registrants = [
      makeDynamicRegistrant(0), // Will be Approved by Admin
      makeDynamicRegistrant(1), // Second distinct Gmail — Will ALSO be Approved (multi-account isolation test)
      makeDynamicRegistrant(2), // Third distinct Gmail — Will be Rejected by Admin
    ];

    const otpSecret =
      process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-otp-fallback-secret";

    const buildSignedSignupCookie = (email, otp, fullName, plainPassword) => {
      const otpHash = crypto
        .createHmac("sha256", otpSecret)
        .update(`${email.toLowerCase()}:${otp}`)
        .digest("hex");
      const payload = {
        email: email.toLowerCase(),
        otpHash,
        expiresAt: Date.now() + 10 * 60 * 1000,
        fullName,
        passwordHash: bcrypt.hashSync(plainPassword, 10),
      };
      const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
      const sig = crypto
        .createHmac("sha256", otpSecret)
        .update(encoded)
        .digest("base64url");
      return `${encoded}.${sig}`;
    };

    const createdEmails = registrants.map((r) => r.email);
    const assignedEmpIds = [];

    try {
      // 9.1 Confirm-password mismatch validation on /api/auth/signup -> 400 (before email send)
      const mismatchRes = await new Client().post("/api/auth/signup", {
        fullName: registrants[0].fullName,
        email: registrants[0].email,
        password: registrants[0].password,
        confirmPassword: `${registrants[0].password}_mismatch`,
      });
      check(
        "POST /api/auth/signup rejects mismatched password & confirmPassword -> 400",
        mismatchRes.status === 400
      );

      // 9.2 Register all 3 separate Gmail accounts via OTP verification + /api/employees profile submission
      for (let i = 0; i < registrants.length; i += 1) {
        const reg = registrants[i];
        const regClient = new Client();
        regClient.jar.set(
          "hr_signup_otp",
          buildSignedSignupCookie(reg.email, reg.otp, reg.fullName, reg.password)
        );

        // Wrong OTP rejected first
        if (i === 0) {
          const badOtp = await regClient.post("/api/auth/verify-otp", {
            email: reg.email,
            otp: reg.otp === "000000" ? "111111" : "000000",
          });
          check("POST /api/auth/verify-otp rejects wrong 6-digit OTP -> 400", badOtp.status === 400);
        }

        const verifyRes = await regClient.post("/api/auth/verify-otp", {
          email: reg.email,
          otp: reg.otp,
        });
        const assignedId = verifyRes.data?.user?.employeeId || "";
        reg.employeeId = assignedId;
        assignedEmpIds.push(assignedId);

        check(
          `Dynamic Gmail #${i + 1} OTP verified -> Pending account + unique EMP-XXXX created`,
          verifyRes.status === 200 &&
            verifyRes.data?.approvalStatus === "Pending" &&
            /^EMP-\d{4,}$/.test(assignedId)
        );

        // Complete Step 2 (/api/employees) using the issued registration JWT cookie
        const profileRes = await regClient.post("/api/employees", {
          name: reg.fullName,
          email: reg.email,
          phone: reg.phone,
          gender: reg.gender,
          address: reg.address,
        });
        check(
          `Dynamic Gmail #${i + 1} profile saved & queued for Admin approval -> 201`,
          profileRes.status === 201 &&
            profileRes.data?.approvalStatus === "Pending" &&
            profileRes.data?.employee?.employeeId === assignedId
        );
        reg.employeeDbId = profileRes.data?.employee?.id;
      }

      // Verify all 3 dynamic accounts received distinct Employee IDs and bcrypt password hashes in MongoDB
      check(
        "All 3 dynamic Gmail registrants have distinct auto-assigned Employee IDs in MongoDB",
        new Set(assignedEmpIds).size === 3
      );

      const dbUsers = await prisma.user.findMany({
        where: { email: { in: createdEmails } },
      });
      check(
        "Every dynamic employee has a separate User document with bcrypt-hashed password",
        dbUsers.length === 3 &&
          dbUsers.every((u) => /^\$2[aby]\$\d{2}\$/.test(u.passwordHash))
      );

      // 9.3 Prevent duplicate email registration across signup, verify-otp, and employees endpoints -> 409
      const dupSignup = await new Client().post("/api/auth/signup", {
        fullName: registrants[0].fullName,
        email: registrants[0].email.toUpperCase(),
        password: registrants[0].password,
        confirmPassword: registrants[0].password,
      });
      check("Duplicate Gmail blocked at POST /api/auth/signup -> 409", dupSignup.status === 409);

      const dupOtpClient = new Client();
      dupOtpClient.jar.set(
        "hr_signup_otp",
        buildSignedSignupCookie(
          registrants[0].email,
          registrants[0].otp,
          registrants[0].fullName,
          registrants[0].password
        )
      );
      const dupVerify = await dupOtpClient.post("/api/auth/verify-otp", {
        email: registrants[0].email,
        otp: registrants[0].otp,
      });
      check("Duplicate Gmail blocked at POST /api/auth/verify-otp -> 409", dupVerify.status === 409);

      const dupEmpPost = await new Client().post("/api/employees", {
        name: registrants[0].fullName,
        email: registrants[0].email,
        phone: registrants[0].phone,
        gender: registrants[0].gender,
        address: registrants[0].address,
      });
      check("Duplicate Gmail blocked at POST /api/employees -> 409", dupEmpPost.status === 409);

      // 9.4 Pending accounts MUST NOT log in or access the Employee Dashboard
      for (let i = 0; i < registrants.length; i += 1) {
        const reg = registrants[i];
        const pendingClient = new Client();
        const loginByGmail = await pendingClient.post("/api/auth/employee/login", {
          identifier: reg.email,
          password: reg.password,
        });
        const loginByEmpId = await pendingClient.post("/api/auth/employee/login", {
          identifier: reg.employeeId,
          password: reg.password,
        });
        check(
          `Pending employee #${i + 1} blocked from login via Gmail & Employee ID -> 403`,
          loginByGmail.status === 403 &&
            loginByGmail.data?.approvalStatus === "Pending" &&
            loginByEmpId.status === 403 &&
            !pendingClient.jar.has("hr_auth_token")
        );

        const dashPage = await pendingClient.get("/employee");
        const meApi = await pendingClient.get("/api/employee/me");
        check(
          `Pending employee #${i + 1} cannot access /employee dashboard or /api/employee/me`,
          [307, 308].includes(dashPage.status) &&
            dashPage.location.includes("/employee/login") &&
            meApi.status === 401
        );
      }

      // Pending self-registered employee also cannot bypass approval via First-Time Activation
      const bypassActivate = await new Client().post("/api/auth/employee/activate/request", {
        email: registrants[0].email,
      });
      check(
        "Pending self-registered employee cannot bypass Admin approval via activation -> 403",
        bypassActivate.status === 403
      );

      // 9.5 Admin receives approval notifications, Approves #1 & #2, and Rejects #3
      const admin = await loginAdmin();
      const notifRes = await admin.get("/api/admin/notifications");
      const approvalNotifs = (notifRes.data?.notifications || []).filter(
        (n) => n.category === "Approvals"
      );
      check(
        "Admin Bell Notifications surface pending employee registrations for review",
        notifRes.status === 200 &&
          approvalNotifs.some((n) => n.message.includes(registrants[0].email))
      );

      const pendingListRes = await admin.get("/api/admin/employees?approvalStatus=Pending");
      check(
        "Admin Directory filters Pending registrations accurately",
        pendingListRes.status === 200 &&
          registrants.every((r) =>
            (pendingListRes.data?.employees || []).some((e) => e.email === r.email)
          )
      );

      const approve1 = await admin.patch(`/api/admin/employees/${registrants[0].employeeDbId}`, {
        approvalStatus: "Approved",
      });
      const approve2 = await admin.patch(`/api/admin/employees/${registrants[1].employeeDbId}`, {
        approvalStatus: "Approved",
      });
      const reject3 = await admin.patch(`/api/admin/employees/${registrants[2].employeeDbId}`, {
        approvalStatus: "Rejected",
      });

      check(
        "Admin approves registrants #1 and #2 -> 200 Approved",
        approve1.status === 200 &&
          approve1.data?.approvalStatus === "Approved" &&
          approve2.status === 200 &&
          approve2.data?.approvalStatus === "Approved"
      );
      check(
        "Admin rejects registrant #3 -> 200 Rejected",
        reject3.status === 200 && reject3.data?.approvalStatus === "Rejected"
      );

      // 9.6 Rejected account MUST NOT log in or access Employee Dashboard
      const rejectedClient = new Client();
      const rejGmail = await rejectedClient.post("/api/auth/employee/login", {
        identifier: registrants[2].email,
        password: registrants[2].password,
      });
      const rejId = await rejectedClient.post("/api/auth/employee/login", {
        identifier: registrants[2].employeeId,
        password: registrants[2].password,
      });
      const rejSignin = await rejectedClient.post("/api/auth/signin", {
        email: registrants[2].email,
        password: registrants[2].password,
      });
      const rejDash = await rejectedClient.get("/employee");
      check(
        "Rejected account blocked across Gmail login, Employee ID login, /api/auth/signin, and /employee -> 403",
        rejGmail.status === 403 &&
          rejGmail.data?.approvalStatus === "Rejected" &&
          rejId.status === 403 &&
          rejSignin.status === 403 &&
          [307, 308].includes(rejDash.status) &&
          rejDash.location.includes("/employee/login")
      );

      // 9.7 Approved employees #1 & #2 log in via registered Gmail AND assigned Employee ID -> /employee
      const emp1ByGmail = new Client();
      const login1Gmail = await emp1ByGmail.post("/api/auth/employee/login", {
        identifier: registrants[0].email,
        password: registrants[0].password,
      });
      const emp1ById = new Client();
      const login1Id = await emp1ById.post("/api/auth/employee/login", {
        identifier: registrants[0].employeeId,
        password: registrants[0].password,
      });
      check(
        "Approved employee #1 logs in via registered Gmail AND assigned Employee ID -> /employee",
        login1Gmail.status === 200 &&
          login1Gmail.data?.redirectTo === "/employee" &&
          login1Id.status === 200 &&
          login1Id.data?.redirectTo === "/employee"
      );

      const emp2Client = new Client();
      const login2Gmail = await emp2Client.post("/api/auth/employee/login", {
        identifier: registrants[1].email,
        password: registrants[1].password,
      });
      const emp2DashPage = await emp2Client.get("/employee");
      check(
        "Approved employee #2 logs in with own Gmail and opens /employee dashboard -> 200",
        login2Gmail.status === 200 &&
          login2Gmail.data?.redirectTo === "/employee" &&
          emp2DashPage.status === 200
      );

      // 9.8 Strict per-employee data isolation between simultaneously logged-in Employee #1 and Employee #2
      const ticket1Subj = `Laptop VPN Access ${crypto.randomBytes(4).toString("hex")}`;
      const ticket2Subj = `Payroll Tax Query ${crypto.randomBytes(4).toString("hex")}`;
      const t1Create = await emp1ByGmail.post("/api/employee/service-desk", {
        department: "IT",
        subject: ticket1Subj,
        description: "Need VPN certificate provisioned for my account.",
        priority: "Medium",
      });
      const t2Create = await emp2Client.post("/api/employee/service-desk", {
        department: "HR",
        subject: ticket2Subj,
        description: "Question regarding tax declaration regime.",
        priority: "Low",
      });
      check(
        "Employees #1 and #2 create private records in their own workspaces",
        t1Create.status === 201 && t2Create.status === 201
      );

      const [me1, me2, desk1, desk2, adminAttempt1] = await Promise.all([
        emp1ByGmail.get("/api/employee/me"),
        emp2Client.get("/api/employee/me"),
        emp1ByGmail.get("/api/employee/service-desk"),
        emp2Client.get("/api/employee/service-desk"),
        emp1ByGmail.get("/api/admin/employees"),
      ]);

      check(
        "Employee #1 sees ONLY their own profile (Name, Gmail, Phone, Employee ID)",
        me1.status === 200 &&
          me1.data?.employee?.email === registrants[0].email &&
          me1.data?.employee?.employeeId === registrants[0].employeeId &&
          me1.data?.employee?.phone === registrants[0].phone
      );
      check(
        "Employee #2 sees ONLY their own profile and never sees Employee #1's profile",
        me2.status === 200 &&
          me2.data?.employee?.email === registrants[1].email &&
          me2.data?.employee?.employeeId === registrants[1].employeeId &&
          me2.data?.employee?.email !== registrants[0].email
      );
      check(
        "Service Desk records are strictly isolated per employee account",
        (desk1.data?.tickets || []).some((t) => t.subject === ticket1Subj) &&
          !(desk1.data?.tickets || []).some((t) => t.subject === ticket2Subj) &&
          (desk2.data?.tickets || []).some((t) => t.subject === ticket2Subj) &&
          !(desk2.data?.tickets || []).some((t) => t.subject === ticket1Subj)
      );
      check(
        "Approved employee still cannot access Admin endpoints -> 403",
        adminAttempt1.status === 403
      );

      // 9.9 Revocation check: if Admin later marks an active session's account as Rejected,
      // existing JWT cookies are immediately blocked from /employee and /api/employee/me
      await admin.patch(`/api/admin/employees/${registrants[1].employeeDbId}`, {
        approvalStatus: "Rejected",
      });
      const revokedMe = await emp2Client.get("/api/employee/me");
      const revokedPage = await emp2Client.get("/employee");
      check(
        "Revoking approval immediately blocks active JWT session from /api/employee/me (403) and /employee",
        revokedMe.status === 403 &&
          [307, 308].includes(revokedPage.status) &&
          revokedPage.location.includes("/employee/login")
      );
    } finally {
      // Clean up all dynamically generated multi-account test records from MongoDB
      await prisma.helpdeskTicket.deleteMany({ where: { email: { in: createdEmails } } });
      await prisma.leaveRequest.deleteMany({ where: { email: { in: createdEmails } } });
      await prisma.attendanceRecord.deleteMany({ where: { email: { in: createdEmails } } });
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
      await prisma.employee.deleteMany({ where: { email: { in: createdEmails } } });
    }
  }

  section("10. Employee Form Strict Validation (9-Digit & 11-Digit Mobile, Name, Email, Gender, ID & Address)");
  {
    const c = new Client();
    const randHex = crypto.randomBytes(5).toString("hex");
    const validBase = {
      name: "Valid Form Tester",
      email: `form.valid.${randHex}@gmail.com`,
      phone: "9876543210",
      gender: "Male",
      address: "24 Park View Road, Indiranagar, 560038",
    };

    // 10.1 Mobile Number: 9 digits & 11 digits strictly rejected
    const nineDigitRes = await c.post("/api/employees", {
      ...validBase,
      phone: "987654321", // 9 digits
    });
    check(
      "Mobile number with 9 digits is rejected -> 400",
      nineDigitRes.status === 400 && /9 digits/i.test(nineDigitRes.data?.error || "")
    );

    const elevenDigitRes = await c.post("/api/employees", {
      ...validBase,
      phone: "98765432109", // 11 digits
    });
    check(
      "Mobile number with 11 digits is rejected -> 400",
      elevenDigitRes.status === 400 && /11 digits/i.test(elevenDigitRes.data?.error || "")
    );

    for (const [label, badPhone] of [
      ["empty mobile", ""],
      ["letters in mobile", "98765abcde"],
      ["country code / symbols in mobile", "+91-9876543210"],
      ["mobile starting with 0", "0987654321"],
      ["all 10 identical digits", "9999999999"],
    ]) {
      const r = await c.post("/api/employees", { ...validBase, phone: badPhone });
      check(`Invalid mobile (${label}) rejected -> 400`, r.status === 400);
    }

    // 10.2 Full Name validation
    for (const [label, badName] of [
      ["empty name", ""],
      ["single letter name", "A"],
      ["numbers in name", "Rahul 42"],
      ["punctuation-only name", "... ---"],
    ]) {
      const r = await c.post("/api/employees", { ...validBase, name: badName });
      check(`Invalid name (${label}) rejected -> 400`, r.status === 400);
    }

    // 10.3 Email Address validation
    for (const [label, badEmail] of [
      ["empty email", ""],
      ["missing @", "invalidemail.com"],
      ["consecutive dots in username", "bad..user@gmail.com"],
      ["numeric TLD", "user@gmail.123"],
      ["missing domain extension", "user@gmail"],
    ]) {
      const r = await c.post("/api/employees", { ...validBase, email: badEmail });
      check(`Invalid email (${label}) rejected -> 400`, r.status === 400);
    }

    // 10.4 Employee ID validation (when explicitly supplied)
    for (const [label, badId] of [
      ["spaces in Employee ID", "EMP 102"],
      ["too short Employee ID", "E1"],
      ["punctuation-only Employee ID", "---"],
    ]) {
      const r = await c.post("/api/employees", { ...validBase, employeeId: badId });
      check(`Invalid Employee ID (${label}) rejected -> 400`, r.status === 400);
    }

    // 10.5 Gender validation
    for (const [label, badGender] of [
      ["missing gender", ""],
      ["unsupported gender option", "OtherInvalid"],
    ]) {
      const r = await c.post("/api/employees", { ...validBase, gender: badGender });
      check(`Invalid gender (${label}) rejected -> 400`, r.status === 400);
    }

    // 10.6 Residential Address validation
    for (const [label, badAddress] of [
      ["empty address", ""],
      ["short address (<10 chars)", "Street 1"],
      ["numbers-only address", "12345678901234"],
      ["symbols-only address", ".............."],
    ]) {
      const r = await c.post("/api/employees", { ...validBase, address: badAddress });
      check(`Invalid address (${label}) rejected -> 400`, r.status === 400);
    }

    // 10.7 Admin Directory & Employee Profile APIs also reject 9-digit and 11-digit mobile numbers
    const empSession = await loginEmployee();
    const me9 = await empSession.put("/api/employee/me", {
      phone: "912345678",
      address: validBase.address,
    });
    const me11 = await empSession.put("/api/employee/me", {
      phone: "91234567890",
      address: validBase.address,
    });
    check(
      "PUT /api/employee/me rejects both 9-digit and 11-digit mobile numbers -> 400",
      me9.status === 400 && me11.status === 400
    );

    const adminSession = await loginAdmin();
    const admin11 = await adminSession.post("/api/admin/employees", {
      name: validBase.name,
      email: validBase.email,
      phone: "98765432101", // 11 digits
      gender: "Male",
      address: validBase.address,
      department: "Engineering",
      jobTitle: "Developer",
      password: `Valid#${randHex}1A`,
    });
    check(
      "POST /api/admin/employees rejects 11-digit mobile number -> 400",
      admin11.status === 400
    );

    // 10.8 Valid 10-digit mobile + all valid employee details succeeds -> 201
    const okForm = await c.post("/api/employees", validBase);
    check(
      "Valid 10-digit mobile & complete employee details accepted -> 201",
      okForm.status === 201 && Boolean(okForm.data?.employee?.id)
    );
    if (okForm.data?.employee?.id) {
      await prisma.employee.delete({ where: { id: okForm.data.employee.id } });
    }
  }
}
