// Secure Administrator Account Initialization / Password Sync CLI
// Usage:
//   npm run admin:init
// Reads ADMIN_EMAIL, ADMIN_PASSWORD, and optional ADMIN_NAME from .env / .env.local
// (or process environment). Never hardcodes passwords and never logs secrets or hashes.
import crypto from "node:crypto";
import prismaPkg from "@prisma/client";
import { validateEmail, validatePassword } from "../src/lib/validators.js";

for (const file of [".env", ".env.local"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // optional env file
  }
}

const { PrismaClient } = prismaPkg;
const prisma = new PrismaClient();

function hashPassword(password) {
  const normalized = password.normalize("NFC");
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.scryptSync(normalized, salt, 64).toString("hex");
  return `${salt}:${key}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = storedHash.split(":");
  const storedBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password.normalize("NFC"), salt, storedBuf.length);
  return derivedBuf.length === storedBuf.length && crypto.timingSafeEqual(derivedBuf, storedBuf);
}

async function initAdmin() {
  const rawEmail = process.env.ADMIN_EMAIL || "";
  const email = rawEmail.replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
  const password = typeof process.env.ADMIN_PASSWORD === "string" ? process.env.ADMIN_PASSWORD : "";
  const fullName =
    (typeof process.env.ADMIN_NAME === "string" && process.env.ADMIN_NAME.trim()) ||
    "System Administrator";

  if (!email || !password) {
    console.error(
      "ERROR: ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env / .env.local before running admin:init."
    );
    process.exit(1);
  }

  const emailErr = validateEmail(email);
  if (emailErr) {
    console.error(`ERROR: Invalid ADMIN_EMAIL (${emailErr})`);
    process.exit(1);
  }

  const pwErr = validatePassword(password);
  if (pwErr) {
    console.error(`ERROR: Weak ADMIN_PASSWORD (${pwErr})`);
    process.exit(1);
  }

  const passwordHash = hashPassword(password);

  const existing =
    (await prisma.user.findUnique({ where: { email } })) ||
    (await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } }));

  let saved;
  let action;
  if (!existing) {
    saved = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        verified: true,
        role: "ADMIN",
      },
    });
    action = "created";
  } else {
    saved = await prisma.user.update({
      where: { id: existing.id },
      data: {
        fullName: existing.fullName || fullName,
        email,
        passwordHash,
        verified: true,
        role: "ADMIN",
      },
    });
    action = "updated";
  }

  if (!verifyPassword(password, saved.passwordHash)) {
    throw new Error("Post-write password hash verification failed.");
  }

  console.log(`Admin account ${action} and verified: ${saved.email} (role=${saved.role})`);
}

initAdmin()
  .catch((err) => {
    console.error(
      "Admin initialization failed:",
      err instanceof Error ? err.message : "Unknown error"
    );
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
