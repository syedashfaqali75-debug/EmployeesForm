import crypto from "crypto";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_COOKIE_NAME = "hr_signup_otp";

function getSigningSecret() {
  return process.env.OTP_SECRET || process.env.RESEND_API_KEY || "dev-otp-fallback-secret";
}

function hashOtp(email, otp) {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

function signPayload(encodedPayload) {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function generateSixDigitOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function createOtpCookieToken(email, otp, extra = {}) {
  const payload = {
    email: email.toLowerCase(),
    otpHash: hashOtp(email, otp),
    expiresAt: Date.now() + OTP_TTL_MS,
    fullName: extra.fullName || "",
    passwordHash: extra.passwordHash || "",
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function decodeOtpCookieToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return null;
  }
  const [encoded, providedSig] = token.split(".");
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const sigBufA = Buffer.from(providedSig);
  const sigBufB = Buffer.from(expectedSig);
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function verifyOtpCookieToken(token, email, otp) {
  const payload = decodeOtpCookieToken(token);
  if (!payload) {
    return { valid: false, error: "OTP session not found or invalid. Please request a new OTP." };
  }

  if (Date.now() > payload.expiresAt) {
    return { valid: false, error: "OTP has expired (10 min limit). Please click Resend OTP." };
  }

  if (payload.email !== email.toLowerCase()) {
    return { valid: false, error: "Email does not match the OTP request." };
  }

  const candidateHash = hashOtp(email, otp);
  const hashBufA = Buffer.from(candidateHash);
  const hashBufB = Buffer.from(payload.otpHash);
  if (hashBufA.length !== hashBufB.length || !crypto.timingSafeEqual(hashBufA, hashBufB)) {
    return { valid: false, error: "Incorrect OTP code. Please check your email and try again." };
  }

  return {
    valid: true,
    fullName: payload.fullName,
    passwordHash: payload.passwordHash,
  };
}
