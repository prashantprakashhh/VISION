import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { EXAM_SUBJECTS } from "@/lib/exam-subjects";
import { buildCoachSnapshot } from "@/lib/socratic-coach";
import { ensureSemanticCatalog } from "@/lib/semantic-layer";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await buildCoachSnapshot(userId));
}

export async function PUT(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const targetExam = String(body.targetExam ?? "");
  if (!EXAM_CATALOG[targetExam]) {
    return NextResponse.json({ error: "Choose a valid target exam" }, { status: 400 });
  }

  const targetDate = body.targetDate ? new Date(`${body.targetDate}T12:00:00`) : null;
  if (targetDate && Number.isNaN(targetDate.getTime())) {
    return NextResponse.json({ error: "Invalid target date" }, { status: 400 });
  }

  const currentLevel = ["FOUNDATION", "INTERMEDIATE", "ADVANCED"].includes(body.currentLevel)
    ? body.currentLevel
    : "FOUNDATION";
  const preferredStudyTime = ["MORNING", "AFTERNOON", "EVENING", "FLEXIBLE"].includes(body.preferredStudyTime)
    ? body.preferredStudyTime
    : "EVENING";

  await prisma.coachProfile.upsert({
    where: { userId },
    create: {
      userId,
      targetExam,
      targetDate,
      dailyStudyMinutes: clamp(Number(body.dailyStudyMinutes) || 120, 30, 720),
      weeklyStudyDays: clamp(Number(body.weeklyStudyDays) || 6, 1, 7),
      preferredStudyTime,
      primaryGoal: String(body.primaryGoal || "Build exam readiness consistently").slice(0, 500),
      currentLevel,
    },
    update: {
      targetExam,
      targetDate,
      dailyStudyMinutes: clamp(Number(body.dailyStudyMinutes) || 120, 30, 720),
      weeklyStudyDays: clamp(Number(body.weeklyStudyDays) || 6, 1, 7),
      preferredStudyTime,
      primaryGoal: String(body.primaryGoal || "Build exam readiness consistently").slice(0, 500),
      currentLevel,
    },
  });

  const subjects = EXAM_SUBJECTS[targetExam] ?? ["Custom Topic"];
  await ensureSemanticCatalog([targetExam]);
  await prisma.$transaction(
    subjects.map((name) => prisma.coachTopic.upsert({
      where: { userId_examType_name: { userId, examType: targetExam, name } },
      create: { userId, examType: targetExam, name },
      update: {},
    }))
  );

  return NextResponse.json(await buildCoachSnapshot(userId));
}
