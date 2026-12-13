import crypto from "crypto";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 10;

export function hashPassword(password) {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password must be a non-empty string.");
  }
  const normalized = password.normalize("NFC");
  return bcrypt.hashSync(normalized, BCRYPT_ROUNDS);
}

function matchScryptCandidate(candidate, salt, storedBuf) {
  const derivedBuf = crypto.scryptSync(candidate, salt, storedBuf.length);
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || password.length === 0) return false;
  if (typeof storedHash !== "string" || storedHash.length === 0) return false;

  // Support bcrypt hashes ($2a$, $2b$, $2y$)
  if (/^\$2[aby]\$\d{2}\$/.test(storedHash)) {
    try {
      if (bcrypt.compareSync(password, storedHash)) return true;
      const nfc = password.normalize("NFC");
      if (nfc !== password && bcrypt.compareSync(nfc, storedHash)) return true;
      return false;
    } catch {
      return false;
    }
  }

  // Backward compatibility for existing scrypt (salt:keyHex) hashes
  if (!storedHash.includes(":")) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || keyHex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(keyHex)) {
    return false;
  }

  try {
    const storedBuf = Buffer.from(keyHex, "hex");
    if (storedBuf.length === 0) return false;

    if (matchScryptCandidate(password, salt, storedBuf)) return true;

    const nfc = password.normalize("NFC");
    if (nfc !== password && matchScryptCandidate(nfc, salt, storedBuf)) return true;

    return false;
  } catch {
    return false;
  }
}
