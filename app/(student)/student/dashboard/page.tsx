import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpenCheck, Bot, BrainCircuit, CheckCircle2,
  ChevronRight, ClipboardList, Clock3, Focus, Network, Play, Target, Trophy,
} from "lucide-react";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { buildCoachSnapshot } from "@/lib/socratic-coach";
import { FocusLaunchButton } from "@/components/focus/FocusMode";
import { cn } from "@/lib/utils";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { AchievementCard } from "@/components/achievements/AchievementCard";

function dueLabel(date: Date | null) {
  if (!date) return { text: "No deadline", urgent: false };
  const days = Math.ceil((date.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, urgent: true };
  if (days === 0) return { text: "Due today", urgent: true };
  if (days === 1) return { text: "Due tomorrow", urgent: true };
  return { text: `Due in ${days} days`, urgent: days <= 3 };
}

function examName(examType: string) {
  return EXAM_CATALOG[examType]?.name ?? examType;
}

function answeredCount(answers: string | undefined) {
  try {
    return Object.keys(JSON.parse(answers || "{}")).length;
  } catch {
    return 0;
  }
}

export default async function StudentDashboard() {
  const { userId } = await auth();
  if (!userId) return null;

  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const [user, assignments, coach, focusEvents] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.assignment.findMany({
      where: { studentId: userId },
      include: {
        mock: { select: { id: true, title: true, examType: true, subject: true, totalQuestions: true, durationMinutes: true } },
        attempt: { select: { score: true, completedAt: true, correct: true, id: true, answers: true, startedAt: true, timeTakenSecs: true } },
      },
      orderBy: [{ dueDate: "asc" }, { assignedAt: "desc" }],
    }),
    buildCoachSnapshot(userId),
    prisma.learningEvent.findMany({ where: { userId, action: "FOCUS_COMPLETED", createdAt: { gte: weekAgo } }, select: { durationMs: true } }),
  ]);

  const completed = assignments.filter((assignment) => assignment.status === "COMPLETED");
  const pending = assignments.filter((assignment) => assignment.status !== "COMPLETED");
  const avgScore = completed.length ? Math.round(completed.reduce((sum, assignment) => sum + (assignment.attempt?.score ?? 0), 0) / completed.length) : null;
  const weeklyFocusMinutes = Math.round(focusEvents.reduce((sum, event) => sum + (event.durationMs ?? 0), 0) / 60_000);
  const analytics = coach.profile && "analytics" in coach ? coach.analytics : null;
  const targetExam = coach.profile?.targetExam ?? coach.detectedExam ?? null;
  const priorityTopic = analytics?.priorityTopics[0] ?? null;
  const nextAssignment = [...pending].sort((left, right) => {
    if (left.status === "IN_PROGRESS" && right.status !== "IN_PROGRESS") return -1;
    if (right.status === "IN_PROGRESS" && left.status !== "IN_PROGRESS") return 1;
    return (left.dueDate?.getTime() ?? Infinity) - (right.dueDate?.getTime() ?? Infinity);
  })[0];
  const firstName = user?.name?.split(" ")[0] || "Student";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const overdue = pending.some((item) => item.dueDate && item.dueDate < new Date());
  const examQuery = targetExam ? `?exam=${encodeURIComponent(targetExam)}` : "";

  const nextAction = nextAssignment
    ? {
        label: nextAssignment.status === "IN_PROGRESS" ? "Finish your mock" : "Start your next mock",
        title: nextAssignment.mock.title,
        meta: `${examName(nextAssignment.mock.examType)}${nextAssignment.mock.subject ? ` · ${nextAssignment.mock.subject}` : ""}`,
        href: `/student/mock/${nextAssignment.id}`,
        cta: nextAssignment.status === "IN_PROGRESS" ? "Continue" : "Start mock",
        progress: nextAssignment.mock.totalQuestions ? Math.round(answeredCount(nextAssignment.attempt?.answers) / nextAssignment.mock.totalQuestions * 100) : 0,
        answered: answeredCount(nextAssignment.attempt?.answers),
      }
    : priorityTopic && targetExam
      ? {
          label: "Strengthen a weak topic",
          title: priorityTopic.name,
          meta: `${examName(targetExam)} · ${Math.round(priorityTopic.mastery * 100)}% mastery`,
          href: `/student/practice?exam=${encodeURIComponent(targetExam)}&topic=${encodeURIComponent(priorityTopic.name)}`,
          cta: "Practise topic",
          progress: null,
          answered: null,
        }
      : !analytics
        ? {
            label: "Set your target",
            title: "Build your study plan",
            meta: "Pick an exam and weekly availability to unlock readiness tracking.",
            href: "/student/coach",
            cta: "Set up coach",
            progress: null,
            answered: null,
          }
        : {
            label: "Keep momentum",
            title: "Start a practice set",
            meta: "Generate a short set on any topic in your syllabus.",
            href: `/student/practice${examQuery}`,
            cta: "Start practice",
            progress: null,
            answered: null,
          };

  const description = nextAssignment
    ? nextAssignment.status === "IN_PROGRESS"
      ? "Pick up where you left off. Your answers are saved as you go."
      : `You have ${pending.length} assigned mock${pending.length === 1 ? "" : "s"}. Start with the closest deadline.`
    : "No assigned mocks are waiting. Spend today on your highest-leverage topic.";

  const quickActions = [
    { href: `/student/practice${examQuery}`, icon: Target, title: "Practice", description: "Generate a focused set on any topic" },
    { href: `/student/graph${examQuery}`, icon: Network, title: "Knowledge graph", description: "See mastery across connected concepts" },
    { href: "/student/coach", icon: BrainCircuit, title: "Coach", description: "Diagnose gaps and plan the week" },
    { href: "/student/persona", icon: Bot, title: "Tutors", description: "Learn with a teaching style that fits" },
  ];

  const stats = [
    { label: "Readiness", value: analytics ? `${analytics.readiness}%` : "—", detail: analytics ? `${analytics.syllabusProgress}% syllabus covered` : "Set up your coach", icon: BrainCircuit, href: "/student/coach" },
    { label: "Mock average", value: avgScore === null ? "—" : `${avgScore}%`, detail: `${completed.length} completed`, icon: BarChart3, href: "/student/scorecard" },
    { label: "Weekly focus", value: `${weeklyFocusMinutes}m`, detail: `${focusEvents.length} focus block${focusEvents.length === 1 ? "" : "s"}`, icon: Focus, href: null },
    { label: "Pending", value: pending.length, detail: overdue ? "Includes overdue work" : "Assigned mocks remaining", icon: ClipboardList, href: null },
  ];

  return (
    <div className="space-y-8">
      <DashboardHero
        eyebrow="Today"
        title={<>{greeting}, {firstName}.</>}
        description={description}
        icon={<BrainCircuit className="h-5 w-5" />}
      >
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <p className="eyebrow eyebrow-red flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand animate-pulse-dot" />Next best action · {nextAction.label}</p>
            <h2 className="mt-2 truncate text-lg font-semibold text-white sm:text-xl">{nextAction.title}</h2>
            <p className="mt-1 text-sm text-white/50">{nextAction.meta}</p>
            {nextAssignment ? (
              <div className="mt-4 max-w-lg">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/45">
                  <span className="flex items-center gap-1.5"><BookOpenCheck className="h-3.5 w-3.5" />{nextAssignment.mock.totalQuestions} questions</span>
                  <span className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{nextAssignment.mock.durationMinutes} min</span>
                  <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" />{nextAction.answered} answered</span>
                  <DeadlinePill date={nextAssignment.dueDate} />
                </div>
                <div className="progress-track mt-3"><div className="progress-fill" style={{ width: `${nextAction.progress}%` }} /></div>
              </div>
            ) : null}
          </div>
          <Link href={nextAction.href} className="btn-primary w-full shrink-0 md:w-auto">
            {nextAssignment ? <Play className="h-4 w-4" /> : null}
            {nextAction.cta}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </DashboardHero>

      <section aria-label="Quick actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {quickActions.map(({ href, icon: Icon, title, description: text }) => (
          <Link key={title} href={href} className="card-interactive group !flex flex-col p-4 sm:p-5">
            <span className="icon-box w-fit"><Icon className="h-4 w-4" /></span>
            <p className="mt-4 flex items-center justify-between gap-2 text-sm font-semibold text-white">
              {title}
              <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-ink" />
            </p>
            <p className="mt-1 text-xs leading-5 text-white/45">{text}</p>
          </Link>
        ))}
      </section>

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon, href }) => {
          const card = (
            <div className="stat-card h-full">
              <div className="flex items-center justify-between"><p className="stat-label">{label}</p><Icon className="h-4 w-4 text-white/30" /></div>
              <p className="stat-value mt-2">{value}</p>
              <p className="truncate text-xs text-white/40">{detail}</p>
            </div>
          );
          return href ? <Link key={label} href={href} className="block">{card}</Link> : <div key={label}>{card}</div>;
        })}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div><p className="section-title !mb-1">Assigned mocks</p><h2 className="text-lg font-semibold text-white">What&apos;s ahead</h2></div>
            <span className="text-xs text-white/40 tabular">{pending.length} active</span>
          </div>
          {pending.length ? (
            <div className="card-surface divide-y divide-line overflow-hidden">
              {pending.map((assignment) => {
                const saved = answeredCount(assignment.attempt?.answers);
                const progress = assignment.mock.totalQuestions ? Math.round(saved / assignment.mock.totalQuestions * 100) : 0;
                const inProgress = assignment.status === "IN_PROGRESS";
                return (
                  <Link key={assignment.id} href={`/student/mock/${assignment.id}`} className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-surface-2 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-white">{assignment.mock.title}</p>
                        <span className={cn("badge", inProgress && "badge-red")}>{inProgress ? "In progress" : "Not started"}</span>
                      </div>
                      <p className="mt-1 truncate text-xs text-white/40">{examName(assignment.mock.examType)} · {assignment.mock.totalQuestions}Q · {assignment.mock.durationMinutes} min</p>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="progress-track max-w-56 flex-1"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
                        <span className="text-[11px] text-white/40 tabular">{progress}%</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <DeadlinePill date={assignment.dueDate} />
                      <span className="hidden items-center gap-1 text-xs font-semibold text-white/60 transition-colors group-hover:text-brand-ink sm:flex">{inProgress ? "Continue" : "Start"}<ChevronRight className="h-3.5 w-3.5" /></span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="No assigned mocks"
              description="Your teacher hasn't assigned anything new. Build your own practice set in the meantime."
              action={<Link href={`/student/practice${examQuery}`} className="btn-primary">Start practice</Link>}
            />
          )}
        </div>

        <div className="card-surface flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="section-title !mb-1">Learning pulse</p><p className="text-xs text-white/40">From your coach model</p></div>
            <Link href="/student/coach" className="text-xs font-semibold text-white/60 link-underline hover:text-white">Open coach</Link>
          </div>
          {analytics ? (
            <div className="mt-5 space-y-4">
              <PulseRow label="Exam readiness" value={analytics.readiness} />
              <PulseRow label="Syllabus coverage" value={analytics.syllabusProgress} />
              <PulseRow label="Assignment completion" value={analytics.assignmentCompletion} />
              <div className="rounded-xl border border-line bg-surface-2 p-3">
                <p className="stat-label">Highest leverage</p>
                <p className="mt-1 truncate text-sm font-medium text-white">{priorityTopic?.name ?? "Complete a baseline mock"}</p>
              </div>
            </div>
          ) : (
            <p className="mt-5 text-sm leading-6 text-white/50">Set your target exam and weekly availability to unlock readiness, priorities and an adaptive daily plan.</p>
          )}
          <div className="mt-auto pt-5">
            <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
              <div className="min-w-0"><p className="text-sm font-medium text-white">Deep work</p><p className="text-xs text-white/40 tabular">{weeklyFocusMinutes} min this week</p></div>
              <FocusLaunchButton className="shrink-0" />
            </div>
          </div>
        </div>
      </section>

      {completed.length > 0 ? (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div><p className="section-title !mb-1">Recent results</p><h2 className="text-lg font-semibold text-white">Learn from your last attempts</h2></div>
            <Link href="/student/scorecard" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-white/60 hover:text-white">Scorecard <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {completed.slice(0, 3).map((assignment) => {
              const score = assignment.attempt?.score ?? 0;
              return (
                <Link key={assignment.id} href={`/student/results/${assignment.id}`} className="card-interactive group p-5">
                  <div className="flex items-center justify-between">
                    <Trophy className={cn("h-4 w-4", score >= 70 ? "text-white" : "text-white/30")} />
                    <span className={cn("text-2xl font-bold tabular", score >= 50 ? "text-white" : "text-brand-ink")}>{score}%</span>
                  </div>
                  <p className="mt-4 truncate text-sm font-semibold text-white">{assignment.mock.title}</p>
                  <p className="mt-1 text-xs text-white/40">{assignment.attempt?.correct ?? 0}/{assignment.mock.totalQuestions} correct</p>
                  <div className="progress-track mt-3"><div className="progress-fill" style={{ width: `${score}%` }} /></div>
                  <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-white/60 group-hover:text-brand-ink">Review answers <ChevronRight className="h-3.5 w-3.5" /></p>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <AchievementCard />
    </div>
  );
}

function DeadlinePill({ date }: { date: Date | null }) {
  const due = dueLabel(date);
  return <span className={cn("badge shrink-0", due.urgent && "badge-red")}>{due.text}</span>;
}

function PulseRow({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-2 flex justify-between text-xs text-white/50"><span>{label}</span><span className="tabular text-white">{value}%</span></div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${value}%` }} /></div>
    </div>
  );
}
