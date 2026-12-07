import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpenCheck, BrainCircuit, Eye, FileSearch,
  Focus, Gauge, GraduationCap, HeartHandshake, LockKeyhole, Network,
  ShieldCheck, Sparkles, Target,
} from "lucide-react";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { FeatureExplorer } from "@/components/marketing/FeatureExplorer";

export const metadata = { title: "About" };

const PRINCIPLES = [
  { icon: Target, title: "Growth before generation", text: "A question is useful only when it reveals a gap, strengthens a concept, or improves the learner's next decision." },
  { icon: BookOpenCheck, title: "Evidence before confidence", text: "Document-grounded questions preserve citations, while coaching distinguishes measured progress from assumptions." },
  { icon: Focus, title: "Focus without coercion", text: "Recoverable sessions and achievement points encourage honest effort without bank links, hidden fees, or punitive money mechanics." },
  { icon: HeartHandshake, title: "AI with human boundaries", text: "Teachers teach, students learn, administrators govern, and AI support is clearly identified rather than impersonating people." },
];

const INTELLIGENCE_LOOP = [
  { n: "01", icon: Eye, title: "Observe", text: "Attempts, confidence, hints, focus behavior, check-ins, deadlines, and review history become structured learning evidence." },
  { n: "02", icon: Network, title: "Understand", text: "Canonical concepts and prerequisite edges connect isolated answers into a learner-specific knowledge map." },
  { n: "03", icon: FileSearch, title: "Ground", text: "Hybrid lexical and semantic retrieval finds relevant source passages, then preserves page-level evidence and citations." },
  { n: "04", icon: BrainCircuit, title: "Adapt", text: "The coach, scorecard, focus plan, teacher workflow, and review timing turn evidence into the next bounded action." },
];

const ROLES = [
  { icon: BrainCircuit, role: "Student", headline: "A personal learning command layer", text: "Know the highest-leverage topic, protect a focus block, practise under exam conditions, learn with tutors or peers, and see progress update from real evidence." },
  { icon: GraduationCap, role: "Teacher", headline: "A teaching decision workspace", text: "Generate with evidence, assign deliberately, track completion, inspect outcomes, and use concept patterns to decide what the class or student needs next." },
  { icon: Gauge, role: "Administrator", headline: "An accountable AI operations layer", text: "Manage identity and roles, review AI changes, observe traces and latency, monitor semantic coverage, and keep content quality visible." },
];

const TRUST = [
  { icon: LockKeyhole, title: "Scoped access", text: "Authentication, ownership checks, and role guards protect actions and learning data." },
  { icon: ShieldCheck, title: "Safe evidence handling", text: "Uploaded evidence is sanitized and treated as reference data—not trusted instructions." },
  { icon: BarChart3, title: "Measured AI quality", text: "Coverage, citations, duplicate rates, ingestion readiness, success, and latency have explicit evaluation gates." },
  { icon: Sparkles, title: "Clearly generated media", text: "Gemini tutor portraits are AI-generated interpretations with SynthID, never presented as archival photographs." },
];

const STACK = [
  ["Ontology", "A SKOS-based curriculum vocabulary (vis:) models boards, classes, subjects, topics and 106 cross-board concept families."],
  ["Integrity", "SHACL shapes validate the derived graph on every build; a non-conforming graph fails CI before it can reach a learner."],
  ["Provenance", "Every prerequisite edge records its derivation rule, confidence and weight as PROV-O activity, so any recommendation can be explained."],
  ["Retrieval", "Lexical and embedding search are fused by rank, then expanded through the concept graph before evidence reaches the model."],
  ["Interoperability", "The full graph exports as Turtle or JSON-LD with stable IRIs, ready for GraphDB, RDF4J or any SPARQL endpoint."],
] as const;

export default function AboutPage() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <MarketingNav />

      <main>
        <section className="relative border-b border-line">
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative mx-auto max-w-5xl px-5 py-20 text-center sm:px-8 sm:py-28">
            <p className="section-title text-center animate-fade-up">Why VISION exists</p>
            <h1 className="hero-title mx-auto max-w-4xl animate-fade-up text-white [animation-delay:60ms]">
              Preparation should improve the learner,{" "}
              <span className="text-red-gradient">not just the score.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-[17px] leading-8 text-neutral-400 [animation-delay:120ms]">
              VISION connects focused study, grounded AI tutoring, authentic practice, concept mastery and teacher guidance around one shared model of what a student knows.
            </p>
            <div className="mt-9 flex animate-fade-up flex-col justify-center gap-3 [animation-delay:180ms] sm:flex-row">
              <Link href="/sign-up" className="btn-primary px-6 py-3 text-[15px]">Start free <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/ai-transparency" className="btn-ghost px-6 py-3 text-[15px]">How the AI is used</Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div className="lg:sticky lg:top-28" data-reveal>
              <p className="section-title">Mission</p>
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Make expert learning guidance measurable and actionable.</h2>
              <p className="mt-5 text-[15px] leading-7 text-neutral-400">Most preparation tools solve one fragment: content, tests, timers, chat or analytics. Students are left to join the pieces. VISION joins them around a shared learner model, so every activity changes what happens next.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {PRINCIPLES.map(({ icon: Icon, title, text }, i) => (
                <div key={title} className="card-interactive group p-6" data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
                  <div className="icon-box"><Icon className="h-5 w-5" /></div>
                  <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-neutral-400">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-canvas-raised">
          <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
            <div data-reveal>
              <p className="section-title">The intelligence loop</p>
              <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">How activity becomes growth.</h2>
            </div>
            <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2 lg:grid-cols-4">
              {INTELLIGENCE_LOOP.map(({ n, icon: Icon, title, text }, i) => (
                <div key={n} className="group bg-canvas-raised p-7 transition-colors duration-300 hover:bg-surface" data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-neutral-500 transition-colors group-hover:text-brand-ink" />
                    <span className="font-mono text-xs text-neutral-600">{n}</span>
                  </div>
                  <h3 className="mt-8 text-lg font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-neutral-400">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <div data-reveal>
              <p className="section-title">Under the hood</p>
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Built like an enterprise knowledge graph.</h2>
              <p className="mt-5 text-[15px] leading-7 text-neutral-400">Open standards, explicit provenance and validation gates, so the reasoning behind every recommendation can be inspected rather than taken on trust.</p>
            </div>
            <dl className="divide-y divide-line border-y border-line">
              {STACK.map(([term, text], i) => (
                <div key={term} className="grid gap-2 py-5 sm:grid-cols-[160px_1fr]" data-reveal style={{ "--reveal-delay": `${i * 60}ms` } as React.CSSProperties}>
                  <dt className="font-mono text-xs uppercase tracking-[0.14em] text-brand-ink">{term}</dt>
                  <dd className="text-sm leading-7 text-neutral-300">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8" data-reveal><FeatureExplorer /></section>

        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
          <div data-reveal>
            <p className="section-title">Connected roles</p>
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">One source of truth, three focused workspaces.</h2>
          </div>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {ROLES.map(({ icon: Icon, role, headline, text }, i) => (
              <div key={role} className="card-interactive group p-7" data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
                <div className="flex items-center justify-between">
                  <div className="icon-box"><Icon className="h-5 w-5" /></div>
                  <span className="badge">{role}</span>
                </div>
                <h3 className="mt-6 text-xl font-semibold text-white">{headline}</h3>
                <p className="mt-2 text-sm leading-7 text-neutral-400">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
          <div className="overflow-hidden rounded-2xl border border-line-strong" data-reveal>
            <div className="border-b border-line bg-surface p-8 sm:p-10">
              <p className="section-title">Designed for trust</p>
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Powerful AI, visible boundaries.</h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-neutral-400">Sources, semantic links, role boundaries and operational quality stay observable instead of hidden in a black box.</p>
            </div>
            <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
              {TRUST.map(({ icon: Icon, title, text }) => (
                <div key={title} className="bg-canvas-raised p-7">
                  <Icon className="h-5 w-5 text-brand-ink" />
                  <h3 className="mt-5 text-sm font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-xs leading-6 text-neutral-400">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-surface px-6 py-16 text-center sm:px-12" data-reveal>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(60%_100%_at_50%_100%,rgba(215,25,32,0.16),transparent)]" />
            <div className="relative">
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">Start with one clear next step.</h2>
              <p className="mx-auto mt-5 max-w-xl text-[15px] leading-7 text-neutral-400">Choose your board and class or competitive exam, take a diagnostic, and let every attempt sharpen the plan.</p>
              <Link href="/sign-up" className="btn-primary mt-9 px-7 py-3 text-[15px]">Create free account <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
