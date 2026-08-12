import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const checkIn = await prisma.coachCheckIn.create({
    data: {
      userId,
      mood: clamp(Number(body.mood) || 3, 1, 5),
      energy: clamp(Number(body.energy) || 3, 1, 5),
      confidence: clamp(Number(body.confidence) || 3, 1, 5),
      studiedMinutes: clamp(Number(body.studiedMinutes) || 0, 0, 1440),
      note: body.note ? String(body.note).slice(0, 500) : null,
    },
  });

  return NextResponse.json({ checkIn }, { status: 201 });
}
