import {
  Client,
  prisma,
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

  section("Role separation & unauthorized access across all 9 Employee Portal modules");
  {
    const empEndpoints = [
      ["GET", "/api/employee/leaves"],
      ["POST", "/api/employee/leaves"],
      ["GET", "/api/employee/attendance"],
      ["POST", "/api/employee/attendance"],
      ["GET", "/api/employee/payroll"],
      ["PATCH", "/api/employee/payroll"],
      ["GET", "/api/employee/travel-expense"],
      ["POST", "/api/employee/travel-expense"],
      ["GET", "/api/employee/performance"],
      ["PATCH", "/api/employee/performance"],
      ["GET", "/api/employee/learning"],
      ["PATCH", "/api/employee/learning"],
      ["GET", "/api/employee/engagement"],
      ["POST", "/api/employee/engagement"],
      ["GET", "/api/employee/directory"],
      ["GET", "/api/employee/service-desk"],
      ["POST", "/api/employee/service-desk"],
    ];
    for (const [method, path] of empEndpoints) {
      const noLogin = await anon.request(method, path, method === "GET" ? undefined : {});
      check(`anonymous ${method} ${path} -> 401`, noLogin.status === 401);
      const asAdmin = await admin.request(method, path, method === "GET" ? undefined : {});
      check(`admin ${method} ${path} -> 403`, asAdmin.status === 403);
    }

    for (const adminPage of [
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
      const r = await emp.get(adminPage);
      check(
        `employee blocked from ${adminPage}`,
        [307, 308].includes(r.status) && r.location.includes("/employee")
      );
    }

    for (const empPage of [
      "/employee",
      "/employee/leaves",
      "/employee/attendance",
      "/employee/payroll",
      "/employee/travel-expense",
      "/employee/performance",
      "/employee/learning",
      "/employee/engagement",
      "/employee/directory",
      "/employee/service-desk",
    ]) {
      const r = await emp.get(empPage);
      check(`employee can open ${empPage}`, r.status === 200);
    }

    for (const removedPage of ["/employee/profile", "/employee/password"]) {
      const r = await emp.get(removedPage);
      check(`removed previous page ${removedPage} -> 404`, r.status === 404);
    }
  }

  section("1. Leave Management (Apply Leave, Date Validation, Leave Balance, Leave Status)");
  {
    const tz = "Asia/Kolkata";
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const offsetDate = (deltaDays) => {
      const d = new Date(Date.now() + deltaDays * 86400000);
      const parts = fmt.formatToParts(d);
      const y = parts.find((p) => p.type === "year").value;
      const m = parts.find((p) => p.type === "month").value;
      const day = parts.find((p) => p.type === "day").value;
      return `${y}-${m}-${day}`;
    };

    const yesterday = offsetDate(-1);
    const fourDaysAgo = offsetDate(-4);
    const threeDaysAgo = offsetDate(-3);
    const today = offsetDate(0);
    const tomorrow = offsetDate(1);
    const inFiveDays = offsetDate(5);
    const inSevenDays = offsetDate(7);

    // 1. Yesterday's date -> Reject across all leave types & verify NOT saved in MongoDB
    const beforeCount = await prisma.leaveRequest.count({ where: { email: TEST_EMP.email } });
    for (const leaveType of ["Sick Leave", "Casual Leave", "Earned Leave", "Comp-off", "WFH"]) {
      const pastRes = await emp.post("/api/employee/leaves", {
        leaveType,
        startDate: yesterday,
        endDate: yesterday,
        reason: "Attempting past date leave",
        timeZone: tz,
      });
      check(
        `Yesterday's date rejected for ${leaveType} -> 400`,
        pastRes.status === 400 && /cannot be in the past/i.test(pastRes.data?.error || ""),
        JSON.stringify(pastRes.data)
      );
    }

    // Direct API request with past dates (including DD-MM-YYYY format like 07-12-2026 to 08-12-2026) -> Reject
    const [fY, fM, fD] = fourDaysAgo.split("-");
    const [tY, tM, tD] = threeDaysAgo.split("-");
    const dmyPastRes = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: `${fD}-${fM}-${fY}`,
      endDate: `${tD}-${tM}-${tY}`,
      reason: "Direct API request with past DD-MM-YYYY dates",
      timeZone: tz,
    });
    check(
      "Direct API request with past DD-MM-YYYY dates -> 400 Reject",
      dmyPastRes.status === 400 && /cannot be in the past/i.test(dmyPastRes.data?.error || "")
    );

    const legacyPastRes = await emp.post("/api/leave", {
      leaveType: "Earned Leave",
      startDate: yesterday,
      endDate: yesterday,
      reason: "Direct legacy API past date attempt",
      timeZone: tz,
    });
    check(
      "Direct API request to /api/leave with past dates -> 400 Reject",
      legacyPastRes.status === 400 && /cannot be in the past/i.test(legacyPastRes.data?.error || "")
    );

    // 2. Past start date + future end date -> Reject
    const pastStartFutureEnd = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: yesterday,
      endDate: tomorrow,
      reason: "Past start with future end",
      timeZone: tz,
    });
    check(
      "Past start date + future end date -> 400 Reject",
      pastStartFutureEnd.status === 400 &&
        /cannot be in the past/i.test(pastStartFutureEnd.data?.error || "")
    );

    // 3. Future start date + earlier end date -> Reject
    const futureStartEarlierEnd = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: inSevenDays,
      endDate: inFiveDays,
      reason: "End date earlier than start date",
      timeZone: tz,
    });
    check(
      "Future start date + earlier end date -> 400 Reject",
      futureStartEarlierEnd.status === 400 &&
        /earlier than start date/i.test(futureStartEarlierEnd.data?.error || "")
    );

    // Verify 0 invalid records were saved to MongoDB
    const afterInvalidCount = await prisma.leaveRequest.count({ where: { email: TEST_EMP.email } });
    check(
      "Zero invalid/past leave records saved in MongoDB",
      afterInvalidCount === beforeCount
    );

    // Short reason check on valid future dates
    const badReason = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: tomorrow,
      endDate: tomorrow,
      reason: "hi",
      timeZone: tz,
    });
    check("short leave reason -> 400", badReason.status === 400);

    // 4. Today's date -> Accept
    const todayRes = await emp.post("/api/employee/leaves", {
      leaveType: "Sick Leave",
      startDate: today,
      endDate: today,
      reason: "Same-day medical appointment",
      timeZone: tz,
    });
    check(
      "Today's date -> 201 Accept (1 day, Pending)",
      todayRes.status === 201 &&
        todayRes.data?.leave?.days === 1 &&
        todayRes.data?.leave?.startDate === today &&
        todayRes.data?.leave?.status === "Pending",
      JSON.stringify(todayRes.data)
    );

    // 5. Tomorrow's date -> Accept
    const tomorrowRes = await emp.post("/api/employee/leaves", {
      leaveType: "Casual Leave",
      startDate: tomorrow,
      endDate: tomorrow,
      reason: "Personal work scheduled tomorrow",
      timeZone: tz,
    });
    check(
      "Tomorrow's date -> 201 Accept (1 day, Pending)",
      tomorrowRes.status === 201 &&
        tomorrowRes.data?.leave?.days === 1 &&
        tomorrowRes.data?.leave?.startDate === tomorrow
    );

    // 6. Valid future date range -> Accept (3 days: inFiveDays .. inSevenDays)
    const futureRangeRes = await emp.post("/api/employee/leaves", {
      leaveType: "Earned Leave",
      startDate: inFiveDays,
      endDate: inSevenDays,
      reason: "Planned family trip next week",
      timeZone: tz,
    });
    check(
      "Valid future date range -> 201 Accept (3 days, Pending)",
      futureRangeRes.status === 201 &&
        futureRangeRes.data?.leave?.days === 3 &&
        futureRangeRes.data?.leave?.status === "Pending"
    );

    // Verify Admin approval & rejection continue working without regression
    const leaveId = futureRangeRes.data?.leave?.id;
    const approved = await admin.patch(`/api/admin/leaves/${leaveId}`, {
      status: "Approved",
      adminNote: "Approved — enjoy your trip",
    });
    check("admin approves employee leave -> 200", approved.status === 200);

    const rejectId = tomorrowRes.data?.leave?.id;
    const rejected = await admin.patch(`/api/admin/leaves/${rejectId}`, {
      status: "Rejected",
      adminNote: "Release freeze tomorrow",
    });
    check("admin rejects employee leave -> 200", rejected.status === 200);

    const after = await emp.get("/api/employee/leaves");
    const approvedMatch = after.data?.requests?.find((r) => r.id === leaveId);
    const rejectedMatch = after.data?.requests?.find((r) => r.id === rejectId);
    check(
      "employee sees Leave Balance, Approved status, and Rejected status",
      Array.isArray(after.data?.balances) &&
        after.data.balances.length > 0 &&
        approvedMatch?.status === "Approved" &&
        approvedMatch?.adminNote === "Approved — enjoy your trip" &&
        rejectedMatch?.status === "Rejected"
    );

    // Comp-off leave request submits cleanly for HR approval even across multiple days
    const compOffRes = await emp.post("/api/employee/leaves", {
      leaveType: "Comp-off",
      startDate: inFiveDays,
      endDate: inSevenDays,
      reason: "Comp-off leave after weekend deployment",
      timeZone: tz,
    });
    check(
      "Comp-off leave request submits cleanly for HR approval -> 201",
      compOffRes.status === 201 && compOffRes.data?.leave?.status === "Pending"
    );
  }

  section("2. Attendance Management (Check-In, Check-Out, View Attendance)");
  {
    const badAction = await emp.post("/api/employee/attendance", { action: "fly" });
    check("invalid attendance action -> 400", badAction.status === 400);

    const outFirst = await emp.post("/api/employee/attendance", { action: "punch_out" });
    check("check-out before check-in -> 400", outFirst.status === 400);

    const inRes = await emp.post("/api/employee/attendance", { action: "punch_in" });
    check("check-in -> 201", inRes.status === 201);

    const dupIn = await emp.post("/api/employee/attendance", { action: "punch_in" });
    check("second check-in same day -> 409", dupIn.status === 409);

    const outRes = await emp.post("/api/employee/attendance", { action: "punch_out" });
    check("check-out -> 200", outRes.status === 200 && Boolean(outRes.data?.record?.punchOut));

    const dupOut = await emp.post("/api/employee/attendance", { action: "punch_out" });
    check("second check-out same day -> 409", dupOut.status === 409);

    const log = await emp.get("/api/employee/attendance");
    check(
      "view attendance history",
      log.status === 200 && log.data?.records?.length >= 1
    );
  }

  section("3. Payroll Management (Salary Slip, Payslip, Tax Details)");
  {
    const getRes = await emp.get("/api/employee/payroll");
    // In admin.test.mjs (which runs before employee.test.mjs), HR configured TEST_EMP salary
    // to Basic 50,000 + HRA 20,000 + Allowance 10,000 - Deductions 6,000 = 74,000 Net!
    check(
      "view salary slips synced with HR salary configuration -> 200",
      getRes.status === 200 &&
        Array.isArray(getRes.data?.payslips) &&
        getRes.data.payslips[0]?.basic === 50000 &&
        getRes.data.payslips[0]?.netPay === 74000 &&
        Boolean(getRes.data?.taxSummary)
    );

    const badTax = await emp.patch("/api/employee/payroll", {
      taxRegime: "Old",
      taxDeclarations: { section80C: "-500", section80D: "20000", hraRent: "15000" },
    });
    check("negative tax declaration rejected -> 400", badTax.status === 400);

    const saveRes = await emp.patch("/api/employee/payroll", {
      taxRegime: "Old",
      taxDeclarations: { section80C: "140000", section80D: "20000", hraRent: "15000" },
    });
    check("update tax regime and declarations -> 200", saveRes.status === 200);
  }

  section("4. Travel & Expense (Submit Travel Request, Upload Bills)");
  {
    const badRes = await emp.post("/api/employee/travel-expense", {
      claimType: "Travel Request",
      category: "Travel",
      title: "ab",
      amount: 1200,
      date: "2026-06-01",
    });
    check("short travel purpose rejected -> 400", badRes.status === 400);

    const badCalendarDate = await emp.post("/api/employee/travel-expense", {
      claimType: "Travel Request",
      category: "Travel",
      title: "Invalid calendar date check",
      amount: 1200,
      date: "2026-02-31",
    });
    check("impossible calendar date (2026-02-31) rejected -> 400", badCalendarDate.status === 400);

    const okRes = await emp.post("/api/employee/travel-expense", {
      claimType: "Travel Request",
      category: "Travel",
      title: "TEST Client onsite visit flight",
      amount: 4500,
      date: "2026-06-01",
      receiptName: "flight-bill.pdf",
    });
    check(
      "submit travel request with uploaded bill -> 201",
      okRes.status === 201 && okRes.data?.claim?.receiptName === "flight-bill.pdf"
    );

    const listRes = await emp.get("/api/employee/travel-expense");
    check(
      "list submitted travel requests and bills -> 200",
      listRes.status === 200 && listRes.data?.claims?.length >= 1
    );
  }

  section("5. Performance Management (View Goals, Self-Appraisal)");
  {
    const goalsRes = await emp.get("/api/employee/performance");
    const firstGoal = goalsRes.data?.goals?.[0];
    check(
      "view assigned goals -> 200",
      goalsRes.status === 200 && Boolean(firstGoal?.id)
    );

    const appraisalRes = await emp.patch("/api/employee/performance", {
      goalId: firstGoal.id,
      rating: "5",
      progress: 90,
      selfAppraisal: "Delivered all sprint deliverables ahead of schedule.",
    });
    check(
      "submit self-appraisal on goal -> 200",
      appraisalRes.status === 200 && appraisalRes.data?.goal?.progress === 90
    );

    // Ownership guard: employee cannot submit self-appraisal on another employee's goal
    const otherGoal = await prisma.performanceGoal.create({
      data: {
        email: "test.other.owner@example.com",
        title: "TEST KPI Other Employee Private Goal",
        type: "KPI",
        quarter: "Q4 2026",
        progress: 10,
        status: "Assigned",
      },
    });
    const hijackAttempt = await emp.patch("/api/employee/performance", {
      goalId: otherGoal.id,
      rating: "5",
      progress: 100,
      selfAppraisal: "Trying to modify another employee goal",
    });
    check(
      "employee blocked from modifying another employee's goal -> 403",
      hijackAttempt.status === 403
    );
    await prisma.performanceGoal.delete({ where: { id: otherGoal.id } });
  }

  section("6. Learning & Development (Enroll Courses, Track Progress)");
  {
    const testCourse = await prisma.learningCourse.upsert({
      where: { title: "TEST Course Modern Full-Stack" },
      update: { progress: 0, status: "Not Started" },
      create: {
        title: "TEST Course Modern Full-Stack",
        category: "Technical",
        duration: "4h",
        isMandatory: false,
        progress: 0,
        status: "Not Started",
      },
    });

    const listRes = await emp.get("/api/employee/learning");
    check(
      "load learning courses -> 200",
      listRes.status === 200 && Array.isArray(listRes.data?.courses)
    );

    const enrollRes = await emp.patch("/api/employee/learning", {
      courseId: testCourse.id,
      action: "enroll",
    });
    check(
      "enroll in course -> 200",
      enrollRes.status === 200 && enrollRes.data?.course?.progress >= 10
    );

    const trackRes = await emp.patch("/api/employee/learning", {
      courseId: testCourse.id,
      progress: 100,
    });
    check(
      "track course progress to completion -> 200",
      trackRes.status === 200 && trackRes.data?.course?.status === "Completed"
    );

    // Ensure global LearningCourse row was NOT overwritten for other employees
    const globalRow = await prisma.learningCourse.findUnique({ where: { id: testCourse.id } });
    check(
      "course progress is isolated per employee (global catalog stays 0%)",
      globalRow?.progress === 0 && globalRow?.status === "Not Started"
    );
  }

  section("7. Engagement & Recognition (Give Recognition, View Reward)");
  {
    const selfGive = await emp.post("/api/employee/engagement", {
      toName: TEST_EMP.name,
      badge: "Star Performer",
      points: 100,
      message: "Trying to reward myself!",
    });
    check("self-recognition blocked -> 400", selfGive.status === 400);

    const giveRes = await emp.post("/api/employee/engagement", {
      toName: "Colleague Star",
      badge: "Star Performer",
      points: 75,
      message: "Great collaboration on the sprint release!",
    });
    check("give recognition & reward points -> 201", giveRes.status === 201);

    const wallRes = await emp.get("/api/employee/engagement");
    check(
      "view rewards and recognition wall -> 200",
      wallRes.status === 200 &&
        Array.isArray(wallRes.data?.recognitions) &&
        wallRes.data?.myRewards?.givenCount >= 1
    );
  }

  section("8. Employee Directory (View Employees, Contact Details)");
  {
    const dirRes = await emp.get("/api/employee/directory");
    const foundSelf = dirRes.data?.employees?.find((e) => e.employeeId === TEST_EMP.employeeId);
    check(
      "view employees and contact details -> 200",
      dirRes.status === 200 && Boolean(foundSelf?.email) && Boolean(foundSelf?.phone)
    );
  }

  section("9. Service Desk (Raise Tickets, Track Complaints)");
  {
    const badTicket = await emp.post("/api/employee/service-desk", {
      department: "IT",
      priority: "High",
      subject: "hi",
      description: "short",
    });
    check("invalid short ticket rejected -> 400", badTicket.status === 400);

    const createTicket = await emp.post("/api/employee/service-desk", {
      department: "IT",
      priority: "High",
      subject: "TEST VPN access issue",
      description: "Unable to connect to office VPN after system update.",
    });
    check(
      "raise ticket -> 201",
      createTicket.status === 201 && createTicket.data?.ticket?.status === "Open"
    );

    await admin.patch("/api/admin/service-desk", {
      ticketId: createTicket.data?.ticket?.id,
      assignedTo: "IT Support Engineer",
    });

    const trackRes = await emp.get("/api/employee/service-desk");
    const assignedMatch = trackRes.data?.tickets?.find(
      (t) => t.id === createTicket.data?.ticket?.id
    );
    check(
      "track raised complaints & see HR-assigned handler -> 200",
      trackRes.status === 200 &&
        assignedMatch?.status === "Assigned" &&
        assignedMatch?.assignedTo === "IT Support Engineer"
    );
  }
}
