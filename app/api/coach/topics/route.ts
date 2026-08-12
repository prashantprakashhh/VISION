import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export async function PATCH(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const id = String(body.id ?? "");
  const existing = await prisma.coachTopic.findFirst({ where: { id, userId } });
  if (!existing) return NextResponse.json({ error: "Topic not found" }, { status: 404 });

  const minutesDelta = clamp(Number(body.minutesDelta) || 0, 0, 720);
  const topic = await prisma.coachTopic.update({
    where: { id },
    data: {
      progress: body.progress === undefined ? undefined : clamp(Number(body.progress) || 0, 0, 100),
      confidence: body.confidence === undefined ? undefined : clamp(Number(body.confidence) || 1, 1, 5),
      minutesStudied: minutesDelta ? { increment: minutesDelta } : undefined,
      lastStudiedAt: minutesDelta ? new Date() : undefined,
    },
  });

  return NextResponse.json({ topic });
}
