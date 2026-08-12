"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Archive } from "lucide-react";
import { toast } from "sonner";

export function PublishMockButton({ mockId, currentStatus }: { mockId: string; currentStatus: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function toggle() {
    setLoading(true);
    const newStatus = currentStatus === "PUBLISHED" ? "ARCHIVED" : "PUBLISHED";
    try {
      const res = await fetch(`/api/mocks/${mockId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      toast.success(newStatus === "PUBLISHED" ? "Mock published!" : "Mock archived");
      router.refresh();
    } catch {
      toast.error("Failed to update status");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative group">
      <button
        onClick={toggle}
        disabled={loading}
        className={`p-2.5 rounded-lg border transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${
          currentStatus === "PUBLISHED"
            ? "bg-white/[0.04] border-white/10 hover:border-white/20"
            : "bg-white/[0.04] border-white/10 hover:border-white/20"
        }`}
      >
        {currentStatus === "PUBLISHED" ? (
          <Archive className="w-4 h-4 text-white/50" />
        ) : (
          <CheckCircle className="w-4 h-4 text-white/50" />
        )}
      </button>
      {/* Tooltip */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 border border-white/10 rounded-lg text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
        {currentStatus === "PUBLISHED" ? "Archive Mock" : "Publish Mock"}
        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-gray-900" />
      </div>
    </div>
  );
}
