"use client";

import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { difficultyCounts, generationProfile, type DifficultyMix } from "@/lib/generation-profile";
import { cn } from "@/lib/utils";

const LABEL: Record<DifficultyMix, string> = { MIXED: "Balanced", EASY: "Easy", MEDIUM: "Medium", TOUGH: "Tough" };
const SHADE = { EASY: "bg-neutral-500", MEDIUM: "bg-brand-lo", TOUGH: "bg-brand" } as const;

interface PaperSettingsProps {
  examId: string;
  difficulty: DifficultyMix;
  onDifficultyChange: (difficulty: DifficultyMix) => void;
  questionCount: number;
  onQuestionCountChange: (count: number) => void;
  counts?: number[];
  className?: string;
}

/** Difficulty mix + paper length. Options are constrained by the exam's generation profile. */
export function PaperSettings({ examId, difficulty, onDifficultyChange, questionCount, onQuestionCountChange, counts = [10, 20, 30, 50], className }: PaperSettingsProps) {
  const exam = EXAM_CATALOG[examId] ?? EXAM_CATALOG.CUSTOM;
  const profile = generationProfile(exam, difficulty);
  const options: DifficultyMix[] = ["MIXED", ...profile.allowedDifficulties];
  const split = difficultyCounts(profile.mix, questionCount);
  const parts = (["EASY", "MEDIUM", "TOUGH"] as const).filter((level) => split[level] > 0);

  return (
    <div className={cn("grid gap-5 sm:grid-cols-2", className)}>
      <div>
        <p className="eyebrow mb-2.5">Difficulty</p>
        <div className="segmented w-full">
          {options.map((option) => (
            <button key={option} type="button" className="flex-1" data-active={profile.difficulty === option} onClick={() => onDifficultyChange(option)}>
              {LABEL[option]}
            </button>
          ))}
        </div>
        <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-surface-3">
          {parts.map((level) => (
            <span key={level} className={cn("h-full transition-[width] duration-500 ease-out-expo", SHADE[level])} style={{ width: `${(split[level] / questionCount) * 100}%` }} />
          ))}
        </div>
        <p className="mt-1.5 font-mono text-[11px] tabular-nums text-neutral-500">{parts.map((level) => `${split[level]} ${level.toLowerCase()}`).join(" · ")}</p>
      </div>

      <div>
        <p className="eyebrow mb-2.5">Questions</p>
        <div className="segmented w-full">
          {counts.map((count) => (
            <button key={count} type="button" className="flex-1 font-mono tabular-nums" data-active={questionCount === count} onClick={() => onQuestionCountChange(count)}>
              {count}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-neutral-500">
          {profile.school ? `Pitched at ${profile.school.readingLevel.toLowerCase()}.` : `Calibrated to ${exam.name} paper standard.`}
        </p>
      </div>
    </div>
  );
}
