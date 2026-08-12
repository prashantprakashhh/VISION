import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, BookOpen, Users } from "lucide-react";
import Link from "next/link";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { PublishMockButton } from "@/components/mock/PublishMockButton";
import { ExportButtons } from "@/components/mock/ExportButtons";
import { CostAnalysisDialog } from "@/components/mock/CostAnalysisDialog";
import { QuestionDiagram } from "@/components/mock/QuestionDiagram";

export default async function MockPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;
  const { id } = await params;

  const mock = await prisma.mock.findUnique({
    where: { id },
    include: { questions: { orderBy: { orderIndex: "asc" } }, _count: { select: { assignments: true } } },
  });

  if (!mock || mock.createdById !== userId) return notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{mock.title}</h1>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <Badge variant="outline" className="bg-white/[0.06] text-white/70 border-white/10 text-xs">{EXAM_CATALOG[mock.examType]?.name ?? mock.examType}</Badge>
            <Badge variant="outline" className="bg-white/[0.06] text-white/70 border-white/10 text-xs">{mock.status}</Badge>
            <span className="text-xs text-white/40">{mock.questions.length} questions · {mock.durationMinutes} min</span>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          <ExportButtons
            mockTitle={mock.title}
            examType={EXAM_CATALOG[mock.examType]?.name ?? mock.examType}
            questions={mock.questions}
            durationMinutes={mock.durationMinutes}
          />
          <CostAnalysisDialog
            aiModel={mock.aiModel}
            inputTokens={mock.inputTokens}
            outputTokens={mock.outputTokens}
            totalCostUsd={mock.totalCostUsd}
          />
          {mock.status === "PUBLISHED" && (
            <div className="relative group">
              <Link href={`/teacher/assign/${mock.id}`}>
                <button className="p-2.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-white/20 hover:bg-white/[0.08] transition-all">
                  <Users className="w-4 h-4 text-white/60" />
                </button>
              </Link>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-[#111] border border-white/10 rounded-lg text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                Assign to Students
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-[#111]" />
              </div>
            </div>
          )}
          <PublishMockButton mockId={mock.id} currentStatus={mock.status} />
        </div>
      </div>

      <div className="space-y-3">
        {mock.questions.map((q, i) => {
          const options: string[] = JSON.parse(q.options);
          return (
            <div key={q.id} className="card-surface p-5">
              <div className="flex items-start gap-3">
                <span className="text-xs font-bold text-white/50 bg-white/[0.06] border border-white/10 px-2 py-1 rounded mt-0.5 shrink-0">Q{i + 1}</span>
                <div className="flex-1 space-y-3">
                  <p className="text-sm font-medium text-white">{q.questionText}</p>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline" className="bg-white/[0.04] text-white/50 border-white/10 text-[10px] uppercase">{q.questionType}</Badge>
                    <Badge variant="outline" className="bg-white/[0.04] text-white/50 border-white/10 text-[10px] uppercase">{q.difficulty}</Badge>
                  </div>
                  <QuestionDiagram svg={q.diagramSvg} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {options.map((opt, j) => (
                      <div key={j} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm ${j === q.correctAnswer ? "bg-white/[0.08] border-white/20 text-white font-medium" : "bg-white/[0.02] border-white/[0.06] text-white/50"}`}>
                        {j === q.correctAnswer ? <CheckCircle className="w-3.5 h-3.5 shrink-0 text-white/80" /> : <XCircle className="w-3.5 h-3.5 shrink-0 text-white/20" />}
                        <span>{String.fromCharCode(65 + j)}. {opt}</span>
                      </div>
                    ))}
                  </div>
                  {/* {q.hint && (
                    <div className="flex items-start gap-2 text-xs text-white/60 bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2">
                      <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-white/40" />
                      <span><strong className="text-white/70">Hint:</strong> {q.hint}</span>
                    </div>
                  )} */}
                  {q.memoryTip && (
                    <div className="flex items-start gap-2 text-xs text-white/60 bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2">
                      <span className="text-base">💡</span>
                      <span><strong className="text-white/70">Memory Tip:</strong> {q.memoryTip}</span>
                    </div>
                  )}
                  <div className="text-xs text-white/50 bg-white/[0.02] border border-white/[0.06] rounded-lg px-3 py-2">
                    <strong className="text-white/70">Explanation:</strong> {q.explanation}
                  </div>
                  {q.expectedAnswer && (
                    <div className="text-xs text-white/50 bg-white/[0.02] border border-white/[0.06] rounded-lg px-3 py-2">
                      <strong className="text-white/70">Expected Answer:</strong> {q.expectedAnswer}
                    </div>
                  )}
                  {q.source && (
                    <div className="flex items-center gap-1.5 text-xs text-white/30">
                      <BookOpen className="w-3 h-3" />{q.source}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
