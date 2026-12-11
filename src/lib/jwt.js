import crypto from "crypto";

export const JWT_TTL_SECONDS = 60 * 60 * 24; // 24 hours
export const AUTH_COOKIE_NAME = "hr_auth_token";
export const REGISTRATION_COOKIE_NAME = "hr_reg_token";
export const REGISTRATION_JWT_TTL_SECONDS = 60 * 60 * 2; // 2 hours for completing employee registration

function getJwtSecret() {
  return process.env.JWT_SECRET || process.env.RESEND_API_KEY || "dev-jwt-fallback-secret";
}

function base64UrlEncode(input) {
  return Buffer.from(input, "utf8").toString("base64url");
}

export function signJwt(payload, ttlSeconds = JWT_TTL_SECONDS) {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      iss: "employees-form",
      ...payload,
      iat: now,
      exp: now + ttlSeconds,
    })
  );
  const signature = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`${header}.${body}`)
    .digest("base64url");

  return `${header}.${body}.${signature}`;
}

export function verifyJwt(token) {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Missing JWT token." };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, error: "Invalid JWT format." };
  }

  const [headerPart, body, providedSig] = parts;

  let header;
  try {
    header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
  } catch {
    return { valid: false, error: "Malformed JWT header." };
  }
  if (header?.alg !== "HS256") {
    return { valid: false, error: "Unsupported JWT algorithm." };
  }

  const expectedSig = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`${headerPart}.${body}`)
    .digest("base64url");

  const bufA = Buffer.from(providedSig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false, error: "Invalid JWT signature." };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { valid: false, error: "Malformed JWT payload." };
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === "number" && now > payload.exp) {
    return { valid: false, error: "JWT token has expired." };
  }

  return { valid: true, payload };
}

export function extractBearerToken(request) {
  const authHeader = request?.headers?.get?.("authorization") || "";
  if (/^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }
  return "";
}
