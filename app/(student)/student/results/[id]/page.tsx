import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Clock3, Minus, Network, Target, X } from "lucide-react";
import { QuestionDiagram } from "@/components/mock/QuestionDiagram";
import { Markdown } from "@/components/ui/Markdown";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type TopicStat = { name: string; practisable: boolean; total: number; correct: number; incorrect: number; skipped: number };

const WEAK_THRESHOLD = 60;

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;
  const { id } = await params;

  const assignment = await prisma.assignment.findUnique({
    where: { id, studentId: userId },
    include: {
      mock: {
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: { concepts: { select: { weight: true, concept: { select: { name: true, level: true } } } } },
          },
        },
      },
      attempt: true,
    },
  });

  if (!assignment?.attempt) return notFound();

  const attempt = assignment.attempt;
  const { mock } = assignment;
  const fallbackTopic = mock.subject ?? "General";
  const questions = mock.questions.map((q) => {
    const concept = [...q.concepts].sort((a, b) => Number(b.concept.level === "TOPIC") - Number(a.concept.level === "TOPIC") || b.weight - a.weight)[0]?.concept;
    return { ...q, options: JSON.parse(q.options) as string[], topic: concept?.name ?? fallbackTopic, practisable: Boolean(concept) };
  });
  const answers: Record<string, number> = JSON.parse(attempt.answers);

  const topicMap = new Map<string, TopicStat>();
  for (const q of questions) {
    const stat = topicMap.get(q.topic) ?? { name: q.topic, practisable: q.practisable, total: 0, correct: 0, incorrect: 0, skipped: 0 };
    const selected = answers[q.id];
    stat.total += 1;
    if (selected === undefined) stat.skipped += 1;
    else if (selected === q.correctAnswer) stat.correct += 1;
    else stat.incorrect += 1;
    topicMap.set(q.topic, stat);
  }
  const topics = [...topicMap.values()]
    .map((topic) => ({ ...topic, accuracy: Math.round(topic.correct / topic.total * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
  const weakTopics = topics.filter((topic) => topic.accuracy < WEAK_THRESHOLD);

  const exam = encodeURIComponent(mock.examType);
  const practiceHref = (topic?: string) => `/student/practice?exam=${exam}${topic ? `&topic=${encodeURIComponent(topic)}` : ""}`;
  const primaryWeak = weakTopics.find((topic) => topic.practisable) ?? weakTopics[0];
  const graphHref = `/student/graph?exam=${exam}`;
  const examLabel = EXAM_CATALOG[mock.examType]?.name ?? mock.examType;
  const score = attempt.score;
  const grade = score >= 90 ? "A+" : score >= 80 ? "A" : score >= 70 ? "B+" : score >= 60 ? "B" : score >= 50 ? "C" : "F";
  const minutes = Math.floor(attempt.timeTakenSecs / 60);
  const seconds = attempt.timeTakenSecs % 60;

  return (
    <div className="space-y-8">
      <section className="dashboard-hero">
        <div className="dashboard-hero-glow" aria-hidden="true" />
        <div className="relative">
          <Link href="/student/dashboard" className="inline-flex items-center gap-1.5 text-xs font-medium text-white/50 transition-colors hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
          </Link>
          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-center">
            <div
              className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(var(--red) ${score * 3.6}deg, var(--surface-3) 0deg)` }}
              role="img"
              aria-label={`Score ${score}%`}
            >
              <div className="grid h-[112px] w-[112px] place-items-center rounded-full bg-surface text-center">
                <div>
                  <p className="text-3xl font-bold text-white tabular">{score}%</p>
                  <p className="stat-label mt-0.5">Grade {grade}</p>
                </div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="dashboard-eyebrow">Result · {examLabel}{mock.subject ? ` · ${mock.subject}` : ""}</p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">{mock.title}</h1>
              <p className="mt-1 text-sm text-white/50">{attempt.completedAt ? `Completed ${new Date(attempt.completedAt).toLocaleString()}` : "Submitted"}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={practiceHref(primaryWeak?.practisable ? primaryWeak.name : undefined)} className="btn-primary">
                  <Target className="h-4 w-4" /> {weakTopics.length ? "Practise weak topics" : "Practise more"}
                </Link>
                <Link href={graphHref} className="btn-ghost"><Network className="h-4 w-4" /> Knowledge graph</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Score summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryStat label="Correct" value={attempt.correct} icon={<Check className="h-4 w-4 text-white" />} />
        <SummaryStat label="Incorrect" value={attempt.incorrect} icon={<X className="h-4 w-4 text-brand-ink" />} tone={attempt.incorrect ? "red" : undefined} />
        <SummaryStat label="Skipped" value={attempt.skipped} icon={<Minus className="h-4 w-4 text-white/40" />} />
        <SummaryStat label="Time taken" value={`${minutes}m ${seconds}s`} icon={<Clock3 className="h-4 w-4 text-white/40" />} detail={`${attempt.totalQuestions} questions`} />
      </section>

      <section className="card-surface overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="section-title !mb-1">Topic breakdown</p><p className="text-xs text-white/45">Weakest first. Below {WEAK_THRESHOLD}% is flagged for practice.</p></div>
          {weakTopics.length ? <span className="badge badge-red w-fit">{weakTopics.length} weak topic{weakTopics.length === 1 ? "" : "s"}</span> : <span className="badge badge-white w-fit">No weak topics</span>}
        </div>
        <ul className="divide-y divide-line">
          {topics.map((topic) => {
            const weak = topic.accuracy < WEAK_THRESHOLD;
            return (
              <li key={topic.name} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
                <div className="min-w-0 sm:w-64">
                  <p className="truncate text-sm font-medium text-white">{topic.name}</p>
                  <p className="mt-0.5 text-xs text-white/40 tabular">{topic.correct}/{topic.total} correct{topic.incorrect ? ` · ${topic.incorrect} incorrect` : ""}{topic.skipped ? ` · ${topic.skipped} skipped` : ""}</p>
                </div>
                <div className="flex flex-1 items-center gap-3">
                  <div className="progress-track flex-1"><div className="progress-fill" style={{ width: `${topic.accuracy}%` }} /></div>
                  <span className={cn("w-10 text-right text-sm font-semibold tabular", weak ? "text-brand-ink" : "text-white")}>{topic.accuracy}%</span>
                </div>
                <div className="sm:w-28 sm:text-right">
                  {weak ? (
                    <Link href={practiceHref(topic.practisable ? topic.name : undefined)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-ink link-underline">Practise <ChevronRight className="h-3.5 w-3.5" /></Link>
                  ) : (
                    <span className="text-xs text-white/40">On track</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div><p className="section-title !mb-1">Question review</p><h2 className="text-lg font-semibold text-white">Every answer, with the reasoning</h2></div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="badge badge-white"><Check className="h-3 w-3" /> Correct</span>
            <span className="badge badge-red"><X className="h-3 w-3" /> Incorrect</span>
            <span className="badge"><Minus className="h-3 w-3" /> Skipped</span>
          </div>
        </div>
        <div className="space-y-3">
          {questions.map((q, i) => {
            const selected = answers[q.id];
            const isSkipped = selected === undefined;
            const isCorrect = !isSkipped && selected === q.correctAnswer;
            return (
              <article key={q.id} className={cn("card-surface overflow-hidden p-4 sm:p-5", !isCorrect && !isSkipped && "card-accent")}>
                <div className="flex items-start gap-3 sm:gap-4">
                  <span
                    className={cn(
                      "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border",
                      isCorrect ? "border-white/40 bg-white/10 text-white" : isSkipped ? "border-line-strong bg-surface-2 text-white/40" : "border-brand/40 bg-brand/10 text-brand-ink",
                    )}
                    aria-label={isCorrect ? "Correct" : isSkipped ? "Skipped" : "Incorrect"}
                  >
                    {isCorrect ? <Check className="h-4 w-4" /> : isSkipped ? <Minus className="h-4 w-4" /> : <X className="h-4 w-4" />}
                  </span>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white/50 tabular">Q{i + 1}</span>
                      <span className="badge">{q.topic}</span>
                      <span className="badge">{q.difficulty.toLowerCase()}</span>
                      {q.questionType !== "OBJECTIVE" ? <span className="badge">{q.questionType.toLowerCase()}</span> : null}
                    </div>
                    <p className="text-sm font-medium leading-relaxed text-white">{q.questionText}</p>

                    <QuestionDiagram svg={q.diagramSvg} />

                    {q.options.length ? (
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {q.options.map((opt, j) => {
                          const isAnswer = j === q.correctAnswer;
                          const wrongPick = j === selected && !isCorrect;
                          return (
                            <div
                              key={j}
                              className={cn(
                                "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
                                isAnswer ? "border-white/40 bg-white/[0.06] font-medium text-white" : wrongPick ? "border-brand/40 bg-brand/10 text-brand-ink" : "border-line bg-surface-2 text-white/50",
                              )}
                            >
                              <span className="font-semibold">{String.fromCharCode(65 + j)}.</span>
                              <span className="min-w-0 flex-1">{opt}</span>
                              {isAnswer ? <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-white"><Check className="h-3.5 w-3.5" />{j === selected ? "Your answer" : "Answer"}</span> : null}
                              {wrongPick ? <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold"><X className="h-3.5 w-3.5" />Your answer</span> : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : null}

                    <ReviewNote label="Explanation" text={q.explanation} />
                    {!isCorrect && q.memoryTip ? <ReviewNote label="Memory tip" text={q.memoryTip} /> : null}
                    {q.expectedAnswer ? <ReviewNote label="Expected answer" text={q.expectedAnswer} /> : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SummaryStat({ label, value, icon, detail, tone }: { label: string; value: number | string; icon: ReactNode; detail?: string; tone?: "red" }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between"><p className="stat-label">{label}</p>{icon}</div>
      <p className={cn("stat-value mt-2", tone === "red" && "!text-brand-ink")}>{value}</p>
      {detail ? <p className="text-xs text-white/40">{detail}</p> : null}
    </div>
  );
}

function ReviewNote({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg border border-line bg-canvas-raised px-3 py-2.5">
      <p className="stat-label mb-1">{label}</p>
      <Markdown className="!text-[13px]">{text}</Markdown>
    </div>
  );
}
