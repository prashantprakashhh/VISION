import dotenv from "dotenv";
import { prisma } from "../lib/prisma";
import { awardAttemptAchievement, settleFocusAchievement } from "../lib/achievements";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

function safeContext(value: string | null): Record<string, unknown> {
  try { return value ? JSON.parse(value) : {}; } catch { return {}; }
}

function number(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

async function main() {
  const [attempts, focusEvents] = await Promise.all([
    prisma.attempt.findMany({ where: { completedAt: { not: null } }, select: { id: true, studentId: true, score: true } }),
    prisma.learningEvent.findMany({ where: { action: "FOCUS_COMPLETED" }, select: { userId: true, objectId: true, durationMs: true, context: true } }),
  ]);

  let attemptAwards = 0;
  for (const attempt of attempts) {
    const result = await awardAttemptAchievement({ userId: attempt.studentId, attemptId: attempt.id, score: attempt.score });
    if (!result.duplicate) attemptAwards += 1;
  }

  let focusAwards = 0;
  for (const event of focusEvents) {
    const context = safeContext(event.context);
    const result = await settleFocusAchievement({
      userId: event.userId,
      sessionId: event.objectId,
      result: "COMPLETED",
      focusedMs: number(context.focusedMs ?? event.durationMs),
      nonFocusMs: number(context.nonFocusMs ?? number(context.pausedMs) + number(context.awayMs ?? context.hiddenMs)),
      interruptions: number(context.interruptions),
      pauseCount: number(context.pauseCount),
    });
    if (!result.duplicate) focusAwards += 1;
  }

  console.log(JSON.stringify({ attempts: attempts.length, attemptAwards, focusSessions: focusEvents.length, focusAwards }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
