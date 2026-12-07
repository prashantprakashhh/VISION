import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { Award, BarChart3, BrainCircuit, ChevronRight, Clock3, Target, TrendingDown, TrendingUp, Trophy } from "lucide-react";
import Link from "next/link";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { EmptyState } from "@/components/dashboard/EmptyState";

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
    return (
      <EmptyState
        icon={Trophy}
        title="Your scorecard starts with a baseline"
        description="Complete one timed mock to see accuracy, pace and concept gaps side by side."
        action={<><Link href="/student/dashboard" className="btn-primary">View assigned mocks</Link><Link href="/student/practice" className="btn-ghost">Start practice</Link></>}
        className="mx-auto max-w-xl py-16"
      />
    );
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
  const weakest = conceptStates.find((state) => state.mastery < 0.6);

  return (
    <div className="space-y-8">
      <DashboardHero
        eyebrow="Performance"
        title="Your scorecard"
        description="Scores show outcomes. Concept evidence shows what to change next."
        icon={<BarChart3 className="h-5 w-5" />}
        actions={<>
          <Link href={weakest ? `/student/practice?exam=${encodeURIComponent(weakest.concept.examId)}&topic=${encodeURIComponent(weakest.concept.name)}` : "/student/practice"} className="btn-primary"><Target className="h-4 w-4" /> Practise weakest topic</Link>
          <Link href="/student/coach" className="btn-ghost"><BrainCircuit className="h-4 w-4" /> Plan with coach</Link>
        </>}
      />

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: "Mocks", value: attempts.length, detail: "completed", icon: Target },
          { label: "Average", value: `${average}%`, detail: "all attempts", icon: BarChart3 },
          { label: "Best", value: `${best}%`, detail: "personal high", icon: Trophy },
          { label: "Accuracy", value: `${accuracy}%`, detail: `${totalCorrect}/${totalQuestions} correct`, icon: Award },
          { label: "Avg time", value: `${averageMinutes}m`, detail: "per mock", icon: Clock3 },
        ].map(({ label, value, detail, icon: Icon }) => (
          <div key={label} className="stat-card">
            <div className="flex items-center justify-between"><p className="stat-label">{label}</p><Icon className="h-4 w-4 text-white/30" /></div>
            <p className="stat-value mt-2">{value}</p>
            <p className="text-xs text-white/40">{detail}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="card-surface min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div><p className="section-title !mb-1">Attempt history</p><p className="text-xs text-white/40">Most recent first</p></div>
            <span className={cn("badge", trend < 0 ? "badge-red" : "badge-white")}>
              {trend >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              {trend >= 0 ? "+" : ""}{trend} recent
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mock</th>
                  <th className="!text-right">Score</th>
                  <th className="hidden !text-right sm:table-cell">Correct</th>
                  <th className="hidden !text-right md:table-cell">Time</th>
                  <th className="hidden !text-right md:table-cell">Date</th>
                  <th className="w-8"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt) => (
                  <tr key={attempt.id} className="group">
                    <td className="max-w-0 w-full">
                      <Link href={`/student/results/${attempt.assignmentId}`} className="block">
                        <span className="block truncate font-medium text-white">{attempt.assignment.mock.title}</span>
                        <span className="block truncate text-xs text-white/40">{EXAM_CATALOG[attempt.assignment.mock.examType]?.name ?? attempt.assignment.mock.examType}{attempt.assignment.mock.subject ? ` · ${attempt.assignment.mock.subject}` : ""}</span>
                      </Link>
                    </td>
                    <td className="text-right"><span className={cn("font-semibold tabular", attempt.score >= 50 ? "text-white" : "text-brand-ink")}>{attempt.score}%</span></td>
                    <td className="hidden text-right tabular sm:table-cell">{attempt.correct}/{attempt.totalQuestions}</td>
                    <td className="hidden text-right tabular md:table-cell">{Math.round(attempt.timeTakenSecs / 60)}m</td>
                    <td className="hidden whitespace-nowrap text-right tabular md:table-cell">{attempt.completedAt?.toLocaleDateString()}</td>
                    <td><Link href={`/student/results/${attempt.assignmentId}`} aria-label={`Review ${attempt.assignment.mock.title}`}><ChevronRight className="h-4 w-4 text-white/30 transition-colors group-hover:text-brand-ink" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-surface flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="section-title !mb-1">Concept mastery</p><p className="text-xs text-white/40">Lowest mastery first</p></div>
            <Link href="/student/graph" className="text-xs font-semibold text-white/60 link-underline hover:text-white">Open graph</Link>
          </div>
          {conceptStates.length ? (
            <ul className="mt-5 space-y-4">
              {conceptStates.slice(0, 8).map((state) => {
                const value = Math.round(state.mastery * 100);
                return (
                  <li key={state.id}>
                    <div className="flex items-center justify-between gap-3">
                      <Link href={`/student/practice?exam=${encodeURIComponent(state.concept.examId)}&topic=${encodeURIComponent(state.concept.name)}`} className="truncate text-sm text-white/80 hover:text-white">{state.concept.name}</Link>
                      <span className={cn("shrink-0 text-xs tabular", value < 60 ? "text-brand-ink" : "text-white/50")}>{value}% · {state.evidenceCount} items</span>
                    </div>
                    <div className="progress-track mt-2"><div className="progress-fill" style={{ width: `${value}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-5 text-sm leading-6 text-white/50">Concept evidence appears after your next concept-tagged mock.</p>
          )}
          <Link href="/student/coach" className="mt-auto flex items-center gap-1 pt-6 text-xs font-semibold text-brand-ink">Diagnose prerequisites <ChevronRight className="h-3.5 w-3.5" /></Link>
        </div>
      </section>
    </div>
  );
}
