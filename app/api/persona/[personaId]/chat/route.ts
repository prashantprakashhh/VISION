import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL, backendToken } from "@/lib/backend-proxy";
import { finishAIRun, startAIRun } from "@/lib/ai-observability";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { prisma } from "@/lib/prisma";
import { retrieveForMock } from "@/lib/rag";
import { rateLimit } from "@/lib/rate-limit";
import { GEMINI_MODEL } from "@/lib/generation";

type Params = { params: Promise<{ personaId: string }> };
type Evidence = { id: string; file: string; page: number | null; content: string };

const MAX_MESSAGE = 2_000;

/** What VISION knows about the learner: target exam and the concepts the learner model flags as weak or due. */
async function learnerContext(userId: string): Promise<string> {
  const [profile, weak] = await Promise.all([
    prisma.coachProfile.findUnique({ where: { userId }, select: { targetExam: true, currentLevel: true } }),
    prisma.learnerConceptState.findMany({
      where: { userId, evidenceCount: { gt: 0 }, mastery: { lt: 0.6 }, concept: { level: "TOPIC" } },
      select: { mastery: true, concept: { select: { name: true, examId: true } } },
      orderBy: { mastery: "asc" },
      take: 6,
    }),
  ]);
  const lines: string[] = [];
  if (profile?.targetExam) {
    const exam = EXAM_CATALOG[profile.targetExam];
    lines.push(`Preparing for: ${exam?.name ?? profile.targetExam}${profile.currentLevel ? ` (self-rated ${profile.currentLevel.toLowerCase()})` : ""}`);
  }
  if (weak.length) {
    lines.push("Weakest concepts by mastery:");
    for (const state of weak) lines.push(`- ${state.concept.name} (${state.concept.examId}): ${Math.round(state.mastery * 100)}%`);
  }
  return lines.join("\n");
}

/** Pull matching passages from documents attached to the learner's recent assignments. */
async function curriculumEvidence(userId: string, query: string, trace: { traceId: string; aiRunId: string }): Promise<Evidence[]> {
  if (query.split(/\s+/).length < 3) return [];
  const assignments = await prisma.assignment.findMany({
    where: { studentId: userId, mock: { documents: { some: { status: "READY" } } } },
    select: { mockId: true },
    orderBy: { assignedAt: "desc" },
    take: 3,
  });
  const batches = await Promise.all(
    assignments.map((assignment) =>
      retrieveForMock({ mockId: assignment.mockId, query, topK: 3, ...trace }).catch(() => []),
    ),
  );
  const evidence: Evidence[] = [];
  for (const item of batches.flat()) {
    if (evidence.length >= 6 || evidence.some((existing) => existing.content === item.content)) continue;
    evidence.push({ id: `E${evidence.length + 1}`, file: item.fileName, page: item.pageNumber, content: item.content });
  }
  return evidence;
}

export async function POST(req: NextRequest, { params }: Params) {
  const { personaId } = await params;
  const { userId, token } = await backendToken();
  if (!token || !userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`persona-chat:${userId}`, 60, 10 * 60 * 1000).allowed) {
    return NextResponse.json({ error: "You've sent a lot of messages. Take a breather and try again in a few minutes." }, { status: 429 });
  }

  const payload = await req.json().catch(() => ({}));
  const message = String(payload.message ?? "").trim().slice(0, MAX_MESSAGE);
  const sessionId = String(payload.session_id ?? "");
  if (!message || !sessionId) return NextResponse.json({ error: "Message and session are required." }, { status: 400 });

  const run = await startAIRun({ userId, operation: "PERSONA_CHAT", model: GEMINI_MODEL });
  const [learner, evidence] = await Promise.all([
    learnerContext(userId).catch(() => ""),
    curriculumEvidence(userId, message, { traceId: run.traceId, aiRunId: run.id }).catch(() => [] as Evidence[]),
  ]);

  let upstream: Response;
  try {
    upstream = await fetch(`${BACKEND_URL}/api/persona/${encodeURIComponent(personaId)}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        session_id: sessionId,
        message,
        learner_context: learner || undefined,
        knowledge_context: evidence.length
          ? evidence.map((item) => `[${item.id}] ${item.file}${item.page ? `, page ${item.page}` : ""}\n${item.content}`).join("\n\n")
          : undefined,
      }),
      signal: req.signal,
      cache: "no-store",
    });
  } catch (error) {
    await finishAIRun(run, { status: req.signal.aborted ? "CANCELLED" : "FAILED", error });
    return NextResponse.json({ error: "Tutor service is unavailable. Please try again." }, { status: 503 });
  }

  if (!upstream.ok || !upstream.body) {
    const data = await upstream.json().catch(() => ({}));
    const error = typeof data.detail === "string" ? data.detail : data.error ?? "The tutor couldn't respond.";
    await finishAIRun(run, { status: "FAILED", error, validation: { backendStatus: upstream.status } });
    return NextResponse.json({ error }, { status: upstream.status });
  }

  let failed = false;
  const decoder = new TextDecoder();
  const relay = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      if (!failed && decoder.decode(chunk, { stream: true }).includes('"type": "error"')) failed = true;
      controller.enqueue(chunk);
    },
    async flush() {
      await finishAIRun(run, { status: failed ? "FAILED" : "SUCCEEDED", validation: { evidenceCount: evidence.length, learnerContext: Boolean(learner) } });
    },
  });

  return new Response(upstream.body.pipeThrough(relay), {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
