"use client";

import { useState } from "react";
import { BOARD_LIST, BOARDS, GRADE_BAND_DEFAULTS, gradeBand, parseSchoolExamId, schoolExamId, type BoardId, type Grade } from "@/lib/curriculum/boards";
import { COMPETITIVE_EXAM_LIST, EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";

export type ExamTrack = "SCHOOL" | "COMPETITIVE";

interface ExamPickerProps {
  value: string | null;
  onChange: (examId: string) => void;
  tracks?: ExamTrack[];
  defaultTrack?: ExamTrack;
  /** Hide the free-form "Custom" exam where a real syllabus is required. */
  hideCustom?: boolean;
  showSummary?: boolean;
  className?: string;
}

const REGIONS: Array<{ id: string; label: string }> = [
  { id: "India", label: "India" },
  { id: "USA", label: "United States" },
  { id: "International", label: "International" },
  { id: "Any", label: "Other" },
];

/**
 * One picker for every place an exam is chosen: board → class for school,
 * region-grouped chips for competitive exams. Emits a catalog exam id.
 */
export function ExamPicker({ value, onChange, tracks = ["SCHOOL", "COMPETITIVE"], defaultTrack, hideCustom, showSummary = true, className }: ExamPickerProps) {
  const school = value ? parseSchoolExamId(value) : null;
  const [track, setTrack] = useState<ExamTrack>(() => (value && tracks.length > 1 ? (school ? "SCHOOL" : "COMPETITIVE") : defaultTrack ?? tracks[0]));
  const [draftBoard, setDraftBoard] = useState<BoardId>(school?.board ?? "CBSE");
  const board = school?.board ?? draftBoard;

  function chooseBoard(next: BoardId) {
    setDraftBoard(next);
    if (!school) return;
    const grades = BOARDS[next].grades;
    // Keep the class when the board offers it, otherwise snap to the nearest class it does offer.
    const grade = grades.includes(school.grade) ? school.grade : school.grade > grades.at(-1)! ? grades.at(-1)! : grades[0];
    onChange(schoolExamId(next, grade));
  }

  const competitive = COMPETITIVE_EXAM_LIST.filter((exam) => !(hideCustom && exam.id === "CUSTOM"));
  const exam = value ? EXAM_CATALOG[value] : undefined;

  return (
    <div className={cn("space-y-5", className)}>
      {tracks.length > 1 && (
        <div className="segmented" role="tablist" aria-label="Exam track">
          {tracks.map((option) => (
            <button key={option} type="button" role="tab" aria-selected={track === option} data-active={track === option} onClick={() => setTrack(option)}>
              {option === "SCHOOL" ? "School boards" : "Competitive exams"}
            </button>
          ))}
        </div>
      )}

      {track === "SCHOOL" ? (
        <div key="school" className="animate-fade-in space-y-5">
          <div>
            <p className="eyebrow mb-2.5">Board</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {BOARD_LIST.map((option) => {
                const active = board === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseBoard(option.id)}
                    className={cn(
                      "relative overflow-hidden rounded-xl border px-4 py-3 text-left transition-colors duration-200",
                      active ? "border-brand bg-brand/[0.08]" : "border-line-strong bg-surface hover:border-line-hover hover:bg-surface-2",
                    )}
                  >
                    <span className={cn("absolute inset-y-0 left-0 w-[3px] origin-top bg-brand transition-transform duration-300 ease-out-expo", active ? "scale-y-100" : "scale-y-0")} />
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold tracking-wide text-white">{option.name}</span>
                      <span className="font-mono text-[10.5px] tabular-nums text-neutral-500">
                        {option.grades[0]}–{option.grades.at(-1)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-neutral-500">{option.fullName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="eyebrow">Class</p>
              {board !== "CBSE" && <p className="text-[11px] text-neutral-500">CISCE: ICSE runs to Class 10, ISC covers 11–12.</p>}
            </div>
            <div key={board} className="flex animate-fade-in flex-wrap gap-1.5">
              {BOARDS[board].grades.map((grade) => (
                <button
                  key={grade}
                  type="button"
                  aria-label={`Class ${grade}`}
                  data-active={school?.board === board && school.grade === grade}
                  onClick={() => onChange(schoolExamId(board, grade as Grade))}
                  className="chip h-10 w-11 justify-center px-0 font-mono text-sm tabular-nums"
                >
                  {grade}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div key="competitive" className="animate-fade-in space-y-4">
          {REGIONS.map((region) => {
            const exams = competitive.filter((item) => item.country === region.id);
            if (!exams.length) return null;
            return (
              <div key={region.id}>
                <p className="eyebrow mb-2">{region.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {exams.map((item) => (
                    <button key={item.id} type="button" className="chip" data-active={value === item.id} onClick={() => onChange(item.id)}>
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showSummary && exam && <ExamSummary examId={exam.id} />}
    </div>
  );
}

/** Compact spec strip for the chosen exam: pattern, duration, marking. */
export function ExamSummary({ examId, className }: { examId: string; className?: string }) {
  const exam = EXAM_CATALOG[examId];
  if (!exam) return null;
  const stage = exam.school ? GRADE_BAND_DEFAULTS[gradeBand(exam.school.grade)].label : exam.type;
  const facts = [
    ["Stage", stage],
    ["Duration", `${exam.defaultDurationMinutes} min`],
    ["Questions", String(exam.defaultQuestions)],
    ["Marking", exam.markingScheme],
  ];
  return (
    <dl key={examId} className={cn("grid animate-fade-in grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-4", className)}>
      {facts.map(([label, fact]) => (
        <div key={label} className="border-line px-3.5 py-2.5 [&:not(:last-child)]:border-r max-sm:[&:nth-child(2)]:border-r-0 max-sm:[&:nth-child(-n+2)]:border-b">
          <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-500">{label}</dt>
          <dd className="mt-0.5 truncate text-[13px] font-medium text-neutral-200" title={fact}>
            {fact}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Compact native select with the same grouping as ExamPicker, for dense forms and filters. */
export function ExamSelect({ value, onChange, className, placeholder = "Select exam", hideCustom }: { value: string; onChange: (examId: string) => void; className?: string; placeholder?: string; hideCustom?: boolean }) {
  const competitive = COMPETITIVE_EXAM_LIST.filter((exam) => !(hideCustom && exam.id === "CUSTOM"));
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={cn("input-field", className)}>
      <option value="" disabled>
        {placeholder}
      </option>
      {BOARD_LIST.map((board) => (
        <optgroup key={board.id} label={board.name}>
          {board.grades.map((grade) => (
            <option key={grade} value={schoolExamId(board.id, grade)}>
              {board.name} · Class {grade}
            </option>
          ))}
        </optgroup>
      ))}
      <optgroup label="Competitive">
        {competitive.map((exam) => (
          <option key={exam.id} value={exam.id}>
            {exam.name}
          </option>
        ))}
      </optgroup>
    </select>
  );
}
