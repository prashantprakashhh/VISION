"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Trash2 } from "lucide-react";
import { PersonaAvatar } from "@/components/persona/PersonaAvatar";
import { timeAgo, type Persona } from "@/components/persona/types";

export function PersonaCard({ persona, onOpen, onDelete, deleting }: { persona: Persona; onOpen: () => void; onDelete: () => void; deleting: boolean }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="card-interactive group relative flex h-full flex-col gap-4 p-5">
      <header className="flex items-start gap-3.5">
        <PersonaAvatar name={persona.name} src={persona.image_url} size={56} className="rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-semibold text-white">{persona.name}</h3>
            {persona.type === "FAMOUS" && <span className="badge badge-red shrink-0">Historical</span>}
          </div>
          <p className="mt-0.5 truncate text-xs text-neutral-500">
            {[persona.famous_field, persona.teaching_style].filter(Boolean).join(" · ")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => (confirming ? onDelete() : setConfirming(true))}
          onBlur={() => setConfirming(false)}
          disabled={deleting}
          className={confirming
            ? "rounded-md border border-brand/50 bg-brand/10 px-2 py-1 text-[11px] font-medium text-brand-ink"
            : "rounded-md p-1.5 text-neutral-600 opacity-0 transition hover:bg-surface-3 hover:text-brand-ink focus-visible:opacity-100 group-hover:opacity-100"}
          aria-label={confirming ? `Confirm deleting ${persona.name}` : `Delete ${persona.name}`}
        >
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : confirming ? "Delete?" : <Trash2 className="h-3.5 w-3.5" />}
        </button>
      </header>

      <p className="line-clamp-3 text-[13px] leading-relaxed text-neutral-400">{persona.description}</p>

      {persona.traits.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {persona.traits.slice(0, 4).map((trait) => (
            <li key={trait} className="rounded-md border border-line-strong px-2 py-0.5 text-[11px] text-neutral-400">{trait}</li>
          ))}
        </ul>
      )}

      <footer className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-[11px] text-neutral-500 tabular">
          {persona.session_count > 0
            ? `${persona.session_count} conversation${persona.session_count === 1 ? "" : "s"} · ${timeAgo(persona.last_active_at)}`
            : "No conversations yet"}
        </span>
        <button type="button" onClick={onOpen} className="btn-primary gap-1.5 px-3 py-1.5 text-xs">
          {persona.session_count > 0 ? "Continue" : "Start learning"}
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </footer>
    </article>
  );
}
