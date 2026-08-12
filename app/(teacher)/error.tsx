"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function TeacherError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Teacher] Page error:", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
      <div className="inline-flex p-4 rounded-full bg-white/[0.04] border border-white/10">
        <AlertTriangle className="w-6 h-6 text-white/40" />
      </div>
      <h2 className="text-lg font-semibold text-white">Something went wrong</h2>
      <p className="text-sm text-white/40 max-w-sm">
        VISION could not complete that request. Retry once; if it continues, share the reference below with support.
      </p>
      {error.digest && <p className="font-mono text-[10px] text-white/25">Reference: {error.digest}</p>}
      <button onClick={reset} className="btn-ghost flex items-center gap-2">
        <RefreshCw className="w-3.5 h-3.5" /> Try again
      </button>
    </div>
  );
}
