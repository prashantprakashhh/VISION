"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
      toast.success(`${data.enrollment.student.name} enrolled`);
      setEmail("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enrollment failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="card-surface p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void enroll();
      }}
    >
      <label htmlFor="enroll-email" className="stat-label">Enrol a student</label>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          id="enroll-email"
          type="email"
          autoComplete="off"
          placeholder="student@school.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input-field min-w-0 flex-1"
        />
        <button type="submit" disabled={loading || !email.trim()} className="btn-primary shrink-0">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          Enrol
        </button>
      </div>
      <p className="mt-2 text-xs text-white/40">The student must already have a VISION account.</p>
    </form>
  );
}
