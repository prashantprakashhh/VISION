"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function MarkAllReadButton() {
  const router = useRouter();

  async function markAll() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    toast.success("All marked as read");
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={markAll}>Mark all read</Button>
  );
}
