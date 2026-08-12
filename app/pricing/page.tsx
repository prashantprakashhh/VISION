import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { MarketingNav } from "@/components/layout/MarketingNav";

const PLANS = [
  {
    name: "Early Access",
    price: "€0",
    suffix: "",
    description: "Current access while VISION validates learning quality and capacity.",
    cta: "Create Account",
    href: "/sign-up",
    featured: false,
    features: [
      "Assigned mock exams",
      "Socratic Coach and focus mode",
      "Concept-level scorecard",
      "Persona tutors and study rooms",
    ],
  },
  {
    name: "Pro — Planned",
    price: "Waitlist",
    suffix: "",
    description: "Planned individual capacity upgrades. Billing is not active yet.",
    cta: "Join Product Waitlist",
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
    cta: "Discuss a Pilot",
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

export default function PricingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden text-white">
      <MarketingNav currentPage="pricing" />

      <main>
        <section className="mx-auto max-w-6xl px-5 py-20 text-center sm:px-8 sm:py-24">
          <p className="section-title">Pricing</p>
          <h1 className="mx-auto max-w-4xl text-4xl font-black leading-tight tracking-normal sm:text-6xl">
            Plans that scale from solo practice to classrooms.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-white/55 sm:text-lg">
            VISION is currently in early access. Paid billing and commercial entitlements are not active yet.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col p-7 ${plan.featured ? "lp-card border-[#f43f5e]/60" : "card-surface"}`}
              >
                {plan.featured && (
                  <div className="absolute -top-3 left-7 inline-flex items-center gap-1.5 rounded-full border border-[#fb7185]/40 bg-[#f43f5e] px-3 py-1 text-xs font-semibold text-white shadow-lg shadow-[#f43f5e]/20">
                    <Sparkles className="h-3 w-3" /> Most Popular
                  </div>
                )}

                <div className="mb-7">
                  <h2 className="text-xl font-bold text-white">{plan.name}</h2>
                  <p className="mt-2 min-h-12 text-sm leading-6 text-white/50">{plan.description}</p>
                </div>

                <div className="mb-7">
                  <span className="text-4xl font-black tracking-normal text-white">{plan.price}</span>
                  {plan.suffix && <span className="ml-1 text-sm text-white/42">{plan.suffix}</span>}
                </div>

                <Link href={plan.href} className={`${plan.featured ? "btn-primary" : "btn-ghost"} mb-7 w-full justify-center py-3`}>
                  {plan.cta}
                </Link>

                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm leading-6 text-white/60">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-[#fb7185]" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-24 sm:px-8">
          <div className="lp-card p-8 text-center sm:p-12">
            <p className="section-title">Transparent early access</p>
            <h2 className="text-3xl font-black tracking-normal text-white sm:text-4xl">Try VISION before you commit.</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/52 sm:text-base">
              Create an account and evaluate the learning experience. No payment is collected in the current release.
            </p>
            <Link href="/sign-up" className="btn-primary mt-8 px-7 py-3">
              Create Free Account <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-8 text-center text-sm text-white/30 sm:px-8">
        <div className="mb-3 flex justify-center gap-5 text-xs"><Link href="/privacy" className="hover:text-white">Privacy</Link><Link href="/terms" className="hover:text-white">Terms</Link><Link href="/ai-transparency" className="hover:text-white">AI transparency</Link></div>
        © {new Date().getFullYear()} VISION. All rights reserved.
      </footer>
    </div>
  );
}
