import { NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { GoogleGenAI } from "@google/genai";
import { rateLimit } from "@/lib/rate-limit";
import { GEMINI_MODEL } from "@/lib/generation";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const SYSTEM = `You are a creative knowledge game designer. Generate genuinely fresh, accurate, and thought-provoking quiz content every single time. Never repeat obvious or overused facts.`;

const PROMPT = `Generate a JSON object for a knowledge game. Return ONLY valid JSON — no markdown fences.

The JSON must have exactly this shape:
{
  "riddles": [ /* 10 items */ ],
  "challenges": [ /* 18 items */ ]
}

Each riddle object:
{
  "category": "string — subject area",
  "question": "string — an engaging riddle or thought-provoking question (1-3 sentences)",
  "hint": "string — a subtle hint (keep it short)",
  "answer": "string — clear, concise answer",
  "explanation": "string — 2-3 sentences of educational context that teach something non-obvious"
}

Each challenge object (MCQ):
{
  "category": "string — subject area",
  "question": "string — a factual question",
  "options": ["string", "string", "string", "string"],
  "correctIndex": number (0-3),
  "explanation": "string — 2-3 sentences explaining the answer and why the distractors are wrong"
}

REQUIREMENTS:
- Cover a WIDE variety of subjects across both arrays. Mix freely from: Quantum Physics, Neuroscience, Evolutionary Biology, Number Theory, Cryptography, Ancient History, Economics, Computer Science, Linguistics, Psychology, Climate Science, Geology, Philosophy of Science, Medical Science, Optics, Thermodynamics, Game Theory, Genetics, Anthropology, Astrophysics.
- Every question must be DIFFERENT from any previous call — randomise the topics, angles, and difficulty levels.
- Include a mix of easy, medium, and genuinely hard questions.
- Explanations must teach something beyond the literal answer — a surprising fact, historical context, or deeper insight.
- NEVER use these worn-out topics: mitochondria powerhouse, speed of light, Avogadro's number, Marie Curie Nobel, DNA base pairs, Saturn floating in water, Newton's apple, Fibonacci sunflower, binary 10 = 1010, pH of water = 7.
- For MCQ options: make all distractors plausible — avoid obviously wrong options.
- correctIndex must be the index (0-3) of the only correct answer.`;

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!rateLimit(`games:${userId}`, 12, 60 * 60 * 1000).allowed) return NextResponse.json({ error: "Game generation limit reached. Try again later." }, { status: 429 });

  if (!GEMINI_API_KEY) {
    return NextResponse.json({ error: "GEMINI_API_KEY not set" }, { status: 500 });
  }

  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: PROMPT,
      config: {
        systemInstruction: SYSTEM,
        responseMimeType: "application/json",
        maxOutputTokens: 4096,
        temperature: 1.0,
      },
    });

    const text = response.text ?? "";
    const data = JSON.parse(text);

    if (!Array.isArray(data.riddles) || !Array.isArray(data.challenges)) {
      throw new Error("Invalid shape from Gemini");
    }

    return NextResponse.json(
      { riddles: data.riddles, challenges: data.challenges },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[/api/games] Generation failed:", err);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
