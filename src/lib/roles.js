// Roles used for Role-Based Access Control (RBAC).
// Every User document has a `role`. Old accounts created before this feature
// have no role saved, so we treat a missing role as "EMPLOYEE" (the safest option).
export const ROLES = {
  ADMIN: "ADMIN",
  EMPLOYEE: "EMPLOYEE",
};

export function getUserRole(user) {
  return user?.role === ROLES.ADMIN ? ROLES.ADMIN : ROLES.EMPLOYEE;
}
