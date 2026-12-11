// Shared helpers for the API tests.
// These tests talk to the REAL running app over HTTP and the REAL database,
// exactly like a browser would. All test data uses the "TEST-" prefix and is
// deleted at the end, so your real data is never touched.
import crypto from "crypto";
import prismaPkg from "@prisma/client";

const { PrismaClient } = prismaPkg;

export const BASE = process.env.TEST_BASE_URL || "http://localhost:3100";
export const prisma = new PrismaClient();

// Always use an isolated ephemeral test admin so automated tests never touch
// or break when the real administrator changes their password via Forgot Password.
export const ADMIN_EMAIL = "test.ephemeral.admin@example.com";
export const ADMIN_PASSWORD = `TmpAdm1n_${crypto.randomBytes(12).toString("hex")}`;

export const TEST_EMP = {
  employeeId: "TEST-9001",
  email: "test.employee9001@example.com",
  name: "Test Employee",
  password: "Test@12345",
};

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}

// A tiny "browser": remembers cookies between requests.
export class Client {
  constructor() {
    this.jar = new Map();
  }

  cookieHeader() {
    return [...this.jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  async request(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;

    const res = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual",
    });

    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const sc of setCookies) {
      const [pair, ...attrs] = sc.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      const expired = attrs.some((a) => /max-age=0/i.test(a)) || value === "";
      if (expired) this.jar.delete(name);
      else this.jar.set(name, value);
    }

    let data = null;
    let text = "";
    const type = res.headers.get("content-type") || "";
    if (type.includes("application/json")) data = await res.json().catch(() => null);
    else text = await res.text().catch(() => "");

    return { status: res.status, data, text, contentType: type, location: res.headers.get("location") || "" };
  }

  get(path) {
    return this.request("GET", path);
  }
  post(path, body) {
    return this.request("POST", path, body ?? {});
  }
  put(path, body) {
    return this.request("PUT", path, body ?? {});
  }
  patch(path, body) {
    return this.request("PATCH", path, body ?? {});
  }
  del(path) {
    return this.request("DELETE", path);
  }
}

export const stats = { passed: 0, failed: 0, failures: [] };

export function check(name, condition, details = "") {
  if (condition) {
    stats.passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    stats.failed += 1;
    stats.failures.push(name);
    console.log(`  FAIL  ${name}${details ? `  -> ${details}` : ""}`);
  }
}

export function section(title) {
  console.log(`\n== ${title} ==`);
}

export async function loginAdmin() {
  await ensureTestAdmin();
  const client = new Client();
  const res = await client.post("/api/auth/admin/login", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  if (res.status !== 200) throw new Error(`Admin login failed in test setup: ${res.status}`);
  return client;
}

export async function loginEmployee(identifier = TEST_EMP.email, password = TEST_EMP.password) {
  const client = new Client();
  const res = await client.post("/api/auth/employee/login", { identifier, password });
  if (res.status !== 200) throw new Error(`Employee login failed in test setup: ${res.status}`);
  return client;
}

export async function ensureTestAdmin() {
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash: hashPassword(ADMIN_PASSWORD), role: "ADMIN", verified: true },
    create: {
      fullName: "Ephemeral Test Admin",
      email: ADMIN_EMAIL,
      passwordHash: hashPassword(ADMIN_PASSWORD),
      role: "ADMIN",
      verified: true,
    },
  });
}

// Creates (or resets) a known employee login used by the tests.
export async function ensureTestEmployee() {
  await ensureTestAdmin();
  await prisma.employee.upsert({
    where: { employeeId: TEST_EMP.employeeId },
    update: { email: TEST_EMP.email, name: TEST_EMP.name },
    create: {
      employeeId: TEST_EMP.employeeId,
      name: TEST_EMP.name,
      email: TEST_EMP.email,
      phone: "9876543210",
      gender: "Male",
      address: "12 Test Street, Test City, 500001",
      role: "Tester",
      department: "Engineering",
    },
  });
  const passwordHash = hashPassword(TEST_EMP.password);
  await prisma.user.upsert({
    where: { email: TEST_EMP.email },
    update: { passwordHash, role: "EMPLOYEE", employeeId: TEST_EMP.employeeId, verified: true },
    create: {
      fullName: TEST_EMP.name,
      email: TEST_EMP.email,
      passwordHash,
      role: "EMPLOYEE",
      employeeId: TEST_EMP.employeeId,
      verified: true,
    },
  });
}

// Removes ALL test data (anything with a TEST- id or test email).
export async function cleanupTestData() {
  const testEmployees = await prisma.employee.findMany({
    where: { employeeId: { startsWith: "TEST-" } },
  });
  const emails = new Set([
    TEST_EMP.email,
    ADMIN_EMAIL,
    "test.admin.reset@example.com",
    ...testEmployees.map((e) => e.email),
  ]);
  const emailList = [...emails];

  await prisma.leaveRequest.deleteMany({ where: { email: { in: emailList } } });
  await prisma.attendanceRecord.deleteMany({ where: { email: { in: emailList } } });
  await prisma.expenseClaim.deleteMany({ where: { email: { in: emailList } } });
  await prisma.helpdeskTicket.deleteMany({ where: { email: { in: emailList } } });
  await prisma.recognition.deleteMany({
    where: {
      OR: [{ fromName: TEST_EMP.name }, { toName: { startsWith: "TEST " } }],
    },
  });
  await prisma.performanceGoal.deleteMany({
    where: {
      OR: [{ email: { in: emailList } }, { title: { startsWith: "TEST KPI " } }],
    },
  });
  await prisma.learningCourse.deleteMany({ where: { title: { startsWith: "TEST Course " } } });
  await prisma.engagementSurvey.deleteMany({
    where: {
      OR: [
        { question: { contains: ADMIN_EMAIL } },
        { question: { contains: TEST_EMP.email } },
      ],
    },
  });
  await prisma.passwordResetToken.deleteMany({ where: { email: { in: emailList } } });
  await prisma.user.deleteMany({ where: { email: { in: emailList } } });
  await prisma.employee.deleteMany({ where: { employeeId: { startsWith: "TEST-" } } });
  await prisma.department.deleteMany({ where: { name: { startsWith: "TEST " } } });
}
