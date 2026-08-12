import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpenCheck, Bot, BrainCircuit,
  CheckCircle2, ChevronRight, Clock3, Focus, Hash, Play,
  Target, TrendingUp, Trophy,
} from "lucide-react";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { buildCoachSnapshot } from "@/lib/socratic-coach";
import { FocusLaunchButton } from "@/components/focus/FocusMode";
import { cn } from "@/lib/utils";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { AchievementCard } from "@/components/achievements/AchievementCard";

function dueLabel(date: Date | null) {
  if (!date) return { text: "No deadline", tone: "neutral" as const };
  const days = Math.ceil((date.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, tone: "danger" as const };
  if (days === 0) return { text: "Due today", tone: "danger" as const };
  if (days === 1) return { text: "Due tomorrow", tone: "warning" as const };
  return { text: `Due in ${days} days`, tone: days <= 3 ? "warning" as const : "neutral" as const };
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
  const nextAssignment = [...pending].sort((left, right) => {
    if (left.status === "IN_PROGRESS" && right.status !== "IN_PROGRESS") return -1;
    if (right.status === "IN_PROGRESS" && left.status !== "IN_PROGRESS") return 1;
    return (left.dueDate?.getTime() ?? Infinity) - (right.dueDate?.getTime() ?? Infinity);
  })[0];
  const firstName = user?.name?.split(" ")[0] || "Student";
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";
  const answered = nextAssignment?.attempt ? Object.keys(JSON.parse(nextAssignment.attempt.answers || "{}")).length : 0;
  const nextProgress = nextAssignment?.mock.totalQuestions ? Math.round(answered / nextAssignment.mock.totalQuestions * 100) : 0;

  const stats = [
    { label: "Readiness", value: analytics ? `${analytics.readiness}%` : "Set up", detail: analytics ? `${analytics.syllabusProgress}% syllabus` : "Build your coach profile", icon: BrainCircuit, href: "/student/coach" },
    { label: "Mock average", value: avgScore === null ? "—" : `${avgScore}%`, detail: `${completed.length} completed`, icon: BarChart3, href: "/student/scorecard" },
    { label: "Weekly focus", value: weeklyFocusMinutes ? `${weeklyFocusMinutes}m` : "0m", detail: `${focusEvents.length} deep-work blocks`, icon: Focus, href: null },
    { label: "Pending", value: pending.length, detail: pending.some((item) => item.dueDate && item.dueDate < new Date()) ? "Includes overdue work" : "Assignments remaining", icon: Target, href: null },
  ];

  return (
    <div className="space-y-7 pb-6">
      <DashboardHero
        eyebrow="Learning overview"
        title={<>{greeting}, {firstName}.</>}
        description={nextAssignment
          ? nextAssignment.status === "IN_PROGRESS" ? `Your fastest path forward is finishing ${nextAssignment.mock.title}. Your answers are autosaved.` : `You have ${pending.length} active assignment${pending.length === 1 ? "" : "s"}. Start with the closest deadline, then reflect with your coach.`
          : "Your assignment queue is clear. Use a focus block to strengthen your highest-priority coach topic."}
        icon={<BrainCircuit className="h-5 w-5" />}
        actions={<><FocusLaunchButton className="px-5 py-3" /><Link href="/student/coach" className="btn-ghost px-5 py-3"><BrainCircuit className="h-4 w-4" /> Open coach</Link></>}
      />

      <AchievementCard />

      {/* Next action */}
      <section className="grid gap-4 xl:grid-cols-[1.65fr_.8fr]">
        {nextAssignment ? (
          <div className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#fb7185] shadow-[0_0_16px_rgba(244,63,94,.85)]" /><p className="text-xs font-semibold uppercase tracking-widest text-white/40">Next best action</p></div>
              <DeadlinePill date={nextAssignment.dueDate} />
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#fb7185]/25 bg-[#f43f5e]/12"><Play className="h-6 w-6 text-[#fda4af]" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-lg font-bold text-white">{nextAssignment.mock.title}</h2><span className="badge badge-blue">{nextAssignment.status === "IN_PROGRESS" ? "In progress" : "Ready"}</span></div>
                  <p className="mt-1 text-xs text-white/38">{EXAM_CATALOG[nextAssignment.mock.examType]?.name ?? nextAssignment.mock.examType}{nextAssignment.mock.subject ? ` · ${nextAssignment.mock.subject}` : ""}</p>
                  <div className="mt-4 grid grid-cols-3 gap-3 text-[11px] text-white/35"><span className="flex items-center gap-1.5"><BookOpenCheck className="h-3.5 w-3.5" />{nextAssignment.mock.totalQuestions} questions</span><span className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{nextAssignment.mock.durationMinutes} min</span><span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" />{answered} answered</span></div>
                </div>
                <Link href={`/student/mock/${nextAssignment.id}`} className="btn-primary shrink-0 px-5 py-3">{nextAssignment.status === "IN_PROGRESS" ? "Continue" : "Start mock"}<ArrowRight className="h-4 w-4" /></Link>
              </div>
              <div className="mt-5"><div className="mb-2 flex justify-between text-[10px] text-white/25"><span>Attempt progress</span><span>{nextProgress}%</span></div><div className="progress-track h-1.5"><div className="progress-fill" style={{ width: `${nextProgress}%` }} /></div></div>
            </div>
          </div>
        ) : (
          <div className="card-surface flex min-h-56 flex-col items-center justify-center p-8 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10"><CheckCircle2 className="h-6 w-6 text-emerald-300" /></div><h2 className="mt-4 text-lg font-bold text-white">Queue cleared</h2><p className="mt-2 max-w-md text-sm leading-6 text-white/40">No pending mocks. Continue your coach plan or protect a focused study block.</p><div className="mt-5 flex gap-2"><FocusLaunchButton /><Link href="/student/coach" className="btn-ghost">View plan</Link></div></div>
        )}

        <div className="card-surface p-5">
          <div className="flex items-center justify-between"><div><p className="text-sm font-semibold text-white">Learning pulse</p><p className="mt-0.5 text-xs text-white/30">Live from your coach model</p></div><TrendingUp className="h-5 w-5 text-[#fda4af]/60" /></div>
          {analytics ? <div className="mt-5 space-y-4"><PulseRow label="Exam readiness" value={analytics.readiness} /><PulseRow label="Syllabus coverage" value={analytics.syllabusProgress} /><PulseRow label="Assignment completion" value={analytics.assignmentCompletion} /><div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><p className="text-[10px] uppercase tracking-widest text-white/25">Highest leverage</p><p className="mt-1 truncate text-xs font-semibold text-white/65">{analytics.priorityTopics[0]?.name ?? "Complete a baseline mock"}</p></div><Link href="/student/coach" className="flex items-center gap-2 text-xs font-semibold text-[#fda4af]">Review your plan <ChevronRight className="h-3.5 w-3.5" /></Link></div> : <div className="mt-8 text-center"><BrainCircuit className="mx-auto h-8 w-8 text-white/15" /><p className="mt-3 text-xs leading-5 text-white/35">Set your target exam and availability to unlock readiness, priorities, and adaptive daily plans.</p><Link href="/student/coach" className="btn-primary mt-4">Set up coach</Link></div>}
        </div>
      </section>

      {/* Metrics */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon, href }) => {
          const card = <div className="stat-card h-full"><Icon className="h-4 w-4 text-[#fda4af]/70" /><p className="mt-2 text-2xl font-black text-white">{value}</p><p className="text-[10px] font-semibold uppercase tracking-wider text-white/35">{label}</p><p className="truncate text-[10px] text-white/20">{detail}</p></div>;
          return href ? <Link key={label} href={href}>{card}</Link> : <div key={label}>{card}</div>;
        })}
      </section>

      {/* Assignment queue */}
      <section>
        <div className="mb-4 flex items-end justify-between"><div><p className="section-title mb-1">Assignment queue</p><h2 className="text-lg font-bold text-white">What’s ahead</h2></div><span className="text-xs text-white/25">{pending.length} active</span></div>
        {pending.length ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{pending.map((assignment) => {
          const savedAnswers = assignment.attempt ? Object.keys(JSON.parse(assignment.attempt.answers || "{}")).length : 0;
          const progress = assignment.mock.totalQuestions ? Math.round(savedAnswers / assignment.mock.totalQuestions * 100) : 0;
          return <Link key={assignment.id} href={`/student/mock/${assignment.id}`} className="card-interactive group p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{assignment.mock.title}</p><p className="mt-1 truncate text-[11px] text-white/32">{EXAM_CATALOG[assignment.mock.examType]?.name ?? assignment.mock.examType}</p></div><DeadlinePill date={assignment.dueDate} /></div><div className="mt-5 flex items-center justify-between text-[10px] text-white/30"><span>{assignment.mock.totalQuestions}Q · {assignment.mock.durationMinutes}m</span><span>{progress}%</span></div><div className="progress-track mt-2"><div className="progress-fill" style={{ width: `${progress}%` }} /></div><div className="mt-4 flex items-center justify-between"><span className="text-xs font-semibold text-[#fda4af]">{assignment.status === "IN_PROGRESS" ? "Continue attempt" : "Start attempt"}</span><ArrowRight className="h-4 w-4 text-[#fda4af]/50 transition-transform group-hover:translate-x-1" /></div></Link>;
        })}</div> : null}
      </section>

      {/* Recent outcomes */}
      {completed.length > 0 && <section><div className="mb-4 flex items-end justify-between"><div><p className="section-title mb-1">Recent outcomes</p><h2 className="text-lg font-bold text-white">Learn from the last attempt</h2></div><Link href="/student/scorecard" className="text-xs font-semibold text-[#fda4af]">Full scorecard →</Link></div><div className="grid gap-3 md:grid-cols-3">{completed.slice(0, 3).map((assignment) => <Link key={assignment.id} href={`/student/results/${assignment.id}`} className="card-interactive p-5"><div className="flex items-center justify-between"><Trophy className={cn("h-5 w-5", (assignment.attempt?.score ?? 0) >= 70 ? "text-amber-300" : "text-white/25")} /><span className="text-2xl font-black text-white">{assignment.attempt?.score ?? 0}%</span></div><p className="mt-4 truncate text-sm font-semibold text-white/75">{assignment.mock.title}</p><p className="mt-1 text-[10px] text-white/25">{assignment.attempt?.correct ?? 0}/{assignment.mock.totalQuestions} correct · Review evidence</p></Link>)}</div></section>}

      {/* Tutor suite */}
      <section><p className="section-title">Your learning system</p><div className="grid gap-3 md:grid-cols-3">{[
        { href: "/student/coach", icon: BrainCircuit, title: "Socratic Coach", description: "Diagnose gaps and adapt your daily plan", action: "Open coach" },
        { href: "/student/persona", icon: Bot, title: "Persona Tutors", description: "Explore ideas through distinctive teaching styles", action: "Choose tutor" },
        { href: "/student/study-rooms", icon: Hash, title: "Study Rooms", description: "Ask, explain, and learn with your peers", action: "Browse rooms" },
      ].map(({ href, icon: Icon, title, description, action }) => <Link key={href} href={href} className="card-interactive group p-5"><div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#fb7185]/25 bg-[#f43f5e]/10"><Icon className="h-5 w-5 text-[#fda4af]" /></div><p className="mt-4 text-sm font-bold text-white">{title}</p><p className="mt-1 text-xs leading-5 text-white/35">{description}</p><p className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#fda4af]">{action}<ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></p></Link>)}</div></section>
    </div>
  );
}

function DeadlinePill({ date }: { date: Date | null }) {
  const due = dueLabel(date);
  return <span className={cn("shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-wide", due.tone === "danger" ? "border-red-400/25 bg-red-400/10 text-red-300" : due.tone === "warning" ? "border-amber-400/25 bg-amber-400/10 text-amber-300" : "border-white/10 bg-white/[0.03] text-white/30")}>{due.text}</span>;
}

function PulseRow({ label, value }: { label: string; value: number }) {
  return <div><div className="mb-2 flex justify-between text-[10px] text-white/35"><span>{label}</span><span>{value}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#be123c] to-[#fb7185]" style={{ width: `${value}%` }} /></div></div>;
}
