import { MarketingNav } from "@/components/layout/MarketingNav";

const sections = [
  ["Educational use", "VISION is a study and assessment-support product. It does not guarantee exam results and is not a substitute for qualified instruction, medical advice, or official exam guidance."],
  ["Account responsibilities", "Use accurate account information, protect access credentials, and do not share an active exam session. Teachers and administrators must only access learners they are authorized to manage."],
  ["Acceptable use", "Do not upload unlawful material, personal data without authority, malware, hidden model instructions, or copyrighted content you lack permission to process."],
  ["AI limitations", "AI output can be incomplete or incorrect. Review generated questions, explanations, citations, and plans before relying on them. Human review is especially important for medical and high-stakes content."],
  ["Availability", "Features may change, be rate-limited, or be temporarily unavailable. Focus mode is a cooperative browser feature and cannot control other applications or guarantee exam integrity."],
  ["Deployment terms", "Institutions deploying VISION must configure billing, privacy contacts, retention, backups, incident response, and jurisdiction-specific policies before production use."],
];

export default function TermsPage() {
  return <div className="min-h-screen"><MarketingNav currentPage="terms" /><main className="mx-auto max-w-3xl px-5 py-20 sm:px-8"><p className="section-title">Trust center</p><h1 className="text-4xl font-black text-white">Terms of use</h1><p className="mt-4 text-sm leading-7 text-white/45">Last updated August 9, 2026. Final commercial terms require review for the deployment jurisdiction.</p><div className="mt-10 space-y-4">{sections.map(([title, body]) => <section key={title} className="card-surface p-6"><h2 className="text-base font-bold text-white">{title}</h2><p className="mt-2 text-sm leading-7 text-white/48">{body}</p></section>)}</div></main></div>;
}
