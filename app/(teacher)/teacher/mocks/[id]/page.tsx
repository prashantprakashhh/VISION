import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Check, Users } from "lucide-react";
import Link from "next/link";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";
import { PublishMockButton } from "@/components/mock/PublishMockButton";
import { ExportButtons } from "@/components/mock/ExportButtons";
import { CostAnalysisDialog } from "@/components/mock/CostAnalysisDialog";
import { QuestionDiagram } from "@/components/mock/QuestionDiagram";
import { Markdown } from "@/components/ui/Markdown";

export default async function MockPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;
  const { id } = await params;

  const mock = await prisma.mock.findUnique({
    where: { id },
    include: { questions: { orderBy: { orderIndex: "asc" } }, _count: { select: { assignments: true } } },
  });

  if (!mock || mock.createdById !== userId) return notFound();

  const examLabel = EXAM_CATALOG[mock.examType]?.name ?? mock.examType;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link href="/teacher/mocks" className="inline-flex items-center gap-1.5 text-xs font-medium text-white/50 transition-colors hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" /> My mocks
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-white">{mock.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="badge">{examLabel}</span>
              <span className={cn("badge capitalize", mock.status === "PUBLISHED" && "badge-white")}>{mock.status.toLowerCase()}</span>
              <span className="text-xs text-white/50 tabular">{mock.questions.length} questions · {mock.durationMinutes} min · {mock._count.assignments} assigned</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              mockTitle={mock.title}
              examType={examLabel}
              questions={mock.questions}
              durationMinutes={mock.durationMinutes}
            />
            <CostAnalysisDialog
              aiModel={mock.aiModel}
              inputTokens={mock.inputTokens}
              outputTokens={mock.outputTokens}
              totalCostUsd={mock.totalCostUsd}
            />
            <PublishMockButton mockId={mock.id} currentStatus={mock.status} />
            {mock.status === "PUBLISHED" ? (
              <Link href={`/teacher/assign/${mock.id}`} className="btn-primary"><Users className="h-4 w-4" /> Assign</Link>
            ) : null}
          </div>
        </div>
      </div>

      <ol className="space-y-3">
        {mock.questions.map((q, i) => {
          const options: string[] = JSON.parse(q.options);
          return (
            <li key={q.id} className="card-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-red tabular">Q{i + 1}</span>
                <span className="badge capitalize">{q.questionType.toLowerCase()}</span>
                <span className="badge capitalize">{q.difficulty.toLowerCase()}</span>
              </div>
              <p className="mt-3 text-sm font-medium leading-relaxed text-white">{q.questionText}</p>
              <div className="mt-3 space-y-3">
                <QuestionDiagram svg={q.diagramSvg} />
                {options.length ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {options.map((opt, j) => {
                      const correct = j === q.correctAnswer;
                      return (
                        <div key={j} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", correct ? "border-white/40 bg-white/[0.06] font-medium text-white" : "border-line bg-surface-2 text-white/55")}>
                          <span className="font-semibold">{String.fromCharCode(65 + j)}.</span>
                          <span className="min-w-0 flex-1">{opt}</span>
                          {correct ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-label="Correct answer" /> : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                <Note label="Explanation" text={q.explanation} />
                {q.memoryTip ? <Note label="Memory tip" text={q.memoryTip} /> : null}
                {q.expectedAnswer ? <Note label="Expected answer" text={q.expectedAnswer} /> : null}
                {q.source ? (
                  <p className="flex items-center gap-1.5 text-xs text-white/40"><BookOpen className="h-3 w-3 shrink-0" /><span className="truncate">{q.source}</span></p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Note({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg border border-line bg-canvas-raised px-3 py-2.5">
      <p className="stat-label mb-1">{label}</p>
      <Markdown className="!text-[13px]">{text}</Markdown>
    </div>
  );
}
