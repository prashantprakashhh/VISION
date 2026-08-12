import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { buildWebSearchSystemPrompt, buildWebSearchPrompt } from "@/lib/prompts";
import { jsonrepair } from "jsonrepair";
import { getSemanticContext } from "@/lib/semantic-layer";
import { filterDuplicateQuestions } from "@/lib/question-quality";
import { ensurePromptVersion, finishAIRun, startAIRun } from "@/lib/ai-observability";
import { sanitizeSvgMarkup } from "@/lib/svg-safety";
import { rateLimit } from "@/lib/rate-limit";

/** Robustly extract the first complete JSON object from any AI response text.
 *  Handles markdown code fences, preamble text, and trailing commentary. */
function extractJSON(text: string): string | null {
  // 1. Strip markdown code fences (```json ... ``` or ``` ... ```)
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const cleaned = fenceMatch ? fenceMatch[1].trim() : text;

  // 2. Find the first '{' and walk matching braces to find the full object
  const start = cleaned.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  for (let i = start; i < cleaned.length; i++) {
    if (cleaned[i] === "{") depth++;
    else if (cleaned[i] === "}") {
      depth--;
      if (depth === 0) {
        const candidate = cleaned.slice(start, i + 1);

        // Simple validation: just check if it looks like JSON (has quotes and colons)
        // Don't be too strict - let jsonrepair handle the rest
        const snippet = candidate.slice(0, 300);
        const hasQuotes = snippet.includes('"');
        const hasColons = snippet.includes(':');

        // Reject obvious non-JSON (like C code with only semicolons, no quotes)
        if (hasQuotes && hasColons) {
          return candidate;  // Looks like JSON
        }

        // If no quotes at all, it's probably code, not JSON - keep searching
        if (!hasQuotes) continue;

        // Otherwise return it anyway and let jsonrepair try to fix it
        return candidate;
      }
    }
  }
  return null;
}

type GeneratedData = {
  mcqs?: GeneratedQuestion[];
  aiLearning?: { newTrends?: string; proposedPromptAddition?: string };
};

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
  source?: string;
  conceptId?: string;
  cognitiveLevel?: string;
  fingerprint?: string;
};

function createGenerationDebugId(): string {
  return `gen_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createGenerationLogger(debugId: string) {
  const startedAt = Date.now();
  return (stage: string, details: Record<string, unknown> = {}) => {
    console.info(`[generate/web:${debugId}] ${stage}`, {
      elapsedMs: Date.now() - startedAt,
      ...details,
    });
  };
}

function summarizeGeminiResponse(response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>, text: string) {
  return {
    finishReason: response.candidates?.[0]?.finishReason,
    candidateCount: response.candidates?.length ?? 0,
    partCount: response.candidates?.[0]?.content?.parts?.length ?? 0,
    textLength: text.length,
    startsWithJson: text.trim().startsWith("{"),
    endsWithJson: text.trim().endsWith("}"),
    hasFence: text.includes("```"),
    promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    totalTokens: response.usageMetadata?.totalTokenCount ?? 0,
    last120: text.slice(-120),
  };
}

function parseGeneratedData(text: string, logPrefix: string): GeneratedData {
  let jsonStr = extractJSON(text);
  if (!jsonStr) {
    console.error(`${logPrefix} extractJSON failed`);
    console.error("Response length:", text.length, "chars");
    console.error("Last 50 chars (raw):", JSON.stringify(text.slice(-50)));
    console.error("Has markdown fence:", text.includes("```"));
    console.error("Starts with {:", text.trim().startsWith("{"));
    console.error("Ends with }:", text.trim().endsWith("}"));

    const trimmed = text.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      jsonStr = trimmed;
    } else if (trimmed.startsWith("```")) {
      const stripped = trimmed
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();
      if (stripped.startsWith("{") && stripped.endsWith("}")) jsonStr = stripped;
    }
  }

  if (!jsonStr) {
    console.error("First 500:", text.slice(0, 500));
    throw new Error("Could not extract JSON from AI response");
  }

  try {
    const repairedJson = jsonrepair(jsonStr);
    return JSON.parse(repairedJson);
  } catch (parseErr) {
    console.error(`${logPrefix} JSON repair failed:`, parseErr);
    const posMatch = String(parseErr).match(/position (\d+)/);
    const errorPos = posMatch ? parseInt(posMatch[1]) : 0;
    console.error("JSON length:", jsonStr.length);
    console.error("Error at position:", errorPos);
    console.error("Context around error:", jsonStr.slice(Math.max(0, errorPos - 200), errorPos + 200));
    console.error("First 500 chars:", jsonStr.slice(0, 500));
    console.error("Last 500 chars:", jsonStr.slice(-500));
    throw new Error("AI returned malformed JSON");
  }
}

function getResponseText(response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>): string {
  let text = response.text ?? "";
  if (!text || text.trim().length === 0) {
    const parts = response.candidates?.[0]?.content?.parts;
    if (parts && parts.length > 0) {
      text = parts.map((part: { text?: string }) => part.text || "").join("");
    }
  }
  return text;
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

export async function POST(req: NextRequest) {
  const debugId = createGenerationDebugId();
  const debug = createGenerationLogger(debugId);
  debug("request-received");

  if (!GEMINI_API_KEY) {
    debug("missing-api-key");
    return NextResponse.json({ error: "Server misconfiguration: GEMINI_API_KEY is not set", debugId }, { status: 500 });
  }

  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

  const { userId } = await auth();
  if (!userId) {
    debug("unauthorized");
    return NextResponse.json({ error: "Unauthorized", debugId }, { status: 401 });
  }
  if (!rateLimit(`generation:${userId}`, 6, 60 * 60 * 1000).allowed) return NextResponse.json({ error: "Hourly generation limit reached", debugId }, { status: 429 });

  // Verify teacher or admin role
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    debug("role-check-failed", { userId, role: user?.role });
    return NextResponse.json({ error: "Teacher or Admin role required", debugId }, { status: 403 });
  }
  debug("auth-ok", { userId, role: user.role });

  let body: { examType?: string; subjects?: string | string[]; subject?: string; questionCount?: number; mockTitle?: string };
  try {
    body = await req.json();
  } catch {
    debug("invalid-json-body");
    return NextResponse.json({ error: "Invalid JSON body", debugId }, { status: 400 });
  }

  const { examType, mockTitle } = body;
  // Support both single subject (old API) and multiple subjects (new API)
  const subjects = Array.isArray(body.subjects)
    ? body.subjects
    : body.subjects
    ? [body.subjects]
    : body.subject
    ? [body.subject]
    : [];

  // Clamp questionCount to 1-100 to prevent abuse
  const questionCount = Math.min(100, Math.max(1, Number(body.questionCount ?? 10)));

  debug("request-body-parsed", {
    examType,
    subjectsCount: subjects.length,
    subjectsPreview: subjects.map((subject) => subject.slice(0, 80)),
    requestedQuestionCount: body.questionCount,
    clampedQuestionCount: questionCount,
    hasMockTitle: Boolean(mockTitle),
  });

  if (!examType || typeof examType !== "string") {
    debug("validation-failed", { reason: "examType is required" });
    return NextResponse.json({ error: "examType is required", debugId }, { status: 400 });
  }
  if (subjects.length === 0) {
    debug("validation-failed", { reason: "At least one subject/topic is required" });
    return NextResponse.json({ error: "At least one subject/topic is required", debugId }, { status: 400 });
  }
  if (subjects.some(s => s.length > 500)) {
    debug("validation-failed", { reason: "Each subject must be 500 characters or fewer" });
    return NextResponse.json({ error: "Each subject must be 500 characters or fewer", debugId }, { status: 400 });
  }

  const exam = EXAM_CATALOG[examType];
  if (!exam) {
    debug("validation-failed", { reason: "Unknown exam type", examType });
    return NextResponse.json({ error: "Unknown exam type", debugId }, { status: 400 });
  }

  let aiRun: Awaited<ReturnType<typeof startAIRun>> | null = null;
  let duplicateRejected = 0;
  try {
    const semantic = await getSemanticContext(examType, subjects);
    const [acceptedUpdates, acceptedRules, recentQuestions] = await Promise.all([
      prisma.aIUpdate.findMany({ where: { examType, status: "ACCEPTED" }, select: { proposedPromptChange: true } }),
      prisma.examPatternRule.findMany({ where: { examVersionId: semantic.examVersionId, reviewStatus: "APPROVED" }, select: { statement: true } }),
      prisma.question.findMany({ where: { mock: { examType } }, select: { questionText: true, fingerprint: true }, take: 1_000 }),
    ]);
    const acceptedIntelligence = [
      ...acceptedRules.map((rule) => rule.statement),
      ...acceptedUpdates.map((update) => update.proposedPromptChange),
    ];

    const systemPrompt = buildWebSearchSystemPrompt(acceptedIntelligence);
    const userPrompt = buildWebSearchPrompt(exam, subjects, questionCount, semantic.concepts, recentQuestions.slice(0, 30).map((item) => item.questionText));
    await ensurePromptVersion({ key: "web-question-generation", version: 2, content: systemPrompt, model: "gemini-3.5-flash" });
    aiRun = await startAIRun({ userId, operation: "GENERATE_WEB_QUIZ", model: "gemini-3.5-flash", promptKey: "web-question-generation", promptVersion: 2, traceId: debugId });

    debug("prompts-built", {
      acceptedUpdates: acceptedIntelligence.length,
      systemPromptLength: systemPrompt.length,
      userPromptLength: userPrompt.length,
      model: "gemini-3.5-flash",
    });

    debug("gemini-request-start");
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        tools: [{ googleSearch: {} }],
        maxOutputTokens: 32768,  // Doubled for multi-topic support
        temperature: 0.7,
      },
    });

    let text = getResponseText(response);
    debug("gemini-response-received", summarizeGeminiResponse(response, text));

    // Check for empty response and try to extract from parts
    if (!text || text.trim().length === 0) {
      console.error(`[generate/web:${debugId}] Empty response from Gemini. Finish reason:`, response.candidates?.[0]?.finishReason);
      throw new Error("AI returned an empty response");
    }

    // Extract token usage and calculate cost
    const usage = response.usageMetadata;
    const inputTokens = usage?.promptTokenCount || 0;
    const outputTokens = usage?.candidatesTokenCount || 0;

    // Gemini 3.5 Flash pricing (as of 2024)
    const INPUT_COST_PER_1M = 0.075;   // $0.075 per 1M input tokens
    const OUTPUT_COST_PER_1M = 0.30;   // $0.30 per 1M output tokens

    const inputCost = (inputTokens / 1_000_000) * INPUT_COST_PER_1M;
    const outputCost = (outputTokens / 1_000_000) * OUTPUT_COST_PER_1M;
    // Note: Grounding search costs are separate and not reflected in token counts
    // For accurate grounding costs, track via Google Cloud billing
    const totalCostUsd = inputCost + outputCost;

    let data: GeneratedData;
    try {
      debug("parse-start", { attempt: 1 });
      data = parseGeneratedData(text, "[generate/web]");
      debug("parse-ok", { attempt: 1, mcqCount: Array.isArray(data.mcqs) ? data.mcqs.length : null });
    } catch {
      debug("parse-failed", { attempt: 1 });
      console.warn(`[generate/web:${debugId}] Retrying once with compact JSON and diagramSvg=null`);
      debug("gemini-retry-start");
      const retryResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `${userPrompt}\n\nRETRY FORMAT RULES:\n- Return compact valid JSON only.\n- Set diagramSvg to null for every question in this retry.\n- Do not include raw newlines inside any JSON string. Replace them with spaces.\n- Keep every option, explanation, hint, memoryTip, source, and expectedAnswer on one line.`,
        config: {
          systemInstruction: systemPrompt,
          tools: [{ googleSearch: {} }],
          maxOutputTokens: 32768,
          temperature: 0.25,
        },
      });
      text = getResponseText(retryResponse);
      debug("gemini-retry-response-received", summarizeGeminiResponse(retryResponse, text));
      debug("parse-start", { attempt: 2 });
      data = parseGeneratedData(text, "[generate/web retry]");
      debug("parse-ok", { attempt: 2, mcqCount: Array.isArray(data.mcqs) ? data.mcqs.length : null });
    }

    if (!Array.isArray(data.mcqs) || data.mcqs.length === 0) {
      debug("validation-failed", { reason: "No MCQs generated", mcqsType: typeof data.mcqs });
      throw new Error("No MCQs generated");
    }

    const structurallyValid = data.mcqs.filter((question) =>
      question.question?.trim() &&
      Array.isArray(question.options) && question.options.length === 4 &&
      Number.isInteger(question.correctAnswer) && question.correctAnswer >= 0 && question.correctAnswer <= 3 &&
      question.explanation?.trim()
    );
    const quality = filterDuplicateQuestions(structurallyValid, recentQuestions);
    duplicateRejected = quality.rejected.length;
    data.mcqs = quality.accepted;
    if (!data.mcqs.length) throw new Error("All generated questions were duplicates or failed validation");

    debug("mcqs-ready", {
      mcqCount: data.mcqs.length,
      sampleKeys: typeof data.mcqs[0] === "object" && data.mcqs[0] !== null ? Object.keys(data.mcqs[0]) : [],
      hasAiLearning: Boolean(data.aiLearning?.newTrends && data.aiLearning?.proposedPromptAddition),
      inputTokens,
      outputTokens,
      totalCostUsd,
    });

    // Create mock with questions
    const subjectsStr = subjects.join(", ");
    debug("prisma-mock-create-start", { subjectsStrLength: subjectsStr.length });
    const mock = await prisma.mock.create({
      data: {
        title: mockTitle || `${exam.name} — ${subjects.length > 1 ? `${subjects.length} Topics` : subjects[0]}`,
        examType,
        subject: subjectsStr,  // Store all subjects comma-separated
        sourceMode: "WEB_SEARCH",
        totalQuestions: data.mcqs.length,
        durationMinutes: Math.ceil((data.mcqs.length / exam.defaultQuestions) * exam.defaultDurationMinutes),
        createdById: userId,
        examVersionId: semantic.examVersionId,
        // Cost tracking
        aiModel: "gemini-3.5-flash",
        inputTokens,
        outputTokens,
        totalCostUsd,
        questions: {
          create: data.mcqs.map((q, i) => ({
            questionText: q.question,
            options: JSON.stringify(q.options),
            correctAnswer: q.correctAnswer,
            questionType: normalizeQuestionType(q.questionType),
            difficulty: normalizeDifficulty(q.difficulty),
            diagramSvg: normalizeSvg(q.diagramSvg),
            expectedAnswer: q.expectedAnswer ?? null,
            explanation: q.explanation,
            hint: q.hint ?? null,
            memoryTip: q.memoryTip ?? null,
            source: q.source ?? null,
            orderIndex: i,
            fingerprint: q.fingerprint ?? null,
            cognitiveLevel: normalizeCognitiveLevel(q.cognitiveLevel),
          })),
        },
      },
    });
    debug("prisma-mock-create-ok", { mockId: mock.id, questionCount: data.mcqs.length });

    const createdQuestions = await prisma.question.findMany({ where: { mockId: mock.id }, select: { id: true, orderIndex: true } });
    const allowedConceptIds = new Set(semantic.concepts.map((concept) => concept.id));
    const mappings = createdQuestions.flatMap((question) => {
      const generated = data.mcqs?.[question.orderIndex];
      const fallback = semantic.concepts[question.orderIndex % Math.max(semantic.concepts.length, 1)];
      const selected = generated?.conceptId && allowedConceptIds.has(generated.conceptId) ? generated.conceptId : fallback?.id;
      return selected ? [{ questionId: question.id, conceptId: selected, source: "GENERATOR" }] : [];
    });
    if (mappings.length) await prisma.questionConcept.createMany({ data: mappings });

    // Store AI learning if present
    if (data.aiLearning?.newTrends && data.aiLearning?.proposedPromptAddition) {
      debug("ai-learning-create-start");
      const aiUpdate = await prisma.aIUpdate.create({
        data: {
          examType,
          subject: subjects.join(", "),  // Store all subjects comma-separated
          updateContent: data.aiLearning.newTrends,
          proposedPromptChange: data.aiLearning.proposedPromptAddition,
        },
      });
      debug("ai-learning-create-ok", { aiUpdateId: aiUpdate.id });
      await prisma.examPatternRule.create({
        data: {
          examVersionId: semantic.examVersionId,
          ruleType: "MODEL_DISCOVERED_PATTERN",
          statement: data.aiLearning.proposedPromptAddition,
          confidence: 0.5,
          reviewStatus: "PENDING",
        },
      });

      // Notify all admins
      const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
      if (admins.length > 0) {
        debug("admin-notifications-create-start", { adminCount: admins.length });
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            title: "New AI Learning Available",
            message: `AI learned something new about ${exam.name} — ${subjects.join(", ")}. Review and accept/reject in AI Updates.`,
            type: "ai_update",
            metadata: JSON.stringify({ aiUpdateId: aiUpdate.id }),
          })),
        });
        debug("admin-notifications-create-ok", { adminCount: admins.length });
      }
    }

    if (aiRun) {
      await finishAIRun(aiRun, {
        status: "SUCCEEDED",
        inputTokens,
        outputTokens,
        costUsd: totalCostUsd,
        validation: { requested: questionCount, accepted: data.mcqs.length, duplicateRejected },
      });
    }
    debug("request-complete", { mockId: mock.id, questionCount: data.mcqs.length });
    return NextResponse.json({ mock, questionCount: data.mcqs.length, debugId, duplicateRejected });
  } catch (err) {
    if (aiRun) await finishAIRun(aiRun, { status: "FAILED", error: err });
    debug("request-failed", {
      errorName: err instanceof Error ? err.name : typeof err,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    console.error(`[generate/web:${debugId}] Error:`, err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to generate questions. Please try again.", debugId }, { status: 500 });
  }
}

function normalizeQuestionType(value?: string): string {
  return value?.toUpperCase().trim() === "SUBJECTIVE" ? "SUBJECTIVE" : "OBJECTIVE";
}

function normalizeDifficulty(value?: string): string {
  const normalized = value?.toUpperCase().trim();
  return normalized === "TOUGH" ? "TOUGH" : "MEDIUM";
}

function normalizeCognitiveLevel(value?: string): string {
  const normalized = value?.toUpperCase().trim();
  return ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE"].includes(normalized ?? "") ? normalized! : "APPLY";
}

function normalizeSvg(value?: string | null): string | null {
  return sanitizeSvgMarkup(value);
}
