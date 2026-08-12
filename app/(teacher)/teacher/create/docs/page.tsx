"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Upload, FileText, X, Sparkles, CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function CreateDocsMockPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [mockTitle, setMockTitle] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [step, setStep] = useState<"upload" | "generating" | "done">("upload");
  const [progress, setProgress] = useState("");

  async function waitForDocuments(documentIds: string[]) {
    const deadline = Date.now() + 5 * 60 * 1000;
    let pending = [...documentIds];
    while (pending.length && Date.now() < deadline) {
      const statuses = await Promise.all(pending.map(async (id) => {
        const response = await fetch(`/api/documents/${id}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check document status");
        return data.document as { id: string; fileName: string; status: string; errorMessage?: string | null };
      }));
      const failed = statuses.find((document) => document.status === "FAILED");
      if (failed) throw new Error(`${failed.fileName}: ${failed.errorMessage || "Indexing failed"}`);
      pending = statuses.filter((document) => document.status !== "READY").map((document) => document.id);
      setProgress(pending.length ? `Indexing knowledge from ${pending.length} PDF${pending.length === 1 ? "" : "s"}…` : "Documents indexed. Preparing retrieval…");
      if (pending.length) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (pending.length) throw new Error("Document indexing timed out. Try again in a moment.");
  }

  function addFiles(newFiles: FileList | null) {
    if (!newFiles) return;
    const pdfs = Array.from(newFiles).filter((f) => f.type === "application/pdf");
    if (pdfs.length < newFiles.length) toast.warning("Only PDF files are supported");
    setFiles((prev) => [...prev, ...pdfs]);
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleGenerate() {
    if (files.length === 0) { toast.error("Please upload at least one PDF"); return; }
    if (!mockTitle.trim()) { toast.error("Please enter a mock title"); return; }

    setStep("generating");
    setProgress("Creating mock record...");

    try {
      const mockRes = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: mockTitle, examType: "CUSTOM", sourceMode: "DOCUMENT", durationMinutes: questionCount * 2 }),
      });
      const { mock } = await mockRes.json();

      setProgress(`Uploading ${files.length} PDF(s)...`);
      const documentIds: string[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("mockId", mock.id);
        const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error || `Failed to upload ${file.name}`);
        documentIds.push(uploadData.document.id);
      }

      setProgress("Indexing documents for semantic retrieval...");
      await waitForDocuments(documentIds);

      setProgress("Retrieving evidence and generating cited questions...");
      const genRes = await fetch("/api/generate/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mockId: mock.id, questionCount }),
      });
      const genData = await genRes.json();
      if (!genRes.ok) throw new Error(genData.debugId ? `${genData.error} (debug: ${genData.debugId})` : genData.error);

      setStep("done");
      toast.success(`Generated ${genData.questionCount} questions!`);
      setTimeout(() => router.push(`/teacher/mocks/${mock.id}`), 1500);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
      setStep("upload");
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Create from Documents</h1>
        <p className="text-white/40 text-sm mt-1">Upload PDFs, index their evidence, and generate cited questions grounded in your material.</p>
      </div>

      <div>
        <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">1. Mock Title</h2>
        <Input
          placeholder="e.g. Chapter 5 — Organic Chemistry"
          value={mockTitle}
          onChange={(e) => setMockTitle(e.target.value)}
          className="input-field"
        />
      </div>

      <div>
        <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">2. Upload PDFs</h2>
        <div
          onClick={() => fileRef.current?.click()}
          onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
          onDragOver={(e) => e.preventDefault()}
          className="border-2 border-dashed border-white/10 hover:border-white/20 rounded-xl p-8 text-center cursor-pointer bg-white/[0.02] hover:bg-white/[0.04] transition-all"
        >
          <Upload className="w-7 h-7 text-white/30 mx-auto mb-2" />
          <p className="text-sm font-medium text-white/70">Click or drag PDFs here</p>
          <p className="text-xs text-white/30 mt-1">Multiple files supported</p>
          <input ref={fileRef} type="file" accept=".pdf" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
        </div>

        {files.length > 0 && (
          <div className="mt-3 space-y-2">
            {files.map((file, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/[0.07] rounded-lg">
                <FileText className="w-4 h-4 text-white/40 shrink-0" />
                <span className="text-sm text-white/70 flex-1 truncate">{file.name}</span>
                <span className="text-xs text-white/30">{(file.size / 1024).toFixed(0)}KB</span>
                <button onClick={() => removeFile(i)} className="text-white/20 hover:text-white/60 transition-colors"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">3. Questions per document</h2>
        <div className="flex gap-2">
          {[5, 10, 15, 20].map((n) => (
            <button
              key={n}
              onClick={() => setQuestionCount(n)}
              className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-all ${questionCount === n ? "bg-white text-black border-white" : "bg-white/[0.03] text-white/50 border-white/10 hover:border-white/20 hover:text-white/70"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {step === "generating" && (
        <div className="card-surface flex items-center gap-3 p-4">
          <Loader2 className="w-4 h-4 text-white/50 animate-spin shrink-0" />
          <p className="text-sm text-white/60">{progress}</p>
        </div>
      )}

      {step === "done" && (
        <div className="card-surface flex items-center gap-3 p-4">
          <CheckCircle className="w-4 h-4 text-white/70 shrink-0" />
          <p className="text-sm text-white/60">Questions generated! Redirecting to preview...</p>
        </div>
      )}

      {step === "upload" && (
        <button
          onClick={handleGenerate}
          disabled={files.length === 0 || !mockTitle.trim()}
          className="btn-primary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Sparkles className="w-4 h-4" /> Generate cited questions
        </button>
      )}
    </div>
  );
}



