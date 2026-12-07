"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { FormStep, GenerationProgress } from "@/components/curriculum/BuilderParts";
import { errorMessage, type Persona, type PersonaType } from "@/components/persona/types";
import { cn } from "@/lib/utils";

const FAMOUS_GROUPS: Array<{ label: string; people: Array<{ name: string; note: string }> }> = [
  {
    label: "Physics & Mathematics",
    people: [
      { name: "Richard Feynman", note: "Physics · intuition first" },
      { name: "Albert Einstein", note: "Physics · thought experiments" },
      { name: "Srinivasa Ramanujan", note: "Mathematics · pattern finding" },
      { name: "Isaac Newton", note: "Mechanics · first principles" },
      { name: "Emmy Noether", note: "Algebra · symmetry" },
      { name: "C. V. Raman", note: "Optics · experiment" },
    ],
  },
  {
    label: "Life & Chemistry",
    people: [
      { name: "Marie Curie", note: "Chemistry · persistence" },
      { name: "Charles Darwin", note: "Biology · observation" },
      { name: "Jagadish Chandra Bose", note: "Biophysics · instruments" },
      { name: "Rosalind Franklin", note: "Chemistry · evidence" },
    ],
  },
  {
    label: "Ideas, Computing & History",
    people: [
      { name: "Socrates", note: "Philosophy · questioning" },
      { name: "A. P. J. Abdul Kalam", note: "Engineering · mentorship" },
      { name: "Ada Lovelace", note: "Computing · imagination" },
      { name: "Alan Turing", note: "Computer science · logic" },
      { name: "Carl Sagan", note: "Astronomy · wonder" },
      { name: "Rabindranath Tagore", note: "Literature · curiosity" },
    ],
  },
];

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "Economics", "English"];
const TONES = ["Patient", "Socratic", "Storyteller", "Strict", "Playful", "Exam-focused", "Encouraging", "Concise"];
const MAX_TONES = 4;
const BRIEF_MIN = 40;
const BRIEF_MAX = 2000;

const BRIEF_EXAMPLES = [
  "A retired ISRO engineer who explains physics through rockets, satellites and launch-day stories. Calm, precise, and insists you draw a diagram before touching an equation.",
  "A sharp, warm chemistry teacher who runs every concept like a kitchen experiment. Uses everyday analogies, celebrates good questions and never lets a mistake go unexplained.",
  "A board-exam coach who has marked thousands of papers. Direct and practical: shows exactly what examiners reward, then drills you with quick questions until it sticks.",
];

const STAGES: Record<PersonaType, string[]> = {
  FAMOUS: ["Researching documented sources", "Drafting the character brief", "Calibrating teaching style", "Painting the portrait", "Final checks"],
  CUSTOM: ["Designing the character", "Writing their voice", "Defining the teaching method", "Painting the portrait", "Final checks"],
};

export function PersonaCreator({ onCreated }: { onCreated: (persona: Persona) => void }) {
  const [type, setType] = useState<PersonaType>("FAMOUS");
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [subject, setSubject] = useState<string | null>(null);
  const [tone, setTone] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);

  const input = type === "FAMOUS" ? name.trim() : brief.trim();
  const valid = type === "FAMOUS" ? input.length >= 2 && input.length <= 80 : input.length >= BRIEF_MIN && input.length <= BRIEF_MAX;

  const toggleTone = (value: string) =>
    setTone((current) => (current.includes(value) ? current.filter((item) => item !== value) : current.length >= MAX_TONES ? current : [...current, value]));

  const generate = async () => {
    if (!valid || generating) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, input_text: input, subject: subject ?? undefined, tone: type === "CUSTOM" ? tone : [] }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, "The tutor couldn't be generated. Please try again."));
      const persona: Persona = await res.json();
      setName("");
      setBrief("");
      setTone([]);
      setSubject(null);
      onCreated(persona);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The tutor couldn't be generated.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <FormStep index={1} title="Who should teach you?" hint="Recreate a documented historical mind, or design an original tutor from a brief.">
          <div className="segmented mb-5" role="tablist">
            {(["FAMOUS", "CUSTOM"] as const).map((value) => (
              <button key={value} type="button" role="tab" aria-selected={type === value} data-active={type === value} onClick={() => setType(value)} disabled={generating}>
                {value === "FAMOUS" ? "Historical mind" : "Original character"}
              </button>
            ))}
          </div>

          {type === "FAMOUS" ? (
            <div className="space-y-5">
              <label className="block">
                <span className="mb-2 block text-xs font-medium text-neutral-400">Full name</span>
                <span className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" />
                  <input
                    className="input-field pl-9"
                    placeholder="e.g. Richard Feynman"
                    value={name}
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && generate()}
                    disabled={generating}
                  />
                </span>
                <span className="mt-2 block text-[11.5px] text-neutral-500">We research documented sources, so their explanations, methods and quotes stay faithful to the real person.</span>
              </label>
              {FAMOUS_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="eyebrow mb-2">{group.label}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {group.people.map((person) => (
                      <button
                        key={person.name}
                        type="button"
                        onClick={() => setName(person.name)}
                        disabled={generating}
                        data-active={name === person.name}
                        className={cn(
                          "rounded-lg border px-3 py-2.5 text-left transition-colors duration-150",
                          name === person.name ? "border-brand bg-brand/10" : "border-line hover:border-line-hover hover:bg-surface-2",
                        )}
                      >
                        <span className="block text-[13px] font-medium text-white">{person.name}</span>
                        <span className="block text-[11px] text-neutral-500">{person.note}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              <label className="block">
                <span className="mb-2 flex items-center justify-between text-xs font-medium text-neutral-400">
                  Describe your tutor
                  <span className={cn("tabular", input.length > 0 && input.length < BRIEF_MIN ? "text-brand-ink" : "text-neutral-600")}>{brief.length}/{BRIEF_MAX}</span>
                </span>
                <textarea
                  className="input-field min-h-[150px] resize-y leading-relaxed"
                  placeholder="Background, personality, how they explain things, what they expect from you…"
                  value={brief}
                  maxLength={BRIEF_MAX}
                  onChange={(event) => setBrief(event.target.value)}
                  disabled={generating}
                />
                <span className="mt-2 block text-[11.5px] text-neutral-500">At least {BRIEF_MIN} characters. Specific details (a career, a habit, a favourite analogy) make a more convincing tutor.</span>
              </label>
              <div>
                <p className="eyebrow mb-2">Start from an example</p>
                <div className="space-y-2">
                  {BRIEF_EXAMPLES.map((example) => (
                    <button key={example} type="button" onClick={() => setBrief(example)} disabled={generating} className="w-full rounded-lg border border-line px-3 py-2.5 text-left text-[12.5px] leading-relaxed text-neutral-400 transition-colors hover:border-line-hover hover:text-neutral-200">
                      {example}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="eyebrow mb-2">Tone <span className="normal-case tracking-normal text-neutral-600">· up to {MAX_TONES}</span></p>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((value) => (
                    <button key={value} type="button" className="chip" data-active={tone.includes(value)} onClick={() => toggleTone(value)} disabled={generating}>{value}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </FormStep>

        <FormStep index={2} title="Subject focus" hint="Optional. Tutors adapt to any subject, but a focus sharpens their examples.">
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((value) => (
              <button key={value} type="button" className="chip" data-active={subject === value} onClick={() => setSubject(subject === value ? null : value)} disabled={generating}>{value}</button>
            ))}
          </div>
        </FormStep>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card-surface p-5">
          <p className="eyebrow mb-3">Summary</p>
          <dl className="space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-4"><dt className="text-neutral-500">Type</dt><dd className="text-white">{type === "FAMOUS" ? "Historical mind" : "Original character"}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-neutral-500">{type === "FAMOUS" ? "Person" : "Brief"}</dt><dd className="truncate text-right text-white">{type === "FAMOUS" ? name.trim() || "—" : brief.trim() ? `${brief.trim().length} chars` : "—"}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-neutral-500">Subject</dt><dd className="text-white">{subject ?? "Any"}</dd></div>
            {type === "CUSTOM" && <div className="flex justify-between gap-4"><dt className="text-neutral-500">Tone</dt><dd className="truncate text-right text-white">{tone.join(", ") || "Model's choice"}</dd></div>}
          </dl>
          <button type="button" onClick={generate} disabled={!valid || generating} className="btn-primary mt-5 w-full justify-center gap-2 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-40">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? "Creating tutor…" : "Create tutor"}
            {!generating && <ArrowRight className="ml-auto h-4 w-4" />}
          </button>
          <p className="mt-3 text-[11px] leading-relaxed text-neutral-600">Usually 15–40 seconds. Portraits are AI-generated interpretations, not photographs.</p>
        </div>
        <GenerationProgress stages={STAGES[type]} active={generating} intervalMs={6000} />
      </aside>
    </div>
  );
}
