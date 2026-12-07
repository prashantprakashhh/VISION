"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BarChart3, Bell, BookOpenCheck, Bot, BrainCircuit,
  CheckCircle2, ClipboardCheck, FileSearch, Focus, Gamepad2, Gauge,
  GraduationCap, Lightbulb, Network, ShieldCheck, Smartphone, Trophy, Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Feature = {
  icon: LucideIcon;
  title: string;
  summary: string;
  detail: string;
  signal: string;
  outcomes: string[];
};

type FeatureGroup = {
  key: string;
  label: string;
  description: string;
  features: Feature[];
};

const GROUPS: FeatureGroup[] = [
  {
    key: "tutor",
    label: "Personal tutor",
    description: "How VISION understands, teaches, and stays with the student.",
    features: [
      { icon: BrainCircuit, title: "Socratic Personal Coach", summary: "A daily tutor built from your real learning evidence.", detail: "The coach combines target exam, deadlines, confidence, attempt performance, concept mastery, check-ins, and focus history. It asks one useful question before prescribing a bounded next action, rather than producing generic motivation.", signal: "Adaptive daily guidance", outcomes: ["Prioritizes the highest-leverage topic", "Fits actions to available study time", "Distinguishes concept, recall, execution, and attention problems"] },
      { icon: Network, title: "Concept Mastery & Prerequisites", summary: "See what is weak—and what is blocking it.", detail: "Questions and responses map to canonical exam concepts. A reviewed knowledge graph connects subjects, topics, prerequisites, and related ideas so remediation can begin below the visible mistake when necessary.", signal: "Evidence-linked mastery", outcomes: ["Tested mastery and confidence", "Weak prerequisite diagnosis", "Evidence count and next-review timing"] },
      { icon: FileSearch, title: "Cited Learning from Your Material", summary: "Learn from uploaded PDFs with the source still attached.", detail: "VISION chunks and embeds learning material, combines semantic and lexical retrieval, expands relevant concepts through the graph, and supplies page-level evidence to generation and tutoring. Retrieved material is sanitized and treated as reference data.", signal: "Hybrid RAG + GraphRAG", outcomes: ["Page-level citations", "Evidence-required document questions", "Local fallback when vector search is unavailable"] },
      { icon: Bot, title: "Persona Tutor Studio", summary: "Distinct teaching voices with persistent learning context.", detail: "Students can create a famous or custom educational persona, preserve separate conversation histories, and ground factual teaching claims in assigned curriculum evidence. Gemini generates a realistic, SynthID-marked interpretive portrait with safe fallbacks.", signal: "Persistent 1:1 tutoring", outcomes: ["Authentic teaching styles and mannerisms", "Conversation history by tutor and topic", "Realistic AI-generated profile portraits"] },
      { icon: Users, title: "Collaborative Study Rooms", summary: "Peer explanation with clearly identified AI support.", detail: "Study rooms let students discuss, explain, and ask together. AI messages are deliberately identified and signed so generated participation cannot be mistaken for a human classmate.", signal: "Live peer learning", outcomes: ["Public and scoped rooms", "Persistent room messages", "Transparent AI participation"] },
    ],
  },
  {
    key: "growth",
    label: "Focused growth",
    description: "How VISION turns consistency and attention into visible progress.",
    features: [
      { icon: Focus, title: "Recoverable Focus Mode", summary: "Honest deep-work tracking that survives interruptions.", detail: "A focus block can be minimized, paused, resumed after reload, and recovered from server or local snapshots. VISION records manual pauses, window changes, time away, and fullscreen exits without pretending the browser can control other applications.", signal: "Pause · resume · recover", outcomes: ["Wake-lock and fullscreen support", "Non-focus and interruption timeline", "Resume action remains visible in navigation"] },
      { icon: Trophy, title: "Achievement Points", summary: "Reward effort and performance without financial pressure.", detail: "Strong exam scores and completed focus blocks earn transparent points. Interruptions reduce the focus-session award, balances never fall below zero, and cancelled sessions do not create a penalty. No bank account or automatic charge is involved.", signal: "500 / 1,000 point rewards", outcomes: ["Published exam-score tiers", "Clean-focus bonus and visible adjustments", "First-party 10% and 20% coupon claims"] },
      { icon: BarChart3, title: "Scorecard Intelligence", summary: "Move beyond a single percentage.", detail: "The scorecard separates accuracy, pace, trends, subject performance, concept evidence, confidence, weak prerequisites, and recent outcomes so students understand what changed and what still needs work.", signal: "360° performance view", outcomes: ["Attempt and score trends", "Concept-level mastery", "Coach-ready remediation evidence"] },
      { icon: Gamepad2, title: "Micro-Learning Games", summary: "Short retrieval challenges for lighter study moments.", detail: "Optional learning games create quick recall and reasoning opportunities without replacing deliberate practice. They remain visually accessible from the student workspace and can support variety between deeper blocks.", signal: "Optional quick practice", outcomes: ["Short interactive challenges", "Broad subject variety", "Separate from formal assessment"] },
      { icon: Bell, title: "Plans, Check-ins & Notifications", summary: "Keep the next action visible at the right time.", detail: "Daily plans respond to student energy and availability. Check-ins, deadlines, assignment notifications, focus completion notifications, and review timing support continuity without overwhelming the learner.", signal: "Timely, role-aware prompts", outcomes: ["Energy-aware daily plan", "Assignment and focus notifications", "Review timing from learner state"] },
    ],
  },
  {
    key: "practice",
    label: "Exam practice",
    description: "How learning becomes authentic, measurable exam performance.",
    features: [
      { icon: ClipboardCheck, title: "Timed Exam Environment", summary: "Serious practice with server-authoritative timing.", detail: "Students take focused, timed mocks with autosaved answers, clear navigation, question status, deadline enforcement, and a distraction-minimized exam shell. Results stay unavailable until submission.", signal: "Timed + autosaved", outcomes: ["Server-authoritative deadlines", "Answer persistence", "Focused exam navigation"] },
      { icon: Lightbulb, title: "Hints, Explanations & Memory Tips", summary: "Every question can teach after it tests.", detail: "Questions can include bounded hints, detailed explanations, safe diagrams, expected answers, memory mnemonics, source descriptions, and per-question review so errors become learning evidence.", signal: "Learn from every item", outcomes: ["Question-level review", "Safe SVG diagrams", "Memory and retrieval cues"] },
      { icon: BookOpenCheck, title: "Exam & Document Question Studio", summary: "Create practice from exam research or trusted material.", detail: "Teachers can generate concept-tagged questions from current exam research or uploaded PDFs. Structural validation, evidence checks, fingerprints, semantic duplicate detection, and approved concepts protect quality before questions enter a mock.", signal: "Web + document modes", outcomes: ["Exam-pattern-aware generation", "Citation-required document mode", "Near-duplicate filtering"] },
      { icon: BarChart3, title: "Results & Learner Evidence", summary: "Submission updates more than the score.", detail: "Normalized responses capture correctness, skips, hints, and time. They update learner-concept states, spaced-review timing, scorecards, teacher outcomes, coach priorities, and achievement-point tiers.", signal: "One attempt, many insights", outcomes: ["Normalized response history", "Learner-state updates", "Teacher and coach visibility"] },
    ],
  },
  {
    key: "roles",
    label: "Connected system",
    description: "How students, teachers, and admins work from one learning truth.",
    features: [
      { icon: GraduationCap, title: "Teacher Learning Studio", summary: "Design, assign, and improve practice from one workspace.", detail: "Teachers can create from web research or PDFs, publish mocks, enroll students, assign with due dates, monitor completion, inspect results, and use evidence to decide the next teaching intervention.", signal: "End-to-end teacher workflow", outcomes: ["Creation and publishing", "Enrollment and assignment", "Results and student trends"] },
      { icon: Gauge, title: "Admin AI Governance", summary: "Operate identity, quality, and AI visibly.", detail: "Administrators manage users and roles, mocks, notifications, proposed AI updates, semantic coverage, document readiness, retrieval health, AI traces, model latency, token usage, and quality evaluation gates.", signal: "Traced AI operations", outcomes: ["Role and content governance", "AI update review", "Retrieval and quality observability"] },
      { icon: ShieldCheck, title: "Security & Honest AI", summary: "Clear boundaries around users, evidence, and generated output.", detail: "Google OAuth 2.0, HTTP-only app sessions, page and API role guards, ownership checks, rate limits, safe SVG handling, evidence sanitization, signed AI room messages, and transparent disclosures keep product behavior understandable.", signal: "Defense in depth", outcomes: ["Role and ownership enforcement", "Prompt-injection isolation", "Clearly identified AI output"] },
      { icon: Smartphone, title: "PWA & Learning Continuity", summary: "A responsive workspace that can be installed.", detail: "VISION includes role-aware mobile navigation, a safe service worker, installable PWA metadata, offline fallback, notifications, session recovery, reduced-motion support, and responsive layouts across public and authenticated experiences.", signal: "Any screen", outcomes: ["Installable application", "Safe offline fallback", "Mobile-first role navigation"] },
    ],
  },
];

export function FeatureExplorer() {
  const [groupIndex, setGroupIndex] = useState(0);
  const [featureIndex, setFeatureIndex] = useState(0);
  const group = GROUPS[groupIndex];
  const feature = group.features[featureIndex];
  const FeatureIcon = feature.icon;
  const position = useMemo(() => `${featureIndex + 1} / ${group.features.length}`, [featureIndex, group.features.length]);

  function selectGroup(index: number) {
    setGroupIndex(index);
    setFeatureIndex(0);
  }

  function move(direction: -1 | 1) {
    setFeatureIndex((current) => (current + direction + group.features.length) % group.features.length);
  }

  return (
    <section id="feature-explorer" aria-labelledby="feature-explorer-title">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="section-title">Explore the system</p>
          <h2 id="feature-explorer-title" className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Every capability, in detail.</h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-neutral-400">Choose an area, then a capability, to see exactly what it does and the evidence it relies on.</p>
        </div>
        <div className="segmented scrollbar-hide max-w-full overflow-x-auto" role="tablist" aria-label="Feature categories">
          {GROUPS.map((item, index) => (
            <button key={item.key} type="button" role="tab" aria-selected={index === groupIndex} data-active={index === groupIndex} onClick={() => selectGroup(index)} className="shrink-0">
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-line-strong bg-canvas-raised">
        <div className="grid lg:grid-cols-[0.72fr_1.28fr]">
          <div className="border-b border-line p-3 sm:p-4 lg:border-b-0 lg:border-r">
            <p className="px-2 pb-3 pt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-600">{group.description}</p>
            <div className="scrollbar-hide flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible">
              {group.features.map((item, index) => {
                const Icon = item.icon;
                const active = index === featureIndex;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setFeatureIndex(index)}
                    className={cn(
                      "flex min-w-[15rem] items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors lg:w-full lg:min-w-0",
                      active ? "border-line-hover bg-surface-3 text-white shadow-[inset_2px_0_0_#d71920]" : "border-transparent text-neutral-400 hover:bg-surface-2 hover:text-white",
                    )}
                  >
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border", active ? "border-brand/40 bg-brand/10 text-brand-ink" : "border-line-strong bg-surface")}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{item.title}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-neutral-500">{item.summary}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div key={`${group.key}-${feature.title}`} className="animate-fade-up p-6 sm:p-9 lg:p-11" role="tabpanel">
            <div className="flex items-start justify-between gap-5">
              <span className="dashboard-hero-icon h-12 w-12"><FeatureIcon className="h-5 w-5" /></span>
              <span className="badge">{feature.signal}</span>
            </div>
            <p className="eyebrow eyebrow-red mt-8">{group.label}</p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{feature.title}</h3>
            <p className="mt-3 text-base leading-7 text-neutral-300">{feature.summary}</p>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-neutral-400">{feature.detail}</p>
            <ul className="mt-7 grid gap-3 sm:grid-cols-3">
              {feature.outcomes.map((outcome) => (
                <li key={outcome} className="rounded-xl border border-line bg-surface p-3.5 text-xs leading-5 text-neutral-300">
                  <CheckCircle2 className="mb-2 h-3.5 w-3.5 text-brand-ink" />
                  {outcome}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex items-center justify-between border-t border-line pt-5">
              <span className="tabular font-mono text-xs text-neutral-600">{position}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => move(-1)} className="btn-ghost min-h-0 p-2.5" aria-label="Previous feature"><ArrowLeft className="h-4 w-4" /></button>
                <button type="button" onClick={() => move(1)} className="btn-ghost min-h-0 p-2.5" aria-label="Next feature"><ArrowRight className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
