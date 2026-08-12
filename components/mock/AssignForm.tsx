"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Student { id: string; name: string; email: string }

export function AssignForm({ mockId, students, assignedIds }: { mockId: string; students: Student[]; assignedIds: string[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);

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
      toast.success(`Assigned to ${selected.length} student(s)!`);
      router.push(`/teacher/mocks/${mockId}`);
    } catch {
      toast.error("Assignment failed");
    } finally {
      setLoading(false);
    }
  }

  if (students.length === 0) {
    return (
      <div className="text-center py-12 border-2 border-dashed border-white/10 rounded-2xl">
        <Users className="w-8 h-8 text-white/20 mx-auto mb-2" />
        <p className="text-white/50 font-medium text-sm">No enrolled students</p>
        <p className="text-xs text-white/30 mt-1">Go to Students page to enroll students first</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card-surface divide-y divide-white/[0.06]">
        {students.map((s) => {
          const isAssigned = assignedIds.includes(s.id);
          const isSelected = selected.includes(s.id);
          return (
            <button
              key={s.id}
              onClick={() => !isAssigned && toggle(s.id)}
              disabled={isAssigned}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-all ${isAssigned ? "opacity-40 cursor-default" : isSelected ? "bg-white/[0.06]" : "hover:bg-white/[0.02]"}`}
            >
              <div>
                <p className="text-sm font-medium text-white">{s.name}</p>
                <p className="text-xs text-white/40">{s.email}</p>
              </div>
              {isAssigned ? (
                <Badge variant="outline" className="text-xs bg-white/[0.04] text-white/30 border-white/10">Assigned</Badge>
              ) : isSelected ? (
                <CheckCircle className="w-4 h-4 text-white/70" />
              ) : (
                <div className="w-4 h-4 rounded-full border border-white/20" />
              )}
            </button>
          );
        })}
      </div>

      <div>
        <label className="text-xs font-medium text-white/40 block mb-1.5">Due Date (optional)</label>
        <Input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field" />
      </div>

      <button
        onClick={assign}
        disabled={loading || selected.length === 0}
        className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Assigning...</> : `Assign to ${selected.length} Student${selected.length !== 1 ? "s" : ""}`}
      </button>
    </div>
  );
}

