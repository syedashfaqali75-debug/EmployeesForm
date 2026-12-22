import dns from "dns/promises";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

function normalizeRawUrl() {
  const raw = (process.env.DATABASE_URL || process.env.MONGODB_URI || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  return raw || undefined;
}

function ensureDefaultDbName(raw) {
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

// Resolves `mongodb+srv://` via Node's DNS resolver into a direct seed-list
// `mongodb://host1,host2,host3/...` URL. This bypasses Prisma's Rust UDP SRV
// lookup bug on Windows/carrier networks (`os error 10040`: datagram buffer
// too small for large DNS SRV responses) without modifying env files.
async function resolveDatabaseUrlAsync() {
  const raw = normalizeRawUrl();
  if (!raw) return undefined;
  const fallback = ensureDefaultDbName(raw);
  if (!raw.startsWith("mongodb+srv://")) return fallback;

  try {
    const parsed = new URL(raw);
    const host = parsed.hostname;
    const [srvRecords, txtRecords] = await Promise.all([
      dns.resolveSrv(`_mongodb._tcp.${host}`),
      dns.resolveTxt(host).catch(() => []),
    ]);

    if (!Array.isArray(srvRecords) || srvRecords.length === 0) return fallback;

    const hosts = srvRecords
      .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name))
      .map((r) => `${r.name}:${r.port}`)
      .join(",");

    const params = new URLSearchParams();
    for (const chunk of txtRecords) {
      const joined = Array.isArray(chunk) ? chunk.join("") : String(chunk || "");
      for (const [k, v] of new URLSearchParams(joined).entries()) {
        params.set(k, v);
      }
    }
    for (const [k, v] of parsed.searchParams.entries()) {
      params.set(k, v);
    }
    if (!params.has("tls") && !params.has("ssl")) {
      params.set("tls", "true");
    }

    const dbPath =
      !parsed.pathname || parsed.pathname === "/" ? "/employees_portal" : parsed.pathname;
    const auth = parsed.username ? `${parsed.username}:${parsed.password}@` : "";
    return `mongodb://${auth}${hosts}${dbPath}?${params.toString()}`;
  } catch {
    return fallback;
  }
}

export async function getPrismaClient() {
  if (globalForPrisma.__prismaClient) return globalForPrisma.__prismaClient;
  if (!globalForPrisma.__prismaInitPromise) {
    globalForPrisma.__prismaInitPromise = (async () => {
      const url = await resolveDatabaseUrlAsync();
      const client = new PrismaClient({
        ...(url ? { datasources: { db: { url } } } : {}),
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      });
      globalForPrisma.__prismaClient = client;
      return client;
    })().catch((err) => {
      globalForPrisma.__prismaInitPromise = undefined;
      throw err;
    });
  }
  return globalForPrisma.__prismaInitPromise;
}

function createModelProxy(modelName) {
  return new Proxy(
    {},
    {
      get(_target, methodName) {
        if (typeof methodName !== "string") return undefined;
        return (...args) => {
          const ready = globalForPrisma.__prismaClient;
          if (ready) {
            return ready[modelName][methodName](...args);
          }
          let lazyPromise;
          const run = () => {
            if (!lazyPromise) {
              lazyPromise = getPrismaClient().then((c) => c[modelName][methodName](...args));
            }
            return lazyPromise;
          };
          return {
            __deferred: { model: modelName, method: methodName, args },
            then: (onFulfilled, onRejected) => run().then(onFulfilled, onRejected),
            catch: (onRejected) => run().catch(onRejected),
            finally: (onFinally) => run().finally(onFinally),
          };
        };
      },
    }
  );
}

const modelProxies = new Map();

export const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === "then") return undefined;
      if (typeof prop !== "string") return undefined;

      const ready = globalForPrisma.__prismaClient;
      if (ready && typeof ready[prop] !== "undefined") {
        const val = ready[prop];
        return typeof val === "function" ? val.bind(ready) : val;
      }

      if (prop === "$transaction") {
        return async (arg, options) => {
          const client = await getPrismaClient();
          if (Array.isArray(arg)) {
            const ops = arg.map((item) =>
              item && item.__deferred
                ? client[item.__deferred.model][item.__deferred.method](...item.__deferred.args)
                : item
            );
            return client.$transaction(ops, options);
          }
          return client.$transaction(arg, options);
        };
      }

      if (prop.startsWith("$")) {
        return async (...args) => {
          if (prop === "$disconnect" && !globalForPrisma.__prismaClient && !globalForPrisma.__prismaInitPromise) {
            return undefined;
          }
          const client = await getPrismaClient();
          return client[prop](...args);
        };
      }

      if (!modelProxies.has(prop)) {
        modelProxies.set(prop, createModelProxy(prop));
      }
      return modelProxies.get(prop);
    },
  }
);

export default prisma;
