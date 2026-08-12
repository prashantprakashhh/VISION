"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpenCheck, BrainCircuit, Check,
  CheckCircle2, ChevronRight, Clock3, Flame, Gauge, Lightbulb, Loader2,
  MessageCircleQuestion, RefreshCw, Search, Send, Settings2, Sparkles,
  Target, TrendingDown, TrendingUp, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CoachMessageData, CoachSnapshot, CoachTopicData } from "@/lib/coach-types";
import { CoachSetup } from "@/components/coach/CoachSetup";

const TABS = [
  { id: "overview", label: "Today", icon: Target },
  { id: "syllabus", label: "Syllabus", icon: BookOpenCheck },
  { id: "coach", label: "Coach", icon: MessageCircleQuestion },
] as const;

type Tab = typeof TABS[number]["id"];

const PLAN_COLORS: Record<string, string> = {
  RECALL: "border-violet-400/20 bg-violet-400/[0.06] text-violet-300",
  LEARN: "border-sky-400/20 bg-sky-400/[0.06] text-sky-300",
  PRACTICE: "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300",
  REFLECT: "border-amber-400/20 bg-amber-400/[0.06] text-amber-300",
};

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
        <BrainCircuit className="mx-auto h-9 w-9 text-white/20" />
        <p className="mt-4 text-sm font-semibold text-white">Coach unavailable</p>
        <p className="mt-1 text-xs text-white/40">{loadError}</p>
        <button className="btn-primary mx-auto mt-5 px-4 py-2 text-xs" onClick={() => load()}><RefreshCw className="h-3.5 w-3.5" /> Try again</button>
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
      {/* Header */}
      <div className="card-surface overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#fb7185]/25 bg-[#f43f5e]/12">
              <BrainCircuit className="h-5 w-5 text-[#fda4af]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-black text-white">Socratic Coach</h1>
                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">LIVE PLAN</span>
              </div>
              <p className="mt-1 text-sm text-white/45">
                {snapshot.exam?.name ?? snapshot.profile.targetExam} · {snapshot.profile.currentLevel.toLowerCase()} · {snapshot.profile.dailyStudyMinutes} min/day
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {analytics.daysRemaining !== null && (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-right">
                <p className="text-sm font-bold text-white">{analytics.daysRemaining}</p>
                <p className="text-[9px] uppercase tracking-widest text-white/30">days left</p>
              </div>
            )}
            <button onClick={() => setEditingProfile(true)} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-white/35 transition-all hover:border-white/20 hover:text-white" title="Coach settings">
              <Settings2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex w-full gap-1 rounded-xl border border-white/[0.07] bg-black/20 p-1 sm:w-fit">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={cn("flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:flex-none", tab === id ? "bg-white text-slate-950" : "text-white/35 hover:bg-white/[0.04] hover:text-white/70")}>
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
      {/* Readiness + stats */}
      <div className="grid gap-4 lg:grid-cols-[1.15fr_2.85fr]">
        <div className="card-surface flex items-center gap-5 p-5">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(#ff6b78 ${analytics.readiness}%, rgba(255,255,255,0.07) 0)` }}>
            <div className="flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full bg-[#0c0f19]">
              <span className="text-2xl font-black text-white">{analytics.readiness}</span>
              <span className="text-[9px] uppercase tracking-widest text-white/25">readiness</span>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Exam readiness</p>
            <p className="mt-1 text-xs leading-5 text-white/40">Weighted from scores, syllabus, assignment completion, and confidence.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, detail, icon: Icon }) => (
            <div key={label} className="stat-card min-w-0">
              <Icon className="h-4 w-4 text-[#fda4af]/70" />
              <p className="mt-3 text-xl font-black text-white">{value}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-white/35">{label}</p>
              <p className="mt-1 truncate text-[10px] text-white/20">{detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_0.8fr]">
        {/* Daily plan */}
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-white">Today’s adaptive plan</p>
              <p className="mt-0.5 text-xs text-white/30">{doneMinutes}/{planMinutes} minutes completed</p>
            </div>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-[#f43f5e] transition-all" style={{ width: `${planMinutes ? Math.round(doneMinutes / planMinutes * 100) : 0}%` }} />
            </div>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {plan.map((item) => {
              const done = doneTasks.includes(item.id);
              const content = (
                <div className="flex items-start gap-4 px-5 py-4">
                  <button onClick={(event) => { event.preventDefault(); toggleTask(item.id); }} className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all", done ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300" : "border-white/12 bg-white/[0.03] text-transparent hover:border-white/30")}>
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-widest", PLAN_COLORS[item.type] ?? "border-white/10 text-white/40")}>{item.type}</span>
                      <p className={cn("text-sm font-semibold", done ? "text-white/30 line-through" : "text-white")}>{item.title}</p>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-white/35">{item.detail}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-[10px] text-white/25"><Clock3 className="h-3 w-3" /> {item.minutes}m</div>
                  {item.href && <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-white/20" />}
                </div>
              );
              return item.href ? <Link key={item.id} href={item.href}>{content}</Link> : <div key={item.id}>{content}</div>;
            })}
          </div>
        </div>

        {/* Check-in */}
        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Daily check-in</p>
              <p className="mt-0.5 text-xs text-white/30">{analytics.checkInStreak} day reflection streak</p>
            </div>
            <Flame className={cn("h-5 w-5", analytics.checkInStreak ? "text-amber-400" : "text-white/15")} />
          </div>
          {checkedInToday ? (
            <div className="mt-6 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.06] p-5 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-300" />
              <p className="mt-2 text-sm font-semibold text-white">Checked in today</p>
              <p className="mt-1 text-xs text-white/35">Your coach will use this context in its next response.</p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <MetricPicker label="Mood" value={mood} onChange={setMood} low="Low" high="Good" />
              <MetricPicker label="Energy" value={energy} onChange={setEnergy} low="Drained" high="Sharp" />
              <MetricPicker label="Confidence" value={confidence} onChange={setConfidence} low="Unsure" high="Ready" />
              <label className="block">
                <span className="text-[10px] text-white/30">Minutes studied today</span>
                <input className="input-field mt-1.5 text-xs" type="number" min={0} max={1440} value={studiedMinutes} onChange={(event) => setStudiedMinutes(Number(event.target.value))} />
              </label>
              <input className="input-field text-xs" placeholder="What helped or blocked you? (optional)" value={note} onChange={(event) => setNote(event.target.value)} />
              <button className="btn-primary w-full justify-center py-2 text-xs" onClick={checkIn} disabled={checkingIn}>{checkingIn ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save check-in"}</button>
            </div>
          )}
        </div>
      </div>

      {/* Priorities */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Highest-leverage topics</p>
              <p className="mt-0.5 text-xs text-white/30">Low mastery + low confidence + tested performance</p>
            </div>
            <button className="text-xs text-[#fda4af]/70 hover:text-[#fecdd3]" onClick={onOpenCoach}>Discuss with coach →</button>
          </div>
          <div className="mt-4 space-y-3">
            {priority.length ? priority.slice(0, 4).map((topic, index) => (
              <div key={topic.id} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-[10px] font-bold text-white/25">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3"><p className="truncate text-xs font-medium text-white/70">{topic.name}</p><span className="text-[10px] text-white/25">{topic.mastery}% mastery</span></div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-[#f43f5e]/70" style={{ width: `${topic.mastery}%` }} /></div>
                </div>
              </div>
            )) : <p className="py-6 text-center text-xs text-white/25">Track syllabus topics to reveal priorities.</p>}
          </div>
        </div>

        <div className="card-surface p-5">
          <Lightbulb className="h-5 w-5 text-amber-300/70" />
          <p className="mt-3 text-sm font-semibold text-white">Coach observation</p>
          <p className="mt-2 text-xs leading-6 text-white/40">
            {analytics.completedMocks === 0
              ? "You have no completed mock baseline yet. Complete one timed mock so the coach can separate knowledge gaps from execution issues."
              : analytics.scoreTrend < 0
                ? `Your recent average is ${Math.abs(analytics.scoreTrend)} points below the prior set. Review the error pattern before increasing volume.`
                : analytics.syllabusProgress < 40
                  ? "Performance data is useful, but syllabus coverage is still the main constraint. Prioritize breadth before adding more full mocks."
                  : `Your strongest signal is ${analytics.accuracy}% accuracy. The next gain should come from your highest-priority topic, not random extra questions.`}
          </p>
          <button className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#fda4af]" onClick={onOpenCoach}>Think this through <ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </div>
  );
}

function MetricPicker({ label, value, onChange, low, high }: { label: string; value: number; onChange: (value: number) => void; low: string; high: string }) {
  return (
    <div>
      <div className="mb-2 flex justify-between text-[10px] text-white/30"><span>{label}</span><span>{value}/5</span></div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((number) => <button key={number} onClick={() => onChange(number)} className={cn("h-2 flex-1 rounded-full transition-all", number <= value ? "bg-[#f43f5e]" : "bg-white/[0.07]")} title={number === 1 ? low : number === 5 ? high : String(number)} />)}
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
            <p className="text-sm font-semibold text-white">Syllabus command center</p>
            <p className="mt-1 text-xs text-white/35">Track coverage and confidence separately—finishing a chapter is not the same as mastering it.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right"><p className="text-2xl font-black text-white">{syllabusProgress}%</p><p className="text-[9px] uppercase tracking-widest text-white/25">overall coverage</p></div>
            <div className="h-12 w-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="w-full rounded-full bg-[#f43f5e]" style={{ height: `${syllabusProgress}%`, marginTop: `${100 - syllabusProgress}%` }} /></div>
          </div>
        </div>
        <div className="relative mt-5 max-w-sm"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/25" /><input className="input-field pl-9 text-xs" placeholder="Find a topic…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {filtered.map((topic) => (
          <div key={topic.id} className="card-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-white/80">{topic.name}</p><p className="mt-1 text-[10px] text-white/25">{topic.minutesStudied} min logged · {topic.attempts} tested attempt{topic.attempts === 1 ? "" : "s"}</p></div>
              {updatingTopic === topic.id ? <Loader2 className="h-4 w-4 animate-spin text-white/25" /> : topic.testedScore !== null && <span className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-white/45">Tested {topic.testedScore}%</span>}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex justify-between text-[10px] text-white/35"><span>Coverage</span><span>{topic.progress}%</span></div>
              <input type="range" min={0} max={100} step={5} value={topic.progress} onChange={(event) => updateTopicLocally(topic.id, Number(event.target.value))} onPointerUp={() => updateTopic(topic.id, { progress: topic.progress })} onKeyUp={() => updateTopic(topic.id, { progress: topic.progress })} className="w-full accent-[#f43f5e]" />
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <div><p className="mb-2 text-[10px] text-white/35">Confidence</p><div className="flex gap-1">{[1, 2, 3, 4, 5].map((level) => <button key={level} onClick={() => updateTopic(topic.id, { confidence: level })} className={cn("flex h-6 w-6 items-center justify-center rounded-md border text-[10px] transition-all", level <= topic.confidence ? "border-[#fb7185]/35 bg-[#f43f5e]/15 text-[#fecdd3]" : "border-white/[0.07] text-white/20 hover:border-white/20")}>{level}</button>)}</div></div>
              <button onClick={() => updateTopic(topic.id, { minutesDelta: 25 })} className="mt-5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-medium text-white/35 transition-all hover:border-white/20 hover:text-white">+ log 25m</button>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/[0.05] pt-3"><span className="text-[10px] text-white/25">Coach mastery estimate</span><span className={cn("text-xs font-bold", topic.mastery >= 70 ? "text-emerald-300" : topic.mastery >= 40 ? "text-amber-300" : "text-rose-300")}>{topic.mastery}%</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CoachConversation({ snapshot, setSnapshot }: { snapshot: CoachSnapshot; setSnapshot: React.Dispatch<React.SetStateAction<CoachSnapshot | null>> }) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messages = useMemo(() => snapshot.messages ?? [], [snapshot.messages]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, sending]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    const optimistic: CoachMessageData = { id: `temp-${Date.now()}`, role: "user", content, createdAt: new Date().toISOString() };
    setSnapshot((current) => current ? { ...current, messages: [...current.messages, optimistic] } : current);
    setInput("");
    setSending(true);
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
    } finally { abortRef.current = null; setSending(false); }
  }

  async function clearChat() {
    setClearing(true);
    try {
      const response = await fetch("/api/coach/chat", { method: "DELETE" });
      if (response.ok) setSnapshot((current) => current ? { ...current, messages: [] } : current);
    } finally { setClearing(false); }
  }

  const prompts = [
    "Help me diagnose my weakest topic",
    "Why is my score not improving?",
    "Adjust today’s plan to my energy",
    "Ask me a retrieval question",
  ];

  return (
    <div className="grid min-h-[650px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090b13] lg:grid-cols-[280px_1fr]">
      <aside className="border-b border-white/[0.07] bg-[#0c0e18] p-5 lg:border-b-0 lg:border-r">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#fb7185]/25 bg-[#f43f5e]/12"><BrainCircuit className="h-5 w-5 text-[#fda4af]" /></div>
        <p className="mt-4 text-sm font-bold text-white">How this coach works</p>
        <p className="mt-2 text-xs leading-6 text-white/35">It uses questions to expose the real bottleneck before changing your plan. It sees your scores, syllabus, pace, check-ins, and target—but does not invent data.</p>
        <div className="mt-5 space-y-2">
          {[{ label: "Priority", value: snapshot.analytics?.priorityTopics[0]?.name ?? "Build baseline" }, { label: "Readiness", value: `${snapshot.analytics?.readiness ?? 0}%` }, { label: "Daily budget", value: `${snapshot.profile?.dailyStudyMinutes ?? 0} min` }, { label: "Current energy", value: snapshot.latestCheckIn ? `${snapshot.latestCheckIn.energy}/5` : "Not checked in" }].map((item) => <div key={item.label} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><p className="text-[9px] uppercase tracking-widest text-white/20">{item.label}</p><p className="mt-1 truncate text-xs font-medium text-white/60">{item.value}</p></div>)}
        </div>
        <button onClick={clearChat} disabled={clearing || !messages.length} className="mt-5 flex items-center gap-2 text-[10px] text-white/25 transition-colors hover:text-white disabled:opacity-30">{clearing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Reset conversation</button>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="border-b border-white/[0.06] px-5 py-4"><p className="text-sm font-semibold text-white">Coach conversation</p><p className="mt-0.5 text-[10px] text-white/25">One useful question at a time · grounded in your progress</p></div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!messages.length && (
            <div className="mx-auto max-w-lg py-12 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-[#fda4af]/50" />
              <p className="mt-4 text-sm font-semibold text-white">Let’s find the actual constraint</p>
              <p className="mt-2 text-xs leading-6 text-white/35">Choose a starting point. The coach will ask before prescribing, then turn the answer into one concrete next step.</p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">{prompts.map((prompt) => <button key={prompt} onClick={() => send(prompt)} className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-3 text-left text-xs text-white/45 transition-all hover:border-[#fb7185]/30 hover:bg-[#f43f5e]/8 hover:text-white">{prompt}</button>)}</div>
            </div>
          )}
          {messages.map((message) => <div key={message.id} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}><div className={cn("max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-6", message.role === "user" ? "rounded-tr-sm bg-[#f43f5e] text-white" : "rounded-tl-sm border border-white/[0.07] bg-white/[0.035] text-white/65")}>{message.content}</div></div>)}
          {sending && <div className="flex justify-start"><div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-white/[0.07] bg-white/[0.035] px-4 py-3">{[0, 1, 2].map((item) => <span key={item} className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/25" style={{ animationDelay: `${item * 120}ms` }} />)}</div></div>}
          <div ref={endRef} />
        </div>
        <div className="border-t border-white/[0.06] p-4">
          <div className="flex items-end gap-2"><textarea className="input-field min-h-[44px] flex-1 resize-none text-sm" rows={1} maxLength={2000} placeholder="Describe what feels stuck, or ask for a plan…" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} disabled={sending} />{sending ? <button onClick={() => abortRef.current?.abort()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-400/25 bg-red-400/10 text-red-300"><X className="h-4 w-4" /></button> : <button onClick={() => send()} disabled={!input.trim()} className="btn-primary h-11 w-11 shrink-0 justify-center p-0 disabled:opacity-30"><Send className="h-4 w-4" /></button>}</div>
        </div>
      </div>
    </div>
  );
}

function CoachLoading() {
  return <div className="space-y-4"><div className="card-surface h-32 animate-pulse" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="card-surface h-28 animate-pulse" />)}</div><div className="grid gap-4 lg:grid-cols-2"><div className="card-surface h-96 animate-pulse" /><div className="card-surface h-96 animate-pulse" /></div></div>;
}
