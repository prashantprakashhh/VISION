import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { curriculumPromptContext } from "@/lib/curriculum/graph";
import { buildWebSearchPrompt, buildWebSearchSystemPrompt } from "@/lib/prompts";
import { getSemanticContext } from "@/lib/semantic-layer";
import { joinTopics } from "@/lib/semantic-ids";
import { filterDuplicateQuestions } from "@/lib/question-quality";
import { ensurePromptVersion, finishAIRun, startAIRun } from "@/lib/ai-observability";
import {
  generationProfile,
  isStructurallyValid,
  normalizeCognitiveLevel,
  normalizeDifficulty,
  normalizeQuestionType,
  normalizeSvg,
  parseModelJson,
  responseText,
  type DifficultyMix,
  type GeneratedPayload,
  GEMINI_MODEL,
} from "@/lib/generation";

export const GENERATION_MODEL = GEMINI_MODEL;
const PROMPT_VERSION = 3;
// Estimated list pricing per 1M tokens; grounding calls are billed separately.
const INPUT_COST_PER_M = 0.075;
const OUTPUT_COST_PER_M = 0.3;

export class GenerationError extends Error {
  constructor(message: string, readonly status = 500) {
    super(message);
  }
}

export interface WebMockRequest {
  userId: string;
  examType: string;
  subjects: string[];
  questionCount: number;
  difficulty: DifficultyMix;
  title?: string;
  /** Practice mocks are private to the student who generated them. */
  purpose?: "TEACHER" | "PRACTICE";
  traceId: string;
}

export function validateTopics(examType: string, subjects: unknown): string[] {
  const exam = EXAM_CATALOG[examType];
  if (!exam) throw new GenerationError("Unknown exam type", 400);
  const list = (Array.isArray(subjects) ? subjects : [subjects]).map((item) => String(item ?? "").trim()).filter(Boolean);
  const unique = [...new Set(list)];
  if (!unique.length) throw new GenerationError("Choose at least one topic", 400);
  if (unique.length > 40) throw new GenerationError("Choose at most 40 topics", 400);
  if (unique.some((item) => item.length > 300)) throw new GenerationError("Each topic must be 300 characters or fewer", 400);
  return unique;
}

/** Research, generate, validate, de-duplicate and persist a web-grounded mock. */
export async function generateWebMock(request: WebMockRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GenerationError("Question generation is not configured (GEMINI_API_KEY missing)", 503);

  const exam = EXAM_CATALOG[request.examType];
  if (!exam) throw new GenerationError("Unknown exam type", 400);
  const { examType, subjects, questionCount, userId } = request;
  const profile = generationProfile(exam, request.difficulty);

  const semantic = await getSemanticContext(examType, subjects);
  const [acceptedUpdates, acceptedRules, recentQuestions] = await Promise.all([
    prisma.aIUpdate.findMany({ where: { examType, status: "ACCEPTED" }, select: { proposedPromptChange: true } }),
    prisma.examPatternRule.findMany({ where: { examVersionId: semantic.examVersionId, reviewStatus: "APPROVED" }, select: { statement: true } }),
    prisma.question.findMany({ where: { mock: { examType } }, select: { questionText: true, fingerprint: true }, orderBy: { mock: { createdAt: "desc" } }, take: 1_000 }),
  ]);

  const systemPrompt = buildWebSearchSystemPrompt(profile, [...acceptedRules.map((rule) => rule.statement), ...acceptedUpdates.map((update) => update.proposedPromptChange)]);
  const userPrompt = buildWebSearchPrompt(
    profile,
    subjects,
    questionCount,
    semantic.concepts,
    recentQuestions.slice(0, 30).map((item) => item.questionText),
    exam.school ? curriculumPromptContext(examType, subjects) : undefined,
  );

  const promptKey = `web-question-generation/${examType}`;
  await ensurePromptVersion({ key: promptKey, version: PROMPT_VERSION, content: systemPrompt, model: GENERATION_MODEL });
  const run = await startAIRun({ userId, operation: request.purpose === "PRACTICE" ? "GENERATE_PRACTICE_QUIZ" : "GENERATE_WEB_QUIZ", model: GENERATION_MODEL, promptKey, promptVersion: PROMPT_VERSION, traceId: request.traceId });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const call = (contents: string, temperature: number) =>
      ai.models.generateContent({ model: GENERATION_MODEL, contents, config: { systemInstruction: systemPrompt, tools: [{ googleSearch: {} }], maxOutputTokens: 32768, temperature } });

    let response = await call(userPrompt, 0.7);
    let inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
    let outputTokens = response.usageMetadata?.candidatesTokenCount ?? 0;
    let data: GeneratedPayload;
    try {
      data = parseModelJson(responseText(response));
    } catch {
      // One stricter retry: compact JSON, no diagrams — the most common cause of broken output.
      response = await call(`${userPrompt}\n\nRETRY: return compact valid JSON only, set every diagramSvg to null, keep every string on one line.`, 0.25);
      inputTokens += response.usageMetadata?.promptTokenCount ?? 0;
      outputTokens += response.usageMetadata?.candidatesTokenCount ?? 0;
      data = parseModelJson(responseText(response));
    }

    const valid = (data.mcqs ?? []).filter(isStructurallyValid);
    const quality = filterDuplicateQuestions(valid, recentQuestions);
    if (!quality.accepted.length) throw new GenerationError("Every generated question failed validation or duplicated an existing one. Try different topics.", 422);

    const totalCostUsd = (inputTokens / 1e6) * INPUT_COST_PER_M + (outputTokens / 1e6) * OUTPUT_COST_PER_M;
    const allowedConceptIds = new Set(semantic.concepts.map((concept) => concept.id));
    const accepted = quality.accepted;
    const defaultTitle = `${exam.name} · ${subjects.length > 1 ? `${subjects.length} topics` : subjects[0].split("—").pop()!.trim()}`;

    const mock = await prisma.mock.create({
      data: {
        title: request.title?.trim().slice(0, 140) || defaultTitle,
        examType,
        subject: joinTopics(subjects),
        sourceMode: "WEB_SEARCH",
        totalQuestions: accepted.length,
        durationMinutes: Math.max(5, Math.ceil((accepted.length / exam.defaultQuestions) * exam.defaultDurationMinutes)),
        createdById: userId,
        examVersionId: semantic.examVersionId,
        aiModel: GENERATION_MODEL,
        inputTokens,
        outputTokens,
        totalCostUsd,
        questions: {
          create: accepted.map((question, index) => ({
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
            source: question.source ?? null,
            orderIndex: index,
            fingerprint: question.fingerprint,
            cognitiveLevel: normalizeCognitiveLevel(question.cognitiveLevel),
          })),
        },
      },
    });

    const created = await prisma.question.findMany({ where: { mockId: mock.id }, select: { id: true, orderIndex: true } });
    const mappings = created.flatMap((question) => {
      const generated = accepted[question.orderIndex];
      const fallback = semantic.concepts[question.orderIndex % Math.max(semantic.concepts.length, 1)];
      const conceptId = generated?.conceptId && allowedConceptIds.has(generated.conceptId) ? generated.conceptId : fallback?.id;
      return conceptId ? [{ questionId: question.id, conceptId, source: "GENERATOR" }] : [];
    });
    if (mappings.length) await prisma.questionConcept.createMany({ data: mappings });

    // Model-proposed pattern notes only enter prompts after an admin accepts them.
    if (request.purpose !== "PRACTICE" && data.aiLearning?.newTrends && data.aiLearning.proposedPromptAddition) {
      await recordLearning(examType, exam.name, subjects, semantic.examVersionId, data.aiLearning.newTrends, data.aiLearning.proposedPromptAddition);
    }

    await finishAIRun(run, { status: "SUCCEEDED", inputTokens, outputTokens, costUsd: totalCostUsd, validation: { requested: questionCount, generated: data.mcqs?.length ?? 0, accepted: accepted.length, duplicateRejected: quality.rejected.length } });
    return { mock, questionCount: accepted.length, duplicateRejected: quality.rejected.length };
  } catch (error) {
    await finishAIRun(run, { status: "FAILED", error });
    throw error;
  }
}

async function recordLearning(examType: string, examName: string, subjects: string[], examVersionId: string, trends: string, addition: string) {
  const update = await prisma.aIUpdate.create({ data: { examType, subject: joinTopics(subjects), updateContent: trends, proposedPromptChange: addition } });
  await prisma.examPatternRule.create({ data: { examVersionId, ruleType: "MODEL_DISCOVERED_PATTERN", statement: addition, confidence: 0.5, reviewStatus: "PENDING" } });
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  if (!admins.length) return;
  await prisma.notification.createMany({
    data: admins.map((admin) => ({
      userId: admin.id,
      title: "Pattern note awaiting review",
      message: `New ${examName} pattern note from a generation run. Review it in AI Updates.`,
      type: "ai_update",
      metadata: JSON.stringify({ aiUpdateId: update.id }),
    })),
  });
}
