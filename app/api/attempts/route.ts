import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { recordAttemptOutcome, recordLearningEvent } from "@/lib/learner-model";
import { awardAttemptAchievement } from "@/lib/achievements";

// POST: Start or submit an attempt
export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { assignmentId, action, answers } = await req.json();

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { mock: { include: { questions: true } } },
  });
  if (!assignment || assignment.studentId !== userId) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }

  if (action === "start") {
    if (!assignment.mock.questions.length) return NextResponse.json({ error: "This mock has no questions" }, { status: 400 });
    const existing = await prisma.attempt.findUnique({ where: { assignmentId } });
    if (existing?.completedAt) return NextResponse.json({ error: "Attempt already completed" }, { status: 409 });
    if (existing) return NextResponse.json({ attempt: existing, deadline: new Date(existing.startedAt.getTime() + assignment.mock.durationMinutes * 60_000) });

    const attempt = await prisma.attempt.create({
      data: {
        assignmentId,
        studentId: userId,
        totalQuestions: assignment.mock.totalQuestions,
      },
    });

    await prisma.assignment.update({ where: { id: assignmentId }, data: { status: "IN_PROGRESS" } });
    await recordLearningEvent({ userId, action: "STARTED", objectType: "ATTEMPT", objectId: attempt.id, context: { assignmentId, mockId: assignment.mockId } });
    return NextResponse.json({ attempt, deadline: new Date(attempt.startedAt.getTime() + assignment.mock.durationMinutes * 60_000) });
  }

  const attempt = await prisma.attempt.findUnique({ where: { assignmentId } });
  if (!attempt) return NextResponse.json({ error: "Start the attempt first" }, { status: 409 });
  if (attempt.completedAt) return NextResponse.json({ error: "Attempt already completed" }, { status: 409 });

  const deadline = attempt.startedAt.getTime() + assignment.mock.durationMinutes * 60_000;
  const parsedAnswers: Record<string, number> = answers && typeof answers === "object" ? answers : {};
  const validQuestionIds = new Set(assignment.mock.questions.map((question) => question.id));
  const sanitizedAnswers = Object.fromEntries(Object.entries(parsedAnswers).filter(([questionId, selected]) => validQuestionIds.has(questionId) && Number.isInteger(selected) && selected >= 0 && selected <= 3));

  if (action === "save") {
    if (Date.now() > deadline + 15_000) return NextResponse.json({ error: "Time expired", deadline: new Date(deadline) }, { status: 409 });
    const saved = await prisma.attempt.update({ where: { assignmentId }, data: { answers: JSON.stringify(sanitizedAnswers) } });
    return NextResponse.json({ attempt: saved, deadline: new Date(deadline) });
  }

  if (action === "submit") {
    const questions = assignment.mock.questions;
    let correct = 0;
    let incorrect = 0;
    let skipped = 0;

    for (const q of questions) {
      const selected = sanitizedAnswers[q.id];
      if (selected === undefined || selected === null) skipped++;
      else if (selected === q.correctAnswer) correct++;
      else incorrect++;
    }

    const score = Math.round((correct / questions.length) * 100);

    const elapsedSecs = Math.max(0, Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000));
    const submitted = await prisma.attempt.update({
      where: { assignmentId },
      data: {
        answers: JSON.stringify(sanitizedAnswers),
        score,
        correct,
        incorrect,
        skipped,
        timeTakenSecs: Math.min(assignment.mock.durationMinutes * 60, elapsedSecs),
        completedAt: new Date(),
      },
    });

    await prisma.assignment.update({ where: { id: assignmentId }, data: { status: "COMPLETED" } });
    try {
      await recordAttemptOutcome({
        attemptId: submitted.id,
        studentId: userId,
        answers: sanitizedAnswers,
        questions: questions.map(({ id, correctAnswer }) => ({ id, correctAnswer })),
        hintsUsed: JSON.parse(submitted.hintsUsed || "[]"),
        timeTakenSecs: submitted.timeTakenSecs,
      });
    } catch (learningError) {
      console.error("[attempts] Failed to update semantic learner state", learningError);
    }
    let achievement = null;
    try {
      achievement = await awardAttemptAchievement({ userId, attemptId: submitted.id, score });
    } catch (achievementError) {
      console.error("[attempts] Failed to settle achievement points", achievementError);
    }
    return NextResponse.json({ attempt: submitted, achievement });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
