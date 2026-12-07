"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/dashboard/EmptyState";

interface Student { id: string; name: string; email: string }

export function AssignForm({ mockId, students, assignedIds }: { mockId: string; students: Student[]; assignedIds: string[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);

  const available = students.filter((student) => !assignedIds.includes(student.id));
  const allSelected = available.length > 0 && selected.length === available.length;

  function toggle(id: string) {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  }

  async function assign() {
    if (selected.length === 0) { toast.error("Select at least one student"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mockId, studentIds: selected, dueDate: dueDate || null }),
      });
      if (!res.ok) throw new Error("Failed to assign");
      toast.success(`Assigned to ${selected.length} student${selected.length === 1 ? "" : "s"}`);
      router.push(`/teacher/mocks/${mockId}`);
    } catch {
      toast.error("Assignment failed");
    } finally {
      setLoading(false);
    }
  }

  if (students.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No enrolled students"
        description="Enrol students first, then come back to assign this mock."
        action={<Link href="/teacher/students" className="btn-primary">Enrol students</Link>}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <p className="stat-label">{selected.length} of {available.length} selected</p>
          {available.length > 0 ? (
            <button
              type="button"
              onClick={() => setSelected(allSelected ? [] : available.map((student) => student.id))}
              className="text-xs font-semibold text-white/60 transition-colors hover:text-white"
            >
              {allSelected ? "Clear" : "Select all"}
            </button>
          ) : null}
        </div>
        <ul className="divide-y divide-line">
          {students.map((s) => {
            const isAssigned = assignedIds.includes(s.id);
            const isSelected = selected.includes(s.id);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => !isAssigned && toggle(s.id)}
                  disabled={isAssigned}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors",
                    isAssigned ? "cursor-default opacity-50" : isSelected ? "bg-brand/10" : "hover:bg-surface-2",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{s.name}</p>
                    <p className="truncate text-xs text-white/40">{s.email}</p>
                  </div>
                  {isAssigned ? (
                    <span className="badge shrink-0">Assigned</span>
                  ) : (
                    <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors", isSelected ? "border-brand bg-brand text-white" : "border-line-hover")}>
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <label htmlFor="assign-due" className="stat-label mb-2 block">Due date (optional)</label>
        <input id="assign-due" type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field [color-scheme:dark]" />
      </div>

      <button type="button" onClick={assign} disabled={loading || selected.length === 0} className="btn-primary w-full">
        {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Assigning…</> : `Assign to ${selected.length} student${selected.length !== 1 ? "s" : ""}`}
      </button>
    </div>
  );
}
