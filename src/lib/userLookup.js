import prisma from "@/lib/prisma";

// Strips leading/trailing whitespace and invisible zero-width copy-paste characters,
// then lowercases the email for canonical lookups and storage.
export function normalizeEmail(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
}

// Fast exact lowercase lookup first; falls back to case-insensitive match
// in case a legacy document was inserted with uppercase characters.
export async function findUserByEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) return null;

  const exact = await prisma.user.findUnique({ where: { email } });
  if (exact) return exact;

  return prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
}
