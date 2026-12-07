"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";

export function GoogleSignInButton({ callbackUrl = "/onboarding", configured = true }: { callbackUrl?: string; configured?: boolean }) {
  const [loading, setLoading] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        if (!configured) return;
        setLoading(true);
        void signIn("google", { callbackUrl });
      }}
      disabled={loading || !configured}
      aria-busy={loading}
      className="flex min-h-12 w-full items-center justify-center gap-3 rounded-[10px] border border-white bg-white px-5 py-3 text-sm font-semibold text-neutral-950 shadow-[0_1px_0_rgba(255,255,255,0.4)_inset] transition-[background-color,transform] duration-150 hover:bg-neutral-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-neutral-600" />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
          <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.92h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.41Z" />
          <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.63-2.42l-3.24-2.53c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z" />
          <path fill="#FBBC05" d="M6.39 13.88A6.02 6.02 0 0 1 6.08 12c0-.65.11-1.29.31-1.88V7.51H3.04A10 10 0 0 0 2 12c0 1.61.38 3.14 1.04 4.49l3.35-2.61Z" />
          <path fill="#EA4335" d="M12 5.99c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.61 9.61 0 0 0 12 2a10 10 0 0 0-8.96 5.51l3.35 2.61C7.18 7.75 9.39 5.99 12 5.99Z" />
        </svg>
      )}
      {loading ? "Opening Google…" : configured ? "Continue with Google" : "Google sign-in unavailable"}
    </button>
  );
}
