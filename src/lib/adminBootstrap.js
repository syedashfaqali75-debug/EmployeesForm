import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { ROLES } from "@/lib/roles";
import { findUserByEmail, normalizeEmail } from "@/lib/userLookup";
import { validateEmail, validatePassword } from "@/lib/validators";

// Idempotently ensures the administrator configured via ADMIN_EMAIL and
// ADMIN_PASSWORD environment variables exists in MongoDB with role="ADMIN".
// Never hardcodes credentials, never logs secrets, and never overwrites an
// existing admin's password after creation (so Forgot Password / Change Password
// changes remain intact).
export async function ensureConfiguredAdmin() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = typeof process.env.ADMIN_PASSWORD === "string" ? process.env.ADMIN_PASSWORD : "";
  const fullName =
    (typeof process.env.ADMIN_NAME === "string" && process.env.ADMIN_NAME.trim()) ||
    "System Administrator";

  if (!email || !password) return null;
  if (validateEmail(email) || validatePassword(password)) return null;

  const existing = await findUserByEmail(email);
  if (!existing) {
    return prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash: hashPassword(password),
        verified: true,
        role: ROLES.ADMIN,
      },
    });
  }

  const updates = {};
  if (existing.role !== ROLES.ADMIN) updates.role = ROLES.ADMIN;
  if (!existing.verified) updates.verified = true;
  if (existing.email !== email) updates.email = email;

  if (Object.keys(updates).length > 0) {
    return prisma.user.update({ where: { id: existing.id }, data: updates });
  }

  return existing;
}
