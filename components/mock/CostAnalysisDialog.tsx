"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DollarSign, Zap, Activity } from "lucide-react";

type CostAnalysisDialogProps = {
  aiModel: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalCostUsd: number | null;
};

export function CostAnalysisDialog({
  aiModel,
  inputTokens,
  outputTokens,
  totalCostUsd,
}: CostAnalysisDialogProps) {
  if (!aiModel || !inputTokens || !outputTokens || totalCostUsd === null) {
    return null;
  }

  const totalTokens = inputTokens + outputTokens;
  const inputPct =
    totalCostUsd > 0 ? ((inputTokens / totalTokens) * 100).toFixed(1) : "0";
  const outputPct =
    totalCostUsd > 0 ? ((outputTokens / totalTokens) * 100).toFixed(1) : "0";

  const modelName = aiModel.startsWith("gemini") ? `Google Gemini · ${aiModel}` : aiModel;

  return (
    <Dialog>
      <DialogTrigger aria-label="Cost analysis" data-tooltip="Cost analysis" className="btn-ghost w-10 !px-0">
        <DollarSign className="h-4 w-4 text-white/70" />
      </DialogTrigger>

      <DialogContent className="border border-line-strong bg-surface ring-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold text-white">
            <DollarSign className="h-4 w-4 text-brand-ink" />
            Generation cost
          </DialogTitle>
          <DialogDescription className="text-sm text-white/50">
            Token usage and cost breakdown for this mock.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="stat-card">
            <p className="stat-label">Total cost (USD)</p>
            <p className="stat-value">${totalCostUsd.toFixed(4)}</p>
          </div>

          <div className="rounded-xl border border-line bg-surface-2 p-4">
            <p className="stat-label flex items-center gap-2"><Activity className="h-3.5 w-3.5" /> Model</p>
            <p className="mt-1.5 font-mono text-sm text-white">{modelName}</p>
          </div>

          <div className="space-y-4 rounded-xl border border-line bg-surface-2 p-4">
            <p className="stat-label flex items-center gap-2"><Zap className="h-3.5 w-3.5" /> Token usage</p>
            <TokenRow label="Input tokens" value={inputTokens} pct={inputPct} />
            <TokenRow label="Output tokens" value={outputTokens} pct={outputPct} />
            <div className="flex items-center justify-between border-t border-line pt-3">
              <span className="text-xs text-white/50">Total tokens</span>
              <span className="text-sm font-semibold text-white tabular">{totalTokens.toLocaleString()}</span>
            </div>
          </div>

          <p className="px-1 text-xs text-white/40">
            Based on current API pricing.
            {aiModel.includes("gemini") && " Google Search grounding is billed separately via Google Cloud."}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TokenRow({ label, value, pct }: { label: string; value: number; pct: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-white/50">{label}</span>
        <span className="text-xs text-white/40 tabular">{pct}%</span>
      </div>
      <p className="mt-1 text-lg font-semibold text-white tabular">{value.toLocaleString()}</p>
      <div className="progress-track mt-2"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
