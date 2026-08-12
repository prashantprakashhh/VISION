import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { settleFocusAchievement } from "@/lib/achievements";

const ACTIVE_PHASES = new Set(["running", "paused"]);

function boundedNumber(value: unknown, max = Number.MAX_SAFE_INTEGER): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(max, Math.round(parsed))) : 0;
}

function sanitizeSession(value: unknown) {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const phase = ["running", "paused", "completed", "cancelled"].includes(String(raw.phase)) ? String(raw.phase) : "paused";
  const breaks = Array.isArray(raw.breaks) ? raw.breaks.slice(-60).map((entry) => {
    const item = entry && typeof entry === "object" ? entry as Record<string, unknown> : {};
    return {
      id: String(item.id ?? crypto.randomUUID()).slice(0, 100),
      kind: ["PAUSE", "AWAY", "FULLSCREEN_EXIT"].includes(String(item.kind)) ? String(item.kind) : "AWAY",
      reason: String(item.reason ?? "").slice(0, 80),
      startedAt: boundedNumber(item.startedAt),
      endedAt: item.endedAt == null ? null : boundedNumber(item.endedAt),
      durationMs: boundedNumber(item.durationMs, 7 * 86_400_000),
    };
  }) : [];
  return {
    version: 3,
    id: String(raw.id ?? crypto.randomUUID()).slice(0, 100),
    goal: String(raw.goal ?? "Focused study").slice(0, 160),
    durationMs: boundedNumber(raw.durationMs, 360 * 60_000),
    endAt: boundedNumber(raw.endAt),
    remainingMs: boundedNumber(raw.remainingMs, 360 * 60_000),
    phase,
    startedAt: boundedNumber(raw.startedAt),
    lastActiveAt: boundedNumber(raw.lastActiveAt ?? raw.startedAt),
    interruptions: boundedNumber(raw.interruptions, 10_000),
    pausedAt: raw.pausedAt == null ? null : boundedNumber(raw.pausedAt),
    pausedMs: boundedNumber(raw.pausedMs, 7 * 86_400_000),
    pauseCount: boundedNumber(raw.pauseCount, 10_000),
    awayStartedAt: raw.awayStartedAt == null ? null : boundedNumber(raw.awayStartedAt),
    awayMs: boundedNumber(raw.awayMs ?? raw.hiddenMs, 7 * 86_400_000),
    awayCount: boundedNumber(raw.awayCount ?? raw.interruptions, 10_000),
    breaks,
  };
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const latest = await prisma.learningEvent.findFirst({
    where: { userId, action: "FOCUS_SYNC" },
    orderBy: { createdAt: "desc" },
    select: { context: true, createdAt: true },
  });
  if (!latest?.context) return NextResponse.json({ session: null });
  try {
    const session = sanitizeSession(JSON.parse(latest.context));
    return NextResponse.json({ session: ACTIVE_PHASES.has(session.phase) ? session : null, syncedAt: latest.createdAt });
  } catch {
    return NextResponse.json({ session: null });
  }
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  if (body.action === "SYNC") {
    const session = sanitizeSession(body.session);
    const focusedMs = Math.max(0, session.durationMs - session.remainingMs);
    const previous = await prisma.learningEvent.findFirst({ where: { userId, action: "FOCUS_SYNC", objectId: session.id }, orderBy: { createdAt: "desc" } });
    const data = {
        userId,
        action: "FOCUS_SYNC",
        objectType: "FOCUS_SESSION",
        objectId: session.id,
        result: session.phase.toUpperCase(),
        durationMs: focusedMs,
        context: JSON.stringify(session),
    };
    const event = previous
      ? await prisma.learningEvent.update({ where: { id: previous.id }, data })
      : await prisma.learningEvent.create({ data });
    return NextResponse.json({ event }, { status: 201 });
  }

  const result = body.result === "COMPLETED" ? "COMPLETED" : "CANCELLED";
  const sessionId = String(body.sessionId || crypto.randomUUID()).slice(0, 100);
  const plannedMs = boundedNumber(body.plannedMs ?? Number(body.plannedMinutes) * 60_000, 360 * 60_000);
  const focusedMs = Math.min(plannedMs, boundedNumber(body.focusedMs ?? Number(body.focusedMinutes) * 60_000, 360 * 60_000));
  const pausedMs = boundedNumber(body.pausedMs, 7 * 86_400_000);
  const awayMs = boundedNumber(body.awayMs ?? body.hiddenMs, 7 * 86_400_000);
  const nonFocusMs = Math.max(pausedMs + awayMs, boundedNumber(body.nonFocusMs, 14 * 86_400_000));
  const interruptions = boundedNumber(body.interruptions, 10_000);
  const timeline = sanitizeSession({ id: sessionId, breaks: body.breaks }).breaks;
  const context = {
    goal: String(body.goal || "Focused study").slice(0, 160),
    plannedMs,
    focusedMs,
    pausedMs,
    awayMs,
    nonFocusMs,
    pauseCount: boundedNumber(body.pauseCount, 10_000),
    awayCount: boundedNumber(body.awayCount, 10_000),
    interruptions,
    timeline,
  };
  const existing = await prisma.learningEvent.findFirst({
    where: { userId, objectId: sessionId, action: result === "COMPLETED" ? "FOCUS_COMPLETED" : "FOCUS_CANCELLED" },
  });
  const event = existing ?? await prisma.learningEvent.create({
      data: {
        userId,
        action: result === "COMPLETED" ? "FOCUS_COMPLETED" : "FOCUS_CANCELLED",
        objectType: "FOCUS_SESSION",
        objectId: sessionId,
        result,
        durationMs: focusedMs,
        context: JSON.stringify(context),
      },
    });
  const achievement = await settleFocusAchievement({
    userId,
    sessionId,
    result,
    focusedMs,
    nonFocusMs,
    interruptions,
    pauseCount: context.pauseCount,
  });
  const sync = await prisma.learningEvent.findFirst({ where: { userId, action: "FOCUS_SYNC", objectId: sessionId }, orderBy: { createdAt: "desc" } });
  if (sync) {
    await prisma.learningEvent.update({
      where: { id: sync.id },
      data: { result, durationMs: focusedMs, context: JSON.stringify({ ...sanitizeSession(body.session), id: sessionId, phase: result.toLowerCase() }) },
    });
  }
  return NextResponse.json({ event, achievement }, { status: existing ? 200 : 201 });
}
