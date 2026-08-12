import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { jsonrepair } from "jsonrepair";
import { prisma } from "@/lib/prisma";
import { DOCUMENT_SYSTEM_PROMPT, buildDocumentPrompt } from "@/lib/prompts";
import { formatEvidenceContext, retrieveForMock } from "@/lib/rag";
import { getSemanticContext } from "@/lib/semantic-layer";
import { filterDuplicateQuestions } from "@/lib/question-quality";
import { ensurePromptVersion, finishAIRun, startAIRun } from "@/lib/ai-observability";
import { sanitizeSvgMarkup } from "@/lib/svg-safety";
import { rateLimit } from "@/lib/rate-limit";

const MODEL = "gemini-3.5-flash";
const PROMPT_KEY = "document-question-generation";
const PROMPT_VERSION = 2;

type GeneratedQuestion = {
  question: string;
  options: string[];
  correctAnswer: number;
  questionType?: string;
  difficulty?: string;
  diagramSvg?: string | null;
  expectedAnswer?: string | null;
  explanation: string;
  hint?: string;
  memoryTip?: string;
  evidenceIds?: string[];
  conceptId?: string;
  cognitiveLevel?: string;
};

function parseJSON(text: string): { mcqs?: GeneratedQuestion[] } {
  const stripped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  return JSON.parse(jsonrepair(stripped));
}

function normalizeQuestionType(value?: string): string {
  return value?.toUpperCase().trim() === "SUBJECTIVE" ? "SUBJECTIVE" : "OBJECTIVE";
}

function normalizeDifficulty(value?: string): string {
  return value?.toUpperCase().trim() === "TOUGH" ? "TOUGH" : "MEDIUM";
}

function normalizeCognitiveLevel(value?: string): string {
  const normalized = value?.toUpperCase().trim();
  return ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE"].includes(normalized ?? "") ? normalized! : "APPLY";
}

function normalizeSvg(value?: string | null): string | null {
  return sanitizeSvgMarkup(value);
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`generation:${userId}`, 6, 60 * 60 * 1000).allowed) return NextResponse.json({ error: "Hourly generation limit reached" }, { status: 429 });
  if (!process.env.GEMINI_API_KEY) return NextResponse.json({ error: "GEMINI_API_KEY is not set" }, { status: 500 });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "Teacher or Admin role required" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const mockId = String(body.mockId ?? "");
  const questionCount = Math.min(100, Math.max(1, Number(body.questionCount ?? 10)));
  if (!mockId) return NextResponse.json({ error: "mockId is required" }, { status: 400 });

  const mock = await prisma.mock.findUnique({ where: { id: mockId }, include: { documents: true } });
  if (!mock) return NextResponse.json({ error: "Mock not found" }, { status: 404 });
  if (mock.createdById !== userId && user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!mock.documents.length) return NextResponse.json({ error: "No documents uploaded" }, { status: 400 });

  const notReady = mock.documents.filter((document) => document.status !== "READY");
  if (notReady.length) {
    return NextResponse.json({
      error: notReady.some((document) => document.status === "FAILED")
        ? "One or more documents failed ingestion. Remove them and upload again."
        : "Documents are still being indexed. Please try again shortly.",
      documents: notReady.map(({ id, fileName, status, errorMessage }) => ({ id, fileName, status, errorMessage })),
    }, { status: 409 });
  }

  const selectedNames = mock.subject?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
  const semantic = await getSemanticContext(mock.examType, selectedNames);
  const query = `${mock.examType} ${selectedNames.join(" ")} high-yield concepts misconceptions applications exam questions`;

  await ensurePromptVersion({ key: PROMPT_KEY, version: PROMPT_VERSION, content: DOCUMENT_SYSTEM_PROMPT, model: MODEL });
  const run = await startAIRun({ userId, operation: "GENERATE_DOCUMENT_QUIZ", model: MODEL, promptKey: PROMPT_KEY, promptVersion: PROMPT_VERSION });

  try {
    const evidence = await retrieveForMock({ mockId, query, topK: Math.min(24, Math.max(10, questionCount * 2)), traceId: run.traceId, aiRunId: run.id });
    if (!evidence.length) throw new Error("No relevant evidence could be retrieved from the indexed documents");

    const prompt = buildDocumentPrompt(
      formatEvidenceContext(evidence),
      questionCount,
      mock.documents.map((document) => document.fileName).join(", "),
      semantic.concepts,
    );
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        systemInstruction: DOCUMENT_SYSTEM_PROMPT,
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        maxOutputTokens: 32768,
        temperature: 0.45,
      },
    });

    const parsed = parseJSON(response.text ?? "");
    const allowedConcepts = new Set(semantic.concepts.map((concept) => concept.id));
    const evidenceById = new Map(evidence.map((item) => [item.evidenceId, item]));
    const structurallyValid = (parsed.mcqs ?? []).filter((question) =>
      question.question?.trim() &&
      Array.isArray(question.options) && question.options.length === 4 &&
      Number.isInteger(question.correctAnswer) && question.correctAnswer >= 0 && question.correctAnswer <= 3 &&
      question.explanation?.trim() &&
      question.evidenceIds?.some((id) => evidenceById.has(id))
    );

    const existing = await prisma.question.findMany({
      where: { mock: { examType: mock.examType }, mockId: { not: mockId } },
      select: { questionText: true, fingerprint: true },
      take: 1_000,
    });
    const quality = filterDuplicateQuestions(structurallyValid, existing);
    if (!quality.accepted.length) throw new Error("All generated questions failed evidence or duplicate validation");

    await prisma.$transaction(async (tx) => {
      await tx.question.deleteMany({ where: { mockId } });
      for (let index = 0; index < quality.accepted.length; index += 1) {
        const question = quality.accepted[index];
        const fallbackConcept = semantic.concepts[index % Math.max(semantic.concepts.length, 1)];
        const selectedConceptId = question.conceptId && allowedConcepts.has(question.conceptId) ? question.conceptId : fallbackConcept?.id;
        const cited = [...new Set(question.evidenceIds ?? [])]
          .map((id) => evidenceById.get(id))
          .filter((item): item is NonNullable<typeof item> => Boolean(item));
        const created = await tx.question.create({
          data: {
            mockId,
            questionText: question.question,
            options: JSON.stringify(question.options),
            correctAnswer: question.correctAnswer,
            questionType: normalizeQuestionType(question.questionType),
            difficulty: normalizeDifficulty(question.difficulty),
            diagramSvg: normalizeSvg(question.diagramSvg),
            expectedAnswer: question.expectedAnswer ?? null,
            explanation: question.explanation,
            hint: question.hint ?? null,
            memoryTip: question.memoryTip ?? null,
            source: cited.map((item) => `${item.fileName}${item.pageNumber ? ` p.${item.pageNumber}` : ""}`).join("; "),
            orderIndex: index,
            fingerprint: question.fingerprint,
            cognitiveLevel: normalizeCognitiveLevel(question.cognitiveLevel),
          },
        });
        if (selectedConceptId) {
          await tx.questionConcept.create({ data: { questionId: created.id, conceptId: selectedConceptId, source: "GENERATOR" } });
        }
        for (const item of cited) {
          await tx.questionEvidence.create({
            data: { questionId: created.id, chunkId: item.chunkId, purpose: "ANSWER", pageNumber: item.pageNumber, confidence: Math.min(1, Math.max(0, item.combinedScore * 20)) },
          });
        }
      }
      await tx.mock.update({
        where: { id: mockId },
        data: {
          totalQuestions: quality.accepted.length,
          examVersionId: semantic.examVersionId,
          aiModel: MODEL,
          inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
        },
      });
    });

    await finishAIRun(run, {
      status: "SUCCEEDED",
      inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
      validation: { requested: questionCount, generated: parsed.mcqs?.length ?? 0, accepted: quality.accepted.length, duplicateRejected: quality.rejected.length, evidenceCount: evidence.length },
    });
    return NextResponse.json({ questionCount: quality.accepted.length, traceId: run.traceId, rejectedDuplicates: quality.rejected.length });
  } catch (error) {
    await finishAIRun(run, { status: "FAILED", error });
    console.error(`[generate/docs:${run.traceId}]`, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to generate questions", traceId: run.traceId }, { status: 500 });
  }
}
