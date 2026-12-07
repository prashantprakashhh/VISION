"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

export function PublishMockButton({ mockId, currentStatus }: { mockId: string; currentStatus: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const published = currentStatus === "PUBLISHED";

  async function toggle() {
    setLoading(true);
    const newStatus = published ? "ARCHIVED" : "PUBLISHED";
    try {
      const res = await fetch(`/api/mocks/${mockId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      toast.success(newStatus === "PUBLISHED" ? "Mock published" : "Mock archived");
      router.refresh();
    } catch {
      toast.error("Failed to update status");
    } finally {
      setLoading(false);
    }
  }

  const Icon = loading ? Loader2 : published ? Archive : Send;

  return (
    <button type="button" onClick={toggle} disabled={loading} className={published ? "btn-ghost" : "btn-primary"}>
      <Icon className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
      {published ? "Archive" : "Publish"}
    </button>
  );
}
