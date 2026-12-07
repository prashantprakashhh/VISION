import Link from "next/link";
import { Building2, Clock, Mail } from "lucide-react";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { ContactForm } from "@/components/contact/ContactForm";

export const metadata = { title: "Contact" };

const FAQS = [
  { q: "How do I create an account?", a: "Choose Get started, sign in with Google, then pick your role and your board, class or target exam during onboarding." },
  { q: "Which exams do you support?", a: "CBSE Class 1–12, ICSE Class 1–10 and ISC Class 11–12, plus JEE, NEET, GATE, CAT, UPSC, GRE, GMAT, SAT, IELTS, TOEFL and USMLE." },
  { q: "Is VISION free?", a: "Yes, during early access. No payment details are collected." },
  { q: "Do you work with schools?", a: "Yes. Institution pilots include teacher and admin workflows, syllabus alignment and a privacy review." },
];

const CONTACT_CARDS = [
  {
    icon: Mail,
    title: "Email",
    body: "For product questions, onboarding, or support.",
    action: "hello@vision.ai",
    href: "mailto:hello@vision.ai",
  },
  {
    icon: Building2,
    title: "Institutions",
    body: "For schools, coaching centers, and training teams.",
    action: "View plans",
    href: "/pricing",
  },
  {
    icon: Clock,
    title: "Response time",
    body: "We usually respond within one business day.",
    action: "Send a message",
    href: "#contact-form",
  },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <MarketingNav />

      <main>
        <section className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8 sm:py-24">
          <p className="section-title text-center animate-fade-up">Contact</p>
          <h1 className="hero-title animate-fade-up text-white [animation-delay:60ms]">Let&apos;s talk.</h1>
          <p className="mx-auto mt-6 max-w-xl animate-fade-up text-[17px] leading-8 text-neutral-400 [animation-delay:120ms]">
            Product questions, support, school pilots or partnerships. We reply with something useful, usually within a day.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-20 sm:px-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div id="contact-form" className="card-surface scroll-mt-24 p-6 sm:p-8" data-reveal>
            <h2 className="text-xl font-semibold text-white">Send a message</h2>
            <p className="mt-1 text-sm text-neutral-400">All fields are required.</p>
            <div className="mt-7"><ContactForm /></div>
          </div>

          <div className="grid gap-4">
            {CONTACT_CARDS.map(({ icon: Icon, title, body, action, href }, i) => (
              <Link key={title} href={href} className="card-interactive group p-6" data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
                <div className="flex items-start gap-4">
                  <div className="icon-box"><Icon className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-base font-semibold text-white">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-neutral-400">{body}</p>
                    <p className="mt-3 text-sm font-medium text-brand-ink">{action}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
          <p className="section-title">Frequently asked</p>
          <div className="divide-y divide-line border-y border-line">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group py-5" data-reveal>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-white">
                  {faq.q}
                  <span className="text-xl leading-none text-neutral-500 transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-neutral-400">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
