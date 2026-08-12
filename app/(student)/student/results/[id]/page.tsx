import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { CheckCircle, XCircle, MinusCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { QuestionDiagram } from "@/components/mock/QuestionDiagram";

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;
  const { id } = await params;

  const assignment = await prisma.assignment.findUnique({
    where: { id, studentId: userId },
    include: {
      mock: { include: { questions: { orderBy: { orderIndex: "asc" } } } },
      attempt: true,
    },
  });

  if (!assignment?.attempt) return notFound();

  const attempt = assignment.attempt;
  const questions = assignment.mock.questions.map((q) => ({ ...q, options: JSON.parse(q.options) as string[] }));
  const answers: Record<string, number> = JSON.parse(attempt.answers);
  // const hintsUsed: string[] = JSON.parse(attempt.hintsUsed);

  const grade = attempt.score >= 90 ? "A+" : attempt.score >= 80 ? "A" : attempt.score >= 70 ? "B+" : attempt.score >= 60 ? "B" : attempt.score >= 50 ? "C" : "F";

  return (
    <div className="space-y-8 pb-10">
      {/* Score Card */}
      <div className="card-surface p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-lg font-bold text-white">{assignment.mock.title}</h1>
            <p className="text-xs text-white/30 mt-0.5">Completed {attempt.completedAt ? new Date(attempt.completedAt).toLocaleString() : ""}</p>
          </div>
          <Link href="/student/dashboard" className="btn-ghost flex items-center gap-1.5 text-xs">
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row items-center gap-6">
          {/* Score Circle */}
          <div className="w-28 h-28 rounded-full border-2 border-white/20 flex flex-col items-center justify-center bg-white/[0.03] shrink-0">
            <p className="text-4xl font-bold text-white">{attempt.score}%</p>
            <span className="text-xs text-white/40 font-medium">{grade}</span>
          </div>

          {/* Stats */}
          <div className="flex-1 w-full">
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: "Correct", value: attempt.correct },
                { label: "Wrong", value: attempt.incorrect },
                { label: "Skipped", value: attempt.skipped },
              ].map(({ label, value }) => (
                <div key={label} className="p-4 rounded-xl border border-white/[0.07] bg-white/[0.02] text-center">
                  <p className="text-2xl font-bold text-white">{value}</p>
                  <p className="text-xs text-white/40 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-white/40">
              <span className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07]">Time: {Math.floor(attempt.timeTakenSecs / 60)}m {attempt.timeTakenSecs % 60}s</span>
              <span className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07]">Questions: {attempt.totalQuestions}</span>
              {/* <span className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07]">Hints: {hintsUsed.length}</span> */}
            </div>
          </div>
        </div>
      </div>

      {/* Question Review */}
      <div>
        <h2 className="text-base font-semibold text-white mb-4">Question Review</h2>
        <div className="space-y-3">
          {questions.map((q, i) => {
            const selected = answers[q.id];
            const isCorrect = selected === q.correctAnswer;
            const isSkipped = selected === undefined;

            return (
              <div key={q.id} className="card-surface overflow-hidden">
                <div className={`h-0.5 w-full ${isCorrect ? "bg-white/40" : isSkipped ? "bg-white/10" : "bg-white/20"}`} />
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="mt-0.5 shrink-0">
                      {isCorrect ? (
                        <div className="w-7 h-7 rounded-full bg-white/[0.08] border border-white/20 flex items-center justify-center">
                          <CheckCircle className="w-4 h-4 text-white/70" />
                        </div>
                      ) : isSkipped ? (
                        <div className="w-7 h-7 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center">
                          <MinusCircle className="w-4 h-4 text-white/30" />
                        </div>
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center">
                          <XCircle className="w-4 h-4 text-white/50" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/40">{q.questionType}</span>
                            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/40">{q.difficulty}</span>
                          </div>
                          <p className="text-sm font-medium text-white leading-relaxed">{q.questionText}</p>
                        </div>
                        <span className="text-xs text-white/30 shrink-0">#{i + 1}</span>
                      </div>

                      <QuestionDiagram svg={q.diagramSvg} />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {q.options.map((opt, j) => {
                          const isAnswer = j === q.correctAnswer;
                          const wasSelected = j === selected;
                          return (
                            <div
                              key={j}
                              className={`px-3 py-2.5 rounded-lg text-xs border ${
                                isAnswer
                                  ? "bg-white/[0.08] border-white/30 text-white font-medium"
                                  : wasSelected && !isCorrect
                                  ? "bg-white/[0.03] border-white/10 text-white/30 line-through"
                                  : "bg-white/[0.02] border-white/[0.06] text-white/40"
                              }`}
                            >
                              <span className="font-semibold mr-1.5">{String.fromCharCode(65 + j)}.</span>
                              {opt}
                            </div>
                          );
                        })}
                      </div>

                      {/* {hintsUsed.includes(q.id) && q.hint && (
                        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                          <Lightbulb className="w-4 h-4 text-white/40 shrink-0 mt-0.5" />
                          <p className="text-xs text-white/50"><strong className="text-white/60">Hint used:</strong> {q.hint}</p>
                        </div>
                      )} */}

                      <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                        <p className="text-xs text-white/50"><strong className="text-white/60">Explanation:</strong> {q.explanation}</p>
                      </div>

                      {!isCorrect && q.memoryTip && (
                        <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                          <p className="text-xs text-white/50"><strong className="text-white/60">Memory Tip:</strong> {q.memoryTip}</p>
                        </div>
                      )}

                      {q.expectedAnswer && (
                        <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                          <p className="text-xs text-white/50"><strong className="text-white/60">Expected Answer:</strong> {q.expectedAnswer}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
