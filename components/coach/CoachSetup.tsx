"use client";

import { useState } from "react";
import { BrainCircuit, CalendarDays, Clock3, Target, Loader2, ArrowRight } from "lucide-react";
import type { CoachProfileData, CoachSnapshot } from "@/lib/coach-types";

interface Props {
  snapshot: CoachSnapshot;
  initial?: CoachProfileData | null;
  onSaved: (snapshot: CoachSnapshot) => void;
  onCancel?: () => void;
}

export function CoachSetup({ snapshot, initial, onSaved, onCancel }: Props) {
  const [targetExam, setTargetExam] = useState(initial?.targetExam ?? snapshot.detectedExam ?? snapshot.examOptions[0]?.id ?? "");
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
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#fb7185]/25 bg-[#f43f5e]/12">
          <BrainCircuit className="h-7 w-7 text-[#fda4af]" />
        </div>
        <p className="section-title">Your personal learning system</p>
        <h1 className="text-3xl font-black text-white">Set up your Socratic Coach</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-white/45">
          The coach will combine your target, syllabus progress, mock performance, pace, and daily check-ins into one adaptive study plan.
        </p>
      </div>

      <div className="card-surface space-y-6 p-6 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-white/55"><Target className="h-3.5 w-3.5" /> Target exam</span>
            <select className="input-field text-sm" value={targetExam} onChange={(event) => setTargetExam(event.target.value)}>
              {snapshot.examOptions.map((exam) => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
            </select>
          </label>
          <label className="space-y-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-white/55"><CalendarDays className="h-3.5 w-3.5" /> Exam date (optional)</span>
            <input className="input-field text-sm" type="date" min={new Date().toISOString().slice(0, 10)} value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
          </label>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-white/55"><Clock3 className="h-3.5 w-3.5" /> Daily study time</span>
            <select className="input-field text-sm" value={dailyStudyMinutes} onChange={(event) => setDailyStudyMinutes(Number(event.target.value))}>
              {[60, 90, 120, 180, 240, 300].map((minutes) => <option key={minutes} value={minutes}>{minutes < 120 ? `${minutes} minutes` : `${minutes / 60} hours`}</option>)}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold text-white/55">Study days per week</span>
            <select className="input-field text-sm" value={weeklyStudyDays} onChange={(event) => setWeeklyStudyDays(Number(event.target.value))}>
              {[3, 4, 5, 6, 7].map((days) => <option key={days} value={days}>{days} days</option>)}
            </select>
          </label>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-xs font-semibold text-white/55">Current level</span>
            <select className="input-field text-sm" value={currentLevel} onChange={(event) => setCurrentLevel(event.target.value)}>
              <option value="FOUNDATION">Foundation — building concepts</option>
              <option value="INTERMEDIATE">Intermediate — applying concepts</option>
              <option value="ADVANCED">Advanced — exam refinement</option>
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold text-white/55">Best study window</span>
            <select className="input-field text-sm" value={preferredStudyTime} onChange={(event) => setPreferredStudyTime(event.target.value)}>
              <option value="MORNING">Morning</option>
              <option value="AFTERNOON">Afternoon</option>
              <option value="EVENING">Evening</option>
              <option value="FLEXIBLE">Flexible</option>
            </select>
          </label>
        </div>

        <label className="block space-y-2">
          <span className="text-xs font-semibold text-white/55">What outcome matters most?</span>
          <textarea className="input-field min-h-24 resize-none text-sm leading-6" maxLength={500} value={primaryGoal} onChange={(event) => setPrimaryGoal(event.target.value)} placeholder="Example: Reach 75% in timed mocks while completing the syllabus without burnout." />
        </label>

        {error && <p className="rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-xs text-red-200/80">{error}</p>}

        <div className="flex justify-end gap-2">
          {onCancel && <button className="btn-ghost px-5 py-2.5 text-sm" onClick={onCancel}>Cancel</button>}
          <button className="btn-primary px-5 py-2.5 text-sm" onClick={save} disabled={saving || !targetExam}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>{initial ? "Save changes" : "Build my coach"}</span><ArrowRight className="h-4 w-4" /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
