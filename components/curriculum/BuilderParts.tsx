"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function FormStep({ index, title, hint, action, children, className }: { index: number; title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card-surface animate-fade-up p-5 sm:p-6", className)}>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 font-mono text-[11px] tabular-nums text-brand-ink">{String(index).padStart(2, "0")}</span>
          <div>
            <h2 className="text-[15px] font-semibold text-white">{title}</h2>
            {hint && <p className="mt-0.5 text-[12.5px] text-neutral-500">{hint}</p>}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/**
 * Staged progress for long generation calls. Stages advance on a timer (the server
 * does not stream), and the final stage holds until the request resolves.
 */
export function GenerationProgress({ stages, active, intervalMs = 9000, className }: { stages: string[]; active: boolean; intervalMs?: number; className?: string }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setStage((current) => Math.min(current + 1, stages.length - 1)), intervalMs);
    return () => {
      window.clearInterval(timer);
      setStage(0);
    };
  }, [active, intervalMs, stages.length]);

  if (!active) return null;
  return (
    <ol className={cn("card-surface animate-scale-in space-y-2.5 p-4", className)} aria-live="polite">
      {stages.map((label, index) => {
        const done = index < stage;
        const current = index === stage;
        return (
          <li key={label} className={cn("flex items-center gap-3 text-[13px] transition-colors duration-300", done ? "text-neutral-400" : current ? "text-white" : "text-neutral-600")}>
            <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-300", done ? "border-brand bg-brand" : current ? "border-brand" : "border-line-hover")}>
              {done ? <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} /> : current ? <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" /> : null}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
