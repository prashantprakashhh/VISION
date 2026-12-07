"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUp, BarChart3, BookOpenCheck, BrainCircuit, Check,
  CheckCircle2, ChevronRight, Clock3, Flame, Gauge, Lightbulb, Loader2,
  MessageCircleQuestion, RefreshCw, RotateCcw, Search, Settings2, Square,
  Target, TrendingDown, TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Markdown } from "@/components/ui/Markdown";
import type { CoachMessageData, CoachSnapshot, CoachTopicData } from "@/lib/coach-types";
import { CoachSetup } from "@/components/coach/CoachSetup";

const TABS = [
  { id: "overview", label: "Today", icon: Target },
  { id: "syllabus", label: "Syllabus", icon: BookOpenCheck },
  { id: "coach", label: "Coach", icon: MessageCircleQuestion },
] as const;

type Tab = typeof TABS[number]["id"];

const PLAN_BADGES: Record<string, string> = {
  RECALL: "badge",
  LEARN: "badge badge-red",
  PRACTICE: "badge badge-white",
  REFLECT: "badge",
};

const MAX_MESSAGE = 2000;

export function SocraticCoach() {
  const [snapshot, setSnapshot] = useState<CoachSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [editingProfile, setEditingProfile] = useState(false);
  const [doneTasks, setDoneTasks] = useState<string[]>([]);
  const [topicSearch, setTopicSearch] = useState("");
  const [updatingTopic, setUpdatingTopic] = useState<string | null>(null);

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/coach", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your coach");
      setSnapshot(data);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load your coach");
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    try {
      const key = `vision_coach_plan_${new Date().toISOString().slice(0, 10)}`;
      setDoneTasks(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch { setDoneTasks([]); }
  }, []);

  function toggleTask(id: string) {
    setDoneTasks((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem(`vision_coach_plan_${new Date().toISOString().slice(0, 10)}`, JSON.stringify(next));
      return next;
    });
  }

  async function updateTopic(id: string, data: { progress?: number; confidence?: number; minutesDelta?: number }) {
    setUpdatingTopic(id);
    try {
      const response = await fetch("/api/coach/topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...data }),
      });
      if (!response.ok) throw new Error("Update failed");
      await load(false);
    } finally {
      setUpdatingTopic(null);
    }
  }

  function updateTopicLocally(id: string, progress: number) {
    setSnapshot((current) => current ? {
      ...current,
      topics: current.topics?.map((topic) => topic.id === id ? { ...topic, progress } : topic),
    } : current);
  }

  if (loading) return <CoachLoading />;
  if (loadError || !snapshot) {
    return (
      <div className="card-surface mx-auto max-w-lg p-8 text-center">
        <span className="icon-box mx-auto"><BrainCircuit className="h-5 w-5" /></span>
        <p className="mt-4 text-sm font-semibold text-white">Coach unavailable</p>
        <p className="mt-1 text-xs text-neutral-500">{loadError}</p>
        <button className="btn-primary mx-auto mt-5 px-4 text-xs" onClick={() => load()}><RefreshCw className="h-3.5 w-3.5" /> Try again</button>
      </div>
    );
  }

  if (!snapshot.profile || editingProfile) {
    return <CoachSetup snapshot={snapshot} initial={editingProfile ? snapshot.profile : null} onSaved={(data) => { setSnapshot(data); setEditingProfile(false); }} onCancel={editingProfile ? () => setEditingProfile(false) : undefined} />;
  }

  const analytics = snapshot.analytics!;
  const topics = snapshot.topics ?? [];
  const plan = snapshot.plan ?? [];
  const planMinutes = plan.reduce((sum, item) => sum + item.minutes, 0);
  const doneMinutes = plan.filter((item) => doneTasks.includes(item.id)).reduce((sum, item) => sum + item.minutes, 0);

  return (
    <div className="space-y-6 pb-12">
      <div className="dashboard-hero">
        <div className="dashboard-hero-glow" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="dashboard-hero-icon"><BrainCircuit className="h-5 w-5" /></div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">Socratic Coach</h1>
                <span className="badge badge-red"><span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" />Live plan</span>
              </div>
              <p className="mt-1 text-sm text-neutral-400">
                {snapshot.exam?.name ?? snapshot.profile.targetExam} · <span className="capitalize">{snapshot.profile.currentLevel.toLowerCase()}</span> · {snapshot.profile.dailyStudyMinutes} min/day
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {analytics.daysRemaining !== null && (
              <div className="rounded-xl border border-line-strong bg-canvas-raised px-3 py-1.5 text-right">
                <p className="tabular text-base font-semibold text-white">{analytics.daysRemaining}</p>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-neutral-500">days left</p>
              </div>
            )}
            <button onClick={() => setEditingProfile(true)} className="btn-ghost h-11 w-11 p-0" aria-label="Coach settings" data-tooltip="Coach settings">
              <Settings2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="segmented relative mt-6 flex w-full sm:w-fit" role="tablist" aria-label="Coach sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} role="tab" aria-selected={tab === id} data-active={tab === id} onClick={() => setTab(id)} className="flex flex-1 items-center justify-center gap-2 sm:flex-none sm:px-5">
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "overview" && (
        <Overview
          snapshot={snapshot}
          doneTasks={doneTasks}
          toggleTask={toggleTask}
          planMinutes={planMinutes}
          doneMinutes={doneMinutes}
          onOpenCoach={() => setTab("coach")}
          onCheckedIn={() => load(false)}
        />
      )}

      {tab === "syllabus" && (
        <SyllabusTracker
          topics={topics}
          search={topicSearch}
          setSearch={setTopicSearch}
          updatingTopic={updatingTopic}
          updateTopic={updateTopic}
          updateTopicLocally={updateTopicLocally}
          syllabusProgress={analytics.syllabusProgress}
        />
      )}

      {tab === "coach" && <CoachConversation snapshot={snapshot} setSnapshot={setSnapshot} />}
    </div>
  );
}

function Overview({ snapshot, doneTasks, toggleTask, planMinutes, doneMinutes, onOpenCoach, onCheckedIn }: {
  snapshot: CoachSnapshot;
  doneTasks: string[];
  toggleTask: (id: string) => void;
  planMinutes: number;
  doneMinutes: number;
  onOpenCoach: () => void;
  onCheckedIn: () => void;
}) {
  const analytics = snapshot.analytics!;
  const plan = snapshot.plan ?? [];
  const priority = analytics.priorityTopics;
  const [mood, setMood] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [confidence, setConfidence] = useState(3);
  const [studiedMinutes, setStudiedMinutes] = useState(0);
  const [note, setNote] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const checkedInToday = snapshot.latestCheckIn?.createdAt.slice(0, 10) === today;
  const planPercent = planMinutes ? Math.round(doneMinutes / planMinutes * 100) : 0;

  async function checkIn() {
    setCheckingIn(true);
    try {
      const response = await fetch("/api/coach/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mood, energy, confidence, studiedMinutes, note }),
      });
      if (response.ok) { setNote(""); onCheckedIn(); }
    } finally { setCheckingIn(false); }
  }

  const stats = [
    { label: "Mock average", value: analytics.completedMocks ? `${analytics.averageScore}%` : "—", detail: `${analytics.completedMocks} completed`, icon: BarChart3 },
    { label: "Syllabus", value: `${analytics.syllabusProgress}%`, detail: `${snapshot.topics?.filter((topic) => topic.progress >= 80).length ?? 0} topics mastered`, icon: BookOpenCheck },
    { label: "Accuracy", value: analytics.completedMocks ? `${analytics.accuracy}%` : "—", detail: analytics.secondsPerQuestion ? `${analytics.secondsPerQuestion}s / question` : "No timed data", icon: Gauge },
    { label: "Momentum", value: analytics.scoreTrend > 0 ? `+${analytics.scoreTrend}` : `${analytics.scoreTrend}`, detail: "recent score trend", icon: analytics.scoreTrend >= 0 ? TrendingUp : TrendingDown },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1.15fr_2.85fr]">
        <div className="card-surface flex items-center gap-5 p-5">
          <div
            className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
            style={{ background: `conic-gradient(var(--red) ${analytics.readiness}%, var(--surface-3) 0)` }}
            role="img"
            aria-label={`Exam readiness ${analytics.readiness} out of 100`}
          >
            <div className="flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full bg-surface">
              <span className="tabular text-2xl font-semibold tracking-tight text-white">{analytics.readiness}</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-neutral-500">readiness</span>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Exam readiness</p>
            <p className="mt-1 text-xs leading-5 text-neutral-500">Weighted from scores, syllabus coverage, assignment completion and confidence.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, detail, icon: Icon }) => (
            <div key={label} className="stat-card min-w-0">
              <div className="flex items-center justify-between">
                <span className="stat-label">{label}</span>
                <Icon className="h-3.5 w-3.5 text-neutral-500" />
              </div>
              <p className="stat-value mt-2">{value}</p>
              <p className="truncate text-[11px] text-neutral-500">{detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_0.8fr]">
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-white">Today’s adaptive plan</p>
              <p className="tabular mt-0.5 text-xs text-neutral-500">{doneMinutes}/{planMinutes} minutes completed</p>
            </div>
            <div className="progress-track w-24 shrink-0">
              <div className="progress-fill" style={{ width: `${planPercent}%` }} />
            </div>
          </div>
          <div className="divide-y divide-line">
            {plan.map((item) => {
              const done = doneTasks.includes(item.id);
              const content = (
                <div className={cn("flex items-start gap-4 px-5 py-4 transition-colors", item.href && "hover:bg-surface-2")}>
                  <button
                    onClick={(event) => { event.preventDefault(); toggleTask(item.id); }}
                    aria-label={done ? `Mark ${item.title} as not done` : `Mark ${item.title} as done`}
                    aria-pressed={done}
                    className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors", done ? "border-white bg-white text-black" : "border-line-strong bg-canvas-raised text-transparent hover:border-line-hover")}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn(PLAN_BADGES[item.type] ?? "badge", "font-mono text-[9.5px] tracking-[0.12em]")}>{item.type}</span>
                      <p className={cn("text-sm font-medium", done ? "text-neutral-600 line-through" : "text-white")}>{item.title}</p>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-neutral-500">{item.detail}</p>
                  </div>
                  <div className="tabular flex shrink-0 items-center gap-1 text-[11px] text-neutral-500"><Clock3 className="h-3 w-3" /> {item.minutes}m</div>
                  {item.href && <ChevronRight className="mt-1 hidden h-4 w-4 shrink-0 text-neutral-600 sm:block" />}
                </div>
              );
              return item.href ? <Link key={item.id} href={item.href} className="block">{content}</Link> : <div key={item.id}>{content}</div>;
            })}
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Daily check-in</p>
              <p className="mt-0.5 text-xs text-neutral-500">{analytics.checkInStreak} day reflection streak</p>
            </div>
            <Flame className={cn("h-5 w-5", analytics.checkInStreak ? "text-brand-ink" : "text-neutral-700")} />
          </div>
          {checkedInToday ? (
            <div className="mt-6 rounded-xl border border-line-strong bg-canvas-raised p-5 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-white" />
              <p className="mt-2 text-sm font-semibold text-white">Checked in today</p>
              <p className="mt-1 text-xs text-neutral-500">Your coach will use this context in its next response.</p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <MetricPicker label="Mood" value={mood} onChange={setMood} low="Low" high="Good" />
              <MetricPicker label="Energy" value={energy} onChange={setEnergy} low="Drained" high="Sharp" />
              <MetricPicker label="Confidence" value={confidence} onChange={setConfidence} low="Unsure" high="Ready" />
              <label className="block">
                <span className="eyebrow">Minutes studied today</span>
                <input className="input-field mt-1.5 text-xs" type="number" min={0} max={1440} value={studiedMinutes} onChange={(event) => setStudiedMinutes(Number(event.target.value))} />
              </label>
              <input className="input-field text-xs" placeholder="What helped or blocked you? (optional)" value={note} onChange={(event) => setNote(event.target.value)} />
              <button className="btn-primary w-full text-xs" onClick={checkIn} disabled={checkingIn}>{checkingIn ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save check-in"}</button>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="card-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Highest-leverage topics</p>
              <p className="mt-0.5 text-xs text-neutral-500">Low mastery, low confidence and tested performance</p>
            </div>
            <button className="link-underline flex items-center gap-1 text-xs font-medium text-brand-ink" onClick={onOpenCoach}>Discuss with coach <ArrowRight className="h-3 w-3" /></button>
          </div>
          <div className="mt-4 space-y-3.5">
            {priority.length ? priority.slice(0, 4).map((topic, index) => (
              <div key={topic.id} className="flex items-center gap-3">
                <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-canvas-raised font-mono text-[11px] text-neutral-400">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3"><p className="truncate text-xs font-medium text-neutral-200">{topic.name}</p><span className="tabular shrink-0 text-[11px] text-neutral-500">{topic.mastery}% mastery</span></div>
                  <div className="progress-track mt-1.5 h-1"><div className="progress-fill" style={{ width: `${topic.mastery}%` }} /></div>
                </div>
              </div>
            )) : <p className="py-6 text-center text-xs text-neutral-500">Track syllabus topics to reveal priorities.</p>}
          </div>
        </div>

        <div className="card-surface card-accent p-5">
          <span className="icon-box h-9 w-9 p-0"><Lightbulb className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-white">Coach observation</p>
          <p className="mt-2 text-[13px] leading-6 text-neutral-400">
            {analytics.completedMocks === 0
              ? "You have no completed mock baseline yet. Complete one timed mock so the coach can separate knowledge gaps from execution issues."
              : analytics.scoreTrend < 0
                ? `Your recent average is ${Math.abs(analytics.scoreTrend)} points below the prior set. Review the error pattern before increasing volume.`
                : analytics.syllabusProgress < 40
                  ? "Performance data is useful, but syllabus coverage is still the main constraint. Prioritise breadth before adding more full mocks."
                  : `Your strongest signal is ${analytics.accuracy}% accuracy. The next gain should come from your highest-priority topic, not random extra questions.`}
          </p>
          <button className="mt-4 flex items-center gap-2 text-xs font-semibold text-brand-ink transition-colors hover:text-white" onClick={onOpenCoach}>Think this through <ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </div>
  );
}

function MetricPicker({ label, value, onChange, low, high }: { label: string; value: number; onChange: (value: number) => void; low: string; high: string }) {
  return (
    <div>
      <div className="mb-2 flex justify-between"><span className="eyebrow">{label}</span><span className="tabular font-mono text-[11px] text-neutral-400">{value}/5</span></div>
      <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((number) => (
          <button
            key={number}
            role="radio"
            aria-checked={value === number}
            aria-label={`${label} ${number}${number === 1 ? ` (${low})` : number === 5 ? ` (${high})` : ""}`}
            onClick={() => onChange(number)}
            className="group flex h-5 flex-1 items-center"
            title={number === 1 ? low : number === 5 ? high : String(number)}
          >
            <span className={cn("h-1.5 w-full rounded-full transition-colors", number <= value ? "bg-brand" : "bg-surface-3 group-hover:bg-line-hover")} />
          </button>
        ))}
      </div>
    </div>
  );
}

function SyllabusTracker({ topics, search, setSearch, updatingTopic, updateTopic, updateTopicLocally, syllabusProgress }: {
  topics: CoachTopicData[];
  search: string;
  setSearch: (value: string) => void;
  updatingTopic: string | null;
  updateTopic: (id: string, data: { progress?: number; confidence?: number; minutesDelta?: number }) => Promise<void>;
  updateTopicLocally: (id: string, progress: number) => void;
  syllabusProgress: number;
}) {
  const filtered = useMemo(() => topics.filter((topic) => topic.name.toLowerCase().includes(search.toLowerCase())), [topics, search]);
  return (
    <div className="space-y-4">
      <div className="card-surface p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-white">Syllabus tracker</p>
            <p className="mt-1 max-w-lg text-xs leading-5 text-neutral-500">Track coverage and confidence separately. Finishing a chapter is not the same as mastering it.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right"><p className="tabular text-2xl font-semibold tracking-tight text-white">{syllabusProgress}%</p><p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-neutral-500">overall coverage</p></div>
            <div className="flex h-12 w-1.5 flex-col justify-end overflow-hidden rounded-full bg-surface-3"><div className="w-full rounded-full bg-brand transition-[height] duration-700 ease-out-expo" style={{ height: `${syllabusProgress}%` }} /></div>
          </div>
        </div>
        <div className="relative mt-5 max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" /><input className="input-field pl-9 text-xs" placeholder="Find a topic…" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Find a topic" /></div>
      </div>

      {filtered.length === 0 && <p className="card-surface p-8 text-center text-xs text-neutral-500">No topics match “{search}”.</p>}

      <div className="grid gap-3 lg:grid-cols-2">
        {filtered.map((topic) => (
          <div key={topic.id} className="card-surface p-5 transition-colors hover:border-line-strong">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{topic.name}</p><p className="tabular mt-1 text-[11px] text-neutral-500">{topic.minutesStudied} min logged · {topic.attempts} tested attempt{topic.attempts === 1 ? "" : "s"}</p></div>
              {updatingTopic === topic.id ? <Loader2 className="h-4 w-4 animate-spin text-neutral-500" /> : topic.testedScore !== null && <span className="badge tabular">Tested {topic.testedScore}%</span>}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex justify-between"><span className="eyebrow">Coverage</span><span className="tabular font-mono text-[11px] text-neutral-300">{topic.progress}%</span></div>
              <input type="range" min={0} max={100} step={5} value={topic.progress} aria-label={`${topic.name} coverage`} onChange={(event) => updateTopicLocally(topic.id, Number(event.target.value))} onPointerUp={() => updateTopic(topic.id, { progress: topic.progress })} onKeyUp={() => updateTopic(topic.id, { progress: topic.progress })} className="w-full accent-brand" />
            </div>

            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow mb-2">Confidence</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button key={level} onClick={() => updateTopic(topic.id, { confidence: level })} aria-label={`Confidence ${level} of 5`} aria-pressed={level <= topic.confidence} className={cn("tabular flex h-7 w-7 items-center justify-center rounded-md border font-mono text-[11px] transition-colors", level <= topic.confidence ? "border-brand/40 bg-brand/10 text-white" : "border-line-strong text-neutral-600 hover:border-line-hover hover:text-neutral-300")}>{level}</button>
                  ))}
                </div>
              </div>
              <button onClick={() => updateTopic(topic.id, { minutesDelta: 25 })} className="btn-ghost min-h-0 px-2.5 py-1.5 text-[11px] font-medium">+ Log 25m</button>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-3"><span className="text-[11px] text-neutral-500">Coach mastery estimate</span><span className={cn("tabular text-xs font-semibold", topic.mastery >= 70 ? "text-white" : topic.mastery >= 40 ? "text-neutral-300" : "text-brand-ink")}>{topic.mastery}%</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CoachAvatar({ className }: { className?: string }) {
  return (
    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-brand/40 bg-brand/10 text-brand-ink", className)} aria-hidden>
      <BrainCircuit className="h-3.5 w-3.5" />
    </span>
  );
}

function CoachConversation({ snapshot, setSnapshot }: { snapshot: CoachSnapshot; setSnapshot: React.Dispatch<React.SetStateAction<CoachSnapshot | null>> }) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [failure, setFailure] = useState<{ message: string; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messages = useMemo(() => snapshot.messages ?? [], [snapshot.messages]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, sending, failure]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const resizeInput = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  async function send(text?: string) {
    const content = (text ?? input).trim().slice(0, MAX_MESSAGE);
    if (!content || sending) return;
    const optimistic: CoachMessageData = { id: `temp-${Date.now()}`, role: "user", content, createdAt: new Date().toISOString() };
    setSnapshot((current) => current ? { ...current, messages: [...current.messages, optimistic] } : current);
    setInput("");
    setFailure(null);
    setSending(true);
    stickRef.current = true;
    requestAnimationFrame(() => resizeInput(inputRef.current));
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/coach/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: content }), signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Coach could not respond");
      setSnapshot((current) => current ? { ...current, messages: [...current.messages.filter((item) => item.id !== optimistic.id), optimistic, data.message] } : current);
    } catch (error) {
      setSnapshot((current) => current ? { ...current, messages: current.messages.filter((item) => item.id !== optimistic.id) } : current);
      if (error instanceof Error && error.name === "AbortError") setInput(content);
      else setFailure({ message: error instanceof Error ? error.message : "Coach could not respond", text: content });
    } finally {
      abortRef.current = null;
      setSending(false);
      requestAnimationFrame(() => {
        resizeInput(inputRef.current);
        inputRef.current?.focus();
      });
    }
  }

  async function clearChat() {
    setClearing(true);
    try {
      const response = await fetch("/api/coach/chat", { method: "DELETE" });
      if (response.ok) {
        setSnapshot((current) => current ? { ...current, messages: [] } : current);
        setFailure(null);
      }
    } finally { setClearing(false); }
  }

  const prompts = [
    "Help me diagnose my weakest topic",
    "Why is my score not improving?",
    "Adjust today’s plan to my energy",
    "Ask me a retrieval question",
  ];

  const context = [
    { label: "Priority", value: snapshot.analytics?.priorityTopics[0]?.name ?? "Build baseline" },
    { label: "Readiness", value: `${snapshot.analytics?.readiness ?? 0}%` },
    { label: "Daily budget", value: `${snapshot.profile?.dailyStudyMinutes ?? 0} min` },
    { label: "Energy", value: snapshot.latestCheckIn ? `${snapshot.latestCheckIn.energy}/5` : "Not checked in" },
  ];

  const resetButton = (
    <button onClick={clearChat} disabled={clearing || sending || !messages.length} className="flex items-center gap-1.5 text-[11px] text-neutral-500 transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-40">
      {clearing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />} Reset conversation
    </button>
  );

  return (
    <div className="flex h-[calc(100dvh-17rem)] min-h-[520px] overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-lg)] md:h-[calc(100vh-15rem)]">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-line bg-canvas-raised lg:flex">
        <div className="border-b border-line p-5">
          <span className="icon-box h-10 w-10 p-0"><BrainCircuit className="h-4 w-4" /></span>
          <p className="mt-4 text-sm font-semibold text-white">How this coach works</p>
          <p className="mt-2 text-xs leading-5 text-neutral-500">It asks questions to expose the real bottleneck before changing your plan. It sees your scores, syllabus, pace, check-ins and target, and never invents data.</p>
        </div>
        <p className="eyebrow px-5 pb-2 pt-5">Context in use</p>
        <dl className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4 scrollbar-hide">
          {context.map((item) => (
            <div key={item.label} className="rounded-lg border border-line bg-surface px-3 py-2.5">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-neutral-600">{item.label}</dt>
              <dd className="mt-0.5 truncate text-xs font-medium text-neutral-200" title={item.value}>{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-line px-5 py-3">{resetButton}</div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <CoachAvatar className="h-8 w-8" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">Coach conversation</p>
              <p className="truncate text-[11px] text-neutral-500">One useful question at a time, grounded in your progress</p>
            </div>
          </div>
          {sending ? (
            <span className="flex shrink-0 items-center gap-2 text-[11px] text-neutral-500"><span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" />Thinking</span>
          ) : (
            <div className="shrink-0 lg:hidden">{resetButton}</div>
          )}
        </header>

        <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2 scrollbar-hide lg:hidden">
          {context.map((item) => (
            <span key={item.label} className="badge shrink-0 font-normal"><span className="text-neutral-500">{item.label}</span><span className="max-w-[9rem] truncate text-neutral-200">{item.value}</span></span>
          ))}
        </div>

        <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          {!messages.length && !sending ? (
            <div className="mx-auto flex min-h-full max-w-lg animate-fade-up flex-col justify-center py-4 text-center">
              <CoachAvatar className="mx-auto h-12 w-12 rounded-xl [&>svg]:h-5 [&>svg]:w-5" />
              <h2 className="mt-4 text-lg font-semibold tracking-tight text-white">Find the actual constraint</h2>
              <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-6 text-neutral-500">Pick a starting point. The coach asks before it prescribes, then turns your answer into one concrete next step.</p>
              <div className="mt-6 grid gap-2 text-left sm:grid-cols-2">
                {prompts.map((prompt) => (
                  <button key={prompt} onClick={() => send(prompt)} className="rounded-lg border border-line px-3 py-2.5 text-[12.5px] leading-snug text-neutral-400 transition-colors hover:border-brand/50 hover:bg-brand/5 hover:text-white">
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((message) => <CoachMessage key={message.id} message={message} />)}
              {sending && (
                <div className="flex gap-3 animate-fade-in">
                  <CoachAvatar className="mt-0.5" />
                  <span className="flex h-7 items-center gap-1" aria-label="Coach is thinking">
                    {[0, 1, 2].map((dot) => <span key={dot} className="h-1.5 w-1.5 animate-pulse rounded-full bg-neutral-500" style={{ animationDelay: `${dot * 160}ms` }} />)}
                  </span>
                </div>
              )}
              {failure && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-brand/40 bg-brand/5 px-4 py-3 text-[13px] animate-fade-in">
                  <span className="text-neutral-300">{failure.message}</span>
                  <button type="button" onClick={() => send(failure.text)} className="btn-ghost min-h-0 shrink-0 gap-1.5 px-3 py-1.5 text-xs"><RotateCcw className="h-3.5 w-3.5" />Retry</button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-line px-4 pb-4 pt-3 sm:px-8">
          <div className="mx-auto max-w-3xl">
            <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-canvas-raised p-2 transition-colors focus-within:border-brand/60">
              <textarea
                ref={inputRef}
                rows={1}
                maxLength={MAX_MESSAGE}
                placeholder="Describe what feels stuck, or ask for a plan…"
                aria-label="Message the coach"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  resizeInput(event.target);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send();
                  }
                }}
                disabled={sending}
                className="max-h-[180px] min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed text-white outline-none placeholder:text-neutral-600 disabled:opacity-60"
              />
              {sending ? (
                <button type="button" onClick={() => abortRef.current?.abort()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand/50 bg-brand/10 text-brand-ink transition-colors hover:bg-brand/20" aria-label="Stop response">
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button type="button" onClick={() => send()} disabled={!input.trim()} className="btn-primary h-9 min-h-0 w-9 shrink-0 p-0 disabled:opacity-30" aria-label="Send message">
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-2 hidden text-center text-[10.5px] text-neutral-600 sm:block">Enter to send · Shift + Enter for a new line · The coach can make mistakes, so check important facts.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function CoachMessage({ message }: { message: CoachMessageData }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-line-strong bg-surface-3 px-4 py-2.5 text-sm leading-relaxed text-white">
          {message.content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3 animate-fade-in">
      <CoachAvatar className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <Markdown>{message.content}</Markdown>
      </div>
    </div>
  );
}

function CoachLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading coach">
      <div className="skeleton h-36 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="skeleton h-28 rounded-[14px]" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="skeleton h-96 rounded-[14px]" /><div className="skeleton h-96 rounded-[14px]" /></div>
    </div>
  );
}
