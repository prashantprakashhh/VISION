"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { EXAM_SUBJECTS } from "@/lib/exam-subjects";
import { splitTopicLabel } from "@/lib/semantic-ids";
import { cn } from "@/lib/utils";

export const MAX_TOPICS = 40;
const GENERAL = "General";

interface TopicPickerProps {
  examId: string;
  value: string[];
  onChange: (topics: string[]) => void;
  max?: number;
  allowCustom?: boolean;
  className?: string;
}

/** Groups "Subject — Topic" labels by subject; flat lists fall under a single group. */
function groupTopics(labels: string[]) {
  const groups = new Map<string, Array<{ label: string; name: string }>>();
  for (const label of labels) {
    const { subject, topic } = splitTopicLabel(label);
    const key = subject ?? GENERAL;
    groups.set(key, [...(groups.get(key) ?? []), { label, name: subject ? topic : label }]);
  }
  return [...groups.entries()].map(([subject, topics]) => ({ subject, topics }));
}

export function TopicPicker({ examId, value, onChange, max = MAX_TOPICS, allowCustom = true, className }: TopicPickerProps) {
  const groups = useMemo(() => groupTopics(EXAM_SUBJECTS[examId] ?? []), [examId]);
  const [activeSubject, setActiveSubject] = useState<string | null>(null);
  const [custom, setCustom] = useState("");

  const selected = new Set(value);
  const current = groups.find((group) => group.subject === activeSubject) ?? groups[0];
  const known = new Set(groups.flatMap((group) => group.topics.map((topic) => topic.label)));
  const customTopics = value.filter((topic) => !known.has(topic));
  const full = value.length >= max;

  function toggle(label: string) {
    if (selected.has(label)) onChange(value.filter((topic) => topic !== label));
    else if (!full) onChange([...value, label]);
  }

  function toggleSubject(labels: string[]) {
    const allOn = labels.every((label) => selected.has(label));
    if (allOn) {
      const drop = new Set(labels);
      onChange(value.filter((topic) => !drop.has(topic)));
      return;
    }
    const additions = labels.filter((label) => !selected.has(label)).slice(0, Math.max(0, max - value.length));
    onChange([...value, ...additions]);
  }

  function addCustom() {
    const topic = custom.trim().slice(0, 300);
    if (!topic || full || value.some((existing) => existing.toLowerCase() === topic.toLowerCase())) return;
    onChange([...value, topic]);
    setCustom("");
  }

  const subjectLabels = current?.topics.map((topic) => topic.label) ?? [];
  const subjectAllOn = subjectLabels.length > 0 && subjectLabels.every((label) => selected.has(label));

  return (
    <div className={cn("space-y-4", className)}>
      {groups.length > 1 && (
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="tablist" aria-label="Subjects">
          {groups.map((group) => {
            const count = group.topics.filter((topic) => selected.has(topic.label)).length;
            const active = group.subject === current?.subject;
            return (
              <button
                key={group.subject}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSubject(group.subject)}
                className={cn(
                  "relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                  active ? "bg-surface-3 text-white" : "text-neutral-500 hover:text-neutral-200",
                )}
              >
                {group.subject}
                {count > 0 && <span className="rounded bg-brand px-1.5 font-mono text-[10px] leading-4 text-white">{count}</span>}
                <span className={cn("absolute inset-x-3 -bottom-px h-px bg-brand transition-transform duration-300 ease-out-expo", active ? "scale-x-100" : "scale-x-0")} />
              </button>
            );
          })}
        </div>
      )}

      {current && (
        <div key={`${examId}:${current.subject}`} className="animate-fade-in">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <p className="eyebrow">
              {current.subject === GENERAL ? "Topics" : current.subject} · {current.topics.length}
            </p>
            <button type="button" onClick={() => toggleSubject(subjectLabels)} disabled={!subjectAllOn && full} className="text-[12px] font-medium text-brand-ink transition-colors hover:text-white disabled:opacity-40">
              {subjectAllOn ? "Clear subject" : "Select all"}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {current.topics.map((topic) => (
              <button key={topic.label} type="button" className="chip" data-active={selected.has(topic.label)} disabled={!selected.has(topic.label) && full} onClick={() => toggle(topic.label)}>
                {topic.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {allowCustom && (
        <div className="flex gap-2">
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addCustom();
              }
            }}
            maxLength={300}
            disabled={full}
            placeholder={groups.length ? "Add a topic that isn't listed" : "Type a topic and press Enter"}
            className="input-field"
          />
          <button type="button" onClick={addCustom} disabled={!custom.trim() || full} className="btn-ghost shrink-0 px-3" aria-label="Add topic">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex min-h-8 flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <span className={cn("mr-1 font-mono text-[11px] tabular-nums", full ? "text-brand-ink" : "text-neutral-500")}>
          {value.length}/{max} selected
        </span>
        {customTopics.map((topic) => (
          <span key={topic} className="badge animate-scale-in gap-1 pr-1">
            {topic}
            <button type="button" onClick={() => toggle(topic)} aria-label={`Remove ${topic}`} className="rounded p-0.5 text-neutral-500 hover:text-white">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="ml-auto text-[12px] text-neutral-500 transition-colors hover:text-white">
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}
