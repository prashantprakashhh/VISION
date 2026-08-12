"use client";

import { useState, useEffect, useCallback } from "react";
import { Bot, Plus, Sparkles, Star, Wand2, BookOpen, Zap } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PersonaCreator } from "@/components/persona/PersonaCreator";
import { PersonaCard } from "@/components/persona/PersonaCard";
import { PersonaChatWindow } from "@/components/persona/PersonaChatWindow";

export interface Persona {
  id: string;
  name: string;
  type: "FAMOUS" | "CUSTOM";
  description: string;
  image_url: string | null;
  traits: string[];
  teaching_style: string;
  famous_field: string | null;
  created_at: string;
}

type Tab = "my-personas" | "create";
type SubTab = "famous" | "custom";

export default function PersonaPage() {
  const [tab, setTab] = useState<Tab>("my-personas");
  const [subTab, setSubTab] = useState<SubTab>("famous");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatPersona, setChatPersona] = useState<Persona | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchPersonas = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/persona");
      if (r.ok) setPersonas(await r.json());
    } catch {
      toast.error("Failed to load personas");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPersonas(); }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this persona and all chat history?")) return;
    setDeleting(id);
    try {
      const r = await fetch(`/api/persona/${id}`, { method: "DELETE" });
      if (r.ok) {
        setPersonas((prev) => prev.filter((p) => p.id !== id));
        toast.success("Persona deleted");
      } else {
        toast.error("Failed to delete");
      }
    } finally {
      setDeleting(null);
    }
  };

  const handlePersonaCreated = (persona: Persona) => {
    setPersonas((prev) => [persona, ...prev]);
    setTab("my-personas");
    toast.success(`${persona.name} is ready to tutor you!`, { duration: 4000 });
  };

  const openChat = useCallback((persona: Persona) => {
    setChatPersona(persona);
  }, []);

  const handleCloseChat = useCallback(() => {
    setChatPersona(null);
  }, []);

  /* ── When a persona is open, render the full chat window ── */
  if (chatPersona) {
    return (
      <PersonaChatWindow
        persona={chatPersona}
        onBack={handleCloseChat}
      />
    );
  }

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="p-1.5 rounded-lg bg-white/[0.08] border border-white/10">
                <Bot className="w-5 h-5 text-white/70" />
              </div>
              <h1 className="text-2xl font-bold text-white">AI Tutor Personas</h1>
            </div>
            <p className="text-white/40 text-sm ml-9">
              Learn from legendary minds — recreated as your personal AI tutors
            </p>
          </div>
          <button
            onClick={() => setTab("create")}
            className="btn-primary text-xs gap-1.5 py-2 px-3.5"
          >
            <Plus className="w-3.5 h-3.5" />
            New Persona
          </button>
        </div>

        {/* Feature Highlights */}
        {tab === "my-personas" && personas.length === 0 && !loading && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 stagger-children">
            {[
              { icon: Star, title: "Famous Personalities", desc: "Learn from Einstein, Feynman, Socrates, Newton — deeply researched AI recreations" },
              { icon: Wand2, title: "Custom Characters", desc: "Describe your ideal tutor in 5-10 lines and we'll bring them to life" },
              { icon: Zap, title: "AI Portrait", desc: "Each persona gets a unique AI-generated portrait avatar" },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card-surface p-4 animate-fade-up">
                <div className="icon-box w-fit mb-3">
                  <Icon className="h-4 w-4 text-[#fda4af]" />
                </div>
                <p className="text-sm font-semibold text-white mb-1">{title}</p>
                <p className="text-xs leading-relaxed" style={{ color: "rgba(200,208,240,0.38)" }}>{desc}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="flex w-fit gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
          {(["my-personas", "create"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-200",
                tab === t ? "text-white" : "text-white/35 hover:text-white/65"
              )}
              style={tab === t ? {
                background: "linear-gradient(135deg, #f43f5e, #be123c)",
                boxShadow: "0 2px 12px rgba(79,126,248,0.35)",
              } : undefined}
            >
              {t === "my-personas" ? (
                <span className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  My Personas{personas.length > 0 && <span className="ml-1 text-xs opacity-70">({personas.length})</span>}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Create New
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === "my-personas" ? (
          <div>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="card-surface p-5 animate-pulse">
                    <div className="w-16 h-16 rounded-full bg-white/[0.06] mb-4" />
                    <div className="h-4 bg-white/[0.06] rounded mb-2 w-2/3" />
                    <div className="h-3 bg-white/[0.04] rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : personas.length === 0 ? (
              <div className="text-center py-20 rounded-2xl border border-dashed border-white/10 bg-white/[0.01]">
                <div className="inline-flex p-5 rounded-full bg-white/[0.04] border border-white/[0.08] mb-4">
                  <Bot className="w-10 h-10 text-white/20" />
                </div>
                <p className="text-white/50 font-semibold mb-1">No personas yet</p>
                <p className="text-white/30 text-sm mb-5">Create your first AI tutor persona</p>
                <button onClick={() => setTab("create")} className="btn-primary text-sm gap-1.5">
                  <Plus className="w-4 h-4" />
                  Create Persona
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {personas.map((p) => (
                  <PersonaCard
                    key={p.id}
                    persona={p}
                    onChat={() => openChat(p)}
                    onDelete={() => handleDelete(p.id)}
                    deleting={deleting === p.id}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <PersonaCreator
            subTab={subTab}
            onSubTabChange={setSubTab}
            onCreated={handlePersonaCreated}
          />
        )}
    </div>
  );
}

