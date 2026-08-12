import { auth } from "@/lib/google-auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { retrieveForMock } from "@/lib/rag";
import { finishAIRun, startAIRun } from "@/lib/ai-observability";
import { rateLimit } from "@/lib/rate-limit";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8000";

async function proxy(req: NextRequest, path: string) {
  const { getToken, userId } = await auth();
  const token = await getToken();
  if (!token || !userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`persona-chat:${userId}`, 60, 10 * 60 * 1000).allowed) return NextResponse.json({ error: "Tutor message limit reached. Try again shortly." }, { status: 429 });

  const url = `${BACKEND}${path}`;
  const payload = await req.json();
  const message = String(payload.message ?? "").slice(0, 2_000);
  const run = await startAIRun({ userId, operation: "PERSONA_CHAT", model: "gemini-3.5-flash" });
  const evidence: Array<{ id: string; file: string; page: number | null; content: string }> = [];

  if (/\b(explain|what|why|how|concept|formula|difference|derive|mechanism|solve|understand)\b/i.test(message)) {
    const assignments = await prisma.assignment.findMany({
      where: { studentId: userId, mock: { documents: { some: { status: "READY" } } } },
      select: { mockId: true },
      orderBy: { assignedAt: "desc" },
      take: 3,
    });
    for (const assignment of assignments) {
      const retrieved = await retrieveForMock({ mockId: assignment.mockId, query: message, topK: 3, traceId: run.traceId, aiRunId: run.id });
      for (const item of retrieved) {
        if (!evidence.some((existing) => existing.content === item.content)) {
          evidence.push({ id: `E${evidence.length + 1}`, file: item.fileName, page: item.pageNumber, content: item.content });
        }
      }
    }
  }

  const body = JSON.stringify({
    ...payload,
    message,
    knowledge_context: evidence.map((item) => `[${item.id}] ${item.file}${item.page ? `, page ${item.page}` : ""}\n${item.content}`).join("\n\n"),
  });

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body,
    });

    const data = await res.json().catch(() => ({}));
    await finishAIRun(run, { status: res.ok ? "SUCCEEDED" : "FAILED", validation: { evidenceCount: evidence.length, backendStatus: res.status }, error: res.ok ? undefined : data.error ?? data.detail });
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    await finishAIRun(run, { status: "FAILED", error });
    throw error;
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ personaId: string }> }
) {
  const { personaId } = await params;
  return proxy(req, `/api/persona/${personaId}/chat`);
}
