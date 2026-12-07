import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { parseDifficultyMix } from "@/lib/generation";
import { GenerationError, generateWebMock, validateTopics } from "@/lib/mock-generation";

/** POST /api/generate/web — teacher/admin web-grounded mock generation. */
export async function POST(req: NextRequest) {
  const traceId = `gen_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized", traceId }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role !== "TEACHER" && user?.role !== "ADMIN") return NextResponse.json({ error: "Teacher or admin role required", traceId }, { status: 403 });
  if (!rateLimit(`generation:${userId}`, 6, 60 * 60 * 1000).allowed) return NextResponse.json({ error: "Hourly generation limit reached", traceId }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON body", traceId }, { status: 400 });

  try {
    const examType = String(body.examType ?? "");
    const subjects = validateTopics(examType, body.subjects ?? body.subject);
    const result = await generateWebMock({
      userId,
      examType,
      subjects,
      questionCount: Math.min(100, Math.max(1, Math.round(Number(body.questionCount) || 10))),
      difficulty: parseDifficultyMix(body.difficulty),
      title: typeof body.mockTitle === "string" ? body.mockTitle : undefined,
      traceId,
    });
    return NextResponse.json({ ...result, traceId });
  } catch (error) {
    const status = error instanceof GenerationError ? error.status : 500;
    if (status >= 500) console.error(`[generate/web:${traceId}]`, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Generation failed", traceId }, { status });
  }
}
