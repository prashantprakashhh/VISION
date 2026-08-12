"use client";

import { useState } from "react";
import { GraduationCap, BookOpen, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { VisionMark } from "@/components/brand/VisionMark";

const ROLES = [
  {
    id: "STUDENT",
    label: "Student",
    description: "Take assigned mock exams, track your scores, and improve with AI-powered practice.",
    icon: GraduationCap,
    redirect: "/student/dashboard",
  },
  {
    id: "TEACHER",
    label: "Teacher",
    description: "Create mock exams from web search or documents, assign them to students, and track results.",
    icon: BookOpen,
    redirect: "/teacher/dashboard",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  async function selectRole(roleId: string, redirect: string) {
    setLoading(roleId);
    try {
      const res = await fetch("/api/auth/set-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleId }),
      });
      if (!res.ok) throw new Error("Failed to set role");
      router.replace(redirect);
      router.refresh();
    } catch (err) {
      console.error("Role selection failed:", err);
      setLoading(null);
      alert("Failed to set role. Please try again.");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 text-white">
      <div className="w-full max-w-xl">
        <div className="text-center mb-10">
          <VisionMark className="mx-auto mb-5 h-24 w-28" />
          <h1 className="text-3xl font-bold text-white">Welcome to VISION</h1>
          <p className="text-white/40 mt-2 text-sm">Choose your role to get started. This cannot be changed later.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ROLES.map(({ id, label, description, icon: Icon, redirect }) => (
            <button
              key={id}
              onClick={() => selectRole(id, redirect)}
              disabled={loading !== null}
              className="card-interactive group relative p-6 text-left transition-all duration-200 disabled:opacity-50"
            >
              <div className="icon-box mb-4 h-11 w-11">
                <Icon className="h-5 w-5 text-[#fda4af]" />
              </div>
              <h3 className="text-base font-semibold text-white mb-1">{label}</h3>
              <p className="text-sm text-white/40 leading-relaxed">{description}</p>
              {loading === id ? (
                <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/80 backdrop-blur-sm">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                loading === null && (
                  <ArrowRight className="absolute bottom-5 right-5 w-4 h-4 text-white/20 group-hover:text-white/50 transition-colors" />
                )
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
