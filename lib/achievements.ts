import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SCORE_POINT_TIERS = [
  { minimumScore: 95, points: 120 },
  { minimumScore: 90, points: 80 },
  { minimumScore: 80, points: 55 },
  { minimumScore: 70, points: 35 },
  { minimumScore: 60, points: 20 },
  { minimumScore: 50, points: 10 },
] as const;

export const ACHIEVEMENT_REWARDS = [
  {
    key: "vision-plus-10",
    title: "10% VISION Plus coupon",
    description: "A first-party coupon for a future VISION Plus purchase. Valid for 180 days.",
    pointsCost: 500,
    discountPercent: 10,
  },
  {
    key: "vision-plus-20",
    title: "20% VISION Plus coupon",
    description: "A first-party coupon for a future VISION Plus purchase. Valid for 180 days.",
    pointsCost: 1_000,
    discountPercent: 20,
  },
] as const;

export type AchievementRewardKey = typeof ACHIEVEMENT_REWARDS[number]["key"];

type TransactionInput = {
  userId: string;
  requestedAmount: number;
  reason: "EXAM_SCORE" | "FOCUS_SESSION";
  sourceType: "ATTEMPT" | "FOCUS_SESSION";
  sourceId: string;
  description: string;
  metadata?: Record<string, unknown>;
};

export function pointsForScore(score: number): number {
  return SCORE_POINT_TIERS.find((tier) => score >= tier.minimumScore)?.points ?? 0;
}

export function calculateFocusAchievement(params: {
  result: "COMPLETED" | "CANCELLED";
  focusedMs: number;
  nonFocusMs: number;
  interruptions: number;
  pauseCount: number;
}) {
  const focusedMinutes = Math.floor(Math.max(0, params.focusedMs) / 60_000);
  const nonFocusMinutes = Math.ceil(Math.max(0, params.nonFocusMs) / 60_000);
  const clean = params.result === "COMPLETED" && params.interruptions === 0 && params.pauseCount === 0 && params.nonFocusMs < 5_000;
  const focusPoints = params.result === "COMPLETED" ? Math.floor(focusedMinutes * 1.2) : 0;
  const cleanBonus = clean ? 25 : 0;
  const interruptionAdjustment = params.result === "COMPLETED"
    ? params.interruptions * 4 + nonFocusMinutes * 2 + params.pauseCount * 2
    : 0;
  return {
    focusedMinutes,
    nonFocusMinutes,
    focusPoints,
    cleanBonus,
    interruptionAdjustment,
    clean,
    requestedAmount: focusPoints + cleanBonus - interruptionAdjustment,
  };
}

async function applyAchievementTransaction(input: TransactionInput) {
  return prisma.$transaction(async (tx) => {
    const key = {
      userId_sourceType_sourceId_reason: {
        userId: input.userId,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        reason: input.reason,
      },
    };
    const existing = await tx.achievementTransaction.findUnique({ where: key });
    const account = await tx.achievementAccount.upsert({
      where: { userId: input.userId },
      create: { userId: input.userId },
      update: {},
    });
    if (existing) {
      return { transaction: existing, balance: account.balance, duplicate: true };
    }

    const requested = Math.trunc(input.requestedAmount);
    const amount = requested < 0 ? Math.max(requested, -account.balance) : requested;
    const balanceAfter = account.balance + amount;
    const transaction = await tx.achievementTransaction.create({
      data: {
        userId: input.userId,
        amount,
        balanceAfter,
        reason: input.reason,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        description: input.description,
        metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      },
    });
    await tx.achievementAccount.update({
      where: { userId: input.userId },
      data: {
        balance: balanceAfter,
        lifetimeEarned: { increment: Math.max(0, amount) },
        lifetimeDeducted: { increment: Math.max(0, -amount) },
      },
    });
    return { transaction, balance: balanceAfter, duplicate: false };
  });
}

export async function awardAttemptAchievement(params: { userId: string; attemptId: string; score: number }) {
  const points = pointsForScore(params.score);
  return applyAchievementTransaction({
    userId: params.userId,
    requestedAmount: points,
    reason: "EXAM_SCORE",
    sourceType: "ATTEMPT",
    sourceId: params.attemptId,
    description: points ? `${params.score}% exam score tier` : `Exam completed below the 50% points threshold`,
    metadata: { score: params.score, points },
  });
}

export async function settleFocusAchievement(params: {
  userId: string;
  sessionId: string;
  result: "COMPLETED" | "CANCELLED";
  focusedMs: number;
  nonFocusMs: number;
  interruptions: number;
  pauseCount: number;
}) {
  const calculation = calculateFocusAchievement(params);
  const settled = await applyAchievementTransaction({
    userId: params.userId,
    requestedAmount: calculation.requestedAmount,
    reason: "FOCUS_SESSION",
    sourceType: "FOCUS_SESSION",
    sourceId: params.sessionId,
    description: params.result === "COMPLETED" ? calculation.clean ? "Clean focus block" : "Focus block with interruption adjustment" : "Cancelled focus block",
    metadata: {
      result: params.result,
      focusedMinutes: calculation.focusedMinutes,
      nonFocusMinutes: calculation.nonFocusMinutes,
      interruptions: params.interruptions,
      pauseCount: params.pauseCount,
      focusPoints: calculation.focusPoints,
      cleanBonus: calculation.cleanBonus,
      interruptionAdjustment: calculation.interruptionAdjustment,
      requestedAmount: calculation.requestedAmount,
    },
  });
  return {
    ...settled,
    breakdown: calculation,
  };
}

export async function getAchievementSummary(userId: string) {
  const [account, transactions, claims] = await Promise.all([
    prisma.achievementAccount.findUnique({ where: { userId } }),
    prisma.achievementTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.achievementClaim.findMany({ where: { userId }, orderBy: { claimedAt: "desc" } }),
  ]);
  return {
    account: account ?? { userId, balance: 0, lifetimeEarned: 0, lifetimeDeducted: 0, lifetimeRedeemed: 0 },
    transactions,
    claims,
    rewards: ACHIEVEMENT_REWARDS.map((reward) => ({
      ...reward,
      claimed: claims.some((claim) => claim.rewardKey === reward.key),
      eligible: (account?.balance ?? 0) >= reward.pointsCost,
    })),
  };
}

export async function claimAchievementReward(userId: string, rewardKey: string) {
  const reward = ACHIEVEMENT_REWARDS.find((item) => item.key === rewardKey);
  if (!reward) throw new Error("Unknown reward");
  const couponCode = `VISION${reward.discountPercent}-${randomBytes(4).toString("hex").toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 180 * 86_400_000);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.achievementClaim.findUnique({
      where: { userId_rewardKey: { userId, rewardKey: reward.key } },
    });
    if (existing) return { claim: existing, duplicate: true };

    const account = await tx.achievementAccount.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
    if (account.balance < reward.pointsCost) throw new Error(`You need ${reward.pointsCost - account.balance} more points`);

    const balanceAfter = account.balance - reward.pointsCost;
    const claim = await tx.achievementClaim.create({
      data: {
        userId,
        rewardKey: reward.key,
        rewardTitle: reward.title,
        pointsSpent: reward.pointsCost,
        couponCode,
        expiresAt,
      },
    });
    await tx.achievementTransaction.create({
      data: {
        userId,
        amount: -reward.pointsCost,
        balanceAfter,
        reason: "REWARD_REDEMPTION",
        sourceType: "REWARD",
        sourceId: reward.key,
        description: `Claimed ${reward.title}`,
        metadata: JSON.stringify({ rewardKey: reward.key, discountPercent: reward.discountPercent, claimId: claim.id }),
      },
    });
    await tx.achievementAccount.update({
      where: { userId },
      data: { balance: balanceAfter, lifetimeRedeemed: { increment: reward.pointsCost } },
    });
    return { claim, balance: balanceAfter, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
