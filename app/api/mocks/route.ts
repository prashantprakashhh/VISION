import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const mocks =
    user.role === "ADMIN"
      ? await prisma.mock.findMany({ include: { createdBy: { select: { name: true } }, _count: { select: { questions: true, assignments: true } } }, orderBy: { createdAt: "desc" } })
      : await prisma.mock.findMany({ where: { createdById: userId }, include: { _count: { select: { questions: true, assignments: true } } }, orderBy: { createdAt: "desc" } });

  return NextResponse.json({ mocks });
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || !["TEACHER", "ADMIN"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const mock = await prisma.mock.create({
    data: {
      title: body.title,
      examType: body.examType,
      subject: body.subject ?? null,
      sourceMode: body.sourceMode,
      totalQuestions: 0,
      durationMinutes: body.durationMinutes ?? 60,
      createdById: userId,
    },
  });

  return NextResponse.json({ mock });
}
