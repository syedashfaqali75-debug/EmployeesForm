import prisma from "@/lib/prisma";
import { ROLES, getUserRole } from "@/lib/roles";

export const APPROVAL_STATUS = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const USER_ROLE_BY_APPROVAL = {
  [APPROVAL_STATUS.PENDING]: "EMPLOYEE_PENDING",
  [APPROVAL_STATUS.APPROVED]: ROLES.EMPLOYEE,
  [APPROVAL_STATUS.REJECTED]: "EMPLOYEE_REJECTED",
};

// Resolves effective approval status for a User record.
// - Administrators are always "Approved".
// - Self-registered employees carry role="EMPLOYEE_PENDING" until Admin approves.
// - Rejected registrations carry role="EMPLOYEE_REJECTED".
// - Approved and legacy/HR-created employees carry role="EMPLOYEE" (or null).
export function resolveApprovalStatus(user) {
  if (!user) return APPROVAL_STATUS.APPROVED;
  if (getUserRole(user) === ROLES.ADMIN) {
    return APPROVAL_STATUS.APPROVED;
  }
  if (user.role === USER_ROLE_BY_APPROVAL[APPROVAL_STATUS.PENDING]) {
    return APPROVAL_STATUS.PENDING;
  }
  if (user.role === USER_ROLE_BY_APPROVAL[APPROVAL_STATUS.REJECTED]) {
    return APPROVAL_STATUS.REJECTED;
  }
  return APPROVAL_STATUS.APPROVED;
}

export function getApprovalBlockMessage(status) {
  if (status === APPROVAL_STATUS.PENDING) {
    return "Your registration request is pending Admin approval. You can log in once Admin approves your account.";
  }
  if (status === APPROVAL_STATUS.REJECTED) {
    return "Your registration request was rejected by Admin. Please contact HR for assistance.";
  }
  return "";
}

// Mirrors `approvalStatus` directly onto MongoDB `users` and `employees` documents
// for visibility in MongoDB Atlas while keeping `User.role` in sync for Prisma queries.
export async function syncMongoApprovalStatus(email, approvalStatus) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return;
  try {
    await Promise.all([
      prisma.$runCommandRaw({
        update: "users",
        updates: [
          {
            q: { email: cleanEmail },
            u: { $set: { approvalStatus } },
            multi: true,
          },
        ],
      }),
      prisma.$runCommandRaw({
        update: "employees",
        updates: [
          {
            q: { email: cleanEmail },
            u: { $set: { approvalStatus } },
            multi: true,
          },
        ],
      }),
    ]);
  } catch {
    // Non-fatal mirror; primary authorization state is enforced via User.role in Prisma.
  }
}
