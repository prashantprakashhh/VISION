"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BrainCircuit, CheckCircle2, Clock3, Coins, Expand, Pause, Play, RotateCcw, ShieldCheck, Square, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { VisionWordmark } from "@/components/brand/VisionMark";

const STORAGE_KEY = "vision_focus_session_v1";
const QUEUE_KEY = "vision_focus_events_v1";

type Phase = "setup" | "running" | "paused" | "completed";
type BreakKind = "PAUSE" | "AWAY" | "FULLSCREEN_EXIT";

type FocusBreak = {
  id: string;
  kind: BreakKind;
  reason: string;
  startedAt: number;
  endedAt: number | null;
  durationMs: number;
};

type StoredSession = {
  version: 3;
  id: string;
  goal: string;
  durationMs: number;
  endAt: number;
  remainingMs: number;
  phase: Phase;
  startedAt: number;
  lastActiveAt: number;
  interruptions: number;
  pausedAt: number | null;
  pausedMs: number;
  pauseCount: number;
  awayStartedAt: number | null;
  awayMs: number;
  awayCount: number;
  breaks: FocusBreak[];
};

type AchievementSettlement = {
  transaction: { amount: number };
  balance: number;
  duplicate: boolean;
  breakdown: {
    focusedMinutes: number;
    nonFocusMinutes: number;
    focusPoints: number;
    cleanBonus: number;
    interruptionAdjustment: number;
    clean: boolean;
  };
};

type WakeLockLike = { release: () => Promise<void> };

function bounded(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
}

function normalizeSession(value: Partial<StoredSession> & { hiddenMs?: number }): StoredSession {
  const timestamp = Date.now();
  const phase = value.phase === "running" || value.phase === "paused" || value.phase === "completed" ? value.phase : "paused";
  return {
    version: 3,
    id: String(value.id || crypto.randomUUID()),
    goal: String(value.goal || "Focused study"),
    durationMs: bounded(value.durationMs),
    endAt: bounded(value.endAt, timestamp),
    remainingMs: bounded(value.remainingMs),
    phase,
    startedAt: bounded(value.startedAt, timestamp),
    lastActiveAt: bounded(value.lastActiveAt, timestamp),
    interruptions: bounded(value.interruptions),
    pausedAt: value.pausedAt == null ? null : bounded(value.pausedAt),
    pausedMs: bounded(value.pausedMs),
    pauseCount: bounded(value.pauseCount),
    awayStartedAt: value.awayStartedAt == null ? null : bounded(value.awayStartedAt),
    awayMs: bounded(value.awayMs ?? value.hiddenMs),
    awayCount: bounded(value.awayCount ?? value.interruptions),
    breaks: Array.isArray(value.breaks) ? value.breaks.slice(-60) : [],
  };
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours ? `${hours}h ${minutes}m` : minutes ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

function addBreak(session: StoredSession, kind: BreakKind, reason: string, startedAt: number): FocusBreak[] {
  return [...session.breaks.slice(-59), { id: crypto.randomUUID(), kind, reason, startedAt, endedAt: null, durationMs: 0 }];
}

function closeBreak(breaks: FocusBreak[], kind: BreakKind, endedAt: number, durationMs: number): FocusBreak[] {
  let closed = false;
  return [...breaks].reverse().map((entry) => {
    if (!closed && entry.kind === kind && entry.endedAt == null) {
      closed = true;
      return { ...entry, endedAt, durationMs };
    }
    return entry;
  }).reverse();
}

function activeRemaining(session: StoredSession, timestamp: number): number {
  if (session.phase !== "running" || session.awayStartedAt) return session.remainingMs;
  return Math.max(0, session.endAt - timestamp);
}

export function openFocusMode() {
  window.dispatchEvent(new CustomEvent("vision:open-focus"));
}

export function FocusLaunchButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  const [resumable, setResumable] = useState(false);

  useEffect(() => {
    const refresh = () => {
      try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<StoredSession> | null;
        setResumable(stored?.phase === "running" || stored?.phase === "paused");
      } catch { setResumable(false); }
    };
    refresh();
    window.addEventListener("vision:focus-change", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("vision:focus-change", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return (
    <button
      onClick={openFocusMode}
      className={cn(
        compact
          ? "relative flex h-9 w-9 items-center justify-center rounded-[10px] border border-line-strong bg-surface text-neutral-400 transition-colors hover:border-line-hover hover:text-white"
          : "btn-primary",
        className,
      )}
      aria-label={resumable ? "Resume focus session" : "Open focus timer"}
    >
      {resumable ? <Play className="h-4 w-4" /> : <Clock3 className="h-4 w-4" />} {!compact && (resumable ? "Resume focus" : "Start focus")}
      {resumable ? <span className={cn("rounded-full bg-brand-ink animate-pulse-dot", compact ? "absolute right-1.5 top-1.5 h-1.5 w-1.5" : "h-1.5 w-1.5")} aria-hidden /> : null}
    </button>
  );
}

export function FocusMode() {
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState("Complete one focused study block");
  const [minutes, setMinutes] = useState(50);
  const [notifications, setNotifications] = useState(false);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [settlement, setSettlement] = useState<AchievementSettlement | null>(null);
  const [settlementPending, setSettlementPending] = useState(false);
  const [now, setNow] = useState(Date.now());
  const wakeLockRef = useRef<WakeLockLike | null>(null);
  const sessionRef = useRef<StoredSession | null>(null);
  const completionSentRef = useRef(false);

  const broadcast = useCallback((value: boolean) => {
    window.dispatchEvent(new CustomEvent("vision:focus-change", { detail: { active: value } }));
    document.documentElement.dataset.focusActive = value ? "true" : "false";
  }, []);

  const postFocusEvent = useCallback(async (payload: Record<string, unknown>, queueOnFailure = true): Promise<Record<string, unknown> | null> => {
    try {
      const response = await fetch("/api/focus", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true });
      if (!response.ok) throw new Error("Focus event rejected");
      return await response.json();
    } catch {
      if (queueOnFailure) {
        try {
          const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]") as Record<string, unknown>[];
          localStorage.setItem(QUEUE_KEY, JSON.stringify([...queue.slice(-19), payload]));
        } catch { /* Storage can be blocked. */ }
      }
      return null;
    }
  }, []);

  const persist = useCallback((value: StoredSession | null, sync = true) => {
    setSession(value);
    sessionRef.current = value;
    if (value) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      if (sync) void postFocusEvent({ action: "SYNC", session: value });
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    broadcast(Boolean(value && (value.phase === "running" || value.phase === "paused")));
  }, [broadcast, postFocusEvent]);

  const requestWakeLock = useCallback(async () => {
    try {
      const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockLike> } }).wakeLock;
      if (wakeLock && document.visibilityState === "visible") wakeLockRef.current = await wakeLock.request("screen");
    } catch { /* Wake Lock is optional. */ }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    try { await wakeLockRef.current?.release(); } catch { /* Already released. */ }
    wakeLockRef.current = null;
  }, []);

  useEffect(() => {
    const flush = async () => {
      let queue: Record<string, unknown>[] = [];
      try { queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch { return; }
      if (!queue.length) return;
      const retained: Record<string, unknown>[] = [];
      for (const payload of queue) {
        const result = await postFocusEvent(payload, false);
        if (!result) retained.push(payload);
      }
      if (retained.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(retained.slice(-20)));
      else localStorage.removeItem(QUEUE_KEY);
      window.dispatchEvent(new CustomEvent("vision:achievement-change"));
    };
    window.addEventListener("online", flush);
    void flush();
    return () => window.removeEventListener("online", flush);
  }, [postFocusEvent]);

  useEffect(() => {
    let cancelled = false;
    const restore = (raw: Partial<StoredSession> & { hiddenMs?: number }) => {
      const timestamp = Date.now();
      let restored = normalizeSession(raw);
      if (restored.phase === "running") {
        const awayStartedAt = restored.awayStartedAt ?? restored.lastActiveAt;
        const awayDuration = Math.max(0, timestamp - awayStartedAt);
        const remainingMs = restored.awayStartedAt ? restored.remainingMs : Math.max(0, restored.endAt - restored.lastActiveAt);
        const breaks = restored.awayStartedAt
          ? closeBreak(restored.breaks, "AWAY", timestamp, awayDuration)
          : [...restored.breaks, { id: crypto.randomUUID(), kind: "AWAY" as const, reason: "Page closed or reloaded", startedAt: awayStartedAt, endedAt: timestamp, durationMs: awayDuration }].slice(-60);
        restored = {
          ...restored,
          phase: "paused",
          remainingMs,
          endAt: timestamp + remainingMs,
          awayStartedAt: null,
          awayMs: restored.awayMs + awayDuration,
          awayCount: restored.awayCount + (restored.awayStartedAt ? 0 : 1),
          interruptions: restored.interruptions + (restored.awayStartedAt ? 0 : 1),
          lastActiveAt: timestamp,
          breaks,
        };
      }
      if (cancelled) return;
      persist(restored);
    };

    const load = async () => {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try { restore(JSON.parse(stored)); return; } catch { localStorage.removeItem(STORAGE_KEY); }
      }
      try {
        const response = await fetch("/api/focus", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (data.session) restore(data.session);
      } catch { /* Local recovery remains available offline. */ }
    };
    void load();
    const handler = () => setOpen(true);
    window.addEventListener("vision:open-focus", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("vision:open-focus", handler);
    };
  }, [persist]);

  const active = session?.phase === "running" || session?.phase === "paused";
  const remaining = session ? activeRemaining(session, now) : minutes * 60_000;
  const livePausedMs = session?.pausedAt ? session.pausedMs + Math.max(0, now - session.pausedAt) : session?.pausedMs ?? 0;
  const liveAwayMs = session?.awayStartedAt ? session.awayMs + Math.max(0, now - session.awayStartedAt) : session?.awayMs ?? 0;
  const nonFocusMs = livePausedMs + liveAwayMs;

  useEffect(() => {
    if (!active) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    if (session?.phase === "running" && !session.awayStartedAt) void requestWakeLock();
    return () => window.clearInterval(interval);
  }, [active, session?.phase, session?.awayStartedAt, requestWakeLock]);

  const terminalPayload = useCallback((current: StoredSession, result: "COMPLETED" | "CANCELLED", remainingAtEnd: number) => {
    const focusedMs = Math.max(0, Math.min(current.durationMs, current.durationMs - remainingAtEnd));
    return {
      sessionId: current.id,
      session: { ...current, phase: result === "COMPLETED" ? "completed" : "paused", remainingMs: remainingAtEnd },
      goal: current.goal,
      plannedMs: current.durationMs,
      focusedMs,
      pausedMs: current.pausedMs,
      awayMs: current.awayMs,
      nonFocusMs: current.pausedMs + current.awayMs,
      pauseCount: current.pauseCount,
      awayCount: current.awayCount,
      interruptions: current.interruptions,
      breaks: current.breaks,
      result,
    };
  }, []);

  const complete = useCallback(async (current: StoredSession) => {
    if (completionSentRef.current) return;
    completionSentRef.current = true;
    const timestamp = Date.now();
    const completed = { ...current, phase: "completed" as const, remainingMs: 0, endAt: timestamp, lastActiveAt: timestamp };
    persist(completed);
    await releaseWakeLock();
    if (notifications && "Notification" in window && Notification.permission === "granted") {
      new Notification("Focus session complete", { body: `You completed: ${current.goal}` });
    }
    setSettlementPending(true);
    const response = await postFocusEvent(terminalPayload(completed, "COMPLETED", 0));
    setSettlementPending(false);
    const achievement = response?.achievement as AchievementSettlement | undefined;
    if (achievement) setSettlement(achievement);
    window.dispatchEvent(new CustomEvent("vision:achievement-change"));
  }, [notifications, persist, postFocusEvent, releaseWakeLock, terminalPayload]);

  useEffect(() => {
    if (session?.phase === "running" && !session.awayStartedAt && remaining <= 0) void complete(session);
  }, [session, remaining, complete]);

  useEffect(() => {
    const onVisibility = () => {
      const current = sessionRef.current;
      if (!current || current.phase !== "running") return;
      const timestamp = Date.now();
      if (document.hidden && !current.awayStartedAt) {
        const updated: StoredSession = {
          ...current,
          remainingMs: activeRemaining(current, timestamp),
          awayStartedAt: timestamp,
          awayCount: current.awayCount + 1,
          interruptions: current.interruptions + 1,
          lastActiveAt: timestamp,
          breaks: addBreak(current, "AWAY", "Window or tab changed", timestamp),
        };
        persist(updated);
        void releaseWakeLock();
      } else if (!document.hidden && current.awayStartedAt) {
        const durationMs = Math.max(0, timestamp - current.awayStartedAt);
        persist({
          ...current,
          awayStartedAt: null,
          awayMs: current.awayMs + durationMs,
          endAt: timestamp + current.remainingMs,
          lastActiveAt: timestamp,
          breaks: closeBreak(current.breaks, "AWAY", timestamp, durationMs),
        });
        void requestWakeLock();
      }
    };
    const onFullscreen = () => {
      const current = sessionRef.current;
      if (document.fullscreenElement || document.hidden || !current || current.phase !== "running") return;
      const timestamp = Date.now();
      persist({
        ...current,
        interruptions: current.interruptions + 1,
        lastActiveAt: timestamp,
        breaks: [...current.breaks.slice(-59), { id: crypto.randomUUID(), kind: "FULLSCREEN_EXIT", reason: "Fullscreen exited", startedAt: timestamp, endedAt: timestamp, durationMs: 0 }],
      });
    };
    const onPageHide = () => {
      const current = sessionRef.current;
      if (!current || current.phase !== "running" || current.awayStartedAt) return;
      const timestamp = Date.now();
      const updated: StoredSession = {
        ...current,
        remainingMs: activeRemaining(current, timestamp),
        awayStartedAt: timestamp,
        awayCount: current.awayCount + 1,
        interruptions: current.interruptions + 1,
        lastActiveAt: timestamp,
        breaks: addBreak(current, "AWAY", "Page closed or reloaded", timestamp),
      };
      sessionRef.current = updated;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      void postFocusEvent({ action: "SYNC", session: updated });
    };
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [persist, postFocusEvent, releaseWakeLock, requestWakeLock]);

  async function start() {
    completionSentRef.current = false;
    setSettlement(null);
    if (notifications && "Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    try { await document.documentElement.requestFullscreen(); } catch { /* Fullscreen is optional. */ }
    const durationMs = Math.max(5, Math.min(180, minutes)) * 60_000;
    const startedAt = Date.now();
    persist({
      version: 3,
      id: crypto.randomUUID(),
      goal: goal.trim() || "Focused study",
      durationMs,
      endAt: startedAt + durationMs,
      remainingMs: durationMs,
      phase: "running",
      startedAt,
      lastActiveAt: startedAt,
      interruptions: 0,
      pausedAt: null,
      pausedMs: 0,
      pauseCount: 0,
      awayStartedAt: null,
      awayMs: 0,
      awayCount: 0,
      breaks: [],
    });
    setNow(startedAt);
  }

  function pause() {
    const current = sessionRef.current;
    if (!current || current.phase !== "running") return;
    const timestamp = Date.now();
    persist({
      ...current,
      phase: "paused",
      remainingMs: activeRemaining(current, timestamp),
      pausedAt: timestamp,
      pauseCount: current.pauseCount + 1,
      lastActiveAt: timestamp,
      breaks: addBreak(current, "PAUSE", "Manual pause", timestamp),
    });
    void releaseWakeLock();
  }

  function resume() {
    const current = sessionRef.current;
    if (!current || current.phase !== "paused") return;
    const timestamp = Date.now();
    const pauseDuration = current.pausedAt ? Math.max(0, timestamp - current.pausedAt) : 0;
    persist({
      ...current,
      phase: "running",
      endAt: timestamp + current.remainingMs,
      pausedAt: null,
      pausedMs: current.pausedMs + pauseDuration,
      lastActiveAt: timestamp,
      breaks: closeBreak(current.breaks, "PAUSE", timestamp, pauseDuration),
    });
  }

  function minimize() {
    if (sessionRef.current?.phase === "running") pause();
    setOpen(false);
  }

  async function cancelSession() {
    const current = sessionRef.current;
    if (!current) return;
    const timestamp = Date.now();
    let finalized = { ...current, remainingMs: activeRemaining(current, timestamp) };
    if (finalized.pausedAt) {
      const durationMs = timestamp - finalized.pausedAt;
      finalized = { ...finalized, pausedAt: null, pausedMs: finalized.pausedMs + durationMs, breaks: closeBreak(finalized.breaks, "PAUSE", timestamp, durationMs) };
    }
    if (finalized.awayStartedAt) {
      const durationMs = timestamp - finalized.awayStartedAt;
      finalized = { ...finalized, awayStartedAt: null, awayMs: finalized.awayMs + durationMs, breaks: closeBreak(finalized.breaks, "AWAY", timestamp, durationMs) };
    }
    await postFocusEvent(terminalPayload(finalized, "CANCELLED", finalized.remainingMs));
    persist(null, false);
    setOpen(false);
    await releaseWakeLock();
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    window.dispatchEvent(new CustomEvent("vision:achievement-change"));
  }

  async function closeCompleted() {
    persist(null, false);
    setOpen(false);
    setSettlement(null);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  }

  function reset() {
    persist(null, false);
    completionSentRef.current = false;
    setSettlement(null);
  }

  if (!open) return null;
  const totalSeconds = Math.ceil(remaining / 1000);
  const mm = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const ss = (totalSeconds % 60).toString().padStart(2, "0");
  const progress = session?.durationMs ? Math.min(100, Math.max(0, (1 - remaining / session.durationMs) * 100)) : 0;

  const closeLabel = active ? "Minimize and resume later" : "Close focus mode";
  const latestBreak = session?.breaks.at(-1);

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-canvas text-white" role="dialog" aria-modal="true" aria-label="Focus mode">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,var(--red-soft),transparent_70%)]" aria-hidden />
      <div className="relative mx-auto flex min-h-full max-w-5xl flex-col px-5 py-5 sm:px-8 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <VisionWordmark compact markClassName="h-9 w-11" />
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-tight">Focus</p>
              <p className="eyebrow truncate">Recoverable focus tracking</p>
            </div>
          </div>
          <button
            onClick={() => active ? minimize() : session?.phase === "completed" ? void closeCompleted() : setOpen(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line-strong text-neutral-400 transition-colors hover:border-line-hover hover:text-white"
            aria-label={closeLabel}
            title={closeLabel}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {!session ? (
          <div className="m-auto w-full max-w-xl animate-fade-up py-10">
            <div className="text-center">
              <span className="dashboard-hero-icon mx-auto h-12 w-12"><BrainCircuit className="h-5 w-5" /></span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">Protect one meaningful block.</h1>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-neutral-400">
                Sessions recover after a reload. Pauses, time away, tab changes and fullscreen exits are recorded. A clean block earns a bonus; interruptions reduce achievement points.
              </p>
            </div>

            <div className="card-surface mt-8 space-y-6 p-5 sm:p-7">
              <label className="block space-y-2">
                <span className="text-xs font-medium text-neutral-300">What will you finish?</span>
                <input className="input-field" value={goal} maxLength={160} onChange={(event) => setGoal(event.target.value)} />
              </label>

              <div>
                <p className="mb-2.5 text-xs font-medium text-neutral-300">Session length</p>
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Session length">
                  {[25, 50, 90, 120].map((value) => (
                    <button
                      key={value}
                      role="radio"
                      aria-checked={minutes === value}
                      data-active={minutes === value}
                      onClick={() => setMinutes(value)}
                      className="chip h-12 justify-center rounded-xl text-sm font-semibold tabular-nums"
                    >
                      {value}<span className="text-[10px] font-normal text-neutral-500">min</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-accent flex gap-3 rounded-xl border border-line bg-surface-2 p-4">
                <Coins className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" />
                <div>
                  <p className="text-xs font-semibold text-white">Achievement points</p>
                  <p className="mt-1 text-xs leading-5 text-neutral-400">About 1.2 points per focused minute, plus 25 for a clean block. Interruptions and non-focus time reduce the award. Your balance never drops below zero.</p>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-surface-2 p-4 transition-colors hover:border-line-strong">
                <div className="flex items-center gap-3">
                  <Bell className="h-4 w-4 shrink-0 text-neutral-400" />
                  <div>
                    <p className="text-xs font-semibold text-white">Completion notification</p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">Optional; requires browser permission</p>
                  </div>
                </div>
                <input type="checkbox" checked={notifications} onChange={(event) => setNotifications(event.target.checked)} className="h-4 w-4 shrink-0 accent-brand" />
              </label>

              <button onClick={start} className="btn-primary h-11 w-full text-sm"><Expand className="h-4 w-4" /> Enter focus mode</button>
            </div>
          </div>
        ) : session.phase === "completed" ? (
          <div className="m-auto w-full max-w-xl animate-fade-up py-10 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-line-hover bg-surface-2">
              <CheckCircle2 className="h-8 w-8 text-white" />
            </span>
            <h1 className="mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">Block complete.</h1>
            <p className="mt-2 text-sm text-neutral-400">{session.goal}</p>

            <div className="mx-auto mt-7 grid max-w-lg grid-cols-3 gap-2 sm:gap-3">
              <Metric value={`${Math.round(session.durationMs / 60_000)}m`} label="Focused" />
              <Metric value={formatDuration(session.pausedMs + session.awayMs)} label="Non-focus" />
              <Metric value={String(session.interruptions)} label="Interruptions" />
            </div>

            <div className="mx-auto mt-4 max-w-lg rounded-xl border border-brand/40 bg-brand/10 p-5">
              {settlement ? (
                <>
                  <div className="flex items-center justify-center gap-2">
                    <Coins className="h-5 w-5 text-brand-ink" />
                    <p className="tabular text-2xl font-semibold text-white">{settlement.transaction.amount >= 0 ? "+" : ""}{settlement.transaction.amount} points</p>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-neutral-400">
                    Balance {settlement.balance} · Focus {settlement.breakdown.focusPoints} · Clean bonus {settlement.breakdown.cleanBonus} · Adjustment −{settlement.breakdown.interruptionAdjustment}
                  </p>
                </>
              ) : (
                <p className="flex items-center justify-center gap-2 text-sm text-neutral-300">
                  {settlementPending && <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" aria-hidden />}
                  {settlementPending ? "Settling achievement points…" : "Point settlement is queued and will sync when online."}
                </p>
              )}
            </div>

            <div className="mt-8 flex flex-col-reverse justify-center gap-2 sm:flex-row">
              <button onClick={reset} className="btn-ghost"><RotateCcw className="h-4 w-4" /> Another block</button>
              <button onClick={() => void closeCompleted()} className="btn-primary">Return to VISION</button>
            </div>
          </div>
        ) : (
          <div className="m-auto w-full max-w-2xl py-10 text-center">
            <p className="flex items-center justify-center gap-2 text-xs text-neutral-500">
              <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" /> Session saved · pause and away time tracked
            </p>

            <p className={cn("mt-10 inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.2em]", session.phase === "paused" ? "text-brand-ink" : "text-neutral-400")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", session.phase === "paused" ? "animate-pulse-dot bg-brand" : "bg-white")} aria-hidden />
              {session.phase === "paused" ? "Paused" : "Focus in progress"}
            </p>
            <div
              className={cn(
                "mt-4 font-mono text-[clamp(4rem,19vw,9rem)] font-semibold leading-none tracking-[-0.06em] tabular-nums transition-colors",
                session.phase === "paused" ? "text-neutral-500" : "text-white",
              )}
              role="timer"
              aria-live="off"
              aria-label={`${mm} minutes ${ss} seconds remaining`}
            >
              {mm}:{ss}
            </div>
            <p className="mx-auto mt-6 max-w-xl text-base font-medium text-neutral-200 sm:text-lg">{session.goal}</p>

            <div className="progress-track mx-auto mt-8 max-w-xl" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label="Session progress">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>

            <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row sm:gap-3">
              {session.phase === "running"
                ? <button onClick={pause} className="btn-ghost h-11 px-6"><Pause className="h-4 w-4" /> Pause</button>
                : <button onClick={resume} className="btn-primary h-11 px-6"><Play className="h-4 w-4" /> Resume</button>}
              <button onClick={() => void cancelSession()} className="btn-danger h-11 px-6"><Square className="h-3.5 w-3.5 fill-current" /> End session</button>
            </div>

            <div className="mx-auto mt-10 grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
              <Metric value={String(session.interruptions)} label="Interruptions" />
              <Metric value={formatDuration(nonFocusMs)} label="Non-focus" />
              <Metric value={String(session.pauseCount)} label="Pauses" />
            </div>
            {latestBreak ? (
              <div className="mx-auto mt-3 max-w-xl rounded-xl border border-line bg-surface px-4 py-3 text-left">
                <p className="eyebrow">Latest activity</p>
                <p className="mt-1 text-xs text-neutral-400">{latestBreak.reason} · {formatDuration(latestBreak.durationMs)}</p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="tabular truncate text-base font-semibold text-white sm:text-lg">{value}</p>
      <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-neutral-500">{label}</p>
    </div>
  );
}
