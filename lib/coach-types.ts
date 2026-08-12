export interface CoachProfileData {
  id: string;
  targetExam: string;
  targetDate: string | null;
  dailyStudyMinutes: number;
  weeklyStudyDays: number;
  preferredStudyTime: string;
  primaryGoal: string;
  currentLevel: string;
}

export interface CoachTopicData {
  id: string;
  name: string;
  examType: string;
  progress: number;
  confidence: number;
  minutesStudied: number;
  lastStudiedAt: string | null;
  testedScore: number | null;
  attempts: number;
  mastery: number;
  priority: number;
  conceptId?: string;
  evidenceCount?: number;
  knowledgeConfidence?: number;
  nextReviewAt?: string | null;
}

export interface CoachPlanItem {
  id: string;
  type: string;
  title: string;
  detail: string;
  minutes: number;
  topic: string | null;
  href?: string | null;
}

export interface CoachMessageData {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface CoachCheckInData {
  id: string;
  mood: number;
  energy: number;
  confidence: number;
  studiedMinutes: number;
  note: string | null;
  createdAt: string;
}

export type PriorityTopic = CoachTopicData;

export interface CoachAnalytics {
  readiness: number;
  syllabusProgress: number;
  averageConfidence: number;
  assignmentCompletion: number;
  averageScore: number;
  bestScore: number;
  accuracy: number;
  secondsPerQuestion: number;
  scoreTrend: number;
  completedMocks: number;
  pendingMocks: number;
  daysRemaining: number | null;
  checkInStreak: number;
  focusMinutes14d?: number;
  focusSessions14d?: number;
  focusInterruptions?: number;
  conceptEvidenceCount?: number;
  subjectPerformance: Array<{ name: string; attempts: number; averageScore: number; accuracy: number }>;
  priorityTopics: PriorityTopic[];
  remediationPrerequisites?: Array<{ conceptId: string; name: string; mastery: number; evidenceCount: number; confidence: number }>;
  recentAttempts: Array<{
    id?: string;
    assignmentId: string;
    title: string;
    examType: string;
    subject: string | null;
    score: number;
    correct: number;
    totalQuestions: number;
    timeTakenSecs: number;
    completedAt: string | null;
  }>;
}

export interface CoachSnapshot {
  studentName: string;
  profile: CoachProfileData | null;
  detectedExam: string | null;
  examOptions: Array<{ id: string; name: string }>;
  topics?: CoachTopicData[];
  plan?: CoachPlanItem[];
  checkIns?: CoachCheckInData[];
  latestCheckIn?: CoachCheckInData | null;
  messages: CoachMessageData[];
  exam?: { id: string; name: string; sections: string[] } | null;
  analytics?: CoachAnalytics;
}
