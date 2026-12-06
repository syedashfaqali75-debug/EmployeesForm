import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function POST(request) {
  try {
    const auth = authenticateRequest(request);
    if (!auth.authenticated) return auth.response;

    const { email, name } = auth.payload;
    const body = await request.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";

    if (!query) {
      return NextResponse.json({ error: "Please enter a question." }, { status: 400 });
    }

    const q = query.toLowerCase();

    const [leaveCount, ticketCount, expenseCount] = await Promise.all([
      prisma.leaveRequest.count({ where: { email } }),
      prisma.helpdeskTicket.count({ where: { email } }),
      prisma.expenseClaim.count({ where: { email } }),
    ]);

    let reply = "";

    if (q.includes("leave") || q.includes("wfh") || q.includes("holiday")) {
      reply = `Hi ${name || "there"}, you currently have ${leaveCount} submitted leave request(s). Standard annual allowances are 12 Casual, 8 Sick, 15 Earned, 2 Comp-off, and 10 WFH days. You can apply or check the Holiday Calendar in the Leave section.`;
    } else if (q.includes("payroll") || q.includes("salary") || q.includes("tax") || q.includes("form 16") || q.includes("payslip")) {
      reply = `Your monthly payslips, Form 16 annual statement, and New vs Old tax regime switcher are available in the Payroll section. Salaries are credited on the last working day of each month.`;
    } else if (q.includes("it") || q.includes("vpn") || q.includes("laptop") || q.includes("password") || q.includes("ticket") || q.includes("helpdesk")) {
      reply = `You have ${ticketCount} personal helpdesk ticket(s). For VPN, laptop, or access requests, open an IT ticket in the Helpdesk section — High-priority IT tickets are typically picked up within 4 business hours.`;
    } else if (q.includes("expense") || q.includes("travel") || q.includes("reimbursement")) {
      reply = `You have ${expenseCount} expense/travel claim(s). Policy limits are ₹25,000 for Travel, ₹10,000 for Lodging, and ₹3,000 for Meals. Upload your receipt in the Expenses & Travel section for instant policy checks.`;
    } else if (q.includes("attendance") || q.includes("punch") || q.includes("shift")) {
      reply = `General Shift timings are 09:30 AM – 06:30 PM with a 15-minute grace period. You can Punch In/Out with geo-tagging or submit a regularization request in the Attendance section.`;
    } else {
      reply = `I'm your EmployeesForm AI Assistant for HR, IT, and Finance queries. Try asking about:\n• Leave balances & holidays\n• Payslips, Form 16 & tax regime\n• IT VPN / Helpdesk tickets\n• Travel & expense policy limits\n• Attendance & shift timings`;
    }

    return NextResponse.json({
      success: true,
      reply,
    });
  } catch (error) {
    console.error("Assistant POST error:", error);
    return NextResponse.json({ error: "Assistant is temporarily unavailable." }, { status: 500 });
  }
}
