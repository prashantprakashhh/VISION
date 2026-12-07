import { auth } from "@/lib/google-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Bot, BrainCircuit, ClipboardList, FileCheck2, Focus,
  GitBranch, GraduationCap, Network, School, Sparkles, Target, Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { GraphHero } from "@/components/marketing/GraphHero";
import { curriculumGraph, validateCurriculumGraph } from "@/lib/curriculum/graph";
import { BOARD_LIST } from "@/lib/curriculum";
import { COMPETITIVE_EXAM_LIST } from "@/lib/exam-catalog";

const gradeRange = (grades: number[]) => `Class ${grades[0]}–${grades[grades.length - 1]}`;

let graphStats: { topics: number; prerequisites: number; alignments: number; curricula: number; conforms: boolean } | null = null;

function getGraphStats() {
  if (graphStats) return graphStats;
  const graph = curriculumGraph();
  const report = validateCurriculumGraph(graph);
  graphStats = {
    topics: report.stats.topics,
    prerequisites: report.stats.edges.PREREQUISITE_OF,
    alignments: report.stats.edges.ALIGNS_WITH,
    curricula: BOARD_LIST.reduce((sum, board) => sum + board.grades.length, 0),
    conforms: report.conforms,
  };
  return graphStats;
}

const PIPELINE = [
  { icon: Network, title: "Model the syllabus", text: "Every board, class, subject and topic is a SKOS concept. Prerequisites are derived from vertical progression and concept families, each edge carrying confidence and PROV provenance." },
  { icon: Target, title: "Observe the learner", text: "Each answer updates mastery on the concept it was mapped to. Evidence accumulates per learner, so the graph reflects what this student actually knows." },
  { icon: GitBranch, title: "Trace the root cause", text: "A weak topic is followed back along prerequisite edges, often across classes, to the earliest concept that is actually blocking progress." },
  { icon: ClipboardList, title: "Act on it", text: "Mocks, practice sets, coaching and tutor sessions are generated against the diagnosed concepts, not against a generic chapter list." },
];

const FEATURES = [
  { icon: FileCheck2, title: "Board-accurate mock papers", text: "Class 1 to 12 mocks for CBSE, ICSE and ISC with age-appropriate length, sections and marking, generated against the official topic map.", href: "/sign-up", span: "lg:col-span-2" },
  { icon: Network, title: "Curriculum explorer", text: "Navigate the prerequisite graph for any class, see mastery overlaid on concepts, and jump straight into practice from a node.", href: "/sign-up", span: "" },
  { icon: BrainCircuit, title: "Socratic coach", text: "Asks before it tells. Uses real scores, mastery and deadlines to choose the next question, never inventing progress.", href: "/sign-up", span: "" },
  { icon: Bot, title: "Persona tutors", text: "Learn calculus from Ramanujan or optics from C. V. Raman. Streaming answers with proper maths rendering and cited curriculum evidence.", href: "/sign-up", span: "" },
  { icon: Focus, title: "Protected focus", text: "Bounded study blocks with honest interruption tracking, so a plan turns into completed work.", href: "/sign-up", span: "" },
  { icon: Users, title: "Teacher workspace", text: "Generate from your own documents with citations, assign deliberately, and read class-wide concept gaps rather than raw scores.", href: "/sign-up", span: "lg:col-span-2" },
];

const AUDIENCES = [
  { icon: GraduationCap, title: "Students", text: "One clear next step every day, practice that targets the real gap, and progress you can trust." },
  { icon: School, title: "Teachers", text: "Syllabus-mapped papers in minutes, cited to your material, with concept-level class analytics." },
  { icon: Sparkles, title: "Schools", text: "A governed deployment with role-scoped data, auditable AI traces and an exportable curriculum graph." },
];

const TURTLE = [
  ["kg:cbse-g10/mathematics-quadratic-equations", ""],
  ["  a", " skos:Concept, vis:Topic ;"],
  ["  skos:prefLabel", ' "Quadratic Equations"@en ;'],
  ["  skos:inScheme", " kg:scheme/CBSE_G10 ;"],
  ["  skos:closeMatch", " kg:icse-g10/mathematics-quadratic-equations ."],
  ["", ""],
  ["kg:cbse-g9/mathematics-polynomials", ""],
  ["  vis:prerequisiteOf", " kg:cbse-g10/mathematics-quadratic-equations ."],
] as const;

export default async function HomePage() {
  const { userId } = await auth();
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (user?.role === "STUDENT") redirect("/student/dashboard");
    if (user?.role === "TEACHER") redirect("/teacher/dashboard");
    if (user?.role === "ADMIN") redirect("/admin/dashboard");
    redirect("/onboarding");
  }

  const stats = getGraphStats();
  const competitive = COMPETITIVE_EXAM_LIST.filter((exam) => exam.id !== "CUSTOM").map((exam) => exam.name);
  const ticker = [...BOARD_LIST.map((board) => `${board.name} · ${gradeRange(board.grades)}`), ...competitive];

  return (
    <div className="min-h-screen overflow-x-hidden">
      <MarketingNav />

      <main>
        {/* Hero */}
        <section className="relative">
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1fr_1.05fr] lg:pb-28">
            <div>
              <Link href="#graph" className="group inline-flex animate-fade-up items-center gap-2 rounded-full border border-line-strong bg-surface py-1 pl-1 pr-3 text-xs text-neutral-300 transition-colors hover:border-line-hover">
                <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-brand-ink">New</span>
                Class 1–12 mocks for CBSE, ICSE &amp; ISC
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </Link>

              <h1 className="hero-title mt-7 animate-fade-up text-white [animation-delay:60ms]">
                See the gap.
                <br />
                <span className="text-red-gradient">Master what matters.</span>
              </h1>
              <p className="mt-6 max-w-xl animate-fade-up text-[17px] leading-8 text-neutral-400 [animation-delay:120ms]">
                VISION maps every syllabus into a knowledge graph of concepts and prerequisites, then uses each answer a student gives to find the concept that is really holding them back.
              </p>

              <div className="mt-9 flex animate-fade-up flex-col gap-3 [animation-delay:180ms] sm:flex-row">
                <Link href="/sign-up" className="btn-primary px-6 py-3 text-[15px]">
                  Start free <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="#graph" className="btn-ghost px-6 py-3 text-[15px]">
                  How the graph works
                </Link>
              </div>

              <dl className="mt-12 grid max-w-lg animate-fade-up grid-cols-3 divide-x divide-line border-y border-line [animation-delay:240ms]">
                {[
                  { value: stats.topics.toLocaleString("en-IN"), label: "Syllabus topics" },
                  { value: stats.prerequisites.toLocaleString("en-IN"), label: "Prerequisite links" },
                  { value: String(stats.curricula), label: "Board curricula" },
                ].map((item) => (
                  <div key={item.label} className="px-4 py-4 first:pl-0">
                    <dt className="text-[11px] text-neutral-500">{item.label}</dt>
                    <dd className="tabular mt-1 text-2xl font-semibold tracking-tight text-white">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="animate-scale-in [animation-delay:120ms]">
              <GraphHero />
            </div>
          </div>
        </section>

        {/* Coverage ticker */}
        <div className="marquee-mask overflow-hidden border-y border-line bg-canvas-raised py-4">
          <div className="marquee">
            {[...ticker, ...ticker].map((label, i) => (
              <span key={i} className="mx-6 inline-flex items-center gap-3 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-500">
                <span className="h-1 w-1 rounded-full bg-brand" />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Pipeline */}
        <section id="graph" className="scroll-mt-20 mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div className="lg:sticky lg:top-28" data-reveal>
              <p className="section-title">The knowledge graph</p>
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-[2.6rem] sm:leading-[1.1]">
                A curriculum you can reason over, not a list of chapters.
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-7 text-neutral-400">
                The graph is derived from the syllabus, serialised as standard RDF and validated against SHACL shapes on every build. The same graph drives generation, diagnosis and analytics.
              </p>

              <div className="mt-8 overflow-hidden rounded-xl border border-line-strong bg-canvas-raised">
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                  <span className="font-mono text-[11px] text-neutral-500">curriculum.ttl</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-neutral-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                    sh:conforms {String(stats.conforms)}
                  </span>
                </div>
                <pre className="overflow-x-auto px-4 py-4 font-mono text-[12px] leading-6">
                  {TURTLE.map(([head, tail], i) => (
                    <div key={i} className="whitespace-pre">
                      <span className={head.startsWith("kg:") ? "text-white" : "text-brand-ink"}>{head}</span>
                      <span className="text-neutral-500">{tail}</span>
                    </div>
                  ))}
                </pre>
              </div>
            </div>

            <ol className="relative space-y-4 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-px before:bg-line-strong">
              {PIPELINE.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="group relative flex gap-5" data-reveal style={{ "--reveal-delay": `${i * 80}ms` } as React.CSSProperties}>
                  <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-canvas text-neutral-400 transition-colors duration-300 group-hover:border-brand group-hover:text-brand-ink">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="card-surface flex-1 p-6 transition-colors duration-300 group-hover:border-line-hover">
                    <p className="font-mono text-[11px] text-neutral-600">0{i + 1}</p>
                    <h3 className="mt-1 text-lg font-semibold text-white">{title}</h3>
                    <p className="mt-2 text-sm leading-7 text-neutral-400">{text}</p>
                  </div>
                </li>
              ))}
              <li className="grid grid-cols-2 gap-4 pl-[76px] sm:grid-cols-3" data-reveal>
                {[
                  { value: stats.alignments.toLocaleString("en-IN"), label: "Cross-board alignments" },
                  { value: "SKOS · PROV", label: "Open vocabularies" },
                  { value: "Turtle · JSON-LD", label: "Export formats" },
                ].map((item) => (
                  <div key={item.label} className="border-l border-line-strong pl-4">
                    <p className="text-[15px] font-semibold text-white">{item.value}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">{item.label}</p>
                  </div>
                ))}
              </li>
            </ol>
          </div>
        </section>

        {/* Product */}
        <section id="product" className="scroll-mt-20 border-t border-line bg-canvas-raised">
          <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end" data-reveal>
              <div>
                <p className="section-title">The product</p>
                <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-[2.6rem] sm:leading-[1.1]">
                  Everything a learner touches reads from the same graph.
                </h2>
              </div>
              <Link href="/about" className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-300 transition-colors hover:text-white">
                Explore all capabilities <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, text, span }, i) => (
                <article
                  key={title}
                  className={`card-interactive group flex flex-col p-7 ${span}`}
                  data-reveal
                  style={{ "--reveal-delay": `${(i % 3) * 70}ms` } as React.CSSProperties}
                >
                  <div className="icon-box w-fit"><Icon className="h-5 w-5" /></div>
                  <h3 className="mt-8 text-lg font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-neutral-400">{text}</p>
                </article>
              ))}
            </div>

            <div className="mt-4 grid gap-4 rounded-[14px] border border-line bg-surface p-7 md:grid-cols-[1fr_2fr] md:items-center" data-reveal>
              <div>
                <p className="eyebrow eyebrow-red">School boards</p>
                <p className="mt-2 text-lg font-semibold text-white">One generator, three boards, twelve classes.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {BOARD_LIST.map((board) => (
                  <div key={board.id} className="rounded-xl border border-line-strong bg-canvas px-4 py-3.5">
                    <p className="text-sm font-semibold text-white">{board.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-neutral-500">{gradeRange(board.grades)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Audiences */}
        <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
            {AUDIENCES.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="group bg-canvas p-8 transition-colors duration-300 hover:bg-surface" data-reveal style={{ "--reveal-delay": `${i * 80}ms` } as React.CSSProperties}>
                <Icon className="h-5 w-5 text-neutral-500 transition-colors group-hover:text-brand-ink" />
                <h3 className="mt-6 text-xl font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-neutral-400">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8 sm:pb-32">
          <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-surface px-6 py-16 text-center sm:px-12 sm:py-20" data-reveal>
            <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(60%_100%_at_50%_100%,rgba(215,25,32,0.16),transparent)]" />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.05]">
                Find the concept that is really in the way.
              </h2>
              <p className="mx-auto mt-5 max-w-md text-[15px] leading-7 text-neutral-400">
                Free during early access. Pick your board and class, take a diagnostic mock, and see your graph.
              </p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/sign-up" className="btn-primary px-7 py-3 text-[15px]">Create free account <ArrowRight className="h-4 w-4" /></Link>
                <Link href="/contact" className="btn-ghost px-7 py-3 text-[15px]">Talk to us about a school pilot</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
