import { auth } from "@/lib/google-auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { VisionWordmark } from "@/components/brand/VisionMark";
import {
  ArrowRight, BookOpen, Brain, BrainCircuit, ChevronRight,
  Focus, RefreshCw, Target,
} from "lucide-react";

/* ─── Data ──────────────────────────────────────────────────────────────── */
const EXAMS = [
  "JEE Main", "JEE Advanced", "NEET UG", "NEET PG", "GATE", "CAT",
  "GRE", "GMAT", "UPSC CSE", "USMLE Step 1", "SAT", "IELTS", "TOEFL",
  "SSC CGL", "IBPS PO", "CUET", "CFA Level 1", "PLAB",
];

const TUTOR_PROMISES = [
  {
    icon: BrainCircuit,
    title: "Understands where you are",
    desc: "Reads attempt evidence, mastery, confidence, deadlines, and study history before suggesting what to do next.",
  },
  {
    icon: Focus,
    title: "Protects the work",
    desc: "Turns the plan into a focused, recoverable study block so good intentions become completed learning.",
  },
  {
    icon: RefreshCw,
    title: "Adapts after every session",
    desc: "Uses practice, focus, and concept evidence to update readiness and shape the next useful action—not another generic schedule.",
  },
];

const STEPS = [
  { n: "01", title: "Diagnose the real gap", desc: "VISION combines goals, confidence, concept evidence, focus history, and exam performance." },
  { n: "02", title: "Protect a focused block", desc: "Follow a bounded daily plan with interruption tracking and honest recovery after pauses." },
  { n: "03", title: "Practise with evidence", desc: "Use exam-style questions, cited study material, hints, and explanations to test understanding." },
  { n: "04", title: "Adapt the next action", desc: "Mastery, prerequisites, errors, and review timing update what the student should do next." },
];


/* ─── Component ─────────────────────────────────────────────────────────── */
export default async function HomePage() {
  const { userId } = await auth();

  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) redirect("/onboarding");
    if (user.role === "STUDENT") redirect("/student/dashboard");
    if (user.role === "TEACHER") redirect("/teacher/dashboard");
    if (user.role === "ADMIN") redirect("/admin/dashboard");
    redirect("/onboarding");
  }

  return (
    <div className="min-h-screen overflow-x-hidden text-white">

      {/* ── Nav ─────────────────────────────────────────────────────────── */}
      <MarketingNav currentPage="home" />

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute -left-40 top-12 h-96 w-96 rounded-full bg-[#f43f5e]/22 blur-[110px] motion-spectral" />
        <div className="absolute -right-32 top-0 h-[30rem] w-[30rem] rounded-full bg-[#ffb86b]/10 blur-[130px] motion-spectral [animation-delay:-4s]" />
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_18%_16%,rgba(244,63,94,0.22),transparent_28rem),radial-gradient(circle_at_82%_12%,rgba(255,184,107,0.10),transparent_24rem)]" />
        <div className="absolute inset-0 pointer-events-none opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,0.75)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.75)_1px,transparent_1px)] [background-size:56px_56px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.92fr_1.08fr]">
          <div>
            <div className="liquid-glass mb-7 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[#d4ddff]">
              <span className="h-2 w-2 rounded-full bg-[#34d399] shadow-[0_0_18px_rgba(52,211,153,0.8)]" />
              Your evidence-aware personal tutor
            </div>

            <h1 className="max-w-4xl text-5xl font-black leading-[0.96] tracking-[-0.045em] text-white sm:text-6xl lg:text-[4.75rem]">
              See the gap.<br /><span className="spectral-text">Master what matters.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              Plan focused study, learn with a Socratic coach, practise from cited material, and turn every attempt into a clearer next step toward exam readiness.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/sign-up" className="btn-primary px-7 py-3.5 text-base">
                Start Preparing <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/pricing" className="btn-ghost px-7 py-3.5 text-base">
                View Plans
              </Link>
            </div>

            <div className="mt-10 grid max-w-xl grid-cols-3 gap-3">
              {[
                { value: "18", label: "Exams" },
                { value: "24/7", label: "Coach" },
                { value: "Cited", label: "Learning" },
              ].map((item) => (
                <div key={item.label} className="liquid-glass hover-lift rounded-2xl p-4">
                  <p className="text-2xl font-black text-white">{item.value}</p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/42">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-8 rounded-[2.5rem] bg-[#f43f5e]/12 blur-3xl" />
            <div className="liquid-glass kinetic-frame motion-reactive motion-chroma-pulse hover-lift relative overflow-hidden rounded-[2rem] shadow-[0_40px_140px_rgba(0,0,0,0.7)]">
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_15%,rgba(255,255,255,.05)_42%,transparent_68%)] opacity-70" />
              <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.035] px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-white">Your adaptive learning loop</p>
                  <p className="mt-1 text-xs text-white/60">Observe · Focus · Practise · Adapt</p>
                </div>
                <span className="badge badge-green">On track</span>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-[1fr_0.72fr]">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-5">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Today&apos;s highest leverage</p>
                    <span className="badge badge-blue">42 min</span>
                  </div>
                  <p className="text-lg font-bold text-white">Mechanism-based pharmacology</p>
                  <p className="mt-2 text-sm leading-6 text-white/68">Strengthen the prerequisite, retrieve it without notes, then finish with a short exam-style set.</p>
                  <div className="mt-5 space-y-3">
                    {[
                      { icon: Brain, label: "Active recall", meta: "12 min", done: true },
                      { icon: BookOpen, label: "Cited concept review", meta: "15 min", done: false },
                      { icon: Target, label: "Timed application", meta: "15 min", done: false },
                    ].map(({ icon: Icon, label, meta, done }) => (
                      <div key={label} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.035] px-3 py-3">
                        <div className={done ? "flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-400/12 text-emerald-300" : "flex h-8 w-8 items-center justify-center rounded-lg bg-[#f43f5e]/12 text-[#fda4af]"}><Icon className="h-4 w-4" /></div>
                        <span className="min-w-0 flex-1 text-xs font-semibold text-white/82">{label}</span>
                        <span className="text-[10px] text-white/52">{done ? "Done" : meta}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4">
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Exam readiness</p>
                    <p className="mt-3 text-4xl font-black text-white">72%</p>
                    <div className="progress-track mt-4">
                      <div className="progress-fill" style={{ width: "72%" }} />
                    </div>
                    <p className="mt-3 text-xs leading-5 text-white/58">Up 6 points from recent evidence.</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Coach insight</p>
                    <p className="mt-3 text-sm leading-6 text-white/72">
                      Recall is improving. Application under time pressure is the next constraint.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Exam ticker ─────────────────────────────────────────────────── */}
      <div className="overflow-hidden border-y border-white/10 bg-slate-950/55 py-3.5 ticker-mask">
        <div className="animate-lp-ticker">
          {[...EXAMS, ...EXAMS].map((e, i) => (
            <span key={i} className="inline-flex items-center gap-3 mx-5 text-[0.72rem] font-semibold text-white/30 uppercase tracking-widest whitespace-nowrap">
              <span className="w-1 h-1 rounded-full bg-white/20" />
              {e}
            </span>
          ))}
        </div>
      </div>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-28">
        <p className="section-title text-center mb-3">How it works</p>
        <h2 className="text-3xl sm:text-4xl font-black text-center mb-16 tracking-tight">
          From intention to mastery<br />
          <span className="text-white/38">in one learning loop.</span>
        </h2>

        <div className="relative">
          {/* Connecting line */}
          <div className="absolute left-[26px] top-8 bottom-8 w-px bg-white/[0.06] hidden sm:block" />

          <div className="space-y-6">
            {STEPS.map(({ n, title, desc }, i) => (
              <div key={n} className="flex gap-5 items-start group">
                <div className="z-10 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] font-mono text-xs font-bold text-white/35 transition-all group-hover:rotate-6 group-hover:scale-110 group-hover:border-[#fb7185]/45 group-hover:text-white">
                  {n}
                </div>
                <div className="lp-card flex-1 px-6 py-5" style={{ animationDelay: `${i * 0.1}s` }}>
                  <h3 className="font-semibold text-white text-[0.95rem] mb-1">{title}</h3>
                  <p className="text-white/58 text-sm leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Personal tutor promise ───────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-28">
        <p className="section-title text-center mb-3">A tutor, not a tool shelf</p>
        <h2 className="text-3xl sm:text-4xl font-black text-center mb-16 tracking-tight">
          One tutor that stays with the journey.<br />
          <span className="text-white/38">From uncertainty to the next clear step.</span>
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          {TUTOR_PROMISES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card-interactive p-6 text-center sm:p-7">
              <div className="icon-box mx-auto"><Icon className="h-5 w-5 text-[#fda4af]" /></div>
              <h3 className="mt-5 text-lg font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-7 text-white/58">{desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center"><Link href="/about" className="inline-flex items-center gap-2 text-sm font-bold text-[#fda4af]">Explore every capability <ArrowRight className="h-4 w-4" /></Link></div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-28">
        <div className="relative overflow-hidden lp-card p-14 text-center"
          style={{ borderColor: "rgba(255,255,255,0.1)" }}>
          {/* Inner glow */}
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: "radial-gradient(ellipse 70% 60% at 50% 100%, rgba(255,255,255,0.03) 0%, transparent 70%)" }} />
          {/* Grid */}
          <div className="absolute inset-0 pointer-events-none opacity-40"
            style={{
              backgroundImage: "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }} />

          <div className="relative">
            <p className="section-title mb-3">Get started today</p>
            <h2 className="text-4xl sm:text-5xl font-black mb-4 tracking-tight">
              Build a better study loop.<br />
              <span className="text-white/38">Let every session make the next one smarter.</span>
            </h2>
            <p className="text-white/58 text-base max-w-md mx-auto mb-10 leading-relaxed">
              Free to start. No credit card. Set your target, protect a focus block, practise with evidence, and see what to improve next.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/sign-up" className="btn-primary text-base px-8 py-3.5">
                Create Free Account <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/pricing"
                className="text-sm text-white/40 hover:text-white transition-colors flex items-center gap-1">
                View pricing <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer className="border-t border-white/[0.06] py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
            <div>
              <VisionWordmark className="mb-2" />
              <p className="text-white/25 text-xs max-w-xs">
                Adaptive exam learning with cited AI tutoring, focused study, concept mastery, connected teachers, and transparent progress.
              </p>
            </div>
            <div className="flex gap-10 text-sm text-white/30">
              <div className="space-y-2">
                {["Pricing", "About", "Contact"].map((item) => (
                  <div key={item}>
                    <Link href={`/${item.toLowerCase()}`} className="hover:text-white transition-colors block">
                      {item}
                    </Link>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {["Sign In", "Sign Up"].map((item) => (
                  <div key={item}>
                    <Link href={`/${item.toLowerCase().replace(" ", "-")}`} className="hover:text-white transition-colors block">
                      {item}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="border-t border-white/[0.05] mt-8 pt-6 text-center text-[0.72rem] text-white/20">
            © {new Date().getFullYear()} VISION. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
