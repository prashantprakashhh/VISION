import Link from "next/link";
import { Brain } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 text-white">
      <div className="card-surface p-8 text-center">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05]">
          <Brain className="h-7 w-7 text-brand-ink" />
        </div>
        <h1 className="text-5xl font-black mb-3">404</h1>
        <p className="text-white/40 mb-8 text-sm">This page doesn&apos;t exist.</p>
        <Link href="/" className="btn-primary">
          Go home
        </Link>
      </div>
    </div>
  );
}
