"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Loader2, Sparkles, Target } from "lucide-react";
import { toast } from "sonner";
import { FormStep, GenerationProgress } from "@/components/curriculum/BuilderParts";
import { ExamPicker } from "@/components/curriculum/ExamPicker";
import { PaperSettings } from "@/components/curriculum/PaperSettings";
import { TopicPicker } from "@/components/curriculum/TopicPicker";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import type { DifficultyMix } from "@/lib/generation-profile";
import { splitTopicLabel } from "@/lib/semantic-ids";
import { cn } from "@/lib/utils";

export interface WeakConcept {
  examId: string;
  label: string;
  mastery: number;
  due: boolean;
}

export interface PracticeHistoryItem {
  assignmentId: string;
  title: string;
  examName: string;
  questions: number;
  status: string;
  score: number | null;
  createdAt: string;
}

const MAX_PRACTICE_TOPICS = 12;
const STAGES = ["Mapping topics to your curriculum graph", "Researching the board's question style", "Writing your paper", "Checking answers and explanations"];

export function PracticeBuilder({ defaultExam, initialTopics = [], weak, history }: { defaultExam: string | null; initialTopics?: string[]; weak: WeakConcept[]; history: PracticeHistoryItem[] }) {
  const router = useRouter();
  const [examId, setExamId] = useState<string | null>(defaultExam);
  const [topics, setTopics] = useState<string[]>(initialTopics);
  const [difficulty, setDifficulty] = useState<DifficultyMix>("MIXED");
  const [questionCount, setQuestionCount] = useState(15);
  const [loading, setLoading] = useState(false);

  const exam = examId ? EXAM_CATALOG[examId] : null;
  const suggestions = weak.filter((concept) => concept.examId === examId).slice(0, 8);

  function chooseExam(next: string) {
    if (next === examId) return;
    setExamId(next);
    setTopics([]);
    setDifficulty("MIXED");
  }

  function addSuggestion(label: string) {
    setTopics((current) => (current.includes(label) || current.length >= MAX_PRACTICE_TOPICS ? current : [...current, label]));
  }

  async function generate() {
    if (!exam || !topics.length) return;
    setLoading(true);
    try {
      const response = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examType: exam.id, topics, questionCount, difficulty }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast.success(`Your ${data.questionCount}-question paper is ready`);
      router.push(`/student/mock/${data.assignmentId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not build the paper");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <header className="animate-fade-up">
        <p className="eyebrow eyebrow-red">Self practice</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Build a paper for exactly what you need</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Choose your board and class, pick chapters, and get a timed paper in your board&apos;s style. Results feed your mastery map and coach plan.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <FormStep index={1} title="Board & class">
            <ExamPicker value={examId} onChange={chooseExam} hideCustom />
          </FormStep>

          {exam && (
            <FormStep index={2} title="Chapters" hint={`Up to ${MAX_PRACTICE_TOPICS} per paper. Fewer topics give deeper coverage.`}>
              {suggestions.length > 0 && (
                <div className="mb-5 rounded-xl border border-brand/25 bg-brand/[0.05] p-3.5">
                  <p className="mb-2.5 flex items-center gap-2 text-[12px] font-medium text-neutral-300">
                    <Target className="h-3.5 w-3.5 text-brand-ink" /> Suggested from your mastery
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((concept) => (
                      <button key={concept.label} type="button" className="chip" data-active={topics.includes(concept.label)} onClick={() => addSuggestion(concept.label)}>
                        {splitTopicLabel(concept.label).topic}
                        <span className="font-mono text-[10px] tabular-nums text-neutral-500">{concept.due ? "review" : `${Math.round(concept.mastery * 100)}%`}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <TopicPicker key={exam.id} examId={exam.id} value={topics} onChange={setTopics} max={MAX_PRACTICE_TOPICS} />
            </FormStep>
          )}

          {exam && (
            <FormStep index={3} title="Paper">
              <PaperSettings examId={exam.id} difficulty={difficulty} onDifficultyChange={setDifficulty} questionCount={questionCount} onQuestionCountChange={setQuestionCount} counts={[10, 15, 20, 25]} />
            </FormStep>
          )}
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6">
          <div className="card-surface p-5">
            <p className="section-title">Your paper</p>
            <p className="text-[15px] font-semibold text-white">{exam?.name ?? "Choose an exam"}</p>
            <p className="mt-1 text-[12.5px] text-neutral-500">
              {topics.length ? `${topics.length} chapter${topics.length === 1 ? "" : "s"} · ${questionCount} questions` : "No chapters selected"}
            </p>
            <button type="button" onClick={generate} disabled={!exam || !topics.length || loading} className="btn-primary mt-5 w-full justify-center py-2.5 disabled:cursor-not-allowed disabled:opacity-40">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? "Building…" : "Start practice"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
            <p className="mt-3 text-[11.5px] leading-relaxed text-neutral-500">Timed like the real paper. Four papers per hour.</p>
          </div>

          <GenerationProgress stages={STAGES} active={loading} />

          {history.length > 0 && (
            <div className="card-surface overflow-hidden">
              <p className="section-title px-5 pt-5">Recent practice</p>
              <ul className="divide-y divide-line">
                {history.map((item) => {
                  const done = item.status === "COMPLETED";
                  return (
                    <li key={item.assignmentId}>
                      <Link href={done ? `/student/results/${item.assignmentId}` : `/student/mock/${item.assignmentId}`} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2">
                        <span className={cn("w-10 shrink-0 font-mono text-[13px] tabular-nums", done ? "text-white" : "text-brand-ink")}>{done ? `${item.score ?? 0}%` : "Open"}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] text-neutral-200">{item.title}</span>
                          <span className="block truncate text-[11px] text-neutral-500">
                            {item.examName} · {item.questions} Q · {new Date(item.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                          </span>
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-600 transition-colors group-hover:text-white" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
