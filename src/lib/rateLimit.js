// Very small in-memory login attempt limiter (protects against password guessing).
// After MAX_FAILS wrong passwords for the same key, the key is blocked for BLOCK_MS.
// Note: memory is per server instance. On serverless hosting a database-backed
// limiter would be stronger, but this is a good, simple first layer.
const MAX_FAILS = 5;
const BLOCK_MS = 10 * 60 * 1000;
const attempts = new Map();

export function checkLoginAllowed(key) {
  const entry = attempts.get(key);
  if (!entry) return { allowed: true };
  if (entry.blockedUntil && Date.now() < entry.blockedUntil) {
    const minutes = Math.ceil((entry.blockedUntil - Date.now()) / 60000);
    return { allowed: false, retryInMinutes: minutes };
  }
  if (entry.blockedUntil && Date.now() >= entry.blockedUntil) attempts.delete(key);
  return { allowed: true };
}

export function recordLoginFailure(key) {
  const entry = attempts.get(key) || { fails: 0, blockedUntil: 0 };
  entry.fails += 1;
  if (entry.fails >= MAX_FAILS) entry.blockedUntil = Date.now() + BLOCK_MS;
  attempts.set(key, entry);
}

export function clearLoginFailures(key) {
  attempts.delete(key);
}
