import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { PracticeBuilder, type PracticeHistoryItem, type WeakConcept } from "@/components/practice/PracticeBuilder";

export const metadata = { title: "Practice" };

export default async function PracticePage({ searchParams }: { searchParams: Promise<{ exam?: string; topic?: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;

  const now = new Date();
  const [profile, recent, states] = await Promise.all([
    prisma.coachProfile.findUnique({ where: { userId }, select: { targetExam: true } }),
    prisma.assignment.findMany({
      where: { studentId: userId, teacherId: userId },
      select: { id: true, status: true, assignedAt: true, mock: { select: { title: true, examType: true, totalQuestions: true } }, attempt: { select: { score: true } } },
      orderBy: { assignedAt: "desc" },
      take: 8,
    }),
    // Weak or due-for-review topics drive the "suggested" row; family/subject nodes are not practisable.
    prisma.learnerConceptState.findMany({
      where: { userId, evidenceCount: { gt: 0 }, concept: { level: "TOPIC" }, OR: [{ mastery: { lt: 0.6 } }, { nextReviewAt: { lte: now } }] },
      select: { mastery: true, nextReviewAt: true, concept: { select: { name: true, examId: true } } },
      orderBy: { mastery: "asc" },
      take: 60,
    }),
  ]);

  const weak: WeakConcept[] = states.map((state) => ({
    examId: state.concept.examId,
    label: state.concept.name,
    mastery: state.mastery,
    due: Boolean(state.nextReviewAt && state.nextReviewAt <= now),
  }));
  const history: PracticeHistoryItem[] = recent.map((item) => ({
    assignmentId: item.id,
    title: item.mock.title,
    examName: EXAM_CATALOG[item.mock.examType]?.name ?? item.mock.examType,
    questions: item.mock.totalQuestions,
    status: item.status,
    score: item.attempt?.score ?? null,
    createdAt: item.assignedAt.toISOString(),
  }));
  const params = await searchParams;
  const requested = params.exam && EXAM_CATALOG[params.exam] ? params.exam : null;
  const targetExam = requested ?? (profile?.targetExam && EXAM_CATALOG[profile.targetExam] ? profile.targetExam : null);
  const initialTopics = requested && params.topic ? [params.topic.slice(0, 300)] : [];

  return <PracticeBuilder key={`${targetExam}:${initialTopics[0] ?? ""}`} defaultExam={targetExam} initialTopics={initialTopics} weak={weak} history={history} />;
}
