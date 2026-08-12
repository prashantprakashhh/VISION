import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { Award, BarChart3, BrainCircuit, ChevronRight, Clock3, Target, TrendingDown, TrendingUp, Trophy } from "lucide-react";
import Link from "next/link";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";

export default async function ScorecardPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const [attempts, conceptStates] = await Promise.all([
    prisma.attempt.findMany({
      where: { studentId: userId, completedAt: { not: null } },
      include: { assignment: { include: { mock: { select: { title: true, examType: true, subject: true, totalQuestions: true } } } } },
      orderBy: { completedAt: "desc" },
    }),
    prisma.learnerConceptState.findMany({
      where: { userId },
      include: { concept: { select: { name: true, examId: true } } },
      orderBy: [{ mastery: "asc" }, { evidenceCount: "desc" }],
      take: 12,
    }),
  ]);

  if (!attempts.length) {
    return <div className="card-surface mx-auto max-w-xl px-6 py-16 text-center"><Trophy className="mx-auto h-10 w-10 text-white/15" /><h1 className="mt-5 text-xl font-black text-white">Your scorecard starts with a baseline</h1><p className="mt-2 text-sm leading-6 text-white/40">Complete one timed mock. VISION will separate concept gaps, pace, accuracy, and weak prerequisites.</p><Link href="/student/dashboard" className="btn-primary mt-6">View assignments</Link></div>;
  }

  const average = Math.round(attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length);
  const best = Math.max(...attempts.map((attempt) => attempt.score));
  const totalCorrect = attempts.reduce((sum, attempt) => sum + attempt.correct, 0);
  const totalQuestions = attempts.reduce((sum, attempt) => sum + attempt.totalQuestions, 0);
  const accuracy = totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : 0;
  const averageMinutes = Math.round(attempts.reduce((sum, attempt) => sum + attempt.timeTakenSecs, 0) / attempts.length / 60);
  const recent = attempts.slice(0, 3);
  const previous = attempts.slice(3, 6);
  const recentAverage = recent.reduce((sum, attempt) => sum + attempt.score, 0) / recent.length;
  const previousAverage = previous.length ? previous.reduce((sum, attempt) => sum + attempt.score, 0) / previous.length : recentAverage;
  const trend = Math.round(recentAverage - previousAverage);

  return (
    <div className="space-y-7 pb-8">
      <section className="card-surface flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-end sm:p-8">
        <div><p className="section-title mb-2">Performance intelligence</p><h1 className="text-3xl font-black text-white">Your scorecard</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">Scores show outcomes. Concept evidence shows what to change next.</p></div>
        <Link href="/student/coach" className="btn-primary"><BrainCircuit className="h-4 w-4" /> Turn insights into a plan</Link>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: "Mocks", value: attempts.length, detail: "completed", icon: Target },
          { label: "Average", value: `${average}%`, detail: "all attempts", icon: BarChart3 },
          { label: "Best", value: `${best}%`, detail: "personal high", icon: Trophy },
          { label: "Accuracy", value: `${accuracy}%`, detail: `${totalCorrect}/${totalQuestions} correct`, icon: Award },
          { label: "Avg time", value: `${averageMinutes}m`, detail: trend >= 0 ? `trend +${trend}` : `trend ${trend}`, icon: Clock3 },
        ].map(({ label, value, detail, icon: Icon }) => <div key={label} className="stat-card"><Icon className="h-4 w-4 text-[#fda4af]/70" /><p className="mt-2 text-2xl font-black text-white">{value}</p><p className="text-[10px] font-semibold uppercase tracking-wider text-white/35">{label}</p><p className="text-[10px] text-white/20">{detail}</p></div>)}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4"><div><h2 className="text-sm font-semibold text-white">Attempt history</h2><p className="mt-0.5 text-xs text-white/25">Most recent first</p></div><div className={cn("flex items-center gap-1 text-xs font-semibold", trend >= 0 ? "text-emerald-300" : "text-red-300")}>{trend >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}{trend >= 0 ? "+" : ""}{trend} recent</div></div>
          <div className="divide-y divide-white/[0.05]">{attempts.map((attempt) => <Link key={attempt.id} href={`/student/results/${attempt.assignmentId}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.025]"><div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-sm font-black", attempt.score >= 70 ? "border-emerald-400/20 bg-emerald-400/8 text-emerald-300" : attempt.score >= 50 ? "border-amber-400/20 bg-amber-400/8 text-amber-300" : "border-red-400/20 bg-red-400/8 text-red-300")}>{attempt.score}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white/75">{attempt.assignment.mock.title}</p><p className="mt-1 truncate text-[10px] text-white/25">{EXAM_CATALOG[attempt.assignment.mock.examType]?.name ?? attempt.assignment.mock.examType}{attempt.assignment.mock.subject ? ` · ${attempt.assignment.mock.subject}` : ""}</p><div className="mt-2 flex items-center gap-3 text-[10px] text-white/30"><span>{attempt.correct}/{attempt.totalQuestions} correct</span><span>{Math.round(attempt.timeTakenSecs / 60)} min</span><span>{attempt.completedAt?.toLocaleDateString()}</span></div></div><ChevronRight className="h-4 w-4 text-white/15 transition-transform group-hover:translate-x-1 group-hover:text-[#fda4af]" /></Link>)}</div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-white">Concept mastery</h2><p className="mt-0.5 text-xs text-white/25">Lowest mastery first</p></div><BrainCircuit className="h-5 w-5 text-[#fda4af]/60" /></div>
          <div className="mt-5 space-y-4">{conceptStates.length ? conceptStates.slice(0, 8).map((state) => { const value = Math.round(state.mastery * 100); return <div key={state.id}><div className="flex items-center justify-between gap-3"><p className="truncate text-xs font-medium text-white/55">{state.concept.name}</p><span className="shrink-0 text-[10px] text-white/25">{value}% · {state.evidenceCount} items</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className={cn("h-full rounded-full", value >= 70 ? "bg-emerald-400/70" : value >= 45 ? "bg-amber-400/70" : "bg-red-400/70")} style={{ width: `${value}%` }} /></div></div>; }) : <p className="py-10 text-center text-xs text-white/25">New concept evidence will appear after your next semantically tagged mock.</p>}</div>
          <Link href="/student/coach" className="mt-6 flex items-center gap-2 text-xs font-semibold text-[#fda4af]">Diagnose prerequisites <ChevronRight className="h-3.5 w-3.5" /></Link>
        </div>
      </section>
    </div>
  );
}
