import prisma from "@/lib/prisma";

const CONFIG_PREFIX = "__HR_CONFIG__:";

export async function getHrConfig(key, defaultValue) {
  const question = `${CONFIG_PREFIX}${key}`;
  try {
    const record = await prisma.engagementSurvey.findUnique({ where: { question } });
    if (!record || !record.votes) return defaultValue;
    return record.votes;
  } catch {
    return defaultValue;
  }
}

export async function setHrConfig(key, value) {
  const question = `${CONFIG_PREFIX}${key}`;
  await prisma.engagementSurvey.upsert({
    where: { question },
    update: { votes: value, options: [] },
    create: { question, options: [], votes: value },
  });
  return value;
}

export const DEFAULT_LEAVE_POLICIES = {
  "Casual Leave": 12,
  "Sick Leave": 10,
  "Earned Leave": 15,
  "Personal Leave": 5,
  "Unpaid Leave": 0,
  "Comp-off": 10,
  WFH: 12,
};

export const DEFAULT_SHIFTS = {
  shifts: [
    { id: "general", name: "General Shift", startTime: "09:30", endTime: "18:30" },
    { id: "morning", name: "Morning Shift", startTime: "07:00", endTime: "16:00" },
    { id: "evening", name: "Evening Shift", startTime: "14:00", endTime: "23:00" },
  ],
  assignments: {},
};
