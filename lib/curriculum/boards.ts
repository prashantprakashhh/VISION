/**
 * School boards supported by the curriculum graph.
 *
 * CISCE runs two certificates on one progression: ICSE (Class 1–10) and ISC (Class 11–12).
 * They share a `track` so prerequisite chains continue from ICSE Class 10 into ISC Class 11.
 */
export type BoardId = "CBSE" | "ICSE" | "ISC";
export type TrackId = "CBSE" | "CISCE";
export type Grade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface BoardInfo {
  id: BoardId;
  name: string;
  fullName: string;
  track: TrackId;
  grades: Grade[];
  /** How the board's papers are framed; fed to the generator as style guidance. */
  paperStyle: string;
  sourceNote: string;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => (from + index) as Grade);

export const BOARDS: Record<BoardId, BoardInfo> = {
  CBSE: {
    id: "CBSE",
    name: "CBSE",
    fullName: "Central Board of Secondary Education",
    track: "CBSE",
    grades: range(1, 12),
    paperStyle:
      "CBSE competency-based framing: direct MCQs mixed with assertion–reason items and short case/source-based stems. Language follows NCERT textbooks.",
    sourceNote: "Topic map aligned to current NCERT textbooks (rationalised syllabus).",
  },
  ICSE: {
    id: "ICSE",
    name: "ICSE",
    fullName: "Indian Certificate of Secondary Education (CISCE)",
    track: "CISCE",
    grades: range(1, 10),
    paperStyle:
      "ICSE framing: precise, application-heavy objective items in the style of Section A (MCQs, statement-based and identify-the-term questions) with numerically careful options.",
    sourceNote: "Topic map aligned to the CISCE ICSE regulations and syllabus.",
  },
  ISC: {
    id: "ISC",
    name: "ISC",
    fullName: "Indian School Certificate (CISCE)",
    track: "CISCE",
    grades: range(11, 12),
    paperStyle:
      "ISC framing: rigorous objective items in the style of Section A, testing derivations, multi-step reasoning and conceptual traps rather than recall.",
    sourceNote: "Topic map aligned to the CISCE ISC regulations and syllabus.",
  },
};

export const BOARD_LIST = Object.values(BOARDS);
export const ALL_GRADES = range(1, 12);

/** Boards that offer a given class. Class 11–12 under CISCE is ISC; below that it is ICSE. */
export function boardsForGrade(grade: Grade): BoardInfo[] {
  return BOARD_LIST.filter((board) => board.grades.includes(grade));
}

export function cisceBoardForGrade(grade: Grade): BoardId {
  return grade >= 11 ? "ISC" : "ICSE";
}

export function schoolExamId(board: BoardId, grade: Grade): string {
  return `${board}_G${grade}`;
}

export function parseSchoolExamId(examId: string): { board: BoardId; grade: Grade } | null {
  const match = /^(CBSE|ICSE|ISC)_G(\d{1,2})$/.exec(examId);
  if (!match) return null;
  const board = match[1] as BoardId;
  const grade = Number(match[2]) as Grade;
  return BOARDS[board].grades.includes(grade) ? { board, grade } : null;
}

export function isSchoolExam(examId: string): boolean {
  return parseSchoolExamId(examId) !== null;
}

export type GradeBand = "FOUNDATION" | "PREPARATORY" | "MIDDLE" | "SECONDARY" | "SENIOR_SECONDARY";

/** NEP 2020 stage names; used for defaults and for how the generator pitches language. */
export function gradeBand(grade: Grade): GradeBand {
  if (grade <= 2) return "FOUNDATION";
  if (grade <= 5) return "PREPARATORY";
  if (grade <= 8) return "MIDDLE";
  if (grade <= 10) return "SECONDARY";
  return "SENIOR_SECONDARY";
}

export const GRADE_BAND_DEFAULTS: Record<GradeBand, { durationMinutes: number; questions: number; label: string; readingLevel: string }> = {
  FOUNDATION: { durationMinutes: 20, questions: 10, label: "Foundational", readingLevel: "very short sentences, familiar words, concrete everyday objects; no trick options" },
  PREPARATORY: { durationMinutes: 30, questions: 15, label: "Preparatory", readingLevel: "short sentences, everyday contexts, one idea per question" },
  MIDDLE: { durationMinutes: 45, questions: 20, label: "Middle", readingLevel: "clear textbook language, simple real-life applications" },
  SECONDARY: { durationMinutes: 60, questions: 25, label: "Secondary", readingLevel: "board-exam language with application and reasoning" },
  SENIOR_SECONDARY: { durationMinutes: 90, questions: 30, label: "Senior Secondary", readingLevel: "board-exam rigour, multi-step reasoning, derivation-aware" },
};

export function gradeLabel(grade: Grade): string {
  return `Class ${grade}`;
}
