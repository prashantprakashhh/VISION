"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Loader2, LogOut, MonitorSmartphone } from "lucide-react";
import { useState } from "react";
import { VisionWordmark } from "@/components/brand/VisionMark";

export default function SessionConflictPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function continueHere() {
    setLoading(true);
    try {
      await fetch("/api/auth/revoke-other-sessions", { method: "POST" });
      router.refresh();
      router.push("/");
    } finally {
      setLoading(false);
    }
  }

  function signOutHere() {
    void signOut({ callbackUrl: "/" });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-white">
      <VisionWordmark className="mb-8" markClassName="h-7 w-8" />
      <div className="card-surface w-full max-w-md animate-fade-up p-6 text-center shadow-[var(--shadow-lg)] sm:p-8">
        <span className="dashboard-hero-icon mx-auto h-12 w-12">
          <MonitorSmartphone className="h-5 w-5" />
        </span>

        <h1 className="mt-5 text-xl font-semibold tracking-tight text-white">Signed in on another device</h1>
        <p className="mt-2 text-sm leading-6 text-neutral-400">
          VISION allows one active session per account. Continue here to sign out the other device, or sign out of this one.
        </p>

        <div className="mt-7 flex flex-col gap-2.5">
          <button onClick={continueHere} disabled={loading} className="btn-primary w-full">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Switching session…</> : "Continue on this device"}
          </button>
          <button onClick={signOutHere} disabled={loading} className="btn-ghost w-full">
            <LogOut className="h-4 w-4 text-neutral-500" /> Sign out here
          </button>
        </div>
      </div>
    </div>
  );
}
