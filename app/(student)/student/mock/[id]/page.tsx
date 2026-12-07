import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { MockExam } from "@/components/mock/MockExam";

export default async function TakeMockPage({ params }: { params: Promise<{ id: string }> }) {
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

  if (!assignment) return notFound();
  if (assignment.mock.questions.length === 0) return notFound();
  if (assignment.status === "COMPLETED") {
    const score = assignment.attempt?.score;
    return (
      <div className="mx-auto max-w-lg py-10 sm:py-16">
        <div className="card-surface animate-fade-up p-8 text-center">
          <span className="dashboard-hero-icon mx-auto h-12 w-12">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <p className="eyebrow mt-5">{assignment.mock.title}</p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">Already completed</h1>
          <p className="mt-1.5 text-sm text-neutral-400">You have already submitted this mock exam.</p>
          {score != null && (
            <div className="mx-auto mt-6 w-fit rounded-xl border border-line-strong bg-surface-2 px-6 py-3">
              <p className="stat-label">Score</p>
              <p className="tabular mt-1 text-3xl font-semibold text-white">{score}%</p>
            </div>
          )}
          <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href={`/student/results/${id}`} className="btn-primary">
              Review results <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/student/dashboard" className="btn-ghost">Back to dashboard</Link>
          </div>
        </div>
      </div>
    );
  }

  const questions = assignment.mock.questions.map((q) => ({
    id: q.id,
    questionText: q.questionText,
    options: JSON.parse(q.options) as string[],
    questionType: q.questionType,
    difficulty: q.difficulty,
    diagramSvg: q.diagramSvg,
    orderIndex: q.orderIndex,
  }));

  const existingAnswers: Record<string, number> = assignment.attempt ? JSON.parse(assignment.attempt.answers) : {};
  // const existingHints: string[] = assignment.attempt ? JSON.parse(assignment.attempt.hintsUsed) : [];
  const attemptId = assignment.attempt?.id ?? null;
  // const maxHints = Math.max(1, Math.floor(questions.length / 10));

  return (
    <MockExam
      assignmentId={id}
      attemptId={attemptId}
      questions={questions}
      durationMinutes={assignment.mock.durationMinutes}
      mockTitle={assignment.mock.title}
      initialAnswers={existingAnswers}
      startedAt={assignment.attempt?.startedAt.toISOString() ?? null}
      // initialHints={existingHints}
      // maxHints={maxHints}
    />
  );
}
