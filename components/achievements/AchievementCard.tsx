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

  if (loading) return <div className="card-surface h-48 animate-pulse" />;
  if (!summary) return null;

  return (
    <section className="card-surface overflow-hidden" aria-labelledby="achievement-title">
      <div className="grid lg:grid-cols-[0.85fr_1.4fr]">
        <div className="border-b border-white/[0.07] p-5 lg:border-b-0 lg:border-r sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div><p className="section-title mb-2">Achievements</p><h2 id="achievement-title" className="text-xl font-black text-white">{summary.account.balance} points</h2></div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-200/20 bg-amber-200/[0.07]"><Coins className="h-5 w-5 text-amber-200" /></div>
          </div>
          {nextReward ? <><div className="mt-6 flex items-end justify-between gap-3"><div><p className="text-xs font-semibold text-white/70">Next reward</p><p className="mt-1 text-[11px] text-white/45">{nextReward.title}</p></div><span className="text-xs font-bold text-amber-100">{Math.max(0, nextReward.pointsCost - summary.account.balance)} to go</span></div><div className="progress-track mt-3 h-2"><div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-200 transition-[width]" style={{ width: `${progress}%` }} /></div></> : <p className="mt-6 text-sm text-emerald-200">All current rewards claimed.</p>}
          <div className="mt-6 grid grid-cols-3 gap-2 text-center"><MiniStat value={summary.account.lifetimeEarned} label="earned" /><MiniStat value={summary.account.lifetimeDeducted} label="adjusted" /><MiniStat value={summary.account.lifetimeRedeemed} label="redeemed" /></div>
          <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /><p className="text-[11px] leading-5 text-white/50">No money or bank account is involved. Points come from exam performance and honest focus behavior.</p></div></div>
          <p className="mt-3 text-[10px] leading-5 text-white/35">Exam tiers: 50% → 10 · 60% → 20 · 70% → 35 · 80% → 55 · 90% → 80 · 95% → 120 points.</p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between"><div><p className="text-sm font-bold text-white">Reward shelf</p><p className="mt-1 text-[11px] text-white/45">First-party VISION coupons; external partner vouchers require a verified partnership.</p></div><Gift className="h-5 w-5 text-[#fda4af]" /></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {summary.rewards.map((reward) => {
              const claimRecord = summary.claims.find((claim) => claim.rewardKey === reward.key);
              return <div key={reward.key} className={cn("rounded-2xl border p-4", reward.claimed ? "border-emerald-300/20 bg-emerald-300/[0.05]" : "border-white/[0.08] bg-white/[0.025]")}><div className="flex items-start justify-between gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"><Trophy className="h-4 w-4 text-amber-200" /></div><span className="rounded-full border border-amber-200/20 bg-amber-200/[0.06] px-2 py-1 text-[10px] font-bold text-amber-100">{reward.pointsCost} pts</span></div><p className="mt-3 text-sm font-bold text-white">{reward.title}</p><p className="mt-1 min-h-10 text-[11px] leading-5 text-white/45">{reward.description}</p>{claimRecord ? <button onClick={() => void copyCode(claimRecord.couponCode)} className="mt-3 flex w-full items-center justify-between rounded-xl border border-emerald-300/20 bg-emerald-300/[0.06] px-3 py-2 text-xs text-emerald-100"><span className="font-mono">{claimRecord.couponCode}</span><Copy className="h-3.5 w-3.5" /></button> : <button disabled={!reward.eligible || claiming === reward.key} onClick={() => void claim(reward.key)} className={cn("mt-3 w-full rounded-xl px-3 py-2 text-xs font-bold", reward.eligible ? "btn-primary" : "border border-white/[0.07] bg-white/[0.025] text-white/25")}><span className="inline-flex items-center gap-1.5">{reward.claimed ? <Check className="h-3.5 w-3.5" /> : null}{claiming === reward.key ? "Claiming…" : reward.eligible ? "Claim coupon" : `${reward.pointsCost - summary.account.balance} more points`}</span></button>}</div>;
            })}
          </div>
          {summary.transactions.length ? <div className="mt-5 border-t border-white/[0.06] pt-4"><p className="text-[10px] font-semibold uppercase tracking-widest text-white/35">Latest points</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{summary.transactions.slice(0, 4).map((transaction) => <div key={transaction.id} className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-white/50">{transaction.description}</span><span className={cn("shrink-0 font-bold", transaction.amount >= 0 ? "text-emerald-200" : "text-red-200")}>{transaction.amount >= 0 ? "+" : ""}{transaction.amount}</span></div>)}</div></div> : null}
        </div>
      </div>
    </section>
  );
}

function MiniStat({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-2 py-3"><p className="text-sm font-black text-white">{value}</p><p className="mt-1 text-[9px] uppercase tracking-wider text-white/35">{label}</p></div>;
}
