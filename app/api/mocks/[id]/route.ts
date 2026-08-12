import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const mock = await prisma.mock.findFirst({
    where: user.role === "ADMIN" ? { id } : {
      id,
      OR: [{ createdById: userId }, { assignments: { some: { studentId: userId } } }],
    },
    include: {
      questions: { orderBy: { orderIndex: "asc" } },
      documents: true,
      createdBy: { select: { name: true } },
      assignments: { where: { studentId: userId }, select: { attempt: { select: { completedAt: true } } } },
    },
  });

  if (!mock) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const canViewAnswers = user.role === "ADMIN" || mock.createdById === userId || Boolean(mock.assignments[0]?.attempt?.completedAt);
  if (canViewAnswers) return NextResponse.json({ mock });
  return NextResponse.json({
    mock: {
      ...mock,
      documents: [],
      questions: mock.questions.map(({ correctAnswer: _correctAnswer, explanation: _explanation, hint: _hint, memoryTip: _memoryTip, expectedAnswer: _expectedAnswer, ...question }) => question),
    },
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  const mock = await prisma.mock.update({
    where: { id, createdById: userId },
    data: {
      ...(body.title && { title: body.title }),
      ...(body.status && { status: body.status }),
      ...(body.durationMinutes && { durationMinutes: body.durationMinutes }),
    },
  });

  return NextResponse.json({ mock });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  await prisma.mock.delete({ where: { id, createdById: userId } });
  return NextResponse.json({ success: true });
}
