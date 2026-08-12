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
  // If no cost data available, don't show the button
  if (!aiModel || !inputTokens || !outputTokens || totalCostUsd === null) {
    return null;
  }

  const totalTokens = inputTokens + outputTokens;
  const inputPct =
    totalCostUsd > 0 ? ((inputTokens / totalTokens) * 100).toFixed(1) : "0";
  const outputPct =
    totalCostUsd > 0 ? ((outputTokens / totalTokens) * 100).toFixed(1) : "0";

  const modelName = aiModel.includes("gemini")
    ? "Google Gemini 3.5 Flash"
    : aiModel.includes("claude")
    ? "Anthropic Claude 3.5 Sonnet"
    : aiModel;

  return (
    <Dialog>
      <div className="relative group">
        <DialogTrigger className="p-2.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-white/20 transition-colors duration-150">
          <DollarSign className="w-4 h-4 text-white/50" />
        </DialogTrigger>
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-[#1a1a1a] border border-white/[0.08] rounded-lg text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
          Cost Analysis
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-[#1a1a1a]" />
        </div>
      </div>

      <DialogContent className="sm:max-w-[460px] bg-[#111111] border-white/[0.08]">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2 text-base font-semibold">
            <DollarSign className="w-4 h-4 text-white/50" />
            Generation Cost Analysis
          </DialogTitle>
          <DialogDescription className="text-white/40 text-sm">
            Token usage and cost breakdown for this mock
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 mt-2">
          {/* Total cost */}
          <div className="stat-card">
            <p className="stat-label">Total Cost (USD)</p>
            <p className="text-3xl font-black text-white">
              ${totalCostUsd.toFixed(4)}
            </p>
          </div>

          {/* Model */}
          <div className="card-surface p-4">
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-3.5 h-3.5 text-white/40" />
              <p className="text-xs font-semibold text-white/60 uppercase tracking-wide">
                AI Model
              </p>
            </div>
            <p className="text-sm text-white font-mono">{modelName}</p>
          </div>

          {/* Tokens */}
          <div className="card-surface p-4 space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-3.5 h-3.5 text-white/40" />
              <p className="text-xs font-semibold text-white/60 uppercase tracking-wide">
                Token Usage
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-white/50">Input Tokens</span>
                <span className="text-xs text-white/40">{inputPct}%</span>
              </div>
              <p className="text-xl font-bold text-white mb-2">
                {inputTokens.toLocaleString()}
              </p>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${inputPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-white/50">Output Tokens</span>
                <span className="text-xs text-white/40">{outputPct}%</span>
              </div>
              <p className="text-xl font-bold text-white mb-2">
                {outputTokens.toLocaleString()}
              </p>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${outputPct}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
              <span className="text-xs text-white/50">Total Tokens</span>
              <span className="text-sm font-semibold text-white">
                {totalTokens.toLocaleString()}
              </span>
            </div>
          </div>

          <p className="text-xs text-white/30 px-1">
            Costs based on current API pricing.
            {aiModel.includes("gemini") &&
              " Google Search grounding billed separately via Google Cloud."}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
