import { BOARDS, GRADE_BAND_DEFAULTS, gradeBand, schoolExamId, type BoardId, type Grade } from "./boards";
import { SYLLABUS } from "./syllabus";

export * from "./boards";
export { CONCEPT_FAMILIES, FAMILY_BY_ID, classifyTopic, type ConceptFamily, type Domain } from "./families";
export { SYLLABUS } from "./syllabus";

export function subjectsFor(board: BoardId, grade: Grade): string[] {
  return Object.keys(SYLLABUS[board][grade] ?? {});
}

export function topicsFor(board: BoardId, grade: Grade, subject: string): string[] {
  return SYLLABUS[board][grade]?.[subject] ?? [];
}

/** Catalog-facing descriptor for a single board/class pair. */
export function schoolExamDescriptor(board: BoardId, grade: Grade) {
  const defaults = GRADE_BAND_DEFAULTS[gradeBand(grade)];
  return {
    id: schoolExamId(board, grade),
    name: `${BOARDS[board].name} Class ${grade}`,
    board,
    grade,
    duration: defaults.durationMinutes,
    questions: defaults.questions,
    sections: subjectsFor(board, grade),
  };
}

export function allSchoolExams() {
  return Object.values(BOARDS).flatMap((board) => board.grades.map((grade) => schoolExamDescriptor(board.id, grade)));
}
