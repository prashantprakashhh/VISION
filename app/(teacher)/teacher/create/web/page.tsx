"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EXAMS_BY_COUNTRY, ExamInfo } from "@/lib/exam-catalog";
import { EXAM_SUBJECTS } from "@/lib/exam-subjects";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Globe, Clock, Hash, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CreateWebMockPage() {
  const router = useRouter();
  const [selectedExam, setSelectedExam] = useState<ExamInfo | null>(null);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [questionCount, setQuestionCount] = useState(10);
  const [mockTitle, setMockTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [customSubject, setCustomSubject] = useState(false);
  const [customSubjectInput, setCustomSubjectInput] = useState("");

  const subjects = selectedExam ? (EXAM_SUBJECTS[selectedExam.id] ?? []) : [];

  function selectExam(exam: ExamInfo) {
    setSelectedExam(exam);
    setSelectedSubjects([]);
    setMockTitle("");
    setCustomSubject(false);
    setCustomSubjectInput("");
  }

  function toggleSubject(s: string) {
    setSelectedSubjects(prev =>
      prev.includes(s)
        ? prev.filter(x => x !== s)  // Remove if already selected
        : [...prev, s]                // Add if not selected
    );
    setCustomSubject(false);
  }

  function addCustomSubject() {
    const custom = customSubjectInput.trim();
    if (custom && !selectedSubjects.includes(custom)) {
      setSelectedSubjects(prev => [...prev, custom]);
      setCustomSubjectInput("");
      setCustomSubject(false);
    }
  }

  async function handleGenerate() {
    if (!selectedExam || selectedSubjects.length === 0) {
      toast.error("Please select an exam and at least one subject/topic");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/generate/web", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examType: selectedExam.id,
          subjects: selectedSubjects,  // Send array of subjects
          questionCount,
          mockTitle: mockTitle.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.debugId ? `${data.error} (debug: ${data.debugId})` : data.error);
      toast.success(`Generated ${data.questionCount} questions across ${selectedSubjects.length} topic${selectedSubjects.length > 1 ? 's' : ''}!`);
      router.push(`/teacher/mocks/${data.mock.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">Create via Web Search</h1>
        <p className="text-sm text-white/40">
          Searches 10 years of official papers and generates predictor questions in the exam&apos;s exact style.
        </p>
      </div>

      {/* Step 1 — Exam */}
      <div>
        <p className="text-xs font-semibold text-white/30 uppercase tracking-widest mb-3">1 · Select exam</p>
        <div className="space-y-4">
          {Object.entries(EXAMS_BY_COUNTRY).map(([country, exams]) => (
            <div key={country}>
              <p className="text-[11px] text-white/25 font-medium mb-2 uppercase tracking-wider">{country}</p>
              <div className="flex flex-wrap gap-2">
                {exams.map((exam) => (
                  <button
                    key={exam.id}
                    onClick={() => selectExam(exam)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full border text-sm font-medium transition-all",
                      selectedExam?.id === exam.id
                        ? "border-[#f43f5e] bg-[#f43f5e]/15 text-white"
                        : "border-white/10 bg-white/[0.02] text-white/50 hover:border-white/30 hover:text-white"
                    )}
                  >
                    {exam.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Exam details chip */}
        {selectedExam && (
          <div className="card-surface mt-4 flex flex-wrap items-center gap-4 px-4 py-3 text-xs text-white/50">
            <span className="font-semibold text-white/80">{selectedExam.name}</span>
            <Badge variant="outline" className="text-[11px] border-white/10 text-white/40">{selectedExam.type}</Badge>
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{selectedExam.defaultDurationMinutes} min</span>
            <span className="flex items-center gap-1"><Hash className="w-3 h-3" />{selectedExam.defaultQuestions} Qs</span>
            <span>{selectedExam.markingScheme}</span>
          </div>
        )}
      </div>

      {/* Step 2 — Subject (Multi-select) */}
      {selectedExam && (
        <div>
          <p className="text-xs font-semibold text-white/30 uppercase tracking-widest mb-3">
            2 · Select topics <span className="text-white/20 font-normal">(select multiple)</span>
          </p>

          {/* Selected topics display */}
          {selectedSubjects.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 p-3 rounded-xl border border-white/10 bg-white/[0.03]">
              <span className="text-xs text-white/40 font-medium">Selected ({selectedSubjects.length}):</span>
              {selectedSubjects.map((s) => (
                <Badge key={s} className="bg-white/[0.08] text-white/70 border-white/10 flex items-center gap-1.5">
                  {s}
                  <button
                    onClick={() => toggleSubject(s)}
                    className="hover:text-white transition-colors"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 mb-3">
            {subjects.map((s) => (
              <button
                key={s}
                onClick={() => toggleSubject(s)}
                className={cn(
                  "px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                  selectedSubjects.includes(s)
                    ? "border-[#f43f5e] bg-[#f43f5e]/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/45 hover:border-white/20 hover:text-white/75"
                )}
              >
                {selectedSubjects.includes(s) ? "✓ " : ""}{s}
              </button>
            ))}
            {/* Custom topic option */}
            <button
              onClick={() => { setCustomSubject(true); }}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs font-medium transition-all flex items-center gap-1",
                customSubject
                  ? "border-[#f43f5e] bg-[#f43f5e]/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/45 hover:border-white/20 hover:text-white/75"
              )}
            >
              <ChevronDown className="w-3 h-3" /> Add Custom
            </button>
          </div>

          {customSubject && (
            <div className="flex gap-2 items-center">
              <Input
                autoFocus
                placeholder={`e.g. ${selectedExam.sections[0]}`}
                value={customSubjectInput}
                onChange={(e) => setCustomSubjectInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustomSubject()}
                className="input-field max-w-xs"
              />
              <button
                onClick={addCustomSubject}
                className="btn-primary px-4 py-2 text-sm"
              >
                Add
              </button>
            </div>
          )}
        </div>
      )}

      {/* Step 3 — Config */}
      {selectedExam && (
        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-semibold text-white/30 uppercase tracking-widest mb-3">3 · Questions</p>
            <div className="flex gap-2">
              {[5, 10, 20, 30].map((n) => (
                <button
                  key={n}
                  onClick={() => setQuestionCount(n)}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg border text-sm font-semibold transition-all",
                    questionCount === n
                      ? "border-[#f43f5e] bg-[#f43f5e]/15 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/45 hover:border-white/25 hover:text-white/75"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/30 uppercase tracking-widest mb-3">4 · Mock title (optional)</p>
            <Input
              placeholder={`${selectedExam.name} — ${selectedSubjects.length > 0 ? selectedSubjects.join(", ") : "Topics"}`}
              value={mockTitle}
              onChange={(e) => setMockTitle(e.target.value)}
              className="input-field"
            />
          </div>
        </div>
      )}

      {/* Generate button */}
      <button
        onClick={handleGenerate}
        disabled={loading || !selectedExam || selectedSubjects.length === 0}
        className="btn-primary px-6 py-3 disabled:cursor-not-allowed"
      >
        {loading ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Searching & Generating…</>
        ) : (
          <><Globe className="w-4 h-4" /> Generate Mock</>
        )}
      </button>
      {loading && (
        <p className="text-xs text-white/30">
          This takes 30–60 seconds — searching 10 years of official papers and generating predictor questions…
        </p>
      )}
    </div>
  );
}
