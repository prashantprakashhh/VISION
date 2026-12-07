"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const ROLES = [
  { value: "STUDENT", label: "Student" },
  { value: "TEACHER", label: "Teacher" },
  { value: "ADMIN", label: "Admin" },
];

export function RoleChanger({ userId, currentRole }: { userId: string; currentRole: string }) {
  const router = useRouter();
  const [role, setRole] = useState(currentRole);
  const [loading, setLoading] = useState(false);

  async function changeRole(newRole: string) {
    if (!newRole || newRole === role) return;
    const previous = role;
    setRole(newRole);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId, role: newRole }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success(`Role updated to ${newRole.toLowerCase()}`);
      router.refresh();
    } catch {
      setRole(previous);
      toast.error("Failed to update role");
    } finally {
      setLoading(false);
    }
  }

  return (
    <select
      aria-label="Change role"
      value={role}
      onChange={(event) => void changeRole(event.target.value)}
      disabled={loading}
      className="input-field !min-h-8 w-28 !py-1 !text-xs [color-scheme:dark]"
    >
      {ROLES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
  );
}
