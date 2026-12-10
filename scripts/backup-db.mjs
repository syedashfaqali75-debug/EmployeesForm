// Creates a full JSON snapshot of all Prisma/MongoDB collections in ./backups/
// (gitignored). Never logs sensitive fields such as passwordHash or tokens.
import fs from "node:fs";
import path from "node:path";
import prismaPkg from "@prisma/client";

for (const file of [".env", ".env.local"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // optional env file
  }
}

const { PrismaClient } = prismaPkg;
const prisma = new PrismaClient();

async function runBackup() {
  const backupDir = path.join(process.cwd(), "backups");
  fs.mkdirSync(backupDir, { recursive: true });

  const [
    users,
    employees,
    departments,
    leaveRequests,
    attendanceRecords,
    expenseClaims,
    performanceGoals,
    learningCourses,
    recognitions,
    engagementSurveys,
    helpdeskTickets,
    passwordResetTokens,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.employee.findMany(),
    prisma.department.findMany(),
    prisma.leaveRequest.findMany(),
    prisma.attendanceRecord.findMany(),
    prisma.expenseClaim.findMany(),
    prisma.performanceGoal.findMany(),
    prisma.learningCourse.findMany(),
    prisma.recognition.findMany(),
    prisma.engagementSurvey.findMany(),
    prisma.helpdeskTicket.findMany(),
    prisma.passwordResetToken.findMany(),
  ]);

  const snapshot = {
    createdAt: new Date().toISOString(),
    counts: {
      users: users.length,
      employees: employees.length,
      departments: departments.length,
      leaveRequests: leaveRequests.length,
      attendanceRecords: attendanceRecords.length,
      expenseClaims: expenseClaims.length,
      performanceGoals: performanceGoals.length,
      learningCourses: learningCourses.length,
      recognitions: recognitions.length,
      engagementSurveys: engagementSurveys.length,
      helpdeskTickets: helpdeskTickets.length,
      passwordResetTokens: passwordResetTokens.length,
    },
    collections: {
      users,
      employees,
      departments,
      leaveRequests,
      attendanceRecords,
      expenseClaims,
      performanceGoals,
      learningCourses,
      recognitions,
      engagementSurveys,
      helpdeskTickets,
      passwordResetTokens,
    },
  };

  const stamp = snapshot.createdAt.replace(/[:.]/g, "-");
  const filePath = path.join(backupDir, `db-backup-${stamp}.json`);
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), { encoding: "utf8", mode: 0o600 });

  console.log(`Backup written to backups/${path.basename(filePath)}`);
  console.log("Collection counts:", JSON.stringify(snapshot.counts));
}

runBackup()
  .catch((err) => {
    console.error("Database backup failed:", err instanceof Error ? err.message : "Unknown error");
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
