import prisma from "@/lib/prisma";

// Generates the next sequential collision-free Employee ID (e.g. EMP-1005).
// Scans existing EMP-<number> records in MongoDB (starting at base 1000) and
// picks the next available number.
export async function generateNextEmployeeId() {
  const existing = await prisma.employee.findMany({
    select: { employeeId: true },
  });

  const taken = new Set();
  let maxNumber = 1000;

  for (const row of existing) {
    const id = String(row.employeeId || "").trim();
    taken.add(id.toUpperCase());

    const match = /^EMP-(\d+)$/i.exec(id);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num >= 1000 && num < 1000000 && num > maxNumber) {
        maxNumber = num;
      }
    }
  }

  let nextNum = maxNumber + 1;
  let candidate = `EMP-${nextNum}`;
  while (taken.has(candidate.toUpperCase())) {
    nextNum += 1;
    candidate = `EMP-${nextNum}`;
  }

  return candidate;
}
