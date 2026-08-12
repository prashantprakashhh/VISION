"use client";

import { useState } from "react";
import { Sparkles, User, ArrowRight, Info, Loader2, Star, Globe } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Persona } from "@/app/(student)/student/persona/page";

// Famous personality suggestions
const FAMOUS_SUGGESTIONS = [
  { name: "Albert Einstein", field: "Physics", era: "1879–1955" },
  { name: "Richard Feynman", field: "Physics", era: "1918–1988" },
  { name: "Nikola Tesla", field: "Electrical Engineering", era: "1856–1943" },
  { name: "Socrates", field: "Philosophy", era: "470–399 BC" },
  { name: "Carl Sagan", field: "Astronomy", era: "1934–1996" },
  { name: "Ada Lovelace", field: "Computing", era: "1815–1852" },
  { name: "Marie Curie", field: "Chemistry & Physics", era: "1867–1934" },
  { name: "Charles Darwin", field: "Biology", era: "1809–1882" },
  { name: "Alan Turing", field: "Computer Science", era: "1912–1954" },
  { name: "Leonardo da Vinci", field: "Science & Art", era: "1452–1519" },
  { name: "Stephen Hawking", field: "Cosmology", era: "1942–2018" },
  { name: "Nikola Bohr", field: "Quantum Physics", era: "1885–1962" },
];

const CUSTOM_EXAMPLES = [
  "A warm, storytelling professor who makes every concept feel like an adventure. She uses analogies from everyday life — cooking, gardening, travel — to explain even the most abstract ideas. She is patient, never makes you feel stupid, and always celebrates small wins.",
  "A sharp, no-nonsense military strategist who treats studying like mission planning. Direct, efficient, uses frameworks and checklists. Gets frustrated with excuses but deeply respects effort. Teaches through disciplined repetition and real-world examples from history.",
  "A cheerful Silicon Valley tech entrepreneur who believes learning should feel like building a startup. Iterative, fast-paced, loves MVPs. Asks \"what's the user story?\" for every concept. Makes you feel like the smartest person in the room.",
];

interface Props {
  subTab: "famous" | "custom";
  onSubTabChange: (t: "famous" | "custom") => void;
  onCreated: (persona: Persona) => void;
}

export function PersonaCreator({ subTab, onSubTabChange, onCreated }: Props) {
  const [inputText, setInputText] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatingStage, setGeneratingStage] = useState("");

  const STAGES = [
    "Researching personality...",
    "Building character profile...",
    "Crafting teaching style...",
    "Generating AI portrait...",
    "Finalizing persona...",
  ];

  const handleGenerate = async () => {
    const text = inputText.trim();
    if (!text) {
      toast.error(subTab === "famous" ? "Enter a famous person's name" : "Describe your ideal tutor");
      return;
    }
    if (subTab === "custom" && text.length < 30) {
      toast.error("Please write at least 30 characters describing your ideal tutor");
      return;
    }

    setGenerating(true);
    setGeneratingStage(STAGES[0]);

    // Animate through stages
    const stageInterval = setInterval(() => {
      setGeneratingStage((prev) => {
        const idx = STAGES.indexOf(prev);
        return STAGES[Math.min(idx + 1, STAGES.length - 1)];
      });
    }, 3500);

    try {
      const res = await fetch("/api/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: subTab === "famous" ? "FAMOUS" : "CUSTOM", input_text: text }),
      });

      clearInterval(stageInterval);

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Generation failed");
      }

      const persona: Persona = await res.json();
      setInputText("");
      onCreated(persona);
    } catch (e: unknown) {
      clearInterval(stageInterval);
      toast.error(e instanceof Error ? e.message : "Failed to generate persona");
    } finally {
      setGenerating(false);
      setGeneratingStage("");
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "rgba(79,126,248,0.06)", border: "1px solid rgba(79,126,248,0.14)" }}>
        {(["famous", "custom"] as const).map((t) => (
          <button
            key={t}
            onClick={() => { onSubTabChange(t); setInputText(""); }}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-1.5",
              subTab !== t && "text-white/35 hover:text-white/65"
            )}
            style={subTab === t ? {
              background: "linear-gradient(135deg, #f43f5e, #be123c)",
              color: "#fff",
              boxShadow: "0 2px 12px rgba(79,126,248,0.35)",
            } : undefined}
          >
            {t === "famous" ? <><Star className="w-3.5 h-3.5" /> Famous Personality</> : <><User className="w-3.5 h-3.5" /> Custom Persona</>}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Main input */}
        <div className="lg:col-span-3 card-surface p-6 space-y-5">
          {subTab === "famous" ? (
            <>
              <div>
                <label className="text-xs text-white/50 font-medium uppercase tracking-wider block mb-2">
                  Famous Person&apos;s Name
                </label>
                <input
                  className="input-field text-base"
                  placeholder="e.g. Richard Feynman, Albert Einstein, Socrates..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !generating && handleGenerate()}
                  disabled={generating}
                />
                <p className="text-xs text-white/30 mt-2 flex items-center gap-1">
                  <Info className="w-3 h-3" />
                  We use Google Search to deeply research this person and build the most authentic AI recreation
                </p>
              </div>
              <div>
                <p className="text-xs text-white/40 uppercase tracking-wider font-medium mb-3">Suggested Personalities</p>
                <div className="grid grid-cols-2 gap-2">
                  {FAMOUS_SUGGESTIONS.map((s) => (
                    <button
                      key={s.name}
                      onClick={() => setInputText(s.name)}
                      className={cn(
                        "text-left p-2.5 rounded-lg border transition-all duration-200 text-xs",
                        inputText === s.name
                          ? "text-white"
                          : "text-white/45 hover:text-white"
                      )}
                      style={inputText === s.name ? {
                        borderColor: "rgba(79,126,248,0.55)",
                        background: "rgba(79,126,248,0.12)",
                        boxShadow: "0 0 0 1px rgba(79,126,248,0.15)",
                      } : {
                        borderColor: "rgba(255,255,255,0.06)",
                        background: "rgba(255,255,255,0.02)",
                      }}
                    >
                      <span className="font-medium block" style={{ color: inputText === s.name ? "#fecdd3" : "rgba(244,210,216,0.75)" }}>{s.name}</span>
                      <span style={{ color: "rgba(200,208,240,0.28)" }}>{s.field} · {s.era}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="text-xs text-white/50 font-medium uppercase tracking-wider block mb-2">
                  Describe Your Ideal Tutor (5–10 lines)
                </label>
                <textarea
                  className="input-field min-h-[160px] resize-none leading-relaxed"
                  placeholder="Describe the personality, teaching style, background, and approach of your ideal tutor. The more specific and vivid, the more real they'll feel..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={generating}
                />
                <div className="flex items-center justify-between mt-1.5">
                  <p className="text-xs text-white/30 flex items-center gap-1">
                    <Info className="w-3 h-3" />
                    Min 30 characters · The more detail, the better the persona
                  </p>
                  <span className={cn("text-xs", inputText.length < 30 ? "text-white/30" : "text-white/50")}>
                    {inputText.length} chars
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-white/40 uppercase tracking-wider font-medium mb-2">Examples for inspiration</p>
                <div className="space-y-2">
                  {CUSTOM_EXAMPLES.map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => setInputText(ex)}
                      className="w-full text-left p-3 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.04] transition-all"
                    >
                      <p className="text-xs text-white/40 leading-relaxed line-clamp-2">{ex}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={generating || !inputText.trim()}
            className="btn-primary w-full justify-center gap-2 py-3 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="min-w-[200px] text-left">{generatingStage}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Persona
                <ArrowRight className="w-4 h-4 ml-auto" />
              </>
            )}
          </button>

          {generating && (
            <div className="space-y-2">
              <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(79,126,248,0.12)" }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: "85%",
                    background: "linear-gradient(90deg, #be123c, #fda4af)",
                    boxShadow: "0 0 8px rgba(79,126,248,0.60)",
                    animation: "shimmer 2s ease-in-out infinite",
                    backgroundSize: "200% 100%",
                  }}
                />
              </div>
              <p className="text-xs text-center" style={{ color: "rgba(200,208,240,0.30)" }}>
                This takes 15–30 seconds — we research deeply for authenticity
              </p>
            </div>
          )}
        </div>

        {/* How it works */}
        <div className="lg:col-span-2 space-y-3">
          <div className="card-surface p-5">
            <p className="text-xs text-white/50 uppercase tracking-wider font-medium mb-4">How It Works</p>
            <div className="space-y-3.5">
              {(subTab === "famous" ? [
                { step: "1", title: "Web Research", desc: "Gemini searches the internet for verified biographical data, teaching methods, speech patterns" },
                { step: "2", title: "Character Build", desc: "AI constructs an authentic personality profile with real mannerisms and philosophical worldview" },
                { step: "3", title: "Realistic AI Portrait", desc: "Gemini creates a photorealistic, SynthID-marked interpretation for the tutor profile" },
                { step: "4", title: "System Prompt", desc: "A 200-300 word instruction set is crafted to make the AI feel genuinely like this person" },
              ] : [
                { step: "1", title: "Character Design", desc: "Gemini crafts a unique personality with a real name, backstory, and distinctive voice" },
                { step: "2", title: "Teaching Style", desc: "A specific pedagogical approach is defined based on your description" },
                { step: "3", title: "Realistic AI Portrait", desc: "Gemini creates a photorealistic portrait matching the persona's age, character, and teaching style" },
                { step: "4", title: "Ready to Teach", desc: "Your custom tutor is live and ready for deep educational conversations" },
              ]).map(({ step, title, desc }) => (
                <div key={step} className="flex gap-3">
                  <div className="w-5 h-5 rounded-full bg-white/[0.08] border border-white/10 flex items-center justify-center text-[10px] font-bold text-white/50 shrink-0 mt-0.5">
                    {step}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white/70">{title}</p>
                    <p className="text-xs text-white/30 leading-relaxed mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card-surface p-4 border-white/[0.06]">
            <div className="flex items-center gap-2 mb-2">
              <Globe className="w-3.5 h-3.5 text-white/30" />
              <p className="text-xs text-white/40 font-medium">Research Quality</p>
            </div>
            <p className="text-xs text-white/30 leading-relaxed">
              Famous personalities are researched using Google Search grounding — pulling verified biographical data, documented quotes, and educational methodologies. Each persona is the most accurate AI representation possible.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
