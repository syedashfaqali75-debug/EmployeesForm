import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  APPROVAL_STATUS,
  getApprovalBlockMessage,
  resolveApprovalStatus,
} from "@/lib/approval";
import { ROLES, getUserRole } from "@/lib/roles";

// GET /api/auth/session -> verifies the caller's JWT (from httpOnly cookie OR
// `Authorization: Bearer <jwt>`) and returns live session metadata & expiry.
export async function GET(request) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) return auth.response;

  let user = null;
  try {
    user = await prisma.user.findUnique({ where: { id: auth.payload.sub } });
  } catch {
    user = null;
  }

  if (!user) {
    return NextResponse.json(
      { error: "JWT session user no longer exists." },
      { status: 401 }
    );
  }

  const role = getUserRole(user);
  const approvalStatus = resolveApprovalStatus(user);
  if (role === ROLES.EMPLOYEE && approvalStatus !== APPROVAL_STATUS.APPROVED) {
    return NextResponse.json(
      { error: getApprovalBlockMessage(approvalStatus), approvalStatus },
      { status: 403 }
    );
  }

  return NextResponse.json({
    authenticated: true,
    authSource: auth.source,
    tokenPreview: `${auth.token.slice(0, 14)}...${auth.token.slice(-10)}`,
    issuedAt: auth.payload.iat ? new Date(auth.payload.iat * 1000).toISOString() : null,
    expiresAt: auth.payload.exp ? new Date(auth.payload.exp * 1000).toISOString() : null,
    user: {
      id: user.id,
      name: user.fullName,
      email: user.email,
      employeeId: user.employeeId || null,
      role,
      approvalStatus,
      accountStatus: user.verified ? "Active" : "Pending",
    },
  });
}
