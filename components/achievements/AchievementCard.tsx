"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Coins, Copy, Gift, ShieldCheck, Trophy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Reward = {
  key: string;
  title: string;
  description: string;
  pointsCost: number;
  discountPercent: number;
  claimed: boolean;
  eligible: boolean;
};

type Claim = {
  id: string;
  rewardKey: string;
  rewardTitle: string;
  pointsSpent: number;
  couponCode: string;
  status: string;
  expiresAt: string | null;
};

type Transaction = {
  id: string;
  amount: number;
  description: string;
  createdAt: string;
};

type Summary = {
  account: { balance: number; lifetimeEarned: number; lifetimeDeducted: number; lifetimeRedeemed: number };
  rewards: Reward[];
  claims: Claim[];
  transactions: Transaction[];
};

export function AchievementCard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/achievements", { cache: "no-store" });
      if (!response.ok) return;
      setSummary(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    window.addEventListener("vision:achievement-change", load);
    return () => window.removeEventListener("vision:achievement-change", load);
  }, [load]);

  const nextReward = useMemo(() => summary?.rewards.find((reward) => !reward.claimed), [summary]);
  const progress = nextReward ? Math.min(100, Math.round((summary?.account.balance ?? 0) / nextReward.pointsCost * 100)) : 100;

  async function claim(rewardKey: string) {
    setClaiming(rewardKey);
    try {
      const response = await fetch("/api/achievements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardKey }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to claim reward");
      setSummary(data.summary);
      toast.success(data.duplicate ? "Coupon already claimed" : "Coupon claimed", { description: data.claim.couponCode });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to claim reward");
    } finally {
      setClaiming(null);
    }
  }

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code);
    toast.success("Coupon code copied");
  }

  if (loading) return <div className="skeleton h-48 !rounded-[14px]" />;
  if (!summary) return null;

  const balance = summary.account.balance;

  return (
    <section className="card-surface overflow-hidden" aria-labelledby="achievement-title">
      <div className="grid lg:grid-cols-[0.85fr_1.4fr]">
        <div className="border-b border-line p-5 sm:p-6 lg:border-b-0 lg:border-r">
          <div className="flex items-start justify-between gap-4">
            <div><p className="section-title !mb-2">Achievements</p><h2 id="achievement-title" className="text-xl font-bold text-white tabular">{balance} points</h2></div>
            <span className="icon-box"><Coins className="h-5 w-5" /></span>
          </div>
          {nextReward ? (
            <>
              <div className="mt-6 flex items-end justify-between gap-3">
                <div className="min-w-0"><p className="text-xs font-semibold text-white/70">Next reward</p><p className="mt-1 truncate text-xs text-white/45">{nextReward.title}</p></div>
                <span className="shrink-0 text-xs font-semibold text-brand-ink tabular">{Math.max(0, nextReward.pointsCost - balance)} to go</span>
              </div>
              <div className="progress-track mt-3"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
            </>
          ) : <p className="mt-6 text-sm text-white">All current rewards claimed.</p>}
          <div className="mt-6 grid grid-cols-3 gap-2 text-center"><MiniStat value={summary.account.lifetimeEarned} label="earned" /><MiniStat value={summary.account.lifetimeDeducted} label="adjusted" /><MiniStat value={summary.account.lifetimeRedeemed} label="redeemed" /></div>
          <div className="mt-5 flex gap-2 rounded-xl border border-line bg-surface-2 p-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-white/60" /><p className="text-xs leading-5 text-white/50">No money or bank details involved. Points come from exam performance and honest focus behaviour.</p></div>
          <p className="mt-3 text-[11px] leading-5 text-white/40">Exam tiers: 50% → 10 · 60% → 20 · 70% → 35 · 80% → 55 · 90% → 80 · 95% → 120 points.</p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-white">Reward shelf</p><p className="mt-1 text-xs text-white/45">First-party VISION coupons. Partner vouchers require a verified partnership.</p></div><Gift className="h-5 w-5 shrink-0 text-white/40" /></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {summary.rewards.map((reward) => {
              const claimRecord = summary.claims.find((claim) => claim.rewardKey === reward.key);
              return (
                <div key={reward.key} className={cn("flex flex-col rounded-xl border p-4", reward.claimed ? "border-line-hover bg-surface-3" : "border-line bg-surface-2")}>
                  <div className="flex items-start justify-between gap-3"><Trophy className={cn("h-4 w-4", reward.eligible || reward.claimed ? "text-brand-ink" : "text-white/30")} /><span className={cn("badge tabular", reward.eligible && !reward.claimed && "badge-red")}>{reward.pointsCost} pts</span></div>
                  <p className="mt-3 text-sm font-semibold text-white">{reward.title}</p>
                  <p className="mt-1 flex-1 text-xs leading-5 text-white/45">{reward.description}</p>
                  {claimRecord ? (
                    <button type="button" onClick={() => void copyCode(claimRecord.couponCode)} className="mt-3 flex w-full items-center justify-between rounded-lg border border-line-hover bg-canvas-raised px-3 py-2 text-xs text-white transition-colors hover:border-white/40" aria-label={`Copy coupon ${claimRecord.couponCode}`}>
                      <span className="font-mono">{claimRecord.couponCode}</span><Copy className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button type="button" disabled={!reward.eligible || claiming === reward.key} onClick={() => void claim(reward.key)} className={cn("mt-3 w-full", reward.eligible ? "btn-primary" : "btn-ghost")}>
                      {reward.claimed ? <Check className="h-3.5 w-3.5" /> : null}
                      {claiming === reward.key ? "Claiming…" : reward.eligible ? "Claim coupon" : `${reward.pointsCost - balance} more points`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {summary.transactions.length ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="stat-label">Latest points</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {summary.transactions.slice(0, 4).map((transaction) => (
                  <li key={transaction.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-white/50">{transaction.description}</span>
                    <span className={cn("shrink-0 font-semibold tabular", transaction.amount >= 0 ? "text-white" : "text-brand-ink")}>{transaction.amount >= 0 ? "+" : ""}{transaction.amount}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function MiniStat({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl border border-line bg-surface-2 px-2 py-3"><p className="text-sm font-semibold text-white tabular">{value}</p><p className="stat-label mt-1 !text-[10px]">{label}</p></div>;
}
