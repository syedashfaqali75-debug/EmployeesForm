import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME, verifyJwt } from "@/lib/jwt";
import prisma from "@/lib/prisma";
import { getUserRole } from "@/lib/roles";

// Used by SERVER pages/layouts (not API routes) to find out who is logged in.
// Returns { id, name, email, role, employeeId } or null if not logged in.
export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  const verification = verifyJwt(token);
  if (!verification.valid) return null;

  try {
    const user = await prisma.user.findUnique({ where: { id: verification.payload.sub } });
    if (!user) return null;
    return {
      id: user.id,
      name: user.fullName,
      email: user.email,
      role: getUserRole(user),
      employeeId: user.employeeId || null,
    };
  } catch {
    return null;
  }
}
