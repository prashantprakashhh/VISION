import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { recordLearningEvent } from "@/lib/learner-model";

export async function POST(req: NextRequest, { params }: { params: Promise<{ attemptId: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { attemptId } = await params;
  const { questionId } = await req.json();

  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: { assignment: { include: { mock: true } } },
  });

  if (!attempt || attempt.studentId !== userId) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }
  if (attempt.completedAt) {
    return NextResponse.json({ error: "Attempt already completed" }, { status: 400 });
  }

  const hintsUsed: string[] = JSON.parse(attempt.hintsUsed);
  const maxHints = Math.max(1, Math.floor(attempt.totalQuestions / 10));

  if (hintsUsed.length >= maxHints) {
    return NextResponse.json({ error: "No hints remaining", hintsRemaining: 0 }, { status: 400 });
  }
  if (hintsUsed.includes(questionId)) {
    const question = await prisma.question.findFirst({ where: { id: questionId, mockId: attempt.assignment.mockId } });
    return NextResponse.json({ hint: question?.hint, hintsRemaining: maxHints - hintsUsed.length });
  }

  const question = await prisma.question.findFirst({ where: { id: questionId, mockId: attempt.assignment.mockId } });
  if (!question) return NextResponse.json({ error: "Question not found" }, { status: 404 });

  hintsUsed.push(questionId);
  await prisma.attempt.update({
    where: { id: attemptId },
    data: { hintsUsed: JSON.stringify(hintsUsed) },
  });
  await prisma.attemptResponse.updateMany({ where: { attemptId, questionId }, data: { hintUsed: true } });
  await recordLearningEvent({ userId, action: "USED_HINT", objectType: "QUESTION", objectId: questionId, context: { attemptId } });

  return NextResponse.json({
    hint: question.hint ?? "Think carefully about the key terms in the question.",
    hintsRemaining: maxHints - hintsUsed.length,
    hintsUsed: hintsUsed.length,
    maxHints,
  });
}
