import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { joinTopics } from "@/lib/semantic-ids";

const SOURCE_MODES = ["WEB_SEARCH", "DOCUMENT"];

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

  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim().slice(0, 140);
  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  if (!SOURCE_MODES.includes(body.sourceMode)) return NextResponse.json({ error: "Invalid source mode" }, { status: 400 });
  const examType = EXAM_CATALOG[body.examType] ? String(body.examType) : "CUSTOM";
  const topics = Array.isArray(body.topics) ? body.topics.map(String).map((topic: string) => topic.trim().slice(0, 300)).filter(Boolean).slice(0, 40) : [];
  const durationMinutes = Math.min(300, Math.max(5, Math.round(Number(body.durationMinutes) || 60)));

  const mock = await prisma.mock.create({
    data: {
      title,
      examType,
      subject: topics.length ? joinTopics(topics) : typeof body.subject === "string" ? body.subject.slice(0, 2000) : null,
      sourceMode: body.sourceMode,
      totalQuestions: 0,
      durationMinutes,
      createdById: userId,
    },
  });

  return NextResponse.json({ mock });
}
