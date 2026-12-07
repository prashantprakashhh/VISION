"use client";

import { useState } from "react";
import { BrainCircuit, CalendarDays, Clock3, Target, Loader2, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { ExamPicker } from "@/components/curriculum/ExamPicker";
import type { CoachProfileData, CoachSnapshot } from "@/lib/coach-types";

type Option = { value: string; label: string };
const LEVELS: Option[] = [
  { value: "FOUNDATION", label: "Foundation" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];
const MINUTES: Option[] = [30, 60, 90, 120, 180, 240, 300].map((minutes) => ({ value: String(minutes), label: minutes < 120 ? `${minutes}m` : `${minutes / 60}h` }));
const DAYS: Option[] = [3, 4, 5, 6, 7].map((days) => ({ value: String(days), label: String(days) }));
const WINDOWS: Option[] = [
  { value: "MORNING", label: "Morning" },
  { value: "AFTERNOON", label: "Afternoon" },
  { value: "EVENING", label: "Evening" },
  { value: "FLEXIBLE", label: "Flexible" },
];

function Choice({ label, value, onChange, options, className }: { label: ReactNode; value: string; onChange: (value: string) => void; options: Option[]; className?: string }) {
  return (
    <div className={className}>
      <span className="eyebrow mb-2.5 flex items-center gap-2">{label}</span>
      <div className="segmented flex w-full overflow-x-auto scrollbar-hide">
        {options.map((option) => (
          <button key={option.value} type="button" className="flex-1 whitespace-nowrap px-2" data-active={value === option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  snapshot: CoachSnapshot;
  initial?: CoachProfileData | null;
  onSaved: (snapshot: CoachSnapshot) => void;
  onCancel?: () => void;
}

export function CoachSetup({ snapshot, initial, onSaved, onCancel }: Props) {
  const [targetExam, setTargetExam] = useState(initial?.targetExam ?? snapshot.detectedExam ?? "");
  const [targetDate, setTargetDate] = useState(initial?.targetDate?.slice(0, 10) ?? "");
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(initial?.dailyStudyMinutes ?? 120);
  const [weeklyStudyDays, setWeeklyStudyDays] = useState(initial?.weeklyStudyDays ?? 6);
  const [preferredStudyTime, setPreferredStudyTime] = useState(initial?.preferredStudyTime ?? "EVENING");
  const [primaryGoal, setPrimaryGoal] = useState(initial?.primaryGoal ?? "Build consistent mastery and perform confidently under exam conditions.");
  const [currentLevel, setCurrentLevel] = useState(initial?.currentLevel ?? "FOUNDATION");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!targetExam) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/coach", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetExam, targetDate: targetDate || null, dailyStudyMinutes, weeklyStudyDays, preferredStudyTime, primaryGoal, currentLevel }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save coach profile");
      onSaved(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save coach profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-center">
        <div className="dashboard-hero-icon mx-auto mb-4 h-12 w-12">
          <BrainCircuit className="h-5 w-5" />
        </div>
        <p className="section-title text-center">Your personal learning system</p>
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Set up your Socratic Coach</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-neutral-400">
          The coach combines your target, syllabus progress, mock performance, pace and daily check-ins into one adaptive study plan.
        </p>
      </div>

      <div className="card-surface space-y-7 p-6 sm:p-8">
        <div>
          <span className="eyebrow mb-3 flex items-center gap-2"><Target className="h-3.5 w-3.5" /> Target exam</span>
          <ExamPicker value={targetExam || null} onChange={setTargetExam} hideCustom />
        </div>

        <div className="grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
          <label className="space-y-2.5">
            <span className="eyebrow flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" /> Exam date · optional</span>
            <input className="input-field text-sm" type="date" min={new Date().toISOString().slice(0, 10)} value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
          </label>
          <Choice label="Current level" value={currentLevel} onChange={setCurrentLevel} options={LEVELS} />
          <Choice label={<><Clock3 className="h-3.5 w-3.5" /> Daily study time</>} value={String(dailyStudyMinutes)} onChange={(value) => setDailyStudyMinutes(Number(value))} options={MINUTES} />
          <Choice label="Study days per week" value={String(weeklyStudyDays)} onChange={(value) => setWeeklyStudyDays(Number(value))} options={DAYS} />
          <Choice label="Best study window" value={preferredStudyTime} onChange={setPreferredStudyTime} options={WINDOWS} className="sm:col-span-2" />
        </div>

        <label className="block space-y-2.5">
          <span className="eyebrow block">What outcome matters most?</span>
          <textarea className="input-field min-h-24 resize-none text-sm leading-6" maxLength={500} value={primaryGoal} onChange={(event) => setPrimaryGoal(event.target.value)} placeholder="Example: Reach 75% in timed mocks while completing the syllabus without burnout." />
        </label>

        {error && <p role="alert" className="rounded-xl border border-brand/40 bg-brand/5 px-4 py-3 text-xs text-neutral-200">{error}</p>}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-6 sm:flex-row sm:justify-end">
          {onCancel && <button className="btn-ghost px-5" onClick={onCancel}>Cancel</button>}
          <button className="btn-primary px-5" onClick={save} disabled={saving || !targetExam}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>{initial ? "Save changes" : "Build my coach"}</span><ArrowRight className="h-4 w-4" /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
