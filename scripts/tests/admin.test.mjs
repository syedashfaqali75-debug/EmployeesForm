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
  managerId: TEST_EMP.employeeId,
  password: "Crud@12345",
};

export async function run() {
  await ensureTestEmployee();
  const admin = await loginAdmin();
  const employee = await loginEmployee();
  const anon = new Client();

  section("Role separation & unauthorized access across all 9 Admin / HR Portal modules");
  {
    const endpoints = [
      ["GET", "/api/admin/leaves"],
      ["PUT", "/api/admin/leaves"],
      ["GET", "/api/admin/attendance"],
      ["POST", "/api/admin/attendance"],
      ["PUT", "/api/admin/attendance"],
      ["GET", "/api/admin/payroll"],
      ["PUT", "/api/admin/payroll"],
      ["POST", "/api/admin/payroll"],
      ["GET", "/api/admin/travel-expense"],
      ["PATCH", "/api/admin/travel-expense"],
      ["GET", "/api/admin/performance"],
      ["POST", "/api/admin/performance"],
      ["PATCH", "/api/admin/performance"],
      ["GET", "/api/admin/learning"],
      ["POST", "/api/admin/learning"],
      ["PUT", "/api/admin/learning"],
      ["GET", "/api/admin/engagement"],
      ["POST", "/api/admin/engagement"],
      ["GET", "/api/admin/employees"],
      ["POST", "/api/admin/employees"],
      ["GET", "/api/admin/service-desk"],
      ["PATCH", "/api/admin/service-desk"],
      ["GET", "/api/admin/notifications"],
      ["PATCH", "/api/admin/notifications"],
      ["GET", "/api/admin/search"],
      ["GET", "/api/admin/employees/000000000000000000000000"],
      ["DELETE", "/api/admin/employees/000000000000000000000000"],
    ];
    for (const [method, path] of endpoints) {
      const body = ["GET", "DELETE"].includes(method) ? undefined : {};
      const noLogin = await anon.request(method, path, body);
      check(`anonymous ${method} ${path} -> 401`, noLogin.status === 401, `got ${noLogin.status}`);
      const asEmployee = await employee.request(method, path, body);
      check(`employee ${method} ${path} -> 403`, asEmployee.status === 403, `got ${asEmployee.status}`);
    }

    const forged = new Client();
    forged.jar.set("hr_auth_token", "aaa.bbb.ccc");
    const f = await forged.get("/api/admin/leaves");
    check("forged/invalid token -> 401", f.status === 401);

    for (const hrPage of [
      "/admin",
      "/admin/leaves",
      "/admin/attendance",
      "/admin/payroll",
      "/admin/travel-expense",
      "/admin/performance",
      "/admin/learning",
      "/admin/engagement",
      "/admin/directory",
      "/admin/service-desk",
    ]) {
      const r = await admin.get(hrPage);
      check(`admin/HR can open ${hrPage}`, r.status === 200);
    }

    for (const removedPage of [
      "/admin/employees",
      "/admin/departments",
      "/admin/reports",
      "/admin/password",
    ]) {
      const r = await admin.get(removedPage);
      check(`removed previous HR page ${removedPage} -> 404`, r.status === 404);
    }
  }

  section("1. Leave Management (Approve/Reject Leaves, Configure Policies)");
  {
    const leave = await prisma.leaveRequest.create({
      data: {
        email: TEST_EMP.email,
        leaveType: "Casual Leave",
        startDate: "2026-02-02",
        endDate: "2026-02-03",
        days: 2,
        reason: "Test leave request",
        status: "Pending",
      },
    });
    const list = await admin.get("/api/admin/leaves?status=Pending");
    check(
      "HR sees pending leave + current policies",
      list.status === 200 &&
        list.data?.leaves?.some((l) => l.id === leave.id && l.employeeName === TEST_EMP.name) &&
        typeof list.data?.policies?.["Casual Leave"] === "number"
    );

    const approve = await admin.patch(`/api/admin/leaves/${leave.id}`, {
      status: "Approved",
      adminNote: "Approved by HR",
    });
    check(
      "approve leave -> 200",
      approve.status === 200 && approve.data?.leave?.status === "Approved"
    );

    const savePolicy = await admin.put("/api/admin/leaves", {
      policies: {
        "Casual Leave": 12,
        "Sick Leave": 10,
        "Earned Leave": 15,
        "Comp-off": 10,
        WFH: 12,
      },
    });
    check(
      "configure leave policies -> 200",
      savePolicy.status === 200 && savePolicy.data?.policies?.["Comp-off"] === 10
    );

    const badPolicy = await admin.put("/api/admin/leaves", {
      policies: { "Casual Leave": -5 },
    });
    check("invalid negative leave policy -> 400", badPolicy.status === 400);
  }

  section("2. Attendance Management (Monitor Attendance, Manage Shifts)");
  {
    const created = await admin.post("/api/admin/attendance", {
      employeeId: TEST_EMP.employeeId,
      date: "2026-01-15",
      status: "Present",
      punchIn: "09:30",
    });
    check("HR records attendance -> 201", created.status === 201);
    const recId = created.data?.record?.id;

    const addShift = await admin.put("/api/admin/attendance", {
      action: "add_shift",
      name: "Flex Shift",
      startTime: "10:00",
      endTime: "19:00",
    });
    check("create shift schedule -> 200", addShift.status === 200);

    const assignShift = await admin.put("/api/admin/attendance", {
      action: "assign_shift",
      employeeId: TEST_EMP.employeeId,
      shiftLabel: "Flex Shift (10:00 - 19:00)",
    });
    check("assign shift to employee -> 200", assignShift.status === 200);

    const list = await admin.get("/api/admin/attendance?date=2026-01-15");
    check(
      "monitor attendance includes assigned shift",
      list.data?.records?.some(
        (r) => r.id === recId && r.shift === "Flex Shift (10:00 - 19:00)"
      )
    );

    const del = await admin.del(`/api/admin/attendance/${recId}`);
    check("delete attendance -> 200", del.status === 200);
  }

  section("3. Payroll Management (Process Payroll, Salary Configuration)");
  {
    const load = await admin.get("/api/admin/payroll");
    const targetEmp = load.data?.employees?.find((e) => e.employeeId === TEST_EMP.employeeId);
    check(
      "load workforce salary configurations -> 200",
      load.status === 200 && Boolean(targetEmp?.id)
    );

    const cfg = await admin.put("/api/admin/payroll", {
      employeeDbId: targetEmp.id,
      basic: 50000,
      hra: 20000,
      allowance: 10000,
      deductions: 6000,
    });
    check("save employee salary configuration -> 200", cfg.status === 200);

    const runRes = await admin.post("/api/admin/payroll", {
      month: "December 2026",
    });
    check(
      "process monthly payroll run -> 201",
      runRes.status === 201 && runRes.data?.run?.status === "Processed"
    );
  }

  section("4. Travel & Expense (Approve Requests, Reimburse Expenses)");
  {
    const claim = await prisma.expenseClaim.create({
      data: {
        email: TEST_EMP.email,
        claimType: "Travel Request",
        category: "Travel",
        title: "TEST Conference travel",
        amount: 3800,
        date: "2026-04-10",
        status: "Submitted",
      },
    });

    const list = await admin.get("/api/admin/travel-expense");
    check(
      "HR loads travel & expense requests",
      list.status === 200 && list.data?.claims?.some((c) => c.id === claim.id)
    );

    const approve = await admin.patch("/api/admin/travel-expense", {
      claimId: claim.id,
      status: "Approved",
    });
    check("approve travel request -> 200", approve.status === 200);

    const reimburse = await admin.patch("/api/admin/travel-expense", {
      claimId: claim.id,
      status: "Reimbursed",
    });
    check(
      "reimburse expense -> 200",
      reimburse.status === 200 && reimburse.data?.claim?.status === "Reimbursed"
    );
  }

  section("5. Performance Management (Set KPIs, Review Appraisals)");
  {
    const setKpi = await admin.post("/api/admin/performance", {
      email: TEST_EMP.email,
      title: "TEST KPI Complete Q4 Security Audit",
      type: "KPI",
      quarter: "Q4 2026",
    });
    const goalId = setKpi.data?.goal?.id;
    check("HR sets KPI -> 201", setKpi.status === 201 && Boolean(goalId));

    const review = await admin.patch("/api/admin/performance", {
      goalId,
      rating: "5",
      reviewNote: "Excellent audit execution and documentation.",
    });
    check(
      "HR reviews appraisal -> 200",
      review.status === 200 && review.data?.goal?.status === "Reviewed"
    );
  }

  section("6. Learning & Development (Create Courses, Assign Training)");
  {
    const createCourse = await admin.post("/api/admin/learning", {
      title: "TEST Course HR Compliance 2026",
      category: "Compliance",
      duration: "2h 00m",
      isMandatory: true,
    });
    const courseId = createCourse.data?.course?.id;
    check("HR creates training course -> 201", createCourse.status === 201 && Boolean(courseId));

    const assign = await admin.put("/api/admin/learning", {
      courseId,
      assignee: `${TEST_EMP.name} (${TEST_EMP.employeeId})`,
      dueDate: "2026-12-31",
    });
    check("HR assigns training to employee -> 200", assign.status === 200);

    const del = await admin.del(`/api/admin/learning?id=${courseId}`);
    check("HR deletes test course -> 200", del.status === 200);
  }

  section("7. Engagement & Recognition (Create Rewards, Manage Recognition)");
  {
    const createReward = await admin.post("/api/admin/engagement", {
      toName: `TEST ${TEST_EMP.name}`,
      badge: "Employee of the Month",
      points: 250,
      message: "Outstanding ownership across the product release!",
    });
    const recId = createReward.data?.recognition?.id;
    check("HR creates official reward -> 201", createReward.status === 201 && Boolean(recId));

    const removeReward = await admin.del(`/api/admin/engagement?id=${recId}`);
    check("HR manages/removes recognition -> 200", removeReward.status === 200);
  }

  section("8. Employee Directory & Org Chart (Add / Edit / Delete Employees, Org Chart)");
  {
    const deptRes = await admin.post("/api/admin/departments", { name: NEW_EMP.department });
    const deptEmpId = deptRes.data?.department?.id;

    const created = await admin.post("/api/admin/employees", NEW_EMP);
    check(
      "HR adds employee with reporting manager (Org Chart) -> 201",
      created.status === 201 && created.data?.employee?.managerId === TEST_EMP.employeeId
    );
    const empDbId = created.data?.employee?.id;

    const nextIdPreview = await admin.get("/api/employees/next-id");
    check(
      "GET /api/employees/next-id returns sequential EMP-XXXX",
      nextIdPreview.status === 200 && /^EMP-\d{4,}$/.test(nextIdPreview.data?.employeeId || "")
    );

    const autoCreated = await admin.post("/api/admin/employees", {
      ...NEW_EMP,
      employeeId: "",
      email: "test.autoid9100@example.com",
    });
    check(
      "create employee without employeeId auto-generates EMP-XXXX -> 201",
      autoCreated.status === 201 && /^EMP-\d{4,}$/.test(autoCreated.data?.employee?.employeeId || "")
    );
    if (autoCreated.data?.employee?.id) {
      await admin.del(`/api/admin/employees/${autoCreated.data.employee.id}`);
    }

    const edit = await admin.put(`/api/admin/employees/${empDbId}`, {
      name: "Crud Tester Two",
      phone: "9000000001",
      managerId: "",
    });
    check(
      "HR edits employee & updates Org Chart manager -> 200",
      edit.status === 200 && edit.data?.employee?.name === "Crud Tester Two"
    );

    // Test circular Org Chart guard: set Crud Tester -> reports to TEST_EMP, then try TEST_EMP -> reports to Crud Tester
    const testEmpRow = await prisma.employee.findUnique({
      where: { employeeId: TEST_EMP.employeeId },
    });
    await admin.put(`/api/admin/employees/${empDbId}`, { managerId: TEST_EMP.employeeId });
    const circularRes = await admin.put(`/api/admin/employees/${testEmpRow.id}`, {
      managerId: NEW_EMP.employeeId,
    });
    check(
      "Circular Org Chart reporting loop rejected -> 400",
      circularRes.status === 400
    );

    const del = await admin.del(`/api/admin/employees/${empDbId}`);
    check("HR deletes employee -> 200", del.status === 200);

    const adminAsTarget = await prisma.employee.create({
      data: {
        employeeId: "TEST-9190",
        name: "Admin Clash",
        email: ADMIN_EMAIL,
        phone: "9000000000",
        gender: "Male",
        address: "Clash address street 1",
        department: NEW_EMP.department,
        role: "x",
      },
    });
    const delAdminClash = await admin.del(`/api/admin/employees/${adminAsTarget.id}`);
    check("cannot delete an employee row that belongs to an admin login -> 409", delAdminClash.status === 409);
    await prisma.employee.delete({ where: { id: adminAsTarget.id } });
    if (deptEmpId) await admin.del(`/api/admin/departments/${deptEmpId}`);
  }

  section("9. Service Desk (Assign Ticket, Resolve Issues)");
  {
    const ticket = await prisma.helpdeskTicket.create({
      data: {
        email: TEST_EMP.email,
        department: "IT",
        subject: "TEST Monitor display issue",
        description: "External monitor flickering in workstation B2.",
        priority: "Medium",
        status: "Open",
      },
    });

    const assign = await admin.patch("/api/admin/service-desk", {
      ticketId: ticket.id,
      assignedTo: "IT Support Engineer",
    });
    check(
      "HR assigns service desk ticket -> 200",
      assign.status === 200 && assign.data?.ticket?.status === "Assigned"
    );

    const resolve = await admin.patch("/api/admin/service-desk", {
      ticketId: ticket.id,
      status: "Resolved",
    });
    check(
      "HR resolves service desk issue -> 200",
      resolve.status === 200 && resolve.data?.ticket?.status === "Resolved"
    );
  }

  section("10. Top-Right HR Bell Notifications (Employee & Action Alerts)");
  {
    const pendingLeave = await prisma.leaveRequest.create({
      data: {
        email: TEST_EMP.email,
        leaveType: "Casual Leave",
        startDate: "2026-12-20",
        endDate: "2026-12-21",
        days: 2,
        reason: "Notification bell test leave",
        status: "Pending",
      },
    });

    const feed = await admin.get("/api/admin/notifications");
    const leaveNotif = feed.data?.notifications?.find((n) => n.id === `leave:${pendingLeave.id}`);
    const empNotif = feed.data?.notifications?.find((n) => n.category === "Employees");
    check(
      "HR notification bell aggregates employee & pending action alerts -> 200",
      feed.status === 200 &&
        Boolean(leaveNotif) &&
        leaveNotif.href === "/admin/leaves" &&
        Boolean(empNotif) &&
        typeof feed.data?.unreadCount === "number"
    );

    const markOne = await admin.patch("/api/admin/notifications", {
      action: "mark_read",
      id: `leave:${pendingLeave.id}`,
    });
    check("mark single notification as read -> 200", markOne.status === 200);

    const afterOne = await admin.get("/api/admin/notifications");
    const updatedNotif = afterOne.data?.notifications?.find(
      (n) => n.id === `leave:${pendingLeave.id}`
    );
    check("read state persists across HR sessions", updatedNotif?.read === true);

    const allIds = (afterOne.data?.notifications || []).map((n) => n.id);
    const markAll = await admin.patch("/api/admin/notifications", {
      action: "mark_all_read",
      ids: allIds,
    });
    check("mark all notifications read -> 200", markAll.status === 200);
  }

  section("11. HR Portal Global Header Search (Employees, IDs, Leaves, Tickets & Modules)");
  {
    const quickModules = await admin.get("/api/admin/search");
    check(
      "empty search returns HR quick-jump module shortcuts -> 200",
      quickModules.status === 200 &&
        Array.isArray(quickModules.data?.results) &&
        quickModules.data.results.some((r) => r.category === "Module")
    );

    const empSearch = await admin.get(
      `/api/admin/search?q=${encodeURIComponent(TEST_EMP.employeeId)}`
    );
    check(
      "HR header search finds employee by Employee ID -> 200",
      empSearch.status === 200 &&
        empSearch.data?.results?.some(
          (r) => r.category === "Employee" && r.title.includes(TEST_EMP.employeeId)
        )
    );

    const modSearch = await admin.get("/api/admin/search?q=payroll");
    check(
      "HR header search finds Payroll Management module -> 200",
      modSearch.status === 200 &&
        modSearch.data?.results?.some((r) => r.href === "/admin/payroll")
    );
  }
}
