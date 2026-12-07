import { LegalPage } from "@/components/layout/LegalPage";

const sections = [
  ["What VISION stores", "Account identity supplied by Google OAuth, role information, assignments, mock responses, learning progress, coach settings and check-ins, persona/study-room messages, uploaded learning documents, and operational AI traces."],
  ["Why it is used", "To deliver exams, calculate progress, personalize study plans, ground tutoring in authorized resources, prevent abuse, and operate the service."],
  ["AI processing", "Messages and selected learning context may be sent to configured AI providers to generate tutoring, questions, games, or coaching. Uploaded documents are treated as untrusted reference data and indexed for retrieval."],
  ["Retention and deletion", "Local development data remains until the workspace owner deletes it. Production deployments must configure retention, export, and account-deletion procedures before accepting real users."],
  ["Security", "VISION applies role checks, private retrieval scopes, security headers, structured validation, and restricted service-worker caching. No internet service can guarantee absolute security."],
  ["Children and schools", "A school or organization deploying VISION is responsible for collecting required guardian or institutional consent and configuring retention appropriate to its jurisdiction."],
] as const;

export const metadata = { title: "Privacy overview" };

export default function PrivacyPage() {
  return <LegalPage eyebrow="Trust center" title="Privacy overview" intro="Last updated August 9, 2026. This product overview is not a substitute for deployment-specific legal review." sections={sections} />;
}
