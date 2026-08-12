"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Monitor } from "lucide-react";
import { useState } from "react";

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
    <div className="flex min-h-screen items-center justify-center px-4 text-white">
      <div className="card-surface w-full max-w-md p-8 text-center">
        <div className="flex justify-center mb-5">
          <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: "#ef4444" + "22" }}>
            <Monitor className="w-8 h-8" style={{ color: "#ef4444" }} />
          </div>
        </div>

        <h1 className="text-xl font-bold text-white mb-3">Already logged in elsewhere</h1>
        <p className="text-sm text-white/50 leading-relaxed mb-8">
          Your account is active on another device. You can continue here and log out the other device, or sign out of
          this device.
        </p>

        <div className="flex flex-col gap-3">
          <button
            onClick={continueHere}
            disabled={loading}
            className="btn-primary w-full py-3 disabled:opacity-50"
          >
            {loading ? "Processing…" : "Continue on this device"}
          </button>
          <button
            onClick={signOutHere}
            className="w-full py-3 rounded-xl font-semibold text-sm text-white/60 border border-white/10 hover:border-white/25 hover:text-white transition-all"
          >
            Sign out here
          </button>
        </div>
      </div>
    </div>
  );
}
