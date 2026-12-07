"use client";

import { signOut } from "next-auth/react";
import { LogOut, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function AccountMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line-strong bg-surface text-neutral-400 transition-colors hover:border-line-hover hover:text-white data-[open=true]:border-line-hover data-[open=true]:text-white"
        data-open={open}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <UserRound className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-50 w-44 animate-scale-in rounded-xl border border-line-strong bg-surface-2 p-1 shadow-[var(--shadow-lg)]">
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut({ callbackUrl: "/" })}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-300 transition-colors hover:bg-surface-3 hover:text-white"
          >
            <LogOut className="h-4 w-4 text-neutral-500" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
