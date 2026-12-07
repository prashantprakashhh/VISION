"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Markdown } from "@/components/ui/Markdown";

interface AIUpdate {
  id: string;
  examType: string;
  subject?: string | null;
  updateContent: string;
  proposedPromptChange: string;
  createdAt: Date;
}

export function AIUpdateCard({ update }: { update: AIUpdate }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState<"accept" | "reject" | null>(null);

  async function review(status: "ACCEPTED" | "REJECTED") {
    setLoading(status === "ACCEPTED" ? "accept" : "reject");
    try {
      const res = await fetch("/api/admin/ai-updates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: update.id, status, adminNotes: notes }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success(status === "ACCEPTED" ? "Update accepted. Future generations will use it." : "Update rejected.");
      router.refresh();
    } catch {
      toast.error("Failed to update");
    } finally {
      setLoading(null);
    }
  }

  return (
    <article className="card-surface card-accent space-y-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge badge-red">{update.examType}</span>
          {update.subject ? <span className="badge">{update.subject}</span> : null}
          <span className="text-xs text-white/40 tabular">{new Date(update.createdAt).toLocaleDateString()}</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex shrink-0 items-center gap-1 text-xs font-medium text-white/50 transition-colors hover:text-white"
        >
          {expanded ? "Hide context" : "Show context"}
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")} />
        </button>
      </div>

      <div>
        <p className="stat-label mb-2">Proposed prompt addition</p>
        <div className="rounded-lg border border-line bg-canvas-raised px-3 py-2.5"><Markdown>{update.proposedPromptChange}</Markdown></div>
      </div>

      {expanded ? (
        <div>
          <p className="stat-label mb-2">What the model learned</p>
          <div className="rounded-lg border border-line bg-canvas-raised px-3 py-2.5"><Markdown>{update.updateContent}</Markdown></div>
        </div>
      ) : null}

      <textarea
        aria-label="Admin notes"
        placeholder="Notes (optional, shown if rejected)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        className="input-field resize-none"
      />

      <div className="flex gap-2">
        <button type="button" onClick={() => review("ACCEPTED")} disabled={loading !== null} className="btn-primary flex-1">
          {loading === "accept" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Accept
        </button>
        <button type="button" onClick={() => review("REJECTED")} disabled={loading !== null} className="btn-ghost flex-1">
          {loading === "reject" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          Reject
        </button>
      </div>
    </article>
  );
}
