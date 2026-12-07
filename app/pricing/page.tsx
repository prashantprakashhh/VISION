import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { cn } from "@/lib/utils";

export const metadata = { title: "Pricing" };

const PLANS = [
  {
    name: "Early Access",
    price: "€0",
    suffix: "",
    description: "Current access while VISION validates learning quality and capacity.",
    cta: "Create account",
    href: "/sign-up",
    featured: false,
    features: [
      "CBSE, ICSE and ISC mocks, Class 1–12",
      "Competitive exam practice",
      "Socratic Coach and focus mode",
      "Knowledge-graph explorer and scorecard",
      "Persona tutors and study rooms",
    ],
  },
  {
    name: "Pro — Planned",
    price: "Waitlist",
    suffix: "",
    description: "Planned individual capacity upgrades. Billing is not active yet.",
    cta: "Join the waitlist",
    href: "/contact#contact-form",
    featured: true,
    features: [
      "Higher AI and generation capacity",
      "Longitudinal mastery analytics",
      "Extended document knowledge bases",
      "Priority product support",
      "Subject to final product scope",
    ],
  },
  {
    name: "Institution Pilot",
    price: "Custom",
    suffix: "",
    description: "For schools evaluating a governed, private deployment.",
    cta: "Discuss a pilot",
    href: "/contact",
    featured: false,
    features: [
      "Deployment and privacy review",
      "Custom syllabus alignment",
      "Teacher and admin workflows",
      "Retention and access configuration",
      "Pilot success criteria",
    ],
  },
];

const FAQ = [
  ["Is VISION free right now?", "Yes. Early access is free and no payment details are collected. We will announce paid plans well before any billing starts."],
  ["Which boards and classes are covered?", "CBSE Class 1–12, ICSE Class 1–10 and ISC Class 11–12, plus competitive exams such as JEE, NEET, GATE, CAT and UPSC."],
  ["Can a school run a private deployment?", "Yes. Institution pilots include a privacy review, role configuration and agreed retention settings before any student data is collected."],
] as const;

export default function PricingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <MarketingNav />

      <main>
        <section className="relative">
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
          <div className="relative mx-auto max-w-4xl px-5 py-20 text-center sm:px-8 sm:py-24">
            <p className="section-title text-center animate-fade-up">Pricing</p>
            <h1 className="hero-title animate-fade-up text-white [animation-delay:60ms]">Simple while we&apos;re in early access.</h1>
            <p className="mx-auto mt-6 max-w-xl animate-fade-up text-[17px] leading-8 text-neutral-400 [animation-delay:120ms]">
              Everything a student needs is free today. Paid capacity and institution plans are on the way.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="grid gap-4 lg:grid-cols-3">
            {PLANS.map((plan, i) => (
              <div
                key={plan.name}
                data-reveal
                style={{ "--reveal-delay": `${i * 80}ms` } as React.CSSProperties}
                className={cn("relative flex flex-col rounded-2xl border p-7", plan.featured ? "border-brand/50 bg-surface shadow-[0_30px_80px_-40px_rgba(215,25,32,0.45)]" : "border-line bg-canvas-raised")}
              >
                {plan.featured && <span className="badge badge-red absolute right-6 top-6">Coming soon</span>}
                <h2 className="text-lg font-semibold text-white">{plan.name}</h2>
                <p className="mt-2 min-h-12 text-sm leading-6 text-neutral-400">{plan.description}</p>
                <p className="mt-6 text-4xl font-semibold tracking-tight text-white">{plan.price}</p>
                <Link href={plan.href} className={cn(plan.featured ? "btn-primary" : "btn-ghost", "mt-7 w-full py-3")}>
                  {plan.cta}
                </Link>
                <ul className="mt-7 space-y-3 border-t border-line pt-6">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm leading-6 text-neutral-300">
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-brand-ink" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
          <p className="section-title">Questions</p>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5" data-reveal>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-white">
                  {q}
                  <span className="text-xl leading-none text-neutral-500 transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-neutral-400">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link href="/sign-up" className="btn-primary px-7 py-3 text-[15px]">Create free account <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
