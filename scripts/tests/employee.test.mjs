import {
  Client,
  check,
  section,
  loginAdmin,
  loginEmployee,
  ensureTestEmployee,
  TEST_EMP,
} from "./helpers.mjs";

export async function run() {
  await ensureTestEmployee();
  const emp = await loginEmployee();
  const admin = await loginAdmin();
  const anon = new Client();

  section("Role separation & unauthorized access");
  {
    const empEndpoints = [
      ["GET", "/api/employee/me"],
      ["PUT", "/api/employee/me"],
      ["GET", "/api/employee/attendance"],
      ["POST", "/api/employee/attendance"],
      ["GET", "/api/employee/leaves"],
      ["POST", "/api/employee/leaves"],
      ["POST", "/api/employee/change-password"],
    ];
    for (const [method, path] of empEndpoints) {
      const noLogin = await anon.request(method, path, method === "GET" ? undefined : {});
      check(`anonymous ${method} ${path} -> 401`, noLogin.status === 401);
      const asAdmin = await admin.request(method, path, method === "GET" ? undefined : {});
      check(`admin ${method} ${path} -> 403`, asAdmin.status === 403);
    }

    for (const adminPage of [
      "/admin",
      "/admin/employees",
      "/admin/departments",
      "/admin/attendance",
      "/admin/leaves",
      "/admin/reports",
    ]) {
      const r = await emp.get(adminPage);
      check(
        `employee blocked from ${adminPage}`,
        [307, 308].includes(r.status) && r.location.includes("/employee")
      );
    }

    for (const empPage of [
      "/employee",
      "/employee/profile",
      "/employee/attendance",
      "/employee/leaves",
      "/employee/password",
    ]) {
      const r = await emp.get(empPage);
      check(`employee can open ${empPage}`, r.status === 200);
    }
  }

  section("Employee profile view & update");
  {
    const me = await emp.get("/api/employee/me");
    check(
      "employee loads own profile",
      me.status === 200 && me.data?.employee?.employeeId === TEST_EMP.employeeId
    );

    const badPhone = await emp.put("/api/employee/me", {
      phone: "123",
      address: "12 Test Street, Test City, 500001",
    });
    check("invalid phone rejected -> 400", badPhone.status === 400);

    const badAddr = await emp.put("/api/employee/me", { phone: "9876543210", address: "short" });
    check("short address rejected -> 400", badAddr.status === 400);

    const updated = await emp.put("/api/employee/me", {
      phone: "9988776655",
      address: "99 Updated Boulevard, Bengaluru 560001",
      department: "HackedDept",
      employeeId: "HACK-1",
      emergencyContact: { name: "Aamir", relation: "Brother", phone: "9111222333" },
    });
    check("valid profile update -> 200", updated.status === 200);
    check(
      "official fields (employeeId, department) cannot be modified by employee",
      updated.data?.employee?.employeeId === TEST_EMP.employeeId &&
        updated.data?.employee?.department === "Engineering"
    );
    check("contact phone saved", updated.data?.employee?.phone === "9988776655");
  }

  section("Employee attendance (punch in / punch out)");
  {
    const badAction = await emp.post("/api/employee/attendance", { action: "fly" });
    check("invalid attendance action -> 400", badAction.status === 400);

    const outFirst = await emp.post("/api/employee/attendance", { action: "punch_out" });
    check("punch out before punch in -> 400", outFirst.status === 400);

    const inRes = await emp.post("/api/employee/attendance", { action: "punch_in" });
    check("punch in -> 201", inRes.status === 201);

    const dupIn = await emp.post("/api/employee/attendance", { action: "punch_in" });
    check("second punch in same day -> 409", dupIn.status === 409);

    const outRes = await emp.post("/api/employee/attendance", { action: "punch_out" });
    check("punch out -> 200", outRes.status === 200 && Boolean(outRes.data?.record?.punchOut));

    const dupOut = await emp.post("/api/employee/attendance", { action: "punch_out" });
    check("second punch out same day -> 409", dupOut.status === 409);

    const log = await emp.get("/api/employee/attendance");
    check(
      "employee views own attendance history",
      log.status === 200 && log.data?.records?.length >= 1
    );
  }

  section("Employee leave application & admin approval loop");
  {
    const badDates = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: "2026-05-10",
      endDate: "2026-05-08",
      reason: "Valid reason text",
    });
    check("end date before start date -> 400", badDates.status === 400);

    const badReason = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: "2026-05-10",
      endDate: "2026-05-11",
      reason: "hi",
    });
    check("short leave reason -> 400", badReason.status === 400);

    const created = await emp.post("/api/employee/leaves", {
      leaveType: "Sick Leave",
      startDate: "2026-05-12",
      endDate: "2026-05-13",
      reason: "Medical checkup and rest",
    });
    check(
      "apply for leave -> 201 (2 days, Pending)",
      created.status === 201 &&
        created.data?.leave?.days === 2 &&
        created.data?.leave?.status === "Pending"
    );

    const leaveId = created.data?.leave?.id;
    const approved = await admin.patch(`/api/admin/leaves/${leaveId}`, {
      status: "Approved",
      adminNote: "Get well soon",
    });
    check("admin approves employee leave -> 200", approved.status === 200);

    const after = await emp.get("/api/employee/leaves");
    const match = after.data?.requests?.find((r) => r.id === leaveId);
    check(
      "employee sees Approved status and admin note",
      match?.status === "Approved" && match?.adminNote === "Get well soon"
    );
  }

  section("Employee change password");
  {
    const wrongCur = await emp.post("/api/employee/change-password", {
      currentPassword: "WrongCurrent@1",
      newPassword: "NewValid@123",
      confirmPassword: "NewValid@123",
    });
    check("wrong current password -> 401", wrongCur.status === 401);

    const weakNew = await emp.post("/api/employee/change-password", {
      currentPassword: TEST_EMP.password,
      newPassword: "weak",
      confirmPassword: "weak",
    });
    check("weak new password -> 400", weakNew.status === 400);

    const mismatch = await emp.post("/api/employee/change-password", {
      currentPassword: TEST_EMP.password,
      newPassword: "NewValid@123",
      confirmPassword: "OtherValid@123",
    });
    check("mismatched confirmation -> 400", mismatch.status === 400);

    const samePw = await emp.post("/api/employee/change-password", {
      currentPassword: TEST_EMP.password,
      newPassword: TEST_EMP.password,
      confirmPassword: TEST_EMP.password,
    });
    check("reusing current password -> 400", samePw.status === 400);

    const changed = await emp.post("/api/employee/change-password", {
      currentPassword: TEST_EMP.password,
      newPassword: "Updated@54321",
      confirmPassword: "Updated@54321",
    });
    check("change password succeeds -> 200", changed.status === 200);

    const oldLogin = await new Client().post("/api/auth/employee/login", {
      identifier: TEST_EMP.employeeId,
      password: TEST_EMP.password,
    });
    check("old password rejected after change -> 401", oldLogin.status === 401);

    const newLogin = await new Client().post("/api/auth/employee/login", {
      identifier: TEST_EMP.employeeId,
      password: "Updated@54321",
    });
    check("new password logs employee in -> 200", newLogin.status === 200);
  }
}
