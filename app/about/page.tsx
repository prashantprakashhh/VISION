import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpenCheck, BrainCircuit, Eye, FileSearch,
  Focus, Gauge, GraduationCap, HeartHandshake, LockKeyhole, Network,
  ShieldCheck, Sparkles, Target,
} from "lucide-react";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { VisionWordmark } from "@/components/brand/VisionMark";
import { FeatureExplorer } from "@/components/marketing/FeatureExplorer";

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

export default function AboutPage() {
  return (
    <div className="min-h-screen overflow-x-hidden text-white">
      <MarketingNav currentPage="about" />

      <main>
        <section className="relative overflow-hidden border-b border-white/[0.07]">
          <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-[#f43f5e]/18 blur-[120px] motion-spectral" />
          <div className="absolute -right-36 bottom-0 h-96 w-96 rounded-full bg-[#ffb86b]/8 blur-[130px] motion-spectral [animation-delay:-4s]" />
          <div className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
            <div className="mx-auto max-w-4xl text-center">
              <p className="section-title text-center">Why VISION exists</p>
              <h1 className="text-4xl font-black leading-[1.02] tracking-[-0.04em] sm:text-6xl">Exam preparation should improve<br /><span className="spectral-text">the learner—not just the score.</span></h1>
              <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-white/62 sm:text-lg">VISION is an adaptive learning system for serious exam preparation. It connects focused study, grounded AI tutoring, authentic practice, concept mastery, teacher guidance, and transparent progress into one continuous loop.</p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/sign-up" className="btn-primary px-7 py-3.5 text-base">Build your learning loop <ArrowRight className="h-4 w-4" /></Link><Link href="/ai-transparency" className="btn-ghost px-7 py-3.5 text-base">How the AI works</Link></div>
            </div>
            <div className="mx-auto mt-14 grid max-w-3xl grid-cols-3 gap-3">{[{ value: "18", label: "Exam categories" }, { value: "3", label: "Connected roles" }, { value: "1", label: "Shared learner model" }].map((stat) => <div key={stat.label} className="liquid-glass rounded-2xl p-4 text-center sm:p-5"><p className="text-2xl font-black text-white sm:text-3xl">{stat.value}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/42">{stat.label}</p></div>)}</div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
            <div className="lg:sticky lg:top-24"><p className="section-title">Our mission</p><h2 className="text-3xl font-black leading-tight sm:text-4xl">Make high-quality learning guidance accessible, measurable, and actionable.</h2><p className="mt-5 text-sm leading-8 text-white/58">Most preparation tools solve one fragment: content, tests, timers, chat, or analytics. Students are left to connect the fragments themselves. VISION connects them around a shared learner model, so each activity changes what happens next.</p></div>
            <div className="grid gap-4 sm:grid-cols-2">{PRINCIPLES.map(({ icon: Icon, title, text }) => <div key={title} className="card-interactive p-6"><div className="icon-box"><Icon className="h-5 w-5 text-[#fb7185]" /></div><h3 className="mt-5 text-lg font-bold text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-white/55">{text}</p></div>)}</div>
          </div>
        </section>

        <section className="border-y border-white/[0.07] bg-black/20">
          <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8"><p className="section-title text-center">The intelligence loop</p><h2 className="text-center text-3xl font-black sm:text-4xl">How VISION turns activity into growth.</h2><div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">{INTELLIGENCE_LOOP.map(({ n, icon: Icon, title, text }) => <div key={n} className="lp-card relative overflow-hidden p-6"><span className="absolute right-4 top-3 font-mono text-4xl font-black text-white/[0.04]">{n}</span><Icon className="h-5 w-5 text-[#fda4af]" /><h3 className="mt-5 text-lg font-bold text-white">{title}</h3><p className="mt-2 text-xs leading-6 text-white/55">{text}</p></div>)}</div></div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8"><FeatureExplorer /></section>

        <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8"><p className="section-title text-center">Connected roles</p><h2 className="text-center text-3xl font-black sm:text-4xl">One source of truth. Three focused workspaces.</h2><div className="mt-12 grid gap-4 lg:grid-cols-3">{ROLES.map(({ icon: Icon, role, headline, text }) => <div key={role} className="card-interactive p-6"><div className="flex items-center justify-between"><Icon className="h-5 w-5 text-[#fda4af]" /><span className="badge badge-blue">{role}</span></div><h3 className="mt-6 text-xl font-black leading-tight text-white">{headline}</h3><p className="mt-3 text-sm leading-7 text-white/55">{text}</p></div>)}</div></section>

        <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8"><div className="liquid-glass overflow-hidden rounded-[2rem]"><div className="border-b border-white/10 p-8 text-center sm:p-10"><p className="section-title text-center">Designed for trust</p><h2 className="text-3xl font-black sm:text-4xl">Powerful AI. Visible boundaries.</h2><p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/58">VISION does not ask students to trust a black box. It keeps sources, semantic links, role boundaries, incentives, and operational quality observable.</p></div><div className="grid gap-px bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">{TRUST.map(({ icon: Icon, title, text }) => <div key={title} className="bg-[#0c0608] p-6"><Icon className="h-5 w-5 text-[#fda4af]" /><h3 className="mt-4 text-sm font-bold text-white">{title}</h3><p className="mt-2 text-xs leading-6 text-white/52">{text}</p></div>)}</div></div></section>

        <section className="mx-auto max-w-5xl px-5 pb-24 sm:px-8"><div className="lp-card overflow-hidden p-8 text-center sm:p-14"><p className="section-title text-center">Start with one next step</p><h2 className="text-3xl font-black text-white sm:text-5xl">See the gap. Protect the work.<br /><span className="text-white/38">Master what matters.</span></h2><p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-white/58 sm:text-base">Choose your exam, establish a baseline, and let every focused session and practice attempt sharpen the plan.</p><Link href="/sign-up" className="btn-primary mt-8 px-8 py-3.5 text-base">Start free <ArrowRight className="h-4 w-4" /></Link></div></section>
      </main>

      <footer className="border-t border-white/[0.07] py-9"><div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-5 sm:flex-row sm:px-8"><VisionWordmark /><p className="text-xs text-white/30">© {new Date().getFullYear()} VISION. Adaptive learning with evidence.</p><div className="flex gap-5 text-xs text-white/38"><Link href="/privacy" className="hover:text-white">Privacy</Link><Link href="/terms" className="hover:text-white">Terms</Link><Link href="/contact" className="hover:text-white">Contact</Link></div></div></footer>
    </div>
  );
}
