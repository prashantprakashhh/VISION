"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { FormStep, GenerationProgress } from "@/components/curriculum/BuilderParts";
import { ExamPicker } from "@/components/curriculum/ExamPicker";
import { PaperSettings } from "@/components/curriculum/PaperSettings";
import { TopicPicker } from "@/components/curriculum/TopicPicker";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import type { DifficultyMix } from "@/lib/generation-profile";
import { cn } from "@/lib/utils";

const MAX_FILE_MB = 10;
const STAGES = ["Uploading documents", "Chunking and embedding for retrieval", "Retrieving evidence per concept", "Drafting cited questions", "Validating against sources"];

type DocumentStatus = { id: string; fileName: string; status: string; errorMessage?: string | null };

export default function CreateDocsMockPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [examId, setExamId] = useState<string | null>(null);
  const [topics, setTopics] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<DifficultyMix>("MIXED");
  const [questionCount, setQuestionCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  function addFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list);
    const pdfs = incoming.filter((file) => file.type === "application/pdf" && file.size <= MAX_FILE_MB * 1024 * 1024);
    if (pdfs.length < incoming.length) toast.warning(`Only PDFs up to ${MAX_FILE_MB} MB are supported`);
    setFiles((current) => [...current, ...pdfs.filter((file) => !current.some((existing) => existing.name === file.name && existing.size === file.size))]);
  }

  async function waitForDocuments(documentIds: string[]) {
    const deadline = Date.now() + 5 * 60 * 1000;
    let pending = [...documentIds];
    while (pending.length && Date.now() < deadline) {
      const documents = await Promise.all(
        pending.map(async (id) => {
          const response = await fetch(`/api/documents/${id}`, { cache: "no-store" });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Could not check document status");
          return data.document as DocumentStatus;
        }),
      );
      const failed = documents.find((document) => document.status === "FAILED");
      if (failed) throw new Error(`${failed.fileName}: ${failed.errorMessage || "indexing failed"}`);
      pending = documents.filter((document) => document.status !== "READY").map((document) => document.id);
      setStatus(pending.length ? `Indexing ${pending.length} document${pending.length === 1 ? "" : "s"}…` : "Indexed");
      if (pending.length) await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    if (pending.length) throw new Error("Document indexing timed out. Try again in a moment.");
  }

  async function generate() {
    if (!files.length || !title.trim()) return;
    setBusy(true);
    try {
      setStatus("Creating mock");
      const mockResponse = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), examType: examId ?? "CUSTOM", topics, sourceMode: "DOCUMENT", durationMinutes: questionCount * 2 }),
      });
      const mockData = await mockResponse.json();
      if (!mockResponse.ok) throw new Error(mockData.error || "Could not create the mock");
      const mockId: string = mockData.mock.id;

      const documentIds: string[] = [];
      for (const [index, file] of files.entries()) {
        setStatus(`Uploading ${index + 1} of ${files.length}`);
        const form = new FormData();
        form.append("file", file);
        form.append("mockId", mockId);
        const uploadResponse = await fetch("/api/upload", { method: "POST", body: form });
        const uploadData = await uploadResponse.json();
        if (!uploadResponse.ok) throw new Error(uploadData.error || `Failed to upload ${file.name}`);
        documentIds.push(uploadData.document.id);
      }

      await waitForDocuments(documentIds);

      setStatus("Generating cited questions");
      const response = await fetch("/api/generate/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mockId, questionCount, difficulty }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.traceId ? `${data.error} (trace ${data.traceId})` : data.error);

      toast.success(`Generated ${data.questionCount} cited questions`);
      router.push(`/teacher/mocks/${mockId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed");
      setBusy(false);
      setStatus("");
    }
  }

  const totalMb = files.reduce((sum, file) => sum + file.size, 0) / 1024 / 1024;

  return (
    <div className="max-w-6xl space-y-8">
      <header className="animate-fade-up">
        <p className="eyebrow eyebrow-red">Create · Your documents</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Generate cited questions from PDFs</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Notes, chapters or past papers are chunked, embedded and retrieved per concept. Every question carries a citation back to the page it came from.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <FormStep index={1} title="Documents" hint={`PDF only, up to ${MAX_FILE_MB} MB each.`}>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                addFiles(event.dataTransfer.files);
              }}
              className={cn(
                "grid-bg flex w-full flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors duration-200",
                dragging ? "border-brand bg-brand/[0.06]" : "border-line-hover hover:border-neutral-500",
              )}
            >
              <span className="icon-box mb-3 h-10 w-10">
                <Upload className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium text-white">Drop PDFs or click to browse</span>
              <span className="mt-1 text-[12px] text-neutral-500">Multiple files are merged into one evidence index</span>
            </button>
            <input ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(event) => addFiles(event.target.files)} />

            {files.length > 0 && (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
                {files.map((file, index) => (
                  <li key={`${file.name}:${file.size}`} className="flex animate-fade-in items-center gap-3 bg-surface px-3.5 py-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-brand-ink" />
                    <span className="flex-1 truncate text-[13px] text-neutral-200">{file.name}</span>
                    <span className="font-mono text-[11px] tabular-nums text-neutral-500">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                    <button type="button" disabled={busy} onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} className="rounded p-1 text-neutral-500 transition-colors hover:text-white" aria-label={`Remove ${file.name}`}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </FormStep>

          <FormStep
            index={2}
            title="Calibrate to an exam"
            hint="Optional. Sets audience, difficulty bands and paper style; questions stay grounded in your documents."
            action={
              examId && (
                <button type="button" onClick={() => { setExamId(null); setTopics([]); }} className="text-[12px] text-neutral-500 transition-colors hover:text-white">
                  Clear
                </button>
              )
            }
          >
            <ExamPicker value={examId} onChange={(next) => { if (next !== examId) { setExamId(next); setTopics([]); setDifficulty("MIXED"); } }} hideCustom />
            {examId && (
              <div className="mt-6 border-t border-line pt-5">
                <p className="eyebrow mb-3">Focus topics · optional</p>
                <TopicPicker key={examId} examId={examId} value={topics} onChange={setTopics} />
              </div>
            )}
          </FormStep>

          <FormStep index={3} title="Paper">
            <PaperSettings examId={examId ?? "CUSTOM"} difficulty={difficulty} onDifficultyChange={setDifficulty} questionCount={questionCount} onQuestionCountChange={setQuestionCount} counts={[5, 10, 15, 20]} />
            <label className="mt-5 block">
              <span className="eyebrow mb-2.5 block">Title</span>
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={140} placeholder="e.g. Chapter 5 — Carbon and its compounds" className="input-field" />
            </label>
          </FormStep>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6">
          <div className="card-surface p-5">
            <p className="section-title">Summary</p>
            <dl className="space-y-2.5 text-[13px]">
              {[
                ["Documents", files.length ? `${files.length} · ${totalMb.toFixed(1)} MB` : "—"],
                ["Calibration", examId ? EXAM_CATALOG[examId]?.name ?? examId : "Generic"],
                ["Questions", String(questionCount)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-neutral-500">{label}</dt>
                  <dd className="truncate text-right font-medium text-neutral-200">{value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={generate} disabled={busy || !files.length || !title.trim()} className="btn-primary mt-5 w-full justify-center py-2.5 disabled:cursor-not-allowed disabled:opacity-40">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? status || "Working…" : "Generate cited questions"}
            </button>
            {!title.trim() && files.length > 0 && <p className="mt-3 text-[11.5px] text-neutral-500">Add a title to continue.</p>}
          </div>
          <GenerationProgress stages={STAGES} active={busy} intervalMs={8000} />
        </aside>
      </div>
    </div>
  );
}
