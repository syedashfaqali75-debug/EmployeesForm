// Test runner:  node scripts/run-tests.mjs [auth] [admin] [employee]
// Starts the production server (`next start`) on port 3100, runs the chosen test
// groups against it, cleans up the test data, then stops the server.
// Build first with:  npx next build
import { spawn } from "node:child_process";

for (const file of [".env", ".env.local"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file may not exist - that is fine
  }
}

const PORT = process.env.TEST_PORT || "3100";
process.env.TEST_BASE_URL = `http://localhost:${PORT}`;

const groups = process.argv.slice(2).length ? process.argv.slice(2) : ["auth", "admin", "employee"];

const { stats, cleanupTestData, prisma } = await import("./tests/helpers.mjs");

function startServer() {
  const child = spawn(`npx next start -p ${PORT}`, { shell: true, stdio: "pipe" });
  child.stdout.on("data", () => {});
  child.stderr.on("data", (d) => {
    const text = String(d);
    if (/error/i.test(text)) process.stderr.write(text);
  });
  return child;
}

function stopServer(child) {
  return new Promise((resolve) => {
    const killer = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    killer.on("exit", () => resolve());
    killer.on("error", () => resolve());
  });
}

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://localhost:${PORT}/`);
      if (res.ok) return true;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

const server = startServer();
let exitCode = 0;

try {
  const ready = await waitForServer();
  if (!ready) throw new Error("Server did not start. Did you run `npx next build` first?");

  for (const name of groups) {
    console.log(`\n########## ${name.toUpperCase()} TESTS ##########`);
    const mod = await import(`./tests/${name}.test.mjs`);
    await mod.run();
  }
} catch (error) {
  console.error("\nTEST RUN ERROR:", error);
  exitCode = 1;
} finally {
  try {
    await cleanupTestData();
  } catch (error) {
    console.error("Cleanup error:", error);
  }
  await prisma.$disconnect();
  await stopServer(server);
}

console.log(`\n==== RESULT: ${stats.passed} passed, ${stats.failed} failed ====`);
if (stats.failed > 0) {
  console.log("Failed checks:");
  stats.failures.forEach((f) => console.log(` - ${f}`));
  exitCode = 1;
}
process.exit(exitCode);
