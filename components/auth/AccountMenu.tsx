"use client";

import { signOut } from "next-auth/react";
import { LogOut, UserRound } from "lucide-react";
import { useState } from "react";

export function AccountMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/45 transition hover:border-white/20 hover:text-white"
        aria-label="Account menu"
        aria-expanded={open}
      >
        <UserRound className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-44 rounded-xl border border-white/10 bg-[#160a0d] p-1.5 shadow-2xl">
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/" })}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-white/65 transition hover:bg-white/[0.07] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
