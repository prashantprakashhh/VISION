import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { conceptId, ensureSemanticCatalog } from "@/lib/semantic-layer";
import { getRemediationPrerequisites } from "@/lib/knowledge-graph";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function splitSubjects(subject: string | null): string[] {
  if (!subject) return ["General"];
  return subject.split(",").map((item) => item.trim()).filter(Boolean);
}

export async function buildCoachSnapshot(userId: string) {
  const examOptions = Object.values(EXAM_CATALOG).map(({ id, name }) => ({ id, name }));
  const [user, profile, assignments, checkIns, storedMessages, focusEvents] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.coachProfile.findUnique({ where: { userId } }),
    prisma.assignment.findMany({
      where: { studentId: userId },
      include: {
        mock: { select: { title: true, examType: true, subject: true, totalQuestions: true, durationMinutes: true } },
        attempt: true,
      },
      orderBy: { assignedAt: "desc" },
    }),
    prisma.coachCheckIn.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 14,
    }),
    prisma.coachMessage.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.learningEvent.findMany({
      where: { userId, action: { in: ["FOCUS_COMPLETED", "FOCUS_CANCELLED"] }, createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) } },
      select: { action: true, durationMs: true, context: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const detectedExam = assignments[0]?.mock.examType ?? null;
  if (!profile) {
    return {
      profile: null,
      studentName: user?.name ?? "Student",
      detectedExam,
      examOptions,
      messages: storedMessages.reverse(),
    };
  }

  const topics = await prisma.coachTopic.findMany({
    where: { userId, examType: profile.targetExam },
    orderBy: [{ progress: "asc" }, { name: "asc" }],
  });
  await ensureSemanticCatalog([profile.targetExam]);
  const learnerStates = await prisma.learnerConceptState.findMany({
    where: { userId, concept: { examId: profile.targetExam } },
    include: { concept: { include: { parent: true } } },
  });
  const learnerStateByConcept = new Map(learnerStates.map((state) => [state.conceptId, state]));

  const completed = assignments.filter((item) => item.attempt?.completedAt);
  const pending = assignments.filter((item) => item.status !== "COMPLETED");
  const scores = completed.map((item) => item.attempt?.score ?? 0);
  const averageScore = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
  const bestScore = scores.length ? Math.max(...scores) : 0;
  const totalCorrect = completed.reduce((sum, item) => sum + (item.attempt?.correct ?? 0), 0);
  const totalQuestions = completed.reduce((sum, item) => sum + (item.attempt?.totalQuestions ?? 0), 0);
  const accuracy = totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  const totalTime = completed.reduce((sum, item) => sum + (item.attempt?.timeTakenSecs ?? 0), 0);
  const secondsPerQuestion = totalQuestions ? Math.round(totalTime / totalQuestions) : 0;

  const subjectMap = new Map<string, { scores: number[]; correct: number; total: number; attempts: number }>();
  for (const assignment of completed) {
    const attempt = assignment.attempt;
    if (!attempt) continue;
    const subjects = splitSubjects(assignment.mock.subject);
    for (const subject of subjects) {
      const entry = subjectMap.get(subject) ?? { scores: [], correct: 0, total: 0, attempts: 0 };
      entry.scores.push(attempt.score);
      entry.correct += attempt.correct;
      entry.total += attempt.totalQuestions;
      entry.attempts += 1;
      subjectMap.set(subject, entry);
    }
  }

  const subjectPerformance = Array.from(subjectMap.entries()).map(([name, value]) => ({
    name,
    attempts: value.attempts,
    averageScore: Math.round(value.scores.reduce((sum, score) => sum + score, 0) / value.scores.length),
    accuracy: value.total ? Math.round((value.correct / value.total) * 100) : 0,
  })).sort((a, b) => a.averageScore - b.averageScore);

  const syllabusProgress = topics.length
    ? Math.round(topics.reduce((sum, topic) => sum + topic.progress, 0) / topics.length)
    : 0;
  const averageConfidence = topics.length
    ? Math.round((topics.reduce((sum, topic) => sum + topic.confidence, 0) / topics.length) / 5 * 100)
    : 0;
  const assignmentCompletion = assignments.length ? Math.round((completed.length / assignments.length) * 100) : 0;

  const recentScores = scores.slice(0, 6);
  const recentAverage = recentScores.slice(0, 3).length
    ? recentScores.slice(0, 3).reduce((sum, score) => sum + score, 0) / recentScores.slice(0, 3).length
    : 0;
  const previousAverage = recentScores.slice(3, 6).length
    ? recentScores.slice(3, 6).reduce((sum, score) => sum + score, 0) / recentScores.slice(3, 6).length
    : recentAverage;
  const scoreTrend = Math.round(recentAverage - previousAverage);

  const readiness = Math.round(
    averageScore * 0.4 +
    syllabusProgress * 0.3 +
    assignmentCompletion * 0.15 +
    averageConfidence * 0.15
  );

  const targetTime = profile.targetDate?.getTime();
  const daysRemaining = targetTime
    ? Math.max(0, Math.ceil((targetTime - Date.now()) / 86_400_000))
    : null;

  const topicInsights = topics.map((topic) => {
    const canonicalId = conceptId(profile.targetExam, topic.name);
    const learnerState = learnerStateByConcept.get(canonicalId);
    const performance = subjectPerformance.find((item) =>
      item.name.toLowerCase() === topic.name.toLowerCase() ||
      item.name.toLowerCase().includes(topic.name.toLowerCase()) ||
      topic.name.toLowerCase().includes(item.name.toLowerCase())
    );
    const testedScore = learnerState ? Math.round(learnerState.mastery * 100) : performance?.averageScore ?? null;
    const mastery = Math.round(
      topic.progress * 0.45 +
      (topic.confidence / 5 * 100) * 0.2 +
      (testedScore ?? Math.min(60, topic.progress)) * 0.35
    );
    return {
      ...topic,
      conceptId: canonicalId,
      testedScore,
      attempts: learnerState?.evidenceCount ?? performance?.attempts ?? 0,
      evidenceCount: learnerState?.evidenceCount ?? 0,
      knowledgeConfidence: learnerState?.confidence ?? 0,
      nextReviewAt: learnerState?.nextReviewAt ?? null,
      mastery,
      priority: 100 - mastery,
    };
  });

  const priorityTopics = [...topicInsights].sort((a, b) => b.priority - a.priority).slice(0, 5);
  const remediationPrerequisites = priorityTopics[0]
    ? await getRemediationPrerequisites(userId, priorityTopics[0].conceptId)
    : [];
  const latestCheckIn = checkIns[0] ?? null;
  const energyFactor = latestCheckIn && latestCheckIn.energy <= 2 ? 0.7 : latestCheckIn && latestCheckIn.energy >= 5 ? 1.1 : 1;
  const dailyMinutes = clamp(Math.round(profile.dailyStudyMinutes * energyFactor), 30, 720);
  const focusTopic = priorityTopics[0];
  const secondTopic = priorityTopics[1] ?? focusTopic;
  const plan = [
    {
      id: "recall",
      type: "RECALL",
      title: focusTopic ? `Active recall: ${focusTopic.name}` : "Active recall warm-up",
      detail: focusTopic ? "Close your notes, write what you know, then identify the first gap." : "Recall yesterday’s three most important ideas without notes.",
      minutes: Math.max(15, Math.round(dailyMinutes * 0.25)),
      topic: focusTopic?.name ?? null,
    },
    {
      id: "learn",
      type: "LEARN",
      title: secondTopic ? `Deep work: ${secondTopic.name}` : "Focused concept block",
      detail: "Learn one bounded concept. End by explaining it aloud in plain language.",
      minutes: Math.max(20, Math.round(dailyMinutes * 0.35)),
      topic: secondTopic?.name ?? null,
    },
    {
      id: "practice",
      type: "PRACTICE",
      title: pending.length ? `Practice: ${pending[0].mock.title}` : "Timed mixed practice",
      detail: pending.length ? "Attempt it under exam conditions; flag uncertainty before checking answers." : "Do a short timed set and classify each error: concept, recall, or execution.",
      minutes: Math.max(15, Math.round(dailyMinutes * 0.3)),
      topic: pending[0]?.mock.subject ?? null,
      href: pending[0] ? `/student/mock/${pending[0].id}` : null,
    },
    {
      id: "reflect",
      type: "REFLECT",
      title: "Error log & reflection",
      detail: "Record one mistake pattern, one corrected idea, and tomorrow’s first action.",
      minutes: Math.max(10, dailyMinutes - Math.round(dailyMinutes * 0.9)),
      topic: null,
    },
  ];

  const checkInStreak = calculateCheckInStreak(checkIns.map((item) => item.createdAt));
  const completedFocus = focusEvents.filter((event) => event.action === "FOCUS_COMPLETED");
  const focusMinutes14d = Math.round(completedFocus.reduce((sum, event) => sum + (event.durationMs ?? 0), 0) / 60_000);
  const focusInterruptions = completedFocus.reduce((sum, event) => {
    try { return sum + (JSON.parse(event.context ?? "{}").interruptions ?? 0); } catch { return sum; }
  }, 0);

  return {
    studentName: user?.name ?? "Student",
    profile,
    examOptions,
    detectedExam,
    topics: topicInsights,
    plan,
    checkIns,
    latestCheckIn,
    messages: storedMessages.reverse(),
    exam: EXAM_CATALOG[profile.targetExam] ?? null,
    analytics: {
      readiness: clamp(readiness, 0, 100),
      syllabusProgress,
      averageConfidence,
      assignmentCompletion,
      averageScore,
      bestScore,
      accuracy,
      secondsPerQuestion,
      scoreTrend,
      completedMocks: completed.length,
      pendingMocks: pending.length,
      daysRemaining,
      checkInStreak,
      focusMinutes14d,
      focusSessions14d: completedFocus.length,
      focusInterruptions,
      subjectPerformance,
      priorityTopics,
      remediationPrerequisites,
      conceptEvidenceCount: learnerStates.reduce((sum, state) => sum + state.evidenceCount, 0),
      recentAttempts: completed.slice(0, 5).map((item) => ({
        id: item.attempt?.id,
        assignmentId: item.id,
        title: item.mock.title,
        examType: item.mock.examType,
        subject: item.mock.subject,
        score: item.attempt?.score ?? 0,
        correct: item.attempt?.correct ?? 0,
        totalQuestions: item.attempt?.totalQuestions ?? 0,
        timeTakenSecs: item.attempt?.timeTakenSecs ?? 0,
        completedAt: item.attempt?.completedAt,
      })),
    },
  };
}

function calculateCheckInStreak(dates: Date[]): number {
  if (!dates.length) return 0;
  const uniqueDays = new Set(dates.map((date) => date.toISOString().slice(0, 10)));
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  const today = cursor.toISOString().slice(0, 10);
  if (!uniqueDays.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (uniqueDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
