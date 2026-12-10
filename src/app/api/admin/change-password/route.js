import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { hashPassword, verifyPassword } from "@/lib/password";
import { validatePassword } from "@/lib/validators";

export async function POST(request) {
  try {
    const guard = await requireRole(request, [ROLES.ADMIN]);
    if (!guard.ok) return guard.response;

    const body = (await request.json().catch(() => null)) || {};
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (!currentPassword) {
      return NextResponse.json({ error: "Current password is required." }, { status: 400 });
    }
    if (!verifyPassword(currentPassword, guard.user.passwordHash)) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }

    const pwError = validatePassword(newPassword);
    if (pwError) return NextResponse.json({ error: pwError }, { status: 400 });

    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json({ error: "New passwords do not match." }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: "New password must be different from your current password." },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: guard.user.id },
      data: { passwordHash: hashPassword(newPassword) },
    });

    return NextResponse.json({
      success: true,
      message: "Administrator password updated successfully.",
    });
  } catch (error) {
    console.error("Admin change-password error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Failed to change password." }, { status: 500 });
  }
}
