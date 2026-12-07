import { BOARDS, GRADE_BAND_DEFAULTS, gradeBand, type GradeBand } from "@/lib/curriculum/boards";
import type { ExamInfo } from "@/lib/exam-catalog";

/** Pure (client-safe) description of who a paper is for and how hard it should be. */
export type Difficulty = "EASY" | "MEDIUM" | "TOUGH";
export type DifficultyMix = Difficulty | "MIXED";

/** Everything the prompt builders need to know about who the paper is for. */
export interface GenerationProfile {
  exam: ExamInfo;
  difficulty: DifficultyMix;
  allowedDifficulties: Difficulty[];
  /** Target share per difficulty, summing to 1. */
  mix: Record<Difficulty, number>;
  school: null | {
    board: (typeof BOARDS)[keyof typeof BOARDS];
    grade: number;
    band: GradeBand;
    readingLevel: string;
  };
}

const SCHOOL_MIX: Record<GradeBand, Record<Difficulty, number>> = {
  FOUNDATION: { EASY: 0.6, MEDIUM: 0.4, TOUGH: 0 },
  PREPARATORY: { EASY: 0.45, MEDIUM: 0.45, TOUGH: 0.1 },
  MIDDLE: { EASY: 0.3, MEDIUM: 0.5, TOUGH: 0.2 },
  SECONDARY: { EASY: 0.2, MEDIUM: 0.5, TOUGH: 0.3 },
  SENIOR_SECONDARY: { EASY: 0.15, MEDIUM: 0.5, TOUGH: 0.35 },
};

export function parseDifficultyMix(value: unknown): DifficultyMix {
  const normalized = String(value ?? "").toUpperCase();
  return (["EASY", "MEDIUM", "TOUGH", "MIXED"] as const).find((option) => option === normalized) ?? "MIXED";
}

export function generationProfile(exam: ExamInfo, requested: DifficultyMix): GenerationProfile {
  if (!exam.school) {
    const allowed: Difficulty[] = ["MEDIUM", "TOUGH"];
    const difficulty = requested === "EASY" ? "MEDIUM" : requested;
    const mix = difficulty === "MIXED" ? { EASY: 0, MEDIUM: 0.5, TOUGH: 0.5 } : { EASY: 0, MEDIUM: Number(difficulty === "MEDIUM"), TOUGH: Number(difficulty === "TOUGH") };
    return { exam, difficulty, allowedDifficulties: allowed, mix, school: null };
  }

  const band = gradeBand(exam.school.grade);
  const allowed: Difficulty[] = band === "FOUNDATION" ? ["EASY", "MEDIUM"] : ["EASY", "MEDIUM", "TOUGH"];
  const difficulty = requested === "TOUGH" && !allowed.includes("TOUGH") ? "MEDIUM" : requested;
  const mix = difficulty === "MIXED" ? SCHOOL_MIX[band] : { EASY: Number(difficulty === "EASY"), MEDIUM: Number(difficulty === "MEDIUM"), TOUGH: Number(difficulty === "TOUGH") };
  return {
    exam,
    difficulty,
    allowedDifficulties: allowed,
    mix,
    school: { board: BOARDS[exam.school.board], grade: exam.school.grade, band, readingLevel: GRADE_BAND_DEFAULTS[band].readingLevel },
  };
}

/** Integer question counts per difficulty that sum exactly to `total` (largest-remainder rounding). */
export function difficultyCounts(mix: Record<Difficulty, number>, total: number): Record<Difficulty, number> {
  const entries = (Object.entries(mix) as Array<[Difficulty, number]>).map(([level, share]) => ({ level, exact: share * total }));
  const counts = Object.fromEntries(entries.map(({ level, exact }) => [level, Math.floor(exact)])) as Record<Difficulty, number>;
  let remaining = total - Object.values(counts).reduce((sum, value) => sum + value, 0);
  for (const { level } of [...entries].sort((left, right) => (right.exact % 1) - (left.exact % 1))) {
    if (remaining <= 0) break;
    if (mix[level] > 0) {
      counts[level] += 1;
      remaining -= 1;
    }
  }
  return counts;
}
