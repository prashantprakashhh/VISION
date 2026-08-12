"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Global] Unhandled error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-6 text-white">
      <div className="card-surface max-w-md p-8 text-center">
        <div className="mb-6 inline-flex rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <AlertTriangle className="h-8 w-8 text-[#f87171]" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Something went wrong</h2>
        <p className="text-white/40 mb-8 max-w-sm mx-auto text-sm">
          VISION could not complete that request. Retry once; if it continues, share the reference below with support.
        </p>
        {error.digest && <p className="mb-6 font-mono text-[10px] text-white/25">Reference: {error.digest}</p>}
        <div className="flex justify-center gap-3">
          <button
            onClick={reset}
            className="btn-primary flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Try again
          </button>
          <Link href="/" className="btn-ghost">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
