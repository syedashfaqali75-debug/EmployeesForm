import crypto from "crypto";

const SCRYPT_KEYLEN = 64;

export function hashPassword(password) {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password must be a non-empty string.");
  }
  const normalized = password.normalize("NFC");
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(normalized, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derivedKey}`;
}

function matchCandidate(candidate, salt, storedBuf) {
  const derivedBuf = crypto.scryptSync(candidate, salt, storedBuf.length);
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || password.length === 0) return false;
  if (typeof storedHash !== "string" || !storedHash.includes(":")) return false;

  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || keyHex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(keyHex)) {
    return false;
  }

  try {
    const storedBuf = Buffer.from(keyHex, "hex");
    if (storedBuf.length === 0) return false;

    if (matchCandidate(password, salt, storedBuf)) return true;

    const nfc = password.normalize("NFC");
    if (nfc !== password && matchCandidate(nfc, salt, storedBuf)) return true;

    return false;
  } catch {
    return false;
  }
}
