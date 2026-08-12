import Link from "next/link";
import { Building2, Clock, Mail, MessageSquare } from "lucide-react";
import { MarketingNav } from "@/components/layout/MarketingNav";
import { ContactForm } from "@/components/contact/ContactForm";

const FAQS = [
  {
    q: "How do I create an account?",
    a: "Use Get Started, sign up with your email, and choose your role during onboarding.",
  },
  {
    q: "Which exams do you support?",
    a: "VISION supports major competitive exams including JEE, NEET, GATE, CAT, GRE, GMAT, SAT, UPSC, USMLE, IELTS, TOEFL, and more.",
  },
  {
    q: "Can I try VISION for free?",
    a: "Yes. The free plan includes practice capacity and basic analytics so you can evaluate the workflow first.",
  },
  {
    q: "Do you support institutions?",
    a: "Yes. Institutions can use teacher workflows, admin monitoring, custom setup, and enterprise support.",
  },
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
    title: "Response Time",
    body: "We usually respond within one business day.",
    action: "Send a message",
    href: "#contact-form",
  },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen overflow-x-hidden text-white">
      <MarketingNav currentPage="contact" />

      <main>
        <section className="mx-auto max-w-6xl px-5 py-20 text-center sm:px-8 sm:py-24">
          <p className="section-title">Contact</p>
          <h1 className="mx-auto max-w-4xl text-4xl font-black leading-tight tracking-normal sm:text-6xl">
            Talk to us about students, mocks, or institutions.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-white/55 sm:text-lg">
            Send a message for product questions, support, partnerships, or enterprise setup. We keep responses practical and direct.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-5 pb-20 sm:px-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div id="contact-form" className="card-surface p-6 sm:p-8">
            <div className="mb-7 flex items-center gap-3">
              <div className="icon-box">
                <MessageSquare className="h-5 w-5 text-[#fb7185]" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">Send a Message</h2>
                <p className="mt-1 text-sm text-white/45">Send a product, support, privacy, or partnership question.</p>
              </div>
            </div>

            <ContactForm />
          </div>

          <div className="grid gap-4">
            {CONTACT_CARDS.map(({ icon: Icon, title, body, action, href }) => (
              <Link key={title} href={href} className="card-interactive p-6">
                <div className="icon-box mb-5">
                  <Icon className="h-5 w-5 text-[#fb7185]" />
                </div>
                <h3 className="text-lg font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-white/52">{body}</p>
                <p className="mt-4 text-sm font-semibold text-[#fda4af]">{action}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-24 sm:px-8">
          <p className="section-title text-center">FAQ</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {FAQS.map((faq) => (
              <div key={faq.q} className="card-surface p-6">
                <h3 className="text-base font-semibold text-white">{faq.q}</h3>
                <p className="mt-2 text-sm leading-7 text-white/52">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-8 text-center text-sm text-white/30 sm:px-8">
        © {new Date().getFullYear()} VISION. All rights reserved.
      </footer>
    </div>
  );
}
