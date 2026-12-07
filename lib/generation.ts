import type { GoogleGenAI } from "@google/genai";
import { jsonrepair } from "jsonrepair";
import { sanitizeSvgMarkup } from "@/lib/svg-safety";
import type { Difficulty } from "@/lib/generation-profile";

/** Single Gemini text model for every generation, chat and coaching call. Override with GEMINI_MODEL. */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

export * from "@/lib/generation-profile";

export interface GeneratedQuestion {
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
  evidenceIds?: string[];
  conceptId?: string;
  cognitiveLevel?: string;
  fingerprint?: string;
}

export interface GeneratedPayload {
  mcqs?: GeneratedQuestion[];
  aiLearning?: { newTrends?: string; proposedPromptAddition?: string };
}

type GenerateResponse = Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>;

/** Concatenated text of the first candidate, falling back to raw parts when `.text` is empty. */
export function responseText(response: GenerateResponse): string {
  const text = response.text ?? "";
  if (text.trim()) return text;
  return response.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
}

/** First balanced top-level JSON object in a model response, tolerant of fences and surrounding prose. */
export function extractJsonObject(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const source = fenced ? fenced[1] : text;
  const start = source.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return source.slice(start, index + 1);
  }
  // Truncated output: hand the tail to jsonrepair, which can close open structures.
  return source.slice(start);
}

export function parseModelJson<T = GeneratedPayload>(text: string): T {
  const candidate = extractJsonObject(text);
  if (!candidate) throw new Error("Could not find JSON in the AI response");
  try {
    return JSON.parse(jsonrepair(candidate)) as T;
  } catch {
    throw new Error("AI returned malformed JSON");
  }
}

export function isStructurallyValid(question: GeneratedQuestion): boolean {
  return Boolean(
    question.question?.trim() &&
      Array.isArray(question.options) &&
      question.options.length === 4 &&
      question.options.every((option) => typeof option === "string" && option.trim()) &&
      new Set(question.options.map((option) => option.trim().toLowerCase())).size === 4 &&
      Number.isInteger(question.correctAnswer) &&
      question.correctAnswer >= 0 &&
      question.correctAnswer <= 3 &&
      question.explanation?.trim(),
  );
}

export function normalizeQuestionType(value?: string): "OBJECTIVE" | "SUBJECTIVE" {
  return value?.toUpperCase().trim() === "SUBJECTIVE" ? "SUBJECTIVE" : "OBJECTIVE";
}

export function normalizeDifficulty(value: string | undefined, allowed: readonly Difficulty[]): Difficulty {
  const normalized = value?.toUpperCase().trim() as Difficulty | undefined;
  if (normalized && allowed.includes(normalized)) return normalized;
  return allowed.includes("MEDIUM") ? "MEDIUM" : allowed[0];
}

export function normalizeCognitiveLevel(value?: string): string {
  const normalized = value?.toUpperCase().trim() ?? "";
  return ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE"].includes(normalized) ? normalized : "APPLY";
}

export const normalizeSvg = (value?: string | null) => sanitizeSvgMarkup(value);
