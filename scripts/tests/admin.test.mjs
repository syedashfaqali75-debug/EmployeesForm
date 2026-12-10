import {
  Client,
  prisma,
  check,
  section,
  loginAdmin,
  loginEmployee,
  ensureTestEmployee,
  ADMIN_EMAIL,
  TEST_EMP,
} from "./helpers.mjs";

const NEW_EMP = {
  employeeId: "TEST-9101",
  name: "Crud Tester",
  email: "test.crud9101@example.com",
  phone: "9123456780",
  gender: "Female",
  address: "45 Crud Avenue, Test Town, 560001",
  department: "TEST Dept Emp",
  jobTitle: "QA Engineer",
  password: "Crud@12345",
};

export async function run() {
  await ensureTestEmployee();
  const admin = await loginAdmin();
  const employee = await loginEmployee();
  const anon = new Client();

  section("Unauthorized access to admin APIs");
  {
    const endpoints = [
      ["GET", "/api/admin/stats"],
      ["GET", "/api/admin/employees"],
      ["POST", "/api/admin/employees"],
      ["GET", "/api/admin/departments"],
      ["POST", "/api/admin/departments"],
      ["GET", "/api/admin/leaves"],
      ["GET", "/api/admin/attendance"],
      ["POST", "/api/admin/attendance"],
      ["GET", "/api/admin/reports?type=employees"],
      ["GET", "/api/admin/employees/000000000000000000000000"],
      ["DELETE", "/api/admin/employees/000000000000000000000000"],
    ];
    for (const [method, path] of endpoints) {
      const noLogin = await anon.request(method, path, method === "POST" ? {} : undefined);
      check(`anonymous ${method} ${path} -> 401`, noLogin.status === 401, `got ${noLogin.status}`);
      const asEmployee = await employee.request(method, path, method === "POST" ? {} : undefined);
      check(`employee ${method} ${path} -> 403`, asEmployee.status === 403, `got ${asEmployee.status}`);
    }
    const forged = new Client();
    forged.jar.set("hr_auth_token", "aaa.bbb.ccc");
    const f = await forged.get("/api/admin/stats");
    check("forged/invalid token -> 401", f.status === 401);
  }

  section("Dashboard statistics");
  {
    const r = await admin.get("/api/admin/stats");
    check("admin can load stats", r.status === 200 && typeof r.data?.totalEmployees === "number");
    check("stats include department breakdown", Array.isArray(r.data?.departmentStats));
  }

  section("Departments CRUD");
  let deptId = "";
  {
    const created = await admin.post("/api/admin/departments", { name: "TEST Dept A", description: "temp" });
    check("create department -> 201", created.status === 201);
    deptId = created.data?.department?.id;

    const dup = await admin.post("/api/admin/departments", { name: "TEST Dept A" });
    check("duplicate department -> 409", dup.status === 409);

    const empty = await admin.post("/api/admin/departments", { name: "" });
    check("empty department name -> 400", empty.status === 400);

    const renamed = await admin.put(`/api/admin/departments/${deptId}`, { name: "TEST Dept B" });
    check("rename department -> 200", renamed.status === 200 && renamed.data?.department?.name === "TEST Dept B");

    const list = await admin.get("/api/admin/departments");
    check("department list contains renamed department", list.data?.departments?.some((d) => d.name === "TEST Dept B"));

    const badId = await admin.del("/api/admin/departments/not-an-id");
    check("delete with invalid id -> 404", badId.status === 404);

    const del = await admin.del(`/api/admin/departments/${deptId}`);
    check("delete department -> 200", del.status === 200);
    const again = await admin.del(`/api/admin/departments/${deptId}`);
    check("delete same department again -> 404", again.status === 404);
  }

  section("Employees CRUD + validation");
  let empDbId = "";
  {
    const deptRes = await admin.post("/api/admin/departments", { name: NEW_EMP.department });
    check("setup department for employee tests", deptRes.status === 201);
    const deptEmpId = deptRes.data?.department?.id;

    const created = await admin.post("/api/admin/employees", NEW_EMP);
    check("create employee -> 201", created.status === 201, JSON.stringify(created.data));
    empDbId = created.data?.employee?.id;

    const dupId = await admin.post("/api/admin/employees", { ...NEW_EMP, email: "test.other9101@example.com" });
    check("duplicate Employee ID -> 409", dupId.status === 409);
    const dupEmail = await admin.post("/api/admin/employees", { ...NEW_EMP, employeeId: "TEST-9102" });
    check("duplicate email -> 409", dupEmail.status === 409);

    const invalids = [
      ["bad email", { email: "nope" }],
      ["phone with 9 digits", { phone: "996419825" }],
      ["weak password", { password: "abc" }],
      ["bad gender", { gender: "Robot" }],
      ["short address", { address: "short" }],
      ["bad Employee ID", { employeeId: "a b" }],
      ["unknown department", { department: "TEST Nope Dept" }],
      ["empty name", { name: "" }],
    ];
    for (const [label, patch] of invalids) {
      const r = await admin.post("/api/admin/employees", { ...NEW_EMP, employeeId: "TEST-9103", email: "test.v9103@example.com", ...patch });
      check(`validation: ${label} -> 400`, r.status === 400, `got ${r.status}`);
    }

    const list = await admin.get(`/api/admin/employees?q=${NEW_EMP.employeeId}`);
    check("search by Employee ID finds the employee", list.data?.employees?.some((e) => e.employeeId === NEW_EMP.employeeId));
    const byName = await admin.get("/api/admin/employees?q=crud%20tester");
    check("search is case-insensitive by name", byName.data?.employees?.some((e) => e.employeeId === NEW_EMP.employeeId));
    const byDept = await admin.get(`/api/admin/employees?department=${encodeURIComponent(NEW_EMP.department)}`);
    check("filter by department works", byDept.data?.employees?.length === 1);
    const byGender = await admin.get(`/api/admin/employees?department=${encodeURIComponent(NEW_EMP.department)}&gender=Male`);
    check("filter by gender excludes non-matching", byGender.data?.employees?.length === 0);

    const detail = await admin.get(`/api/admin/employees/${empDbId}`);
    check("admin can view full employee details", detail.status === 200 && detail.data?.employee?.email === NEW_EMP.email);

    const newLogin = await new Client().post("/api/auth/employee/login", { identifier: NEW_EMP.employeeId, password: NEW_EMP.password });
    check("new employee can log in with the password admin set", newLogin.status === 200);

    const delDept = await admin.del(`/api/admin/departments/${deptEmpId}`);
    check("cannot delete a department that still has employees -> 409", delDept.status === 409);

    const edit = await admin.put(`/api/admin/employees/${empDbId}`, { name: "Crud Tester Two", phone: "9000000001" });
    check("edit employee -> 200", edit.status === 200 && edit.data?.employee?.name === "Crud Tester Two");
    const after = await admin.get(`/api/admin/employees/${empDbId}`);
    check("edit is saved in the database", after.data?.employee?.phone === "9000000001");
    const badEdit = await admin.put(`/api/admin/employees/${empDbId}`, { phone: "123" });
    check("edit with invalid phone -> 400", badEdit.status === 400);

    const reset = await admin.put(`/api/admin/employees/${empDbId}`, { password: "Reset@98765" });
    check("admin can reset employee password", reset.status === 200);
    const oldPw = await new Client().post("/api/auth/employee/login", { identifier: NEW_EMP.employeeId, password: NEW_EMP.password });
    check("old password no longer works -> 401", oldPw.status === 401);
    const newPw = await new Client().post("/api/auth/employee/login", { identifier: NEW_EMP.employeeId, password: "Reset@98765" });
    check("new password works", newPw.status === 200);

    const del = await admin.del(`/api/admin/employees/${empDbId}`);
    check("delete employee -> 200", del.status === 200);
    const gone = await admin.get(`/api/admin/employees/${empDbId}`);
    check("deleted employee -> 404", gone.status === 404);
    const loginGone = await new Client().post("/api/auth/employee/login", { identifier: NEW_EMP.employeeId, password: "Reset@98765" });
    check("deleted employee can no longer log in -> 401", loginGone.status === 401);

    const adminAsTarget = await prisma.employee.create({
      data: { employeeId: "TEST-9190", name: "Admin Clash", email: ADMIN_EMAIL, phone: "9000000000", gender: "Male", address: "Clash address street 1", department: NEW_EMP.department, role: "x" },
    });
    const delAdminClash = await admin.del(`/api/admin/employees/${adminAsTarget.id}`);
    check("cannot delete an employee row that belongs to an admin login -> 409", delAdminClash.status === 409);
    await prisma.employee.delete({ where: { id: adminAsTarget.id } });
    await admin.del(`/api/admin/departments/${deptEmpId}`);
  }

  section("Leave requests (admin review)");
  {
    const leave = await prisma.leaveRequest.create({
      data: { email: TEST_EMP.email, leaveType: "Casual Leave", startDate: "2026-02-02", endDate: "2026-02-03", days: 2, reason: "Test leave request", status: "Pending" },
    });
    const list = await admin.get("/api/admin/leaves?status=Pending");
    check("admin sees pending leave with employee name", list.data?.leaves?.some((l) => l.id === leave.id && l.employeeName === TEST_EMP.name));
    const approve = await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "Approved", adminNote: "Enjoy" });
    check("approve leave -> 200", approve.status === 200 && approve.data?.leave?.status === "Approved");
    const bad = await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "Maybe" });
    check("invalid leave status -> 400", bad.status === 400);
    const approved = await admin.get("/api/admin/leaves?status=Approved");
    check("approved filter includes the leave", approved.data?.leaves?.some((l) => l.id === leave.id));
    const missing = await admin.patch("/api/admin/leaves/000000000000000000000000", { status: "Approved" });
    check("unknown leave id -> 404", missing.status === 404);
  }

  section("Attendance management");
  {
    const created = await admin.post("/api/admin/attendance", { employeeId: TEST_EMP.employeeId, date: "2026-01-15", status: "Present", punchIn: "09:30" });
    check("admin marks attendance -> 201", created.status === 201);
    const recId = created.data?.record?.id;
    const dup = await admin.post("/api/admin/attendance", { employeeId: TEST_EMP.employeeId, date: "2026-01-15", status: "Present" });
    check("duplicate attendance for same day -> 409", dup.status === 409);
    const badDate = await admin.post("/api/admin/attendance", { employeeId: TEST_EMP.employeeId, date: "15-01-2026" });
    check("invalid date -> 400", badDate.status === 400);
    const unknown = await admin.post("/api/admin/attendance", { employeeId: "TEST-0000", date: "2026-01-16" });
    check("unknown employee -> 404", unknown.status === 404);
    const list = await admin.get("/api/admin/attendance?date=2026-01-15");
    check("filter attendance by date", list.data?.records?.some((r) => r.id === recId));
    const patch = await admin.patch(`/api/admin/attendance/${recId}`, { status: "Late" });
    check("edit attendance status -> 200", patch.status === 200 && patch.data?.record?.status === "Late");
    const badStatus = await admin.patch(`/api/admin/attendance/${recId}`, { status: "Sleeping" });
    check("invalid attendance status -> 400", badStatus.status === 400);
    const del = await admin.del(`/api/admin/attendance/${recId}`);
    check("delete attendance -> 200", del.status === 200);
  }

  section("Reports");
  {
    for (const type of ["employees", "departments", "attendance", "leaves"]) {
      const r = await admin.get(`/api/admin/reports?type=${type}`);
      check(`JSON report: ${type}`, r.status === 200 && Array.isArray(r.data?.rows) && Array.isArray(r.data?.columns));
    }
    const csv = await admin.get("/api/admin/reports?type=employees&format=csv");
    check("CSV report downloads as text/csv", csv.status === 200 && csv.contentType.includes("text/csv") && csv.text.startsWith("Employee ID,Name"));
    const unknown = await admin.get("/api/admin/reports?type=secrets");
    check("unknown report type -> 400", unknown.status === 400);
  }
}
