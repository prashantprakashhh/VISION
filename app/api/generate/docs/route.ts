import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { buildDocumentPrompt, buildDocumentSystemPrompt } from "@/lib/prompts";
import { formatEvidenceContext, retrieveForMock } from "@/lib/rag";
import { getSemanticContext } from "@/lib/semantic-layer";
import { splitTopics } from "@/lib/semantic-ids";
import { filterDuplicateQuestions } from "@/lib/question-quality";
import { ensurePromptVersion, finishAIRun, startAIRun } from "@/lib/ai-observability";
import { rateLimit } from "@/lib/rate-limit";
import {
  generationProfile,
  isStructurallyValid,
  normalizeCognitiveLevel,
  normalizeDifficulty,
  normalizeQuestionType,
  normalizeSvg,
  parseDifficultyMix,
  parseModelJson,
  responseText,
  GEMINI_MODEL,
} from "@/lib/generation";

const PROMPT_VERSION = 3;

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

  const exam = EXAM_CATALOG[mock.examType] ?? EXAM_CATALOG.CUSTOM;
  const profile = generationProfile(exam, parseDifficultyMix(body.difficulty));
  const systemPrompt = buildDocumentSystemPrompt(profile);
  const promptKey = `document-question-generation/${exam.id}`;
  const selectedNames = splitTopics(mock.subject);
  const semantic = await getSemanticContext(mock.examType, selectedNames);
  const query = `${mock.examType} ${selectedNames.join(" ")} high-yield concepts misconceptions applications exam questions`;

  await ensurePromptVersion({ key: promptKey, version: PROMPT_VERSION, content: systemPrompt, model: GEMINI_MODEL });
  const run = await startAIRun({ userId, operation: "GENERATE_DOCUMENT_QUIZ", model: GEMINI_MODEL, promptKey, promptVersion: PROMPT_VERSION });

  try {
    const evidence = await retrieveForMock({ mockId, query, topK: Math.min(24, Math.max(10, questionCount * 2)), traceId: run.traceId, aiRunId: run.id });
    if (!evidence.length) throw new Error("No relevant evidence could be retrieved from the indexed documents");

    const prompt = buildDocumentPrompt(
      profile,
      formatEvidenceContext(evidence),
      questionCount,
      mock.documents.map((document) => document.fileName).join(", "),
      semantic.concepts,
    );
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        maxOutputTokens: 32768,
        temperature: 0.45,
      },
    });

    const parsed = parseModelJson(responseText(response));
    const allowedConcepts = new Set(semantic.concepts.map((concept) => concept.id));
    const evidenceById = new Map(evidence.map((item) => [item.evidenceId, item]));
    const structurallyValid = (parsed.mcqs ?? []).filter((question) => isStructurallyValid(question) && question.evidenceIds?.some((id) => evidenceById.has(id)));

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
            difficulty: normalizeDifficulty(question.difficulty, profile.allowedDifficulties),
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
          aiModel: GEMINI_MODEL,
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
