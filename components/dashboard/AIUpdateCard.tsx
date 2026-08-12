"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, XCircle, ChevronDown, ChevronUp, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";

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
      toast.success(status === "ACCEPTED" ? "Update accepted! Will improve future generations." : "Update rejected.");
      router.refresh();
    } catch {
      toast.error("Failed to update");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="card-surface p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-white/60 bg-white/[0.06] border border-white/10 px-2 py-0.5 rounded-full">{update.examType}</span>
          {update.subject && <span className="text-xs text-white/40 bg-white/[0.04] border border-white/[0.07] px-2 py-0.5 rounded-full">{update.subject}</span>}
          <span className="text-xs text-white/25">{new Date(update.createdAt).toLocaleDateString()}</span>
        </div>
        <button onClick={() => setExpanded((v) => !v)} className="text-white/30 hover:text-white/60 transition-colors">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      <div>
        <p className="text-xs font-semibold text-white/30 mb-1.5 flex items-center gap-1"><Sparkles className="w-3 h-3" />Proposed Prompt Addition</p>
        <p className="text-sm text-white/70 bg-white/[0.03] border border-white/[0.07] rounded-lg px-3 py-2">{update.proposedPromptChange}</p>
      </div>

      {expanded && (
        <div>
          <p className="text-xs font-semibold text-white/30 mb-1.5">What AI Learned</p>
          <p className="text-sm text-white/50 bg-white/[0.02] border border-white/[0.06] rounded-lg px-3 py-2">{update.updateContent}</p>
        </div>
      )}

      <Textarea
        placeholder="Admin notes (optional, shown if rejected)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        className="input-field text-sm resize-none"
      />

      <div className="flex gap-2">
        <button
          onClick={() => review("ACCEPTED")}
          disabled={loading !== null}
          className="flex-1 flex items-center justify-center gap-1.5 btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading === "accept" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
          Accept
        </button>
        <button
          onClick={() => review("REJECTED")}
          disabled={loading !== null}
          className="flex-1 flex items-center justify-center gap-1.5 btn-ghost disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading === "reject" ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
          Reject
        </button>
      </div>
    </div>
  );
}

interface AIUpdate {
  id: string;
  examType: string;
  subject?: string | null;
  updateContent: string;
  proposedPromptChange: string;
  createdAt: Date;
}

