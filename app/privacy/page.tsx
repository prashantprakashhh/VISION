import { MarketingNav } from "@/components/layout/MarketingNav";

const sections = [
  ["What VISION stores", "Account identity supplied by Google OAuth, role information, assignments, mock responses, learning progress, coach settings and check-ins, persona/study-room messages, uploaded learning documents, and operational AI traces."],
  ["Why it is used", "To deliver exams, calculate progress, personalize study plans, ground tutoring in authorized resources, prevent abuse, and operate the service."],
  ["AI processing", "Messages and selected learning context may be sent to configured AI providers to generate tutoring, questions, games, or coaching. Uploaded documents are treated as untrusted reference data and indexed for retrieval."],
  ["Retention and deletion", "Local development data remains until the workspace owner deletes it. Production deployments must configure retention, export, and account-deletion procedures before accepting real users."],
  ["Security", "VISION applies role checks, private retrieval scopes, security headers, structured validation, and restricted service-worker caching. No internet service can guarantee absolute security."],
  ["Children and schools", "A school or organization deploying VISION is responsible for collecting required guardian or institutional consent and configuring retention appropriate to its jurisdiction."],
];

export default function PrivacyPage() {
  return <div className="min-h-screen"><MarketingNav currentPage="privacy" /><main className="mx-auto max-w-3xl px-5 py-20 sm:px-8"><p className="section-title">Trust center</p><h1 className="text-4xl font-black text-white">Privacy overview</h1><p className="mt-4 text-sm leading-7 text-white/45">Last updated August 9, 2026. This product overview is not a substitute for deployment-specific legal review.</p><div className="mt-10 space-y-4">{sections.map(([title, body]) => <section key={title} className="card-surface p-6"><h2 className="text-base font-bold text-white">{title}</h2><p className="mt-2 text-sm leading-7 text-white/48">{body}</p></section>)}</div></main></div>;
}
