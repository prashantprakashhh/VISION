import { LegalPage } from "@/components/layout/LegalPage";

const items = [
  ["Question generation", "Generated questions are schema-validated, mapped to canonical concepts, checked for duplicates, and—in document mode—required to cite retrieved evidence. Teachers still need to review high-stakes material."],
  ["Socratic Coach", "The coach combines deterministic metrics with model-generated dialogue. It uses real scores, concept mastery, syllabus progress, check-ins, and focus events; it is instructed not to invent student progress."],
  ["Persona tutors", "Persona prompts control voice and pedagogy. Factual curriculum help can be grounded in documents assigned to the student, with evidence identifiers supplied to the model."],
  ["Retrieval", "VISION uses lexical and embedding retrieval, rank fusion, concept graph expansion, and access-controlled document scopes. Retrieval relevance does not prove factual correctness."],
  ["Human control", "Users can cancel responses, teachers can review generated materials, admins review proposed exam-pattern rules, and focus mode can always be paused or ended."],
  ["Known limitations", "AI may hallucinate, citations may be incomplete, difficulty labels are estimates, and sparse learner evidence creates uncertain mastery scores. VISION exposes evidence counts and operational traces for this reason."],
] as const;

export const metadata = { title: "How AI is used" };

export default function AITransparencyPage() {
  return <LegalPage eyebrow="Trust center" title="How AI is used" intro="VISION separates deterministic learning analytics from generative explanation and records model/retrieval traces for operational review." sections={items} />;
}
