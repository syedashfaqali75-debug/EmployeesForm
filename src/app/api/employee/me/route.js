import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { resolveApprovalStatus } from "@/lib/approval";
import { ROLES } from "@/lib/roles";
import { validateAddress, validatePhone, DEFAULT_ORG_TIMEZONE, getTodayDateString } from "@/lib/validators";
import { badRequest, hasErrors, str } from "@/lib/apiHelpers";

export async function GET(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const today = getTodayDateString(DEFAULT_ORG_TIMEZONE);

    const [employee, leaves, attendance] = await Promise.all([
      prisma.employee.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.leaveRequest.findMany({ where: { email }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.attendanceRecord.findMany({ where: { email }, orderBy: { createdAt: "desc" }, take: 30 }),
    ]);

    const leaveCounts = { Pending: 0, Approved: 0, Rejected: 0 };
    leaves.forEach((l) => {
      leaveCounts[l.status] = (leaveCounts[l.status] || 0) + 1;
    });

    const todayAttendance = attendance.find((r) => r.date === today) || null;

    const approvalStatus = resolveApprovalStatus(guard.user);

    return NextResponse.json({
      user: {
        id: guard.user.id,
        name: guard.user.fullName,
        email: guard.user.email,
        employeeId: employee?.employeeId || guard.user.employeeId || null,
        role: ROLES.EMPLOYEE,
        approvalStatus,
        accountStatus: "Active",
      },
      employee: employee
        ? {
            id: employee.id,
            employeeId: employee.employeeId,
            name: employee.name,
            email: employee.email,
            phone: employee.phone,
            gender: employee.gender,
            address: employee.address,
            department: employee.department,
            jobTitle: employee.role,
            approvalStatus,
            emergencyContact: employee.emergencyContact || { name: "", relation: "", phone: "" },
          }
        : null,
      todayAttendance,
      attendanceCount: attendance.length,
      leaveCounts,
      recentLeaves: leaves.slice(0, 5),
    });
  } catch (error) {
    console.error("Employee me GET error:", error);
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const guard = await requireRole(request, [ROLES.EMPLOYEE]);
    if (!guard.ok) return guard.response;

    const email = guard.user.email.toLowerCase();
    const employee = await prisma.employee.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" },
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee profile not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) || {};
    const phone = "phone" in body ? str(body.phone) : employee.phone;
    const address = "address" in body ? str(body.address) : employee.address;

    const emergencyPhone = body.emergencyContact ? str(body.emergencyContact.phone) : "";
    const errors = {
      phone: validatePhone(phone),
      address: validateAddress(address),
      emergencyPhone: emergencyPhone ? validatePhone(emergencyPhone) : "",
    };
    if (hasErrors(errors)) return badRequest(errors);

    const emergencyContact = body.emergencyContact
      ? {
          name: str(body.emergencyContact.name),
          relation: str(body.emergencyContact.relation),
          phone: str(body.emergencyContact.phone),
        }
      : employee.emergencyContact;

    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: { phone, address, emergencyContact },
    });

    return NextResponse.json({
      success: true,
      message: "Your contact details have been updated.",
      employee: {
        employeeId: updated.employeeId,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        gender: updated.gender,
        address: updated.address,
        department: updated.department,
        jobTitle: updated.role,
        emergencyContact: updated.emergencyContact || { name: "", relation: "", phone: "" },
      },
    });
  } catch (error) {
    console.error("Employee me PUT error:", error);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
