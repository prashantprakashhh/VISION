import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { parseDifficultyMix } from "@/lib/generation";
import { GenerationError, generateWebMock, validateTopics } from "@/lib/mock-generation";

const PRACTICE_LENGTHS = [10, 15, 20, 25];
const HOURLY_LIMIT = 4;

/**
 * POST /api/practice: a student generates a private practice paper.
 * The mock is self-assigned (teacherId = studentId), so it never appears in a teacher's queue
 * but flows through the normal attempt, results and learner-model pipeline.
 */
export async function POST(req: NextRequest) {
  const traceId = `prc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized", traceId }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role !== "STUDENT") return NextResponse.json({ error: "Practice papers are for student accounts", traceId }, { status: 403 });

  const limit = rateLimit(`practice:${userId}`, HOURLY_LIMIT, 60 * 60 * 1000);
  if (!limit.allowed) {
    const minutes = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 60_000));
    return NextResponse.json({ error: `You've used this hour's ${HOURLY_LIMIT} practice papers. Try again in ${minutes} min.`, traceId }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON body", traceId }, { status: 400 });

  try {
    const examType = String(body.examType ?? "");
    const subjects = validateTopics(examType, body.topics);
    if (subjects.length > 12) throw new GenerationError("Pick up to 12 topics for a practice paper", 400);
    const requested = Math.round(Number(body.questionCount) || 15);
    const questionCount = PRACTICE_LENGTHS.includes(requested) ? requested : 15;

    const result = await generateWebMock({ userId, examType, subjects, questionCount, difficulty: parseDifficultyMix(body.difficulty), purpose: "PRACTICE", traceId });
    const assignment = await prisma.$transaction(async (tx) => {
      await tx.mock.update({ where: { id: result.mock.id }, data: { status: "PUBLISHED" } });
      return tx.assignment.create({ data: { mockId: result.mock.id, studentId: userId, teacherId: userId }, select: { id: true } });
    });

    return NextResponse.json({ assignmentId: assignment.id, questionCount: result.questionCount, remaining: limit.remaining, traceId });
  } catch (error) {
    const status = error instanceof GenerationError ? error.status : 500;
    if (status >= 500) console.error(`[practice:${traceId}]`, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not build the practice paper", traceId }, { status });
  }
}
