"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { UserPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function EnrollStudentForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function enroll() {
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentEmail: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`${data.enrollment.student.name} enrolled!`);
      setEmail("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enrollment failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-surface p-4">
      <p className="text-xs font-semibold text-white/40 uppercase tracking-wide mb-3">Enroll a Student by Email</p>
      <div className="flex gap-2">
        <Input
          type="email"
          placeholder="student@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && enroll()}
          className="input-field"
        />
        <button
          onClick={enroll}
          disabled={loading || !email.trim()}
          className="btn-primary flex items-center gap-1.5 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
          Enroll
        </button>
      </div>
      <p className="text-xs text-white/25 mt-2">Student must have already signed up on VISION</p>
    </div>
  );
}
