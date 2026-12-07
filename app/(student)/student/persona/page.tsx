"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Plus, Quote, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PersonaCard } from "@/components/persona/PersonaCard";
import { PersonaChatWindow } from "@/components/persona/PersonaChatWindow";
import { PersonaCreator } from "@/components/persona/PersonaCreator";
import { errorMessage, type Persona } from "@/components/persona/types";

type View = "tutors" | "create";

const HIGHLIGHTS = [
  { icon: BookOpenCheck, title: "Grounded in your course", body: "Answers draw on documents your teachers attached and cite them inline." },
  { icon: Sparkles, title: "Aware of your gaps", body: "Tutors see your target exam and weakest concepts, and pitch explanations to match." },
  { icon: Quote, title: "Faithful voices", body: "Historical minds are researched from documented sources. No invented quotes." },
];

export default function PersonaPage({ searchParams }: { searchParams: Promise<{ tutor?: string }> }) {
  const { tutor } = use(searchParams);
  const router = useRouter();
  const [view, setView] = useState<View>("tutors");
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/persona", { cache: "no-store" });
      if (!res.ok) throw new Error(await errorMessage(res, "Couldn't load your tutors."));
      const list: Persona[] = await res.json();
      setPersonas(list);
      if (list.length === 0) setView("create");
    } catch (error) {
      setPersonas([]);
      toast.error(error instanceof Error ? error.message : "Couldn't load your tutors.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const open = (id: string) => router.push(`/student/persona?tutor=${encodeURIComponent(id)}`, { scroll: false });
  const close = () => {
    router.push("/student/persona", { scroll: false });
    void load();
  };

  const remove = async (persona: Persona) => {
    setDeleting(persona.id);
    try {
      const res = await fetch(`/api/persona/${persona.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await errorMessage(res, "Couldn't delete that tutor."));
      setPersonas((current) => current?.filter((item) => item.id !== persona.id) ?? null);
      toast.success(`${persona.name} removed`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete that tutor.");
    } finally {
      setDeleting(null);
    }
  };

  const created = (persona: Persona) => {
    setPersonas((current) => [persona, ...(current ?? [])]);
    setView("tutors");
    toast.success(`${persona.name} is ready to teach`);
    open(persona.id);
  };

  const active = tutor ? personas?.find((persona) => persona.id === tutor) : undefined;
  if (active) return <PersonaChatWindow key={active.id} persona={active} onBack={close} />;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="animate-fade-up">
          <p className="eyebrow eyebrow-red mb-2">AI tutors</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Learn with a mind you admire</h1>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-neutral-400">
            Recreate a documented historical mind or design your own tutor. Each one teaches in its own voice, is aware of your syllabus, and keeps your conversations.
          </p>
        </div>
        <div className="segmented shrink-0" role="tablist">
          <button type="button" role="tab" aria-selected={view === "tutors"} data-active={view === "tutors"} onClick={() => setView("tutors")}>
            Your tutors{personas && personas.length > 0 ? <span className="ml-1.5 tabular text-neutral-500">{personas.length}</span> : null}
          </button>
          <button type="button" role="tab" aria-selected={view === "create"} data-active={view === "create"} onClick={() => setView("create")}>
            <Plus className="mr-1 inline h-3.5 w-3.5" />Create
          </button>
        </div>
      </header>

      {view === "create" ? (
        <div className="space-y-6">
          {personas?.length === 0 && (
            <div className="grid gap-3 sm:grid-cols-3">
              {HIGHLIGHTS.map(({ icon: Icon, title, body }, index) => (
                <div key={title} className="card-surface animate-fade-up p-4" style={{ animationDelay: `${index * 70}ms` }}>
                  <span className="icon-box mb-3 w-fit"><Icon className="h-4 w-4 text-brand-ink" /></span>
                  <p className="text-[13px] font-semibold text-white">{title}</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">{body}</p>
                </div>
              ))}
            </div>
          )}
          <PersonaCreator onCreated={created} />
        </div>
      ) : personas === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-64 rounded-2xl" />)}
        </div>
      ) : personas.length === 0 ? (
        <div className="card-surface flex flex-col items-center px-6 py-16 text-center">
          <p className="text-[15px] font-semibold text-white">No tutors yet</p>
          <p className="mt-1 text-[13px] text-neutral-500">Create your first tutor to start learning.</p>
          <button type="button" onClick={() => setView("create")} className="btn-primary mt-5 gap-1.5 text-sm"><Plus className="h-4 w-4" />Create a tutor</button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {personas.map((persona, index) => (
            <div key={persona.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
              <PersonaCard persona={persona} onOpen={() => open(persona.id)} onDelete={() => remove(persona)} deleting={deleting === persona.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
