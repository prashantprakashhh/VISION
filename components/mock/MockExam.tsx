"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Send, Clock, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { QuestionDiagram } from "@/components/mock/QuestionDiagram";

interface Question {
  id: string;
  questionText: string;
  options: string[];
  questionType?: string | null;
  difficulty?: string | null;
  diagramSvg?: string | null;
  orderIndex: number;
}

interface Props {
  assignmentId: string;
  attemptId: string | null;
  questions: Question[];
  durationMinutes: number;
  mockTitle: string;
  initialAnswers: Record<string, number>;
  startedAt: string | null;
  // initialHints: string[];
  // maxHints: number;
}

export function MockExam({ assignmentId, attemptId: initialAttemptId, questions, durationMinutes, mockTitle, initialAnswers, startedAt }: Props) {
  const router = useRouter();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(initialAnswers);
  // const [hintsUsed, setHintsUsed] = useState<string[]>(initialHints);
  // const [hintTexts, setHintTexts] = useState<Record<string, string>>({});
  const [attemptId, setAttemptId] = useState<string | null>(initialAttemptId);
  const [attemptStartedAt, setAttemptStartedAt] = useState<number | null>(startedAt ? new Date(startedAt).getTime() : null);
  const [timeLeft, setTimeLeft] = useState(() => startedAt ? Math.max(0, Math.ceil((new Date(startedAt).getTime() + durationMinutes * 60_000 - Date.now()) / 1000)) : durationMinutes * 60);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const started = useRef(false);
  const answersRef = useRef(answers);
  const attemptIdRef = useRef(attemptId);
  const submitRef = useRef<(autoSubmit?: boolean) => Promise<void>>(async () => {});
  const submittedRef = useRef(false);

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { attemptIdRef.current = attemptId; }, [attemptId]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      if (!attemptId) {
        fetch("/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignmentId, action: "start" }),
        }).then(async (r) => {
          const data = await r.json();
          if (!r.ok) throw new Error(data.error || "Could not start attempt");
          setAttemptId(data.attempt.id);
          setAttemptStartedAt(new Date(data.attempt.startedAt).getTime());
        }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not start attempt"));
      }
    }
  }, [assignmentId, attemptId]);

  useEffect(() => {
    if (!attemptStartedAt) return;
    const deadline = attemptStartedAt + durationMinutes * 60_000;
    const update = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeft(next);
      if (next === 0 && !submittedRef.current) submitRef.current(true);
    };
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [attemptStartedAt, durationMinutes]);

  const currentQ = questions[currentIdx];
  const answered = Object.keys(answers).length;
  // const hintsRemaining = maxHints - hintsUsed.length;

  function formatTime(s: number) {
    const m = Math.floor(s / 60), sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  function selectAnswer(qId: string, optIdx: number) {
    setAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  }

  useEffect(() => {
    if (!attemptId || submitting) return;
    const timer = window.setTimeout(() => {
      fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, action: "save", answers }),
      }).catch(() => {});
    }, 450);
    return () => window.clearTimeout(timer);
  }, [answers, assignmentId, attemptId, submitting]);

  // async function useHint(qId: string) {
  //   if (hintsRemaining <= 0) { toast.error("No hints remaining!"); return; }
  //   if (!attemptId) { toast.error("Attempt not started yet"); return; }
  //   try {
  //     const res = await fetch(`/api/hints/${attemptId}`, {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({ questionId: qId }),
  //     });
  //     const data = await res.json();
  //     if (!res.ok) { toast.error(data.error); return; }
  //     setHintsUsed((prev) => [...prev, qId]);
  //     setHintTexts((prev) => ({ ...prev, [qId]: data.hint }));
  //     toast.info(`Hint used! ${data.hintsRemaining} remaining`);
  //   } catch {
  //     toast.error("Failed to use hint");
  //   }
  // }

  const handleSubmit = useCallback(async (autoSubmit = false) => {
    const currentAttemptId = attemptIdRef.current;
    if (!currentAttemptId || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, action: "submit", answers: answersRef.current }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      if (autoSubmit) toast.warning("Time's up! Mock auto-submitted.");
      else toast.success("Mock submitted!");
      const points = Number(data.achievement?.transaction?.amount ?? 0);
      if (points > 0) toast.success(`+${points} achievement points`, { description: `New balance: ${data.achievement.balance}` });
      window.dispatchEvent(new CustomEvent("vision:achievement-change"));
      router.push(`/student/results/${assignmentId}`);
    } catch {
      toast.error("Submission failed. Please try again.");
      setSubmitting(false);
      submittedRef.current = false;
    }
  }, [assignmentId, router]);

  useEffect(() => { submitRef.current = handleSubmit; }, [handleSubmit]);

  useEffect(() => {
    if (!showConfirm) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape" && !submitting) setShowConfirm(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [showConfirm, submitting]);

  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (submitting || submittedRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [submitting]);

  return (
    <div className="fixed inset-0 flex flex-col bg-[#080405]" style={{ top: "4rem" }}>
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-slate-950/86 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <p className="text-sm font-medium text-white truncate max-w-[200px]">{mockTitle}</p>
          <span className="text-xs text-white/30 border border-white/10 rounded-full px-2 py-0.5">{answered}/{questions.length} answered</span>
        </div>
        <div className="flex items-center gap-3">
          <div className={cn(
            "flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border",
            timeLeft < 300 ? "border-white/30 text-white bg-white/[0.06]" : timeLeft < 600 ? "border-white/20 text-white/60 bg-white/[0.03]" : "border-white/10 text-white/40 bg-transparent"
          )}>
            <Clock className="w-3.5 h-3.5" /> {formatTime(timeLeft)}
          </div>
          {/* Hints temporarily disabled. */}
          {/* <div className="flex items-center gap-1.5 text-xs text-white/40 border border-white/10 px-3 py-1 rounded-full">
            <Lightbulb className="w-3.5 h-3.5" /> {hintsRemaining}/{maxHints} hints
          </div> */}
          <button onClick={() => setShowConfirm(true)} disabled={submitting} className="btn-primary flex items-center gap-1.5 text-xs py-1.5 px-3">
            <Send className="w-3.5 h-3.5" />Submit
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Question Navigator */}
        <div className="w-44 shrink-0 bg-[#111111] border-r border-white/[0.07] p-3 overflow-y-auto hidden sm:block">
          <p className="text-[10px] font-semibold text-white/25 mb-2 uppercase tracking-widest">Questions</p>
          <div className="grid grid-cols-5 gap-1">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => setCurrentIdx(i)}
                className={cn(
                  "h-7 w-full rounded text-xs font-medium transition-all",
                  i === currentIdx
                    ? "bg-white text-black"
                    // : hintsUsed.includes(q.id) && answers[q.id] !== undefined
                    // ? "bg-white/20 text-white/70"
                    // : hintsUsed.includes(q.id)
                    // ? "bg-white/10 text-white/50"
                    : answers[q.id] !== undefined
                    ? "bg-white/[0.08] text-white/60"
                    : "bg-white/[0.03] text-white/30 hover:bg-white/[0.06]"
                )}
              >{i + 1}</button>
            ))}
          </div>
          <div className="mt-4 space-y-1.5 text-[10px] text-white/30">
            {[
              { color: "bg-white/[0.08]", label: "Answered" },
              // { color: "bg-white/10", label: "Hinted" },
              { color: "bg-white/[0.03]", label: "Unanswered" },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className={`w-3 h-3 rounded ${color}`} />{label}
              </div>
            ))}
          </div>
        </div>

        {/* Question Panel */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="scrollbar-hide flex gap-1 overflow-x-auto pb-1 sm:hidden" aria-label="Question navigation">
              {questions.map((question, index) => <button key={question.id} onClick={() => setCurrentIdx(index)} className={cn("h-8 min-w-8 rounded-lg text-xs font-semibold", index === currentIdx ? "bg-white text-black" : answers[question.id] !== undefined ? "bg-[#f43f5e]/20 text-[#fecdd3]" : "border border-white/10 bg-white/[0.03] text-white/35")}>{index + 1}</button>)}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/30 bg-white/[0.04] border border-white/[0.07] px-3 py-1 rounded-full">
                Question {currentIdx + 1} of {questions.length}
              </span>
              <div className="w-32 h-1 bg-white/[0.06] rounded-full overflow-hidden">
                <div className="h-full bg-white/30 rounded-full transition-all" style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                  {currentQ.questionType ?? "OBJECTIVE"}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                  {currentQ.difficulty ?? "MEDIUM"}
                </span>
              </div>
              <p className="text-base font-medium text-white leading-relaxed">{currentQ.questionText}</p>
              <QuestionDiagram svg={currentQ.diagramSvg} />
            </div>

            <div className="space-y-2.5">
              {currentQ.options.map((opt, j) => {
                const isSelected = answers[currentQ.id] === j;
                return (
                  <button
                    key={j}
                    onClick={() => selectAnswer(currentQ.id, j)}
                    className={cn(
                      "w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-sm transition-all",
                      isSelected
                        ? "bg-white border-white text-black font-medium"
                        : "bg-white/[0.02] border-white/[0.07] text-white/70 hover:border-white/20 hover:bg-white/[0.04]"
                    )}
                  >
                    <span className={cn(
                      "w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold shrink-0",
                      isSelected ? "border-black text-black bg-black/10" : "border-white/20 text-white/40"
                    )}>
                      {String.fromCharCode(65 + j)}
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {/* Hint display temporarily disabled. */}
            {/* {hintTexts[currentQ.id] ? (
              <div className="flex items-start gap-2.5 bg-white/[0.03] border border-white/[0.07] rounded-xl px-4 py-3 text-sm text-white/60">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-white/40" />
                <div><strong className="text-white/60">Hint:</strong> {hintTexts[currentQ.id]}</div>
              </div>
            ) : (
              !hintsUsed.includes(currentQ.id) && maxHints > 0 && (
                <button
                  onClick={() => useHint(currentQ.id)}
                  disabled={hintsRemaining <= 0}
                  className={cn(
                    "flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border transition-all",
                    hintsRemaining > 0
                      ? "border-white/20 text-white/50 hover:border-white/30 hover:text-white/70"
                      : "border-white/[0.06] text-white/20 cursor-not-allowed"
                  )}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  {hintsRemaining > 0 ? `Use a hint (${hintsRemaining} left)` : "No hints remaining"}
                </button>
              )
            )} */}

            {/* Navigation */}
            <div className="flex justify-between pt-2">
              <button
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="btn-ghost flex items-center gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />Previous
              </button>
              {currentIdx < questions.length - 1 ? (
                <button onClick={() => setCurrentIdx((i) => i + 1)} className="btn-primary flex items-center gap-1.5">
                  Next<ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button onClick={() => setShowConfirm(true)} className="btn-primary flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4" />Finish
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Submit Dialog */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="submit-mock-title">
          <div className="card-surface p-6 max-w-sm w-full">
            <h3 id="submit-mock-title" className="text-base font-bold text-white mb-3">Submit Mock?</h3>
            <p className="text-sm text-white/50 mb-1">Answered: <strong className="text-white">{answered}/{questions.length}</strong></p>
            <p className="text-sm text-white/50 mb-5">Skipped: <strong className="text-white">{questions.length - answered}</strong> questions</p>
            <div className="flex gap-3">
              <button autoFocus onClick={() => setShowConfirm(false)} className="btn-ghost flex-1">Cancel</button>
              <button onClick={() => handleSubmit(false)} disabled={submitting} className="btn-primary flex-1 disabled:opacity-50">
                {submitting ? "Submitting..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
