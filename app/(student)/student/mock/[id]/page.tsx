import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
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
    return (
      <div className="text-center py-20 rounded-2xl border border-white/10 bg-white/[0.02]">
        <div className="inline-flex p-5 rounded-full bg-white/[0.06] border border-white/10 mb-4">
          <svg className="w-10 h-10 text-white/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-xl font-bold text-white mb-2">Already Completed</p>
        <p className="text-white/40 text-sm mb-5">You&apos;ve already completed this mock exam</p>
        <div className="inline-flex px-6 py-3 rounded-xl bg-white/[0.08] border border-white/10 text-white font-bold text-3xl">
          {assignment.attempt?.score}%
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
