import { NextResponse } from "next/server";
import { generateNextEmployeeId } from "@/lib/employeeId";

export async function GET() {
  try {
    const employeeId = await generateNextEmployeeId();
    return NextResponse.json({ employeeId });
  } catch (error) {
    console.error("Next Employee ID error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Unable to generate Employee ID." }, { status: 500 });
  }
}
