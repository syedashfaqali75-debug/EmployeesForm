// Client-side JWT storage & Authorization header helper.
// The server primarily uses secure `httpOnly` JWT cookies (`hr_auth_token`), AND also
// accepts `Authorization: Bearer <jwt>` headers for stateless REST API requests.
const JWT_STORAGE_KEY = "hr_jwt_token";
const REG_JWT_STORAGE_KEY = "hr_reg_jwt_token";

export function saveClientJwt(token) {
  if (typeof window === "undefined" || !token) return;
  try {
    sessionStorage.setItem(JWT_STORAGE_KEY, token);
  } catch {
    // ignore storage quota errors
  }
}

export function getClientJwt() {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(JWT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveRegistrationJwt(token) {
  if (typeof window === "undefined" || !token) return;
  try {
    sessionStorage.setItem(REG_JWT_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function getRegistrationJwt() {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(REG_JWT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function clearClientJwts() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(JWT_STORAGE_KEY);
    sessionStorage.removeItem(REG_JWT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function buildJwtHeaders(extra = {}, useRegistrationToken = false) {
  const token = useRegistrationToken ? getRegistrationJwt() || getClientJwt() : getClientJwt();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
