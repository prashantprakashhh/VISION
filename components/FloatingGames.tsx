"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Puzzle, X, ChevronRight, Eye, Lightbulb, RefreshCw, Zap, Trophy, Target, Loader2, Check } from "lucide-react";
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

  const sourceLabel = loadingAI ? "Generating a fresh set…" : aiLabel === "fresh" ? "AI-generated" : aiLabel === "cached" ? "AI-generated · cached" : "Knowledge games";
  const scoreMessage = challenge.score === ROUND_SIZE ? "Perfect round." : challenge.score >= 6 ? "Strong recall." : challenge.score >= 4 ? "Solid round." : "Worth another pass.";

  if (pathname.startsWith("/student/mock/") || focusActive) return null;

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close knowledge games" : "Open knowledge games"}
        aria-expanded={open}
        className={cn(
          "fixed bottom-24 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-2xl border text-white shadow-[var(--shadow-lg)] transition-all duration-200 md:bottom-6 md:right-6",
          open ? "border-line-hover bg-surface-3" : "border-brand bg-brand hover:bg-brand-hi active:scale-95",
        )}
      >
        {open ? <X className="h-5 w-5" /> : <Puzzle className="h-5 w-5" />}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Mind break"
          className="fixed bottom-40 right-3 z-50 flex max-h-[calc(100dvh-12rem)] w-[calc(100vw-1.5rem)] max-w-[360px] animate-scale-in flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[var(--shadow-lg)] md:bottom-24 md:right-6 md:max-h-[calc(100dvh-8rem)]"
        >
          <div className="shrink-0 space-y-3 border-b border-line bg-canvas-raised px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-brand/40 bg-brand/10">
                  <Zap className="h-3.5 w-3.5 text-brand-ink" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">Mind break</p>
                  <p className="truncate text-[11px] text-neutral-500">{sourceLabel}</p>
                </div>
              </div>
              <button
                onClick={() => { fetchedRef.current = true; sessionStorage.removeItem(CACHE_KEY); fetchGames(true); }}
                disabled={loadingAI}
                title="Generate a new set"
                className="btn-ghost h-8 min-h-0 shrink-0 px-2.5 text-[11px]"
              >
                {loadingAI ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                New set
              </button>
            </div>
            <div className="segmented flex w-full" role="tablist" aria-label="Game mode">
              {(["riddle", "challenge"] as GameMode[]).map((m) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  data-active={mode === m}
                  onClick={() => setMode(m)}
                  className="flex flex-1 items-center justify-center gap-1.5"
                >
                  {m === "riddle" ? <Lightbulb className="h-3.5 w-3.5" /> : <Target className="h-3.5 w-3.5" />}
                  {m === "riddle" ? "Riddles" : "Challenge"}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {mode === "riddle" && (
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">{currentRiddle.category}</span>
                  <button onClick={nextRiddle} className="flex items-center gap-1 text-[11px] font-medium text-neutral-500 transition-colors hover:text-white">
                    Skip <ChevronRight className="h-3 w-3" />
                  </button>
                </div>

                <p className="text-sm font-medium leading-relaxed text-white">{currentRiddle.question}</p>

                {currentRiddle.hint && (
                  <button
                    onClick={() => setHintVisible((v) => !v)}
                    aria-expanded={hintVisible}
                    className="flex items-center gap-1.5 text-[11px] text-neutral-500 transition-colors hover:text-white"
                  >
                    <Lightbulb className="h-3 w-3" />
                    {hintVisible ? "Hide hint" : "Show hint"}
                  </button>
                )}
                {hintVisible && currentRiddle.hint && (
                  <div className="card-accent rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs leading-5 text-neutral-300">
                    {currentRiddle.hint}
                  </div>
                )}

                {!revealed ? (
                  <button onClick={() => setRevealed(true)} className="btn-ghost w-full text-xs">
                    <Eye className="h-3.5 w-3.5" /> Reveal answer
                  </button>
                ) : (
                  <div className="space-y-2 animate-fade-in">
                    <div className="rounded-xl border border-line-hover bg-surface-3 px-4 py-3">
                      <p className="eyebrow mb-1">Answer</p>
                      <p className="text-sm font-semibold text-white">{currentRiddle.answer}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
                      <p className="eyebrow mb-1.5">Why</p>
                      <p className="text-xs leading-relaxed text-neutral-400">{currentRiddle.explanation}</p>
                    </div>
                    <button onClick={nextRiddle} className="btn-primary w-full text-xs">
                      Next riddle <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === "challenge" && (
              <div className="space-y-3 p-4">
                {challenge.done ? (
                  <div className="space-y-4 py-4 text-center">
                    <span className={cn("mx-auto flex h-12 w-12 items-center justify-center rounded-full border", challenge.score >= 6 ? "border-brand/50 bg-brand/10 text-brand-ink" : "border-line-strong bg-surface-2 text-neutral-400")}>
                      <Trophy className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="tabular text-3xl font-semibold text-white">{challenge.score}<span className="text-lg text-neutral-500">/{ROUND_SIZE}</span></p>
                      <p className="mt-1 text-xs text-neutral-400">{scoreMessage}</p>
                    </div>
                    <div className="flex justify-center gap-1">
                      {challenge.deck.map((_, i) => (
                        <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i < challenge.score ? "bg-white" : "bg-surface-3")} />
                      ))}
                    </div>
                    <button onClick={restartChallenge} className="btn-primary w-full text-xs">
                      <RefreshCw className="h-3.5 w-3.5" /> Play again
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="eyebrow truncate">{currentChallenge.category}</span>
                      <span className="tabular shrink-0 font-mono text-[11px] text-neutral-500">
                        {challenge.idx + 1}/{ROUND_SIZE} · <span className="text-white">{challenge.score} correct</span>
                      </span>
                    </div>
                    <div className="progress-track h-1">
                      <div className="progress-fill" style={{ width: `${(challenge.idx / ROUND_SIZE) * 100}%` }} />
                    </div>

                    <p className="text-sm font-medium leading-relaxed text-white">{currentChallenge.question}</p>

                    <div className="space-y-1.5">
                      {currentChallenge.options.map((opt, i) => {
                        const isSelected = challenge.selected === i;
                        const isCorrect = i === currentChallenge.correctIndex;
                        const answered = challenge.selected !== null;

                        return (
                          <button
                            key={i}
                            onClick={() => selectAnswer(i)}
                            disabled={answered}
                            className={cn(
                              "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors",
                              !answered && "border-line-strong bg-surface-2 text-neutral-200 hover:border-line-hover hover:text-white",
                              answered && isCorrect && "cursor-default border-neutral-300 bg-surface-3 text-white",
                              answered && isSelected && !isCorrect && "cursor-default border-brand/60 bg-brand/10 text-brand-ink",
                              answered && !isSelected && !isCorrect && "cursor-default border-line bg-transparent text-neutral-600",
                            )}
                          >
                            <span className="font-mono text-[10px] text-neutral-500">{String.fromCharCode(65 + i)}</span>
                            <span className="flex-1">{opt}</span>
                            {answered && isCorrect && <Check className="h-3.5 w-3.5 shrink-0" aria-label="Correct answer" />}
                            {answered && isSelected && !isCorrect && <X className="h-3.5 w-3.5 shrink-0" aria-label="Your answer" />}
                          </button>
                        );
                      })}
                    </div>

                    {challenge.selected !== null && (
                      <div className="space-y-2 animate-fade-in">
                        <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                          <p className="eyebrow mb-1">Why</p>
                          <p className="text-xs leading-relaxed text-neutral-400">{currentChallenge.explanation}</p>
                        </div>
                        <button onClick={nextChallenge} className="btn-primary w-full text-xs">
                          {challenge.idx + 1 < ROUND_SIZE ? <>Next question <ChevronRight className="h-3.5 w-3.5" /></> : <>See score <Trophy className="h-3.5 w-3.5" /></>}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-line px-4 py-2 text-center">
            <p className="text-[10px] text-neutral-600">Short knowledge breaks between study blocks</p>
          </div>
        </div>
      )}
    </>
  );
}
