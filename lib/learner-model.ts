import { prisma } from "@/lib/prisma";

function nextReviewDate(mastery: number): Date {
  const days = mastery < 0.4 ? 1 : mastery < 0.65 ? 3 : mastery < 0.82 ? 7 : 14;
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

export async function recordAttemptOutcome(params: {
  attemptId: string;
  studentId: string;
  answers: Record<string, number>;
  questions: Array<{ id: string; correctAnswer: number }>;
  hintsUsed: string[];
  timeTakenSecs: number;
}) {
  const perQuestionTime = params.questions.length ? Math.round(params.timeTakenSecs / params.questions.length) : null;
  const conceptLinks = await prisma.questionConcept.findMany({
    where: { questionId: { in: params.questions.map((question) => question.id) } },
  });
  const affectedConceptIds = [...new Set(conceptLinks.map((link) => link.conceptId))];

  await prisma.$transaction(async (tx) => {
    for (const question of params.questions) {
      const selected = params.answers[question.id];
      const skipped = selected === undefined || selected === null;
      const correct = skipped ? null : selected === question.correctAnswer;
      await tx.attemptResponse.upsert({
        where: { attemptId_questionId: { attemptId: params.attemptId, questionId: question.id } },
        create: {
          attemptId: params.attemptId,
          studentId: params.studentId,
          questionId: question.id,
          selectedOption: skipped ? null : selected,
          isCorrect: correct,
          wasSkipped: skipped,
          hintUsed: params.hintsUsed.includes(question.id),
          timeSpentSecs: perQuestionTime,
        },
        update: {
          selectedOption: skipped ? null : selected,
          isCorrect: correct,
          wasSkipped: skipped,
          hintUsed: params.hintsUsed.includes(question.id),
          timeSpentSecs: perQuestionTime,
          submittedAt: new Date(),
        },
      });

    }

    await tx.learningEvent.create({
      data: {
        userId: params.studentId,
        action: "COMPLETED",
        objectType: "ATTEMPT",
        objectId: params.attemptId,
        result: "SUBMITTED",
        durationMs: params.timeTakenSecs * 1_000,
        context: JSON.stringify({ responseCount: params.questions.length, hintsUsed: params.hintsUsed.length }),
      },
    });
  });
  await rebuildLearnerConceptStates(params.studentId, affectedConceptIds);
}

export async function rebuildLearnerConceptStates(userId: string, conceptIds?: string[]) {
  const links = await prisma.questionConcept.findMany({
    where: conceptIds?.length ? { conceptId: { in: conceptIds } } : undefined,
    include: {
      question: {
        include: {
          responses: { where: { studentId: userId, isCorrect: { not: null } }, select: { isCorrect: true, submittedAt: true } },
        },
      },
    },
  });
  const grouped = new Map<string, { correct: number; incorrect: number; latest: Date | null }>();
  for (const link of links) {
    const entry = grouped.get(link.conceptId) ?? { correct: 0, incorrect: 0, latest: null };
    for (const response of link.question.responses) {
      if (response.isCorrect) entry.correct += 1;
      else entry.incorrect += 1;
      if (!entry.latest || response.submittedAt > entry.latest) entry.latest = response.submittedAt;
    }
    grouped.set(link.conceptId, entry);
  }

  for (const [conceptId, value] of grouped) {
    const evidenceCount = value.correct + value.incorrect;
    if (!evidenceCount) continue;
    const mastery = (value.correct + 1.4) / (evidenceCount + 2.8);
    const confidence = Math.min(0.95, evidenceCount / (evidenceCount + 5));
    await prisma.learnerConceptState.upsert({
      where: { userId_conceptId: { userId, conceptId } },
      create: { userId, conceptId, mastery, confidence, evidenceCount, correctCount: value.correct, incorrectCount: value.incorrect, lastPracticedAt: value.latest, nextReviewAt: nextReviewDate(mastery) },
      update: { mastery, confidence, evidenceCount, correctCount: value.correct, incorrectCount: value.incorrect, lastPracticedAt: value.latest, nextReviewAt: nextReviewDate(mastery) },
    });
  }
}

export async function recordLearningEvent(params: {
  userId: string;
  action: string;
  objectType: string;
  objectId: string;
  result?: string;
  context?: Record<string, unknown>;
  durationMs?: number;
}) {
  return prisma.learningEvent.create({
    data: {
      userId: params.userId,
      action: params.action,
      objectType: params.objectType,
      objectId: params.objectId,
      result: params.result,
      context: params.context ? JSON.stringify(params.context) : null,
      durationMs: params.durationMs,
    },
  });
}
