"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Puzzle, X, ChevronRight, Eye, Lightbulb, RefreshCw, Zap, Trophy, Target, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";

/* ── Riddles ─────────────────────────────────────────────────────────────── */
interface Riddle {
  category: string;
  question: string;
  hint?: string;
  answer: string;
  explanation: string;
}

/* ── Interactive challenges (MCQ) ───────────────────────────────────────── */
interface Challenge {
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

const CHALLENGES: Challenge[] = [
  { category: "Biology", question: "What is the powerhouse of the cell?", options: ["Nucleus", "Mitochondria", "Ribosome", "Lysosome"], correctIndex: 1, explanation: "Mitochondria produce ATP via oxidative phosphorylation, supplying ~95% of a cell's energy needs. They have their own DNA — evidence of ancient endosymbiosis." },
  { category: "Physics", question: "Approximately how fast does light travel in a vacuum?", options: ["3×10⁶ m/s", "3×10⁸ m/s", "3×10¹⁰ m/s", "3×10¹² m/s"], correctIndex: 1, explanation: "c ≈ 299,792,458 m/s ≈ 3×10⁸ m/s. This is an absolute cosmic speed limit per Einstein's Special Relativity — nothing with mass can reach it." },
  { category: "Chemistry", question: "Which element has the highest electronegativity?", options: ["Oxygen", "Chlorine", "Nitrogen", "Fluorine"], correctIndex: 3, explanation: "Fluorine (F) has the highest electronegativity at 3.98 on the Pauling scale. Its small atomic radius and 7 valence electrons create an intense pull on shared electrons." },
  { category: "Math", question: "What is the binary representation of decimal 10?", options: ["0101", "1010", "1100", "0110"], correctIndex: 1, explanation: "10 = 8 + 2 = 2³ + 2¹ → 1010 in binary. Binary uses powers of 2: 8-4-2-1. Place a 1 where a power is used: 1·8 + 0·4 + 1·2 + 0·1 = 10." },
  { category: "Astronomy", question: "Which planet has the most confirmed moons?", options: ["Jupiter", "Saturn", "Uranus", "Neptune"], correctIndex: 1, explanation: "Saturn has 146 confirmed moons (2024 count), overtaking Jupiter's 95. Saturn's massive gravity and wide ring system creates conditions for capturing small bodies." },
  { category: "Biology", question: "What is the most abundant protein in the human body?", options: ["Haemoglobin", "Collagen", "Albumin", "Keratin"], correctIndex: 1, explanation: "Collagen makes up ~30% of total body protein. It provides structural support for skin, bones, tendons, and cartilage. There are 28 known types of collagen." },
  { category: "Chemistry", question: "What is Avogadro's number?", options: ["6.022 × 10²¹", "6.022 × 10²³", "9.109 × 10²³", "6.022 × 10²⁵"], correctIndex: 1, explanation: "Avogadro's number (Nₐ) = 6.022 × 10²³ particles/mol. This means one mole of any substance contains exactly this many atoms, molecules, or ions." },
  { category: "Physics", question: "Which law states that energy cannot be created or destroyed?", options: ["Newton's First Law", "Boyle's Law", "First Law of Thermodynamics", "Ohm's Law"], correctIndex: 2, explanation: "The First Law of Thermodynamics (conservation of energy): ΔU = Q − W. The total energy of an isolated system remains constant — it only converts from one form to another." },
  { category: "History", question: "Who wrote 'On the Origin of Species'?", options: ["Louis Pasteur", "Gregor Mendel", "Charles Darwin", "Alfred Wallace"], correctIndex: 2, explanation: "Charles Darwin published 'On the Origin of Species' in 1859, proposing natural selection as the mechanism of evolution. Alfred Wallace independently developed similar ideas." },
  { category: "Math", question: "What is the pH of pure water at 25°C?", options: ["5", "6", "7", "8"], correctIndex: 2, explanation: "Pure water at 25°C has pH = 7 (neutral). pH = -log₁₀[H⁺]. Water auto-ionizes: H₂O ⇌ H⁺ + OH⁻, with [H⁺] = [OH⁻] = 10⁻⁷ M." },
  { category: "Biology", question: "Which is the largest organ in the human body?", options: ["Liver", "Brain", "Skin", "Lung"], correctIndex: 2, explanation: "Skin (integumentary system) is the largest organ at ~2m² and ~3.6kg in adults. It regulates temperature, prevents infection, synthesises Vitamin D, and provides sensation." },
  { category: "Physics", question: "What type of electromagnetic radiation has the shortest wavelength?", options: ["Radio waves", "Infrared", "Ultraviolet", "Gamma rays"], correctIndex: 3, explanation: "Gamma rays have wavelengths <10⁻¹¹ m and the highest frequency and energy in the electromagnetic spectrum. They are emitted during nuclear decay and are deeply penetrating." },
  { category: "Chemistry", question: "What does 'pH' stand for?", options: ["Potential of Hydrogen", "Partial Hydrogen", "Power of Hydroxide", "Proton Hydrogen"], correctIndex: 0, explanation: "pH = 'potential of hydrogen' (from French pouvoir hydrogène). It measures the concentration of H⁺ ions: pH = -log₁₀[H⁺]. Scales from 0 (most acidic) to 14 (most basic)." },
  { category: "Math", question: "How many sides does a dodecagon have?", options: ["8", "10", "12", "14"], correctIndex: 2, explanation: "Dodeca- (Greek: twelve) + -gon (angle). A dodecagon has 12 sides, 12 angles. Interior angles sum to (12-2)×180° = 1800°. Each interior angle of a regular dodecagon = 150°." },
  { category: "Biology", question: "How many base pairs does human DNA contain (approximate)?", options: ["3 million", "300 million", "3 billion", "3 trillion"], correctIndex: 2, explanation: "The human haploid genome contains ~3.2 billion base pairs across 23 chromosomes. If all DNA from one cell were stretched out, it would be ~2 metres long — packed into a 6μm nucleus." },
  { category: "Physics", question: "What is the SI unit of electric capacitance?", options: ["Ohm", "Farad", "Henry", "Watt"], correctIndex: 1, explanation: "The Farad (F) is named after Michael Faraday. C = Q/V: 1 Farad means storing 1 coulomb of charge per volt of potential difference. Practical capacitors are usually μF or pF scale." },
  { category: "History of Science", question: "Who first proposed the heliocentric model in modern Europe?", options: ["Galileo Galilei", "Johannes Kepler", "Nicolaus Copernicus", "Tycho Brahe"], correctIndex: 2, explanation: "Nicolaus Copernicus proposed heliocentrism in 'De revolutionibus orbium coelestium' (1543). Galileo later provided observational support with his telescope ~1610." },
  { category: "Chemistry", question: "What is the chemical symbol for Gold?", options: ["Go", "Gd", "Gl", "Au"], correctIndex: 3, explanation: "Au comes from 'Aurum', the Latin word for gold. The element has atomic number 79. Au is chemically inert (corrosion-resistant), malleable, and an excellent electrical conductor." },
  { category: "Biology", question: "What process converts glucose to pyruvate in cells?", options: ["Krebs cycle", "Glycolysis", "Photosynthesis", "Beta-oxidation"], correctIndex: 1, explanation: "Glycolysis (Greek: glykys=sweet, lysis=splitting) occurs in the cytoplasm, converts 1 glucose → 2 pyruvate + 2 ATP + 2 NADH. It's anaerobic — no oxygen required." },
  { category: "Math", question: "What is the derivative of sin(x)?", options: ["cos(x)", "-cos(x)", "-sin(x)", "tan(x)"], correctIndex: 0, explanation: "d/dx[sin(x)] = cos(x). This can be proven from the limit definition of derivatives. The chain rule extends this: d/dx[sin(f(x))] = f'(x)·cos(f(x))." },
];

const RIDDLES: Riddle[] = [
  { category: "Physics", question: "I have no mass, travel at the universe's speed limit, and carry information across galaxies. What am I?", hint: "Einstein wrote about my limit.", answer: "A photon (light particle)", explanation: "Photons are massless particles that travel at c ≈ 3×10⁸ m/s — the cosmic speed limit. They carry electromagnetic energy across the universe." },
  { category: "Math", question: "I am always equal to myself squared divided by myself. What number am I? (There are two answers.)", hint: "Think: x = x²/x. Simplify.", answer: "0 and 1", explanation: "Only 0 and 1 satisfy n² = n. These are called idempotents — multiplying them by themselves yields the same number." },
  { category: "Biology", question: "I am the only human organ that can regenerate up to 75% of itself within weeks. I filter 1.5 litres of blood per minute. What am I?", hint: "Greek mythology: Prometheus had one eaten daily.", answer: "The liver", explanation: "The liver has extraordinary regenerative capacity. Hepatocytes proliferate rapidly after partial resection, restoring function within 6–8 weeks." },
  { category: "Chemistry", question: "I am the only metal that is liquid at room temperature, yet I am non-toxic enough to replace mercury in thermometers. What am I?", hint: "My symbol is Ga, atomic number 31.", answer: "Gallium", explanation: "Gallium melts at just 29.76°C — below body temperature. Unlike mercury, it is non-toxic and used in semiconductors, LEDs, and electronics." },
  { category: "Logic", question: "A bat and ball cost $1.10. The bat costs exactly $1 more than the ball. How much does the ball cost?", hint: "Most people say 10 cents — that's wrong.", answer: "$0.05 (5 cents)", explanation: "Let ball = x. Bat = x + 1. x + (x+1) = 1.10 → 2x = 0.10 → x = 0.05. The bat is $1.05. Classic cognitive bias trap." },
  { category: "History", question: "I fought in a war, invented a programming language, and cracked a code that saved millions of lives — yet I was chemically castrated by my own government. Who am I?", hint: "A 2014 film with Benedict Cumberbatch depicted my life.", answer: "Alan Turing", explanation: "Turing broke Nazi Enigma cipher (WWII), invented the Turing Machine (foundation of computing). He was persecuted for homosexuality and died in 1954." },
  { category: "Physics", question: "Schrodinger's cat is in a box. Before you open it, is the cat alive, dead, or both?", hint: "This is a thought experiment about quantum superposition.", answer: "Both — in superposition", explanation: "Until observed, quantum systems exist in superposition. The cat's state 'collapses' only upon observation — illustrating the Copenhagen interpretation." },
  { category: "Math", question: "What is the next number: 1, 1, 2, 3, 5, 8, 13, 21, ___?", hint: "Found in sunflower spirals, nautilus shells, and stock charts.", answer: "34", explanation: "Fibonacci sequence: each term is the sum of the two preceding. The ratio of consecutive terms approaches φ ≈ 1.618 — the Golden Ratio." },
  { category: "Astronomy", question: "I am 1,300 times larger than Earth by volume, yet you could float in a bathtub filled with me. What planet am I?", hint: "I have iconic rings and 146 known moons.", answer: "Saturn", explanation: "Saturn's mean density is ~0.69 g/cm³ — less than water (1 g/cm³). The only planet in the solar system that would float in water." },
  { category: "Logic", question: "I have cities but no houses, mountains but no trees, water but no fish, and roads but no cars. What am I?", hint: "You use me to navigate the real world.", answer: "A map", explanation: "A map uses symbols and labels without the physical objects they represent. It's a model of reality, not reality itself." },
  { category: "Math", question: "If you fold a piece of paper in half 42 times, would the stack reach the Moon?", hint: "Exponential growth: 2^42.", answer: "Yes — it would reach the Moon", explanation: "Paper ≈ 0.1mm. Folding 42 times: 0.1 × 2^42 mm ≈ 440,000 km. The Moon is ~384,400 km away. Exponential growth is staggering." },
  { category: "History & Science", question: "She was the first person to win two Nobel Prizes in two different sciences. Who was she?", hint: "She discovered two elements: polonium and radium.", answer: "Marie Curie", explanation: "Marie Curie won Nobel in Physics (1903) and Chemistry (1911). She remains the only person to win Nobel Prizes in two different scientific fields." },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const CATEGORY_COLORS: Record<string, string> = {
  Physics: "text-sky-400", Math: "text-violet-400", Biology: "text-emerald-400",
  Chemistry: "text-orange-400", Logic: "text-pink-400", History: "text-amber-400",
  "History & Science": "text-amber-400", Astronomy: "text-indigo-400",
  "History of Science": "text-amber-400",
};

type GameMode = "riddle" | "challenge";

/* ── Challenge game state ─────────────────────────────────────────────────── */
interface ChallengeState {
  deck: Challenge[];
  idx: number;
  selected: number | null;
  score: number;
  done: boolean;
}

const ROUND_SIZE = 8;

const CACHE_KEY = "vision_games_v1";
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function freshChallenge(pool: Challenge[]): ChallengeState {
  return { deck: shuffle(pool).slice(0, ROUND_SIZE), idx: 0, selected: null, score: 0, done: false };
}

export function FloatingGames() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [focusActive, setFocusActive] = useState(false);
  const [mode, setMode] = useState<GameMode>("riddle");

  /* ── AI content state ── */
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiLabel, setAiLabel] = useState<"cached" | "fresh" | "fallback">("fallback");
  const fetchedRef = useRef(false);

  /* ── Live pools (AI or fallback) ── */
  const [riddlePool, setRiddlePool] = useState<Riddle[]>(RIDDLES);
  const [challengePool, setChallengePool] = useState<Challenge[]>(CHALLENGES);
  const [riddleQueue, setRiddleQueue] = useState<Riddle[]>(() => shuffle(RIDDLES));
  const [riddleIdx, setRiddleIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const [challenge, setChallenge] = useState<ChallengeState>(() => freshChallenge(CHALLENGES));

  /* ── Fetch AI-generated questions ── */
  const fetchGames = useCallback(async (force = false) => {
    if (typeof window === "undefined") return;
    if (!force) {
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          const cached = JSON.parse(raw);
          if (Date.now() - cached.ts < CACHE_TTL_MS && cached.riddles?.length && cached.challenges?.length) {
            setRiddlePool(shuffle(cached.riddles));
            setChallengePool(shuffle(cached.challenges));
            setRiddleQueue(shuffle(cached.riddles));
            setRiddleIdx(0);
            setChallenge(freshChallenge(shuffle(cached.challenges)));
            setAiLabel("cached");
            return;
          }
        }
      } catch {}
    }
    setLoadingAI(true);
    try {
      const res = await fetch("/api/games");
      if (res.ok) {
        const { riddles, challenges } = await res.json();
        if (Array.isArray(riddles) && riddles.length >= 5 && Array.isArray(challenges) && challenges.length >= 5) {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ riddles, challenges, ts: Date.now() }));
          setRiddlePool(shuffle(riddles));
          setChallengePool(shuffle(challenges));
          setRiddleQueue(shuffle(riddles));
          setRiddleIdx(0);
          setChallenge(freshChallenge(shuffle(challenges)));
          setAiLabel("fresh");
        }
      }
    } catch {}
    finally { setLoadingAI(false); }
  }, []);

  /* ── Fetch on first open ── */
  useEffect(() => {
    if (open && !fetchedRef.current) {
      fetchedRef.current = true;
      fetchGames();
    }
  }, [open, fetchGames]);
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      setFocusActive(Boolean(detail?.active));
      if (detail?.active) setOpen(false);
    };
    setFocusActive(document.documentElement.dataset.focusActive === "true");
    window.addEventListener("vision:focus-change", handler);
    return () => window.removeEventListener("vision:focus-change", handler);
  }, []);
  /* ── Riddle helpers ── */
  const currentRiddle = riddleQueue[riddleIdx % riddleQueue.length];
  const nextRiddle = useCallback(() => {
    setRevealed(false);
    setHintVisible(false);
    setRiddleIdx((i) => {
      const n = i + 1;
      if (n % riddleQueue.length === 0) setRiddleQueue(shuffle(riddlePool));
      return n;
    });
  }, [riddleQueue.length, riddlePool]);

  /* ── Challenge helpers ── */
  const currentChallenge = challenge.deck[challenge.idx];
  const selectAnswer = (optionIdx: number) => {
    if (challenge.selected !== null || challenge.done) return;
    const correct = optionIdx === currentChallenge.correctIndex;
    setChallenge((c) => ({ ...c, selected: optionIdx, score: c.score + (correct ? 1 : 0) }));
  };
  const nextChallenge = () => {
    setChallenge((c) => {
      const nextIdx = c.idx + 1;
      if (nextIdx >= c.deck.length) return { ...c, done: true };
      return { ...c, idx: nextIdx, selected: null };
    });
  };
  const restartChallenge = () => setChallenge(freshChallenge(shuffle(challengePool)));

  const riddleColor = CATEGORY_COLORS[currentRiddle.category] ?? "text-white/50";
  const challengeColor = CATEGORY_COLORS[currentChallenge?.category] ?? "text-white/50";

  if (pathname.startsWith("/student/mock/") || focusActive) return null;

  return (
    <>
      {/* ── Trigger button ─── */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Knowledge games"
        className={cn(
          "fixed bottom-24 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-2xl shadow-[0_8px_34px_rgba(244,63,94,0.4)] transition-all duration-300 md:bottom-6 md:right-6",
          open ? "bg-[#f43f5e] rotate-12 scale-95" : "bg-[#f43f5e]/90 hover:bg-[#f43f5e] hover:-rotate-6 hover:scale-110"
        )}
      >
        {open ? <X className="h-5 w-5 text-white" /> : <Puzzle className="h-5 w-5 text-white" />}
      </button>

      {/* ── Panel ─── */}
      {open && (
        <div
          className={cn(
            "fixed bottom-40 right-3 z-50 w-[calc(100vw-1.5rem)] max-w-[350px] rounded-2xl border shadow-[0_24px_80px_rgba(2,6,23,0.75)] overflow-hidden md:bottom-24 md:right-6",
            "animate-in slide-in-from-bottom-4 fade-in duration-200"
          )}
          style={{ background: "#15080b", borderColor: "rgba(244,63,94,0.24)" }}
        >
          {/* Header + mode tabs */}
          <div className="border-b border-white/[0.07] bg-white/[0.03] px-4 pt-3 pb-0">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#f43f5e]/20">
                  <Zap className="h-3.5 w-3.5 text-[#fda4af]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Mind Break</p>
                  <p className="text-[10px] text-white/30">
                    {loadingAI ? "Generating fresh questions\u2026" : aiLabel === "fresh" ? "AI-generated \u2728" : aiLabel === "cached" ? "AI-generated (cached)" : "Knowledge games"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => { fetchedRef.current = true; sessionStorage.removeItem(CACHE_KEY); fetchGames(true); }}
                disabled={loadingAI}
                title="Generate new set"
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[10px] font-medium text-white/35 hover:text-white hover:border-white/20 transition-all disabled:opacity-40"
              >
                {loadingAI ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {loadingAI ? "" : "New set"}
              </button>
            </div>
            {/* Mode tabs */}
            <div className="flex gap-1">
              {(["riddle", "challenge"] as GameMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold rounded-t-lg border-b-2 transition-all",
                    mode === m
                      ? "border-[#f43f5e] text-white bg-white/[0.04]"
                      : "border-transparent text-white/30 hover:text-white/60"
                  )}
                >
                  {m === "riddle" ? <Lightbulb className="h-3 w-3" /> : <Target className="h-3 w-3" />}
                  {m === "riddle" ? "Riddles" : "Challenge"}
                </button>
              ))}
            </div>
          </div>

          {/* ── Riddle mode ── */}
          {mode === "riddle" && (
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className={cn("text-[10px] font-bold uppercase tracking-widest", riddleColor)}>
                  {currentRiddle.category}
                </span>
                <button
                  onClick={nextRiddle}
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-medium text-white/40 hover:text-white transition-all"
                >
                  <RefreshCw className="h-3 w-3" /> Next
                </button>
              </div>

              <p className="text-sm font-medium leading-relaxed text-white/90">{currentRiddle.question}</p>

              {currentRiddle.hint && (
                <button
                  onClick={() => setHintVisible((v) => !v)}
                  className="flex items-center gap-1.5 text-[11px] text-white/30 hover:text-white/60 transition-colors"
                >
                  <Lightbulb className="h-3 w-3" />
                  {hintVisible ? "Hide hint" : "Show hint"}
                </button>
              )}
              {hintVisible && currentRiddle.hint && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/8 px-3 py-2 text-[11px] text-amber-300/80">
                  💡 {currentRiddle.hint}
                </div>
              )}

              {!revealed ? (
                <button
                  onClick={() => setRevealed(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-medium text-white/50 transition-all hover:border-[#f43f5e]/40 hover:bg-[#f43f5e]/10 hover:text-white"
                >
                  <Eye className="h-3.5 w-3.5" /> Reveal Answer
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-400/70 mb-1">Answer</p>
                    <p className="text-sm font-semibold text-emerald-300">{currentRiddle.answer}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30 mb-1.5">Why</p>
                    <p className="text-xs leading-relaxed text-white/55">{currentRiddle.explanation}</p>
                  </div>
                  <button
                    onClick={nextRiddle}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#f43f5e] py-2.5 text-xs font-semibold text-white hover:bg-[#ff6b78] transition-all"
                  >
                    Next Riddle <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Challenge mode ── */}
          {mode === "challenge" && (
            <div className="p-4 space-y-3">
              {challenge.done ? (
                /* Score screen */
                <div className="text-center py-4 space-y-4">
                  <Trophy className={cn("w-10 h-10 mx-auto", challenge.score >= 6 ? "text-amber-400" : "text-white/30")} />
                  <div>
                    <p className="text-2xl font-black text-white">{challenge.score}<span className="text-white/30 text-lg">/{ROUND_SIZE}</span></p>
                    <p className="text-xs text-white/40 mt-1">
                      {challenge.score === ROUND_SIZE ? "Perfect score! 🎉" :
                       challenge.score >= 6 ? "Great work! 🧠" :
                       challenge.score >= 4 ? "Decent round 📚" : "Keep studying! 💪"}
                    </p>
                  </div>
                  <div className="flex gap-1 justify-center">
                    {challenge.deck.map((_, i) => (
                      <div
                        key={i}
                        className={cn("h-1.5 w-1.5 rounded-full", i < challenge.score ? "bg-emerald-400" : "bg-white/10")}
                      />
                    ))}
                  </div>
                  <button
                    onClick={restartChallenge}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#f43f5e] py-2.5 text-xs font-semibold text-white hover:bg-[#ff6b78] transition-all"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Play Again
                  </button>
                </div>
              ) : (
                <>
                  {/* Progress + score */}
                  <div className="flex items-center justify-between">
                    <span className={cn("text-[10px] font-bold uppercase tracking-widest", challengeColor)}>
                      {currentChallenge.category}
                    </span>
                    <span className="text-[10px] text-white/30">
                      Q{challenge.idx + 1}/{ROUND_SIZE} · <span className="text-emerald-400">{challenge.score} ✓</span>
                    </span>
                  </div>

                  <p className="text-sm font-medium leading-relaxed text-white/90">{currentChallenge.question}</p>

                  {/* Options */}
                  <div className="space-y-1.5">
                    {currentChallenge.options.map((opt, i) => {
                      const isSelected = challenge.selected === i;
                      const isCorrect = i === currentChallenge.correctIndex;
                      const answered = challenge.selected !== null;

                      let cls = "w-full text-left rounded-xl border px-3 py-2.5 text-xs font-medium transition-all duration-200 ";

                      if (!answered) {
                        cls += "border-white/10 bg-white/[0.04] text-white/70 hover:border-[#f43f5e]/40 hover:bg-[#f43f5e]/10 hover:text-white cursor-pointer";
                      } else if (isCorrect) {
                        cls += "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 cursor-default";
                      } else if (isSelected) {
                        cls += "border-red-500/40 bg-red-500/15 text-red-300 cursor-default";
                      } else {
                        cls += "border-white/[0.05] bg-white/[0.02] text-white/25 cursor-default";
                      }

                      return (
                        <button key={i} className={cls} onClick={() => selectAnswer(i)} disabled={answered}>
                          <span className="mr-2 text-[10px] opacity-50">{String.fromCharCode(65 + i)}.</span>
                          {opt}
                          {answered && isCorrect && <span className="float-right">✓</span>}
                          {answered && isSelected && !isCorrect && <span className="float-right">✗</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Explanation + next */}
                  {challenge.selected !== null && (
                    <div className="space-y-2">
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
                        <p className="text-[10px] text-white/30 font-semibold uppercase tracking-widest mb-1">Why</p>
                        <p className="text-[11px] leading-relaxed text-white/55">{currentChallenge.explanation}</p>
                      </div>
                      <button
                        onClick={nextChallenge}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#f43f5e] py-2.5 text-xs font-semibold text-white hover:bg-[#ff6b78] transition-all"
                      >
                        {challenge.idx + 1 < ROUND_SIZE ? <>Next Question <ChevronRight className="h-3.5 w-3.5" /></> : <>See Score <Trophy className="h-3.5 w-3.5" /></>}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="border-t border-white/[0.05] px-4 py-2 text-center">
            <p className="text-[10px] text-white/20">VISION · Knowledge breaks, not mindless ones</p>
          </div>
        </div>
      )}
    </>
  );
}



