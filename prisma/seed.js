const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding EmployeesForm MongoDB database...");

  // 1. Seed Org Directory Employees
  const orgEmployees = [
    {
      employeeId: "EMP-1001",
      name: "Ananya Iyer",
      email: "ananya.iyer@employeesform.in",
      phone: "9876500001",
      gender: "Female",
      address: "Banjara Hills, Hyderabad, Telangana",
      role: "VP of Engineering",
      department: "Engineering",
      managerId: null,
    },
    {
      employeeId: "EMP-1002",
      name: "Rahul Verma",
      email: "rahul.verma@employeesform.in",
      phone: "9876500002",
      gender: "Male",
      address: "Indiranagar, Bengaluru, Karnataka",
      role: "Engineering Manager",
      department: "Engineering",
      managerId: "EMP-1001",
    },
    {
      employeeId: "EMP-1003",
      name: "Priya Sharma",
      email: "priya.sharma@employeesform.in",
      phone: "9876500003",
      gender: "Female",
      address: "Koramangala, Bengaluru, Karnataka",
      role: "People Operations Lead",
      department: "People & HR",
      managerId: "EMP-1001",
    },
    {
      employeeId: "EMP-1004",
      name: "Vikram Patel",
      email: "vikram.patel@employeesform.in",
      phone: "9876500004",
      gender: "Male",
      address: "Andheri West, Mumbai, Maharashtra",
      role: "Finance & Payroll Lead",
      department: "Finance",
      managerId: "EMP-1001",
    },
  ];

  for (const emp of orgEmployees) {
    await prisma.employee.upsert({
      where: { employeeId: emp.employeeId },
      update: {
        role: emp.role,
        department: emp.department,
        managerId: emp.managerId,
      },
      create: emp,
    });
  }

  // 2. Seed Learning Courses (LMS)
  const courses = [
    {
      title: "Information Security & Data Privacy",
      category: "Compliance",
      duration: "45 mins",
      isMandatory: true,
      progress: 100,
      status: "Completed",
      certificateId: "CERT-SEC-2026-881",
    },
    {
      title: "Workplace Ethics & POSH Compliance",
      category: "Compliance",
      duration: "30 mins",
      isMandatory: true,
      progress: 60,
      status: "In Progress",
      certificateId: null,
    },
    {
      title: "Modern Full-Stack Next.js & Prisma",
      category: "Technical",
      duration: "2 hrs",
      isMandatory: false,
      progress: 35,
      status: "In Progress",
      certificateId: null,
    },
    {
      title: "Effective Goal Setting with OKRs",
      category: "Leadership",
      duration: "1 hr",
      isMandatory: false,
      progress: 0,
      status: "Not Started",
      certificateId: null,
    },
  ];

  for (const course of courses) {
    await prisma.learningCourse.upsert({
      where: { title: course.title },
      update: {},
      create: course,
    });
  }

  // 3. Seed Performance Goals (if empty)
  const goalCount = await prisma.performanceGoal.count();
  if (goalCount === 0) {
    await prisma.performanceGoal.createMany({
      data: [
        {
          email: "global@employeesform.in",
          title: "Deliver EmployeesForm Self-Service Portal v2",
          type: "OKR",
          quarter: "Q4 2026",
          progress: 85,
          status: "On Track",
          feedback: [
            {
              reviewer: "Rahul Verma (Manager)",
              type: "Mid-Year Appraisal",
              note: "Strong execution on Prisma integration and validation UX.",
            },
          ],
        },
        {
          email: "global@employeesform.in",
          title: "Maintain 99.9% API Uptime & Zero Lint Errors",
          type: "KPI",
          quarter: "Q4 2026",
          progress: 95,
          status: "Exceeding",
          feedback: [
            {
              reviewer: "Ananya Iyer (Peer)",
              type: "Continuous Feedback",
              note: "Great attention to detail on error handling and mobile responsiveness.",
            },
          ],
        },
      ],
    });
  }

  // 4. Seed Recognitions (if empty)
  const recCount = await prisma.recognition.count();
  if (recCount === 0) {
    await prisma.recognition.createMany({
      data: [
        {
          fromName: "Ananya Iyer",
          toName: "Rahul Verma",
          badge: "Star Performer",
          points: 100,
          message: "For mentoring the engineering team and shipping Q4 milestones ahead of schedule!",
        },
        {
          fromName: "Priya Sharma",
          toName: "Vikram Patel",
          badge: "Team Player",
          points: 75,
          message: "Thank you for streamlining the monthly payroll & tax declaration workflow.",
        },
      ],
    });
  }

  // 5. Seed Engagement Survey (e-NPS & Poll)
  await prisma.engagementSurvey.upsert({
    where: { question: "How satisfied are you with our hybrid work & self-service tools?" },
    update: {},
    create: {
      question: "How satisfied are you with our hybrid work & self-service tools?",
      options: ["Very Satisfied", "Satisfied", "Neutral", "Needs Improvement"],
      votes: { "Very Satisfied": 14, Satisfied: 8, Neutral: 2, "Needs Improvement": 1 },
      npsScores: [9, 10, 8, 9, 10],
    },
  });

  // 6. Seed Helpdesk Tickets (if empty)
  const ticketCount = await prisma.helpdeskTicket.count();
  if (ticketCount === 0) {
    await prisma.helpdeskTicket.createMany({
      data: [
        {
          email: "global@employeesform.in",
          department: "IT",
          subject: "VPN Access Setup for Remote Work",
          description: "Need WireGuard VPN credentials provisioned for my workstation.",
          priority: "High",
          status: "In Progress",
        },
        {
          email: "global@employeesform.in",
          department: "Finance",
          subject: "Form 16 Part B Download Query",
          description: "Requesting clarification on Q3 TDS deduction breakdown.",
          priority: "Medium",
          status: "Resolved",
        },
      ],
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
