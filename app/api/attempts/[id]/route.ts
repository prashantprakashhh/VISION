import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      assignment: {
        include: {
          mock: {
            include: { questions: { orderBy: { orderIndex: "asc" } } },
          },
        },
      },
    },
  });

  if (!attempt || attempt.studentId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (attempt.completedAt) return NextResponse.json({ attempt });
  return NextResponse.json({
    attempt: {
      ...attempt,
      assignment: {
        ...attempt.assignment,
        mock: {
          ...attempt.assignment.mock,
          questions: attempt.assignment.mock.questions.map(({ correctAnswer: _correctAnswer, explanation: _explanation, hint: _hint, memoryTip: _memoryTip, expectedAnswer: _expectedAnswer, ...question }) => question),
        },
      },
    },
  });
}
