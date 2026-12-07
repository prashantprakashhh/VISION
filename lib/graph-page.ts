import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";

const FALLBACK_EXAM = "CBSE_G10";

/** The exam a viewer most likely wants to explore first: explicit ?exam, coach target, then latest activity. */
export async function defaultGraphExam(userId: string, role: string, requested?: string): Promise<string> {
  if (requested && EXAM_CATALOG[requested]) return requested;
  if (role === "STUDENT") {
    const [profile, latest] = await Promise.all([
      prisma.coachProfile.findUnique({ where: { userId }, select: { targetExam: true } }),
      prisma.assignment.findFirst({ where: { studentId: userId }, orderBy: { assignedAt: "desc" }, select: { mock: { select: { examType: true } } } }),
    ]);
    const candidate = profile?.targetExam ?? latest?.mock.examType;
    return candidate && EXAM_CATALOG[candidate] && candidate !== "CUSTOM" ? candidate : FALLBACK_EXAM;
  }
  const latest = await prisma.mock.findFirst({ where: { createdById: userId, examType: { not: "CUSTOM" } }, orderBy: { createdAt: "desc" }, select: { examType: true } });
  return latest && EXAM_CATALOG[latest.examType] ? latest.examType : FALLBACK_EXAM;
}
