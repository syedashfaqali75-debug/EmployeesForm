import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

function resolveDatabaseUrl() {
  const raw = (process.env.DATABASE_URL || process.env.MONGODB_URI || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!raw) return undefined;

  try {
    const parsed = new URL(raw);
    if (!parsed.pathname || parsed.pathname === "/") {
      parsed.pathname = "/employees_portal";
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

const resolvedUrl = resolveDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
