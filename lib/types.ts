export interface MCQ {
  question: string;
  options: string[];
  correctAnswer: number;
  questionType?: "OBJECTIVE" | "SUBJECTIVE";
  difficulty?: "MEDIUM" | "TOUGH";
  diagramSvg?: string | null;
  expectedAnswer?: string | null;
  explanation: string;
  hint?: string;
  source: string;
}

export type AnswerState = number | null;

export type Category = "pre-clinical" | "para-clinical" | "clinical";

export interface Subject {
  name: string;
  category: Category;
}

export type UserRole = "STUDENT" | "TEACHER" | "ADMIN";
export type MockStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type SourceMode = "WEB_SEARCH" | "DOCUMENT";
export type AssignmentStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
export type AIUpdateStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface QuestionWithParsed {
  id: string;
  mockId: string;
  questionText: string;
  options: string[];
  correctAnswer: number;
  questionType: string;
  difficulty: string;
  diagramSvg?: string | null;
  expectedAnswer?: string | null;
  explanation: string;
  hint?: string | null;
  source?: string | null;
  orderIndex: number;
}

export interface MockWithQuestions {
  id: string;
  title: string;
  examType: string;
  subject?: string | null;
  sourceMode: SourceMode;
  totalQuestions: number;
  durationMinutes: number;
  status: MockStatus;
  createdAt: Date;
  questions: QuestionWithParsed[];
}

export interface AttemptResult {
  score: number;
  correct: number;
  incorrect: number;
  skipped: number;
  totalQuestions: number;
  timeTakenSecs: number;
  answers: Record<string, number>;
  hintsUsed: string[];
}
