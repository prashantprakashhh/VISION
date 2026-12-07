"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { VisionWordmark } from "@/components/brand/VisionMark";
import { ExamPicker } from "@/components/curriculum/ExamPicker";
import { cn } from "@/lib/utils";

type Role = "STUDENT" | "TEACHER";

const ROLES: Array<{ id: Role; label: string; description: string; points: string[]; icon: typeof GraduationCap; redirect: string }> = [
  {
    id: "STUDENT",
    label: "Student",
    description: "Practise with syllabus-mapped mocks and close gaps with a personal coach.",
    points: ["Timed mocks and instant results", "Knowledge graph of your mastery", "Socratic coach and AI tutors"],
    icon: GraduationCap,
    redirect: "/student/dashboard",
  },
  {
    id: "TEACHER",
    label: "Teacher",
    description: "Build exam-grade papers from your syllabus and track every student’s progress.",
    points: ["Generate papers from documents or the web", "Assign mocks to classes", "Concept-level class analytics"],
    icon: BookOpen,
    redirect: "/teacher/dashboard",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [exam, setExam] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selected = ROLES.find((item) => item.id === role) ?? null;
  const totalSteps = role === "TEACHER" ? 1 : 2;

  async function saveTargetExam(examId: string) {
    try {
      const existing = await fetch("/api/coach", { cache: "no-store" });
      const data = existing.ok ? await existing.json() : null;
      // Never overwrite a coach profile the student has already configured.
      if (!data || data.profile) return;
      await fetch("/api/coach", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetExam: examId }),
      });
    } catch {
      /* The exam can still be set later from the coach. */
    }
  }

  async function finish(withExam: boolean) {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch("/api/auth/set-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: selected.id }),
      });
      if (!res.ok) throw new Error("Failed to set role");
      if (selected.id === "STUDENT" && withExam && exam) await saveTargetExam(exam);
      router.replace(selected.redirect);
      router.refresh();
    } catch (err) {
      console.error("Role selection failed:", err);
      setSaving(false);
      toast.error("We couldn’t save your role. Please try again.");
    }
  }

  function next() {
    if (!selected) return;
    if (selected.id === "STUDENT") setStep(2);
    else void finish(false);
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden text-white">
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-60" aria-hidden />

      <header className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <VisionWordmark markClassName="h-7 w-8" />
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500">
          Step <span className="tabular text-neutral-200">{step}</span> of <span className="tabular">{totalSteps}</span>
        </span>
      </header>

      <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 pb-16 pt-6 sm:px-8">
        <div className="mb-8 flex gap-1.5" aria-hidden>
          {Array.from({ length: totalSteps }, (_, index) => (
            <span key={index} className={cn("h-1 flex-1 rounded-full transition-colors duration-500", index < step ? "bg-brand" : "bg-surface-3")} />
          ))}
        </div>

        {step === 1 ? (
          <section key="role" className="animate-fade-up">
            <p className="eyebrow eyebrow-red">Welcome to VISION</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">How will you use VISION?</h1>
            <p className="mt-3 max-w-xl text-[15px] leading-7 text-neutral-400">
              Your role sets up the right workspace. It is tied to your account and can’t be changed later.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Choose your role">
              {ROLES.map(({ id, label, description, points, icon: Icon }) => {
                const active = role === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setRole(id)}
                    disabled={saving}
                    className={cn(
                      "group relative flex flex-col rounded-2xl border p-5 text-left transition-[border-color,background-color,transform] duration-200 ease-out-expo hover:-translate-y-0.5 disabled:opacity-50 sm:p-6",
                      active ? "border-brand bg-brand/5 shadow-[inset_0_0_0_1px_var(--red-line)]" : "border-line-strong bg-surface hover:border-line-hover hover:bg-surface-2",
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <span className="icon-box h-11 w-11 p-0"><Icon className="h-5 w-5" /></span>
                      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border transition-colors", active ? "border-brand bg-brand text-white" : "border-line-hover text-transparent")}>
                        <Check className="h-3 w-3" />
                      </span>
                    </div>
                    <h2 className="mt-5 text-base font-semibold text-white">{label}</h2>
                    <p className="mt-1.5 text-[13px] leading-6 text-neutral-400">{description}</p>
                    <ul className="mt-4 space-y-2 border-t border-line pt-4">
                      {points.map((point) => (
                        <li key={point} className="flex items-center gap-2.5 text-[12.5px] text-neutral-300">
                          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-[1px] transition-colors", active ? "bg-brand" : "bg-neutral-600")} />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex justify-end">
              <button type="button" onClick={next} disabled={!selected || saving} className="btn-primary w-full px-6 sm:w-auto">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Continue <ArrowRight className="h-4 w-4" /></>}
              </button>
            </div>
          </section>
        ) : (
          <section key="exam" className="animate-fade-up">
            <p className="eyebrow eyebrow-red">Your exam</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">What are you preparing for?</h1>
            <p className="mt-3 max-w-xl text-[15px] leading-7 text-neutral-400">
              Choose your board and class, or a competitive exam. Your coach, practice and knowledge graph start from this syllabus. You can change it any time.
            </p>

            <div className="card-surface mt-8 p-5 sm:p-6">
              <ExamPicker value={exam} onChange={setExam} defaultTrack="SCHOOL" hideCustom />
            </div>

            <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={() => setStep(1)} disabled={saving} className="btn-ghost px-4">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button type="button" onClick={() => void finish(false)} disabled={saving} className="btn-ghost px-5 text-neutral-400 hover:text-white">
                  Skip for now
                </button>
                <button type="button" onClick={() => void finish(true)} disabled={!exam || saving} className="btn-primary px-6">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Enter workspace <ArrowRight className="h-4 w-4" /></>}
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
