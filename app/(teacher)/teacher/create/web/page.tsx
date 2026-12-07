"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormStep, GenerationProgress } from "@/components/curriculum/BuilderParts";
import { ExamPicker } from "@/components/curriculum/ExamPicker";
import { PaperSettings } from "@/components/curriculum/PaperSettings";
import { TopicPicker } from "@/components/curriculum/TopicPicker";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import type { DifficultyMix } from "@/lib/generation-profile";
import { splitTopicLabel } from "@/lib/semantic-ids";

const STAGES = ["Resolving topics against the curriculum graph", "Researching official papers and syllabus", "Drafting questions in the board's style", "Validating, de-duplicating and saving"];

export default function CreateWebMockPage({ searchParams }: { searchParams: Promise<{ exam?: string; topic?: string }> }) {
  const params = use(searchParams);
  const requested = params.exam && EXAM_CATALOG[params.exam] ? params.exam : null;
  const router = useRouter();
  const [examId, setExamId] = useState<string | null>(requested);
  const [topics, setTopics] = useState<string[]>(requested && params.topic ? [params.topic.slice(0, 300)] : []);
  const [difficulty, setDifficulty] = useState<DifficultyMix>("MIXED");
  const [questionCount, setQuestionCount] = useState(20);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  const exam = examId ? EXAM_CATALOG[examId] : null;
  const ready = Boolean(exam && topics.length);
  const placeholder = exam ? `${exam.name} · ${topics.length === 1 ? splitTopicLabel(topics[0]).topic : topics.length ? `${topics.length} topics` : "Topics"}` : "Mock title";

  function chooseExam(next: string) {
    if (next === examId) return;
    setExamId(next);
    setTopics([]);
    setDifficulty("MIXED");
  }

  async function generate() {
    if (!exam || !topics.length) return;
    setLoading(true);
    try {
      const response = await fetch("/api/generate/web", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examType: exam.id, subjects: topics, questionCount, difficulty, mockTitle: title.trim() || undefined }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.traceId ? `${data.error} (trace ${data.traceId})` : data.error);
      toast.success(`Generated ${data.questionCount} questions${data.duplicateRejected ? ` · ${data.duplicateRejected} near-duplicates dropped` : ""}`);
      router.push(`/teacher/mocks/${data.mock.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed");
      setLoading(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-8">
      <header className="animate-fade-up">
        <p className="eyebrow eyebrow-red">Create · Web research</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Generate a syllabus-grounded mock</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Pick a board and class or a competitive exam. Topics resolve to curriculum-graph concepts, so questions respect prerequisites and stay inside the class&apos;s scope.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <FormStep index={1} title="Exam" hint="School boards cover CBSE 1–12, ICSE 1–10 and ISC 11–12.">
            <ExamPicker value={examId} onChange={chooseExam} />
          </FormStep>

          {exam && (
            <FormStep index={2} title="Topics" hint="Select across subjects. Custom topics are mapped to the nearest syllabus concept.">
              <TopicPicker key={exam.id} examId={exam.id} value={topics} onChange={setTopics} />
            </FormStep>
          )}

          {exam && (
            <FormStep index={3} title="Paper">
              <PaperSettings examId={exam.id} difficulty={difficulty} onDifficultyChange={setDifficulty} questionCount={questionCount} onQuestionCountChange={setQuestionCount} />
              <label className="mt-5 block">
                <span className="eyebrow mb-2.5 block">Title</span>
                <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={140} placeholder={placeholder} className="input-field" />
              </label>
            </FormStep>
          )}
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6">
          <div className="card-surface p-5">
            <p className="section-title">Summary</p>
            <dl className="space-y-2.5 text-[13px]">
              {[
                ["Exam", exam?.name ?? "—"],
                ["Topics", topics.length ? String(topics.length) : "—"],
                ["Questions", exam ? String(questionCount) : "—"],
                ["Difficulty", exam ? difficulty.toLowerCase() : "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-neutral-500">{label}</dt>
                  <dd className="truncate text-right font-medium capitalize text-neutral-200">{value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={generate} disabled={!ready || loading} className="btn-primary mt-5 w-full justify-center py-2.5 disabled:cursor-not-allowed disabled:opacity-40">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              {loading ? "Generating…" : "Generate mock"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
            <p className="mt-3 text-[11.5px] leading-relaxed text-neutral-500">Takes 30–60 s. You can review and edit every question before assigning.</p>
          </div>
          <GenerationProgress stages={STAGES} active={loading} />
        </aside>
      </div>
    </div>
  );
}
