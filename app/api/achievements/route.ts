import { auth } from "@/lib/google-auth";
import { NextRequest, NextResponse } from "next/server";
import { claimAchievementReward, getAchievementSummary } from "@/lib/achievements";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getAchievementSummary(userId));
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`achievement-claim:${userId}`, 5, 60 * 60 * 1000).allowed) {
    return NextResponse.json({ error: "Reward claim limit reached. Try again later." }, { status: 429 });
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role !== "STUDENT") return NextResponse.json({ error: "Student account required" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const rewardKey = String(body.rewardKey ?? "").slice(0, 80);
  try {
    const result = await claimAchievementReward(userId, rewardKey);
    return NextResponse.json({ ...result, summary: await getAchievementSummary(userId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to claim reward";
    return NextResponse.json({ error: message }, { status: message === "Unknown reward" ? 404 : 409 });
  }
}
