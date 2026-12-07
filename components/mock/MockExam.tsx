"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Clock, Flag, Loader2, Send } from "lucide-react";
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

type SaveState = "idle" | "saving" | "saved" | "error";

const LOW_TIME_SECONDS = 300;

function formatTime(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? m.toString().padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${sec.toString().padStart(2, "0")}`;
}

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

export function MockExam({ assignmentId, attemptId: initialAttemptId, questions, durationMinutes, mockTitle, initialAnswers, startedAt }: Props) {
  const router = useRouter();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(initialAnswers);
  const [flagged, setFlagged] = useState<string[]>([]);
  // const [hintsUsed, setHintsUsed] = useState<string[]>(initialHints);
  // const [hintTexts, setHintTexts] = useState<Record<string, string>>({});
  const [attemptId, setAttemptId] = useState<string | null>(initialAttemptId);
  const [attemptStartedAt, setAttemptStartedAt] = useState<number | null>(startedAt ? new Date(startedAt).getTime() : null);
  const [timeLeft, setTimeLeft] = useState(() => startedAt ? Math.max(0, Math.ceil((new Date(startedAt).getTime() + durationMinutes * 60_000 - Date.now()) / 1000)) : durationMinutes * 60);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const started = useRef(false);
  const answersRef = useRef(answers);
  const attemptIdRef = useRef(attemptId);
  const submitRef = useRef<(autoSubmit?: boolean) => Promise<void>>(async () => {});
  const submittedRef = useRef(false);
  const lowTimeWarnedRef = useRef(false);
  const flagsKey = `vision_mock_flags_${assignmentId}`;

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { attemptIdRef.current = attemptId; }, [attemptId]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(flagsKey) || "[]");
      if (Array.isArray(stored)) setFlagged(stored.filter((id): id is string => typeof id === "string"));
    } catch { /* Flags are a convenience only. */ }
  }, [flagsKey]);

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
      if (next > 0 && next <= LOW_TIME_SECONDS && !lowTimeWarnedRef.current && durationMinutes * 60 > LOW_TIME_SECONDS) {
        lowTimeWarnedRef.current = true;
        toast.warning("5 minutes remaining", { description: "The mock submits automatically when time runs out." });
      }
      if (next === 0 && !submittedRef.current) submitRef.current(true);
    };
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [attemptStartedAt, durationMinutes]);

  const currentQ = questions[currentIdx];
  const answered = Object.keys(answers).length;
  const unanswered = questions.length - answered;
  const lowTime = timeLeft <= LOW_TIME_SECONDS;
  const isFlagged = flagged.includes(currentQ.id);
  // const hintsRemaining = maxHints - hintsUsed.length;

  const selectAnswer = useCallback((qId: string, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  }, []);

  const toggleFlag = useCallback((qId: string) => {
    setFlagged((current) => {
      const next = current.includes(qId) ? current.filter((id) => id !== qId) : [...current, qId];
      try { localStorage.setItem(flagsKey, JSON.stringify(next)); } catch { /* Storage can be blocked. */ }
      return next;
    });
  }, [flagsKey]);

  const goTo = useCallback((index: number) => {
    setCurrentIdx(Math.max(0, Math.min(questions.length - 1, index)));
  }, [questions.length]);

  useEffect(() => {
    if (!attemptId || submitting) return;
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, action: "save", answers }),
      }).then((response) => setSaveState(response.ok ? "saved" : "error")).catch(() => setSaveState("error"));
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
      if (autoSubmit) toast.warning("Time is up. Your mock was submitted automatically.");
      else toast.success("Mock submitted");
      const points = Number(data.achievement?.transaction?.amount ?? 0);
      if (points > 0) toast.success(`+${points} achievement points`, { description: `New balance: ${data.achievement.balance}` });
      window.dispatchEvent(new CustomEvent("vision:achievement-change"));
      try { localStorage.removeItem(flagsKey); } catch { /* Storage can be blocked. */ }
      router.push(`/student/results/${assignmentId}`);
    } catch {
      toast.error("Submission failed. Please try again.");
      setSubmitting(false);
      submittedRef.current = false;
    }
  }, [assignmentId, flagsKey, router]);

  useEffect(() => { submitRef.current = handleSubmit; }, [handleSubmit]);

  useEffect(() => {
    if (!showConfirm) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape" && !submitting) setShowConfirm(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [showConfirm, submitting]);

  useEffect(() => {
    if (showConfirm || submitting) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || isTypingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      const count = currentQ.options.length;
      let option = -1;
      if (/^[1-9]$/.test(key)) option = Number(key) - 1;
      else if (/^[a-e]$/.test(key)) option = key.charCodeAt(0) - 97;
      if (option >= 0 && option < count) {
        event.preventDefault();
        selectAnswer(currentQ.id, option);
      } else if (key === "n" || key === "arrowright") {
        event.preventDefault();
        goTo(currentIdx + 1);
      } else if (key === "p" || key === "arrowleft") {
        event.preventDefault();
        goTo(currentIdx - 1);
      } else if (key === "f") {
        event.preventDefault();
        toggleFlag(currentQ.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentIdx, currentQ, goTo, selectAnswer, showConfirm, submitting, toggleFlag]);

  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (submitting || submittedRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [submitting]);

  function reviewUnanswered() {
    const index = questions.findIndex((question) => answers[question.id] === undefined);
    if (index >= 0) setCurrentIdx(index);
    setShowConfirm(false);
  }

  function paletteClass(question: Question, index: number) {
    const isCurrent = index === currentIdx;
    const isAnswered = answers[question.id] !== undefined;
    const isMarked = flagged.includes(question.id);
    return cn(
      "relative flex items-center justify-center rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors",
      isCurrent
        ? "border-brand bg-brand text-white shadow-[0_0_0_3px_var(--red-soft)]"
        : isAnswered
          ? "border-white bg-white text-neutral-950 hover:bg-neutral-200"
          : "border-line-strong bg-surface text-neutral-400 hover:border-line-hover hover:text-white",
      isMarked && !isCurrent && "border-brand-ink ring-1 ring-inset ring-brand-ink",
    );
  }

  const saveLabel = saveState === "saving" ? "Saving…" : saveState === "saved" ? "All answers saved" : saveState === "error" ? "Not saved, retrying on next answer" : "Autosave on";

  return (
    <div className="fixed inset-x-0 bottom-0 top-16 z-[55] flex flex-col bg-canvas" aria-label={`Mock exam: ${mockTitle}`}>
      <header className="sticky top-0 z-10 shrink-0 border-b border-line bg-canvas-raised/95 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{mockTitle}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500">
              <span className="tabular">{answered}/{questions.length} answered</span>
              <span className="hidden sm:inline">·</span>
              <span className={cn("hidden sm:inline", saveState === "error" && "text-brand-ink")}>{saveLabel}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div
              role="timer"
              aria-label={`Time remaining ${formatTime(timeLeft)}`}
              className={cn(
                "flex h-9 items-center gap-2 rounded-[10px] border px-3 font-mono text-sm font-semibold tabular-nums transition-colors",
                lowTime ? "border-brand/60 bg-brand/10 text-brand-ink" : "border-line-strong bg-surface text-white",
              )}
            >
              {lowTime ? <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" aria-hidden /> : <Clock className="h-3.5 w-3.5 text-neutral-500" aria-hidden />}
              {formatTime(timeLeft)}
            </div>
            {/* Hints temporarily disabled. */}
            {/* <div className="flex items-center gap-1.5 text-xs text-white/40 border border-white/10 px-3 py-1 rounded-full">
              <Lightbulb className="w-3.5 h-3.5" /> {hintsRemaining}/{maxHints} hints
            </div> */}
            <button onClick={() => setShowConfirm(true)} disabled={submitting} className="btn-primary h-9 min-h-0 px-3 text-xs sm:px-4">
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>Submit</span>
            </button>
          </div>
        </div>
        <div className="h-0.5 bg-surface-3">
          <div className="h-full bg-white/70 transition-[width] duration-500 ease-out-expo" style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-canvas-raised md:flex" aria-label="Question palette">
          <div className="flex-1 overflow-y-auto p-4">
            <p className="eyebrow mb-3">Questions</p>
            <div className="grid grid-cols-5 gap-1.5">
              {questions.map((question, index) => (
                <button
                  key={question.id}
                  onClick={() => setCurrentIdx(index)}
                  className={cn(paletteClass(question, index), "h-9")}
                  aria-label={`Question ${index + 1}${answers[question.id] !== undefined ? ", answered" : ""}${flagged.includes(question.id) ? ", flagged" : ""}`}
                  aria-current={index === currentIdx ? "step" : undefined}
                >
                  {index + 1}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3 border-t border-line p-4">
            <dl className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: "Done", value: answered },
                { label: "Left", value: unanswered },
                { label: "Flagged", value: flagged.length },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-line bg-surface py-2">
                  <dd className="tabular text-sm font-semibold text-white">{item.value}</dd>
                  <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-neutral-500">{item.label}</dt>
                </div>
              ))}
            </dl>
            <ul className="space-y-1.5 text-[11px] text-neutral-500">
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px] bg-brand" />Current</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px] bg-white" />Answered</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px] border border-brand-ink ring-1 ring-inset ring-brand-ink" />Flagged for review</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px] border border-line-strong bg-surface" />Not answered</li>
            </ul>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="scrollbar-hide sticky top-0 z-[1] flex gap-1.5 overflow-x-auto border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur md:hidden" aria-label="Question navigation">
            {questions.map((question, index) => (
              <button
                key={question.id}
                onClick={() => setCurrentIdx(index)}
                className={cn(paletteClass(question, index), "h-9 min-w-9 shrink-0 px-2")}
                aria-label={`Question ${index + 1}`}
                aria-current={index === currentIdx ? "step" : undefined}
              >
                {index + 1}
              </button>
            ))}
          </div>

          <div key={currentQ.id} className="mx-auto max-w-3xl animate-fade-in px-4 py-6 sm:px-8 sm:py-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-neutral-400">
                  Question <span className="tabular text-white">{currentIdx + 1}</span> / <span className="tabular">{questions.length}</span>
                </span>
                <span className="badge font-mono text-[10px] uppercase tracking-[0.1em]">{currentQ.questionType ?? "Objective"}</span>
                <span className="badge font-mono text-[10px] uppercase tracking-[0.1em]">{currentQ.difficulty ?? "Medium"}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(currentQ.id)}
                aria-pressed={isFlagged}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                  isFlagged ? "border-brand/60 bg-brand/10 text-brand-ink" : "border-line-strong text-neutral-400 hover:border-line-hover hover:text-white",
                )}
              >
                <Flag className={cn("h-3.5 w-3.5", isFlagged && "fill-current")} />
                {isFlagged ? "Flagged" : "Flag for review"}
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <p className="whitespace-pre-line text-base font-medium leading-relaxed text-white sm:text-lg">{currentQ.questionText}</p>
              <QuestionDiagram svg={currentQ.diagramSvg} />
            </div>

            <div className="mt-6 space-y-2.5" role="radiogroup" aria-label={`Options for question ${currentIdx + 1}`}>
              {currentQ.options.map((opt, j) => {
                const isSelected = answers[currentQ.id] === j;
                return (
                  <button
                    key={j}
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => selectAnswer(currentQ.id, j)}
                    data-active={isSelected}
                    className="chip group min-h-14 w-full justify-start gap-3.5 rounded-xl px-4 py-3 text-left text-sm leading-relaxed"
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors",
                        isSelected ? "border-brand bg-brand text-white" : "border-line-hover text-neutral-400 group-hover:text-white",
                      )}
                    >
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : String.fromCharCode(65 + j)}
                    </span>
                    <span className={cn("flex-1", isSelected ? "text-white" : "text-neutral-200")}>{opt}</span>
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

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-6">
              <button onClick={() => goTo(currentIdx - 1)} disabled={currentIdx === 0} className="btn-ghost px-3 sm:px-4">
                <ChevronLeft className="h-4 w-4" /><span>Previous</span>
              </button>
              <p className="hidden text-center font-mono text-[10.5px] uppercase tracking-[0.1em] text-neutral-600 lg:block">
                <kbd className="text-neutral-400">1–{Math.min(currentQ.options.length, 9)}</kbd> / <kbd className="text-neutral-400">A–{String.fromCharCode(64 + Math.min(currentQ.options.length, 5))}</kbd> select · <kbd className="text-neutral-400">N</kbd> <kbd className="text-neutral-400">P</kbd> move · <kbd className="text-neutral-400">F</kbd> flag
              </p>
              {currentIdx < questions.length - 1 ? (
                <button onClick={() => goTo(currentIdx + 1)} className="btn-primary px-4">
                  <span>Next</span><ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button onClick={() => setShowConfirm(true)} disabled={submitting} className="btn-primary px-4">
                  <Check className="h-4 w-4" /><span>Finish</span>
                </button>
              )}
            </div>
          </div>
        </main>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-4 animate-fade-in sm:items-center" role="dialog" aria-modal="true" aria-labelledby="submit-mock-title" aria-describedby="submit-mock-description">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" tabIndex={-1} onClick={() => !submitting && setShowConfirm(false)} />
          <div className="card-surface relative w-full max-w-md animate-scale-in p-6 shadow-[var(--shadow-lg)]">
            <h3 id="submit-mock-title" className="text-lg font-semibold tracking-tight text-white">Submit this mock?</h3>
            <p id="submit-mock-description" className="mt-1.5 text-sm leading-6 text-neutral-400">
              {unanswered > 0
                ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} still unanswered. You can’t change answers after submitting.`
                : "Every question has an answer. You can’t change answers after submitting."}
            </p>
            <dl className="mt-5 grid grid-cols-3 overflow-hidden rounded-xl border border-line">
              {[
                { label: "Answered", value: answered, tone: "text-white" },
                { label: "Unanswered", value: unanswered, tone: unanswered ? "text-brand-ink" : "text-white" },
                { label: "Flagged", value: flagged.length, tone: flagged.length ? "text-brand-ink" : "text-white" },
              ].map((item) => (
                <div key={item.label} className="border-line px-3 py-3 text-center [&:not(:last-child)]:border-r">
                  <dd className={cn("tabular text-xl font-semibold", item.tone)}>{item.value}</dd>
                  <dt className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-neutral-500">{item.label}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-neutral-500">
              <Clock className="h-3.5 w-3.5" /> <span className="tabular">{formatTime(timeLeft)}</span> remaining
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
              {unanswered > 0 ? (
                <button onClick={reviewUnanswered} disabled={submitting} className="btn-ghost flex-1">Review unanswered</button>
              ) : (
                <button autoFocus onClick={() => setShowConfirm(false)} disabled={submitting} className="btn-ghost flex-1">Keep working</button>
              )}
              <button autoFocus={unanswered > 0} onClick={() => handleSubmit(false)} disabled={submitting} className="btn-primary flex-1">
                {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</> : "Submit now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
