import { LegalPage } from "@/components/layout/LegalPage";

const sections = [
  ["Educational use", "VISION is a study and assessment-support product. It does not guarantee exam results and is not a substitute for qualified instruction, medical advice, or official exam guidance."],
  ["Account responsibilities", "Use accurate account information, protect access credentials, and do not share an active exam session. Teachers and administrators must only access learners they are authorized to manage."],
  ["Acceptable use", "Do not upload unlawful material, personal data without authority, malware, hidden model instructions, or copyrighted content you lack permission to process."],
  ["AI limitations", "AI output can be incomplete or incorrect. Review generated questions, explanations, citations, and plans before relying on them. Human review is especially important for medical and high-stakes content."],
  ["Availability", "Features may change, be rate-limited, or be temporarily unavailable. Focus mode is a cooperative browser feature and cannot control other applications or guarantee exam integrity."],
  ["Deployment terms", "Institutions deploying VISION must configure billing, privacy contacts, retention, backups, incident response, and jurisdiction-specific policies before production use."],
] as const;

export const metadata = { title: "Terms of use" };

export default function TermsPage() {
  return <LegalPage eyebrow="Trust center" title="Terms of use" intro="Last updated August 9, 2026. Final commercial terms require review for the deployment jurisdiction." sections={sections} />;
}
