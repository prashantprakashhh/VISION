import { MarketingNav } from "@/components/layout/MarketingNav";

const items = [
  ["Question generation", "Generated questions are schema-validated, mapped to canonical concepts, checked for duplicates, and—in document mode—required to cite retrieved evidence. Teachers still need to review high-stakes material."],
  ["Socratic Coach", "The coach combines deterministic metrics with model-generated dialogue. It uses real scores, concept mastery, syllabus progress, check-ins, and focus events; it is instructed not to invent student progress."],
  ["Persona tutors", "Persona prompts control voice and pedagogy. Factual curriculum help can be grounded in documents assigned to the student, with evidence identifiers supplied to the model."],
  ["Retrieval", "VISION uses lexical and embedding retrieval, rank fusion, concept graph expansion, and access-controlled document scopes. Retrieval relevance does not prove factual correctness."],
  ["Human control", "Users can cancel responses, teachers can review generated materials, admins review proposed exam-pattern rules, and focus mode can always be paused or ended."],
  ["Known limitations", "AI may hallucinate, citations may be incomplete, difficulty labels are estimates, and sparse learner evidence creates uncertain mastery scores. VISION exposes evidence counts and operational traces for this reason."],
];

export default function AITransparencyPage() {
  return <div className="min-h-screen"><MarketingNav currentPage="ai" /><main className="mx-auto max-w-3xl px-5 py-20 sm:px-8"><p className="section-title">Trust center</p><h1 className="text-4xl font-black text-white">How AI is used</h1><p className="mt-4 text-sm leading-7 text-white/45">VISION separates deterministic learning analytics from generative explanation and records model/retrieval traces for operational review.</p><div className="mt-10 space-y-4">{items.map(([title, body]) => <section key={title} className="card-surface p-6"><h2 className="text-base font-bold text-white">{title}</h2><p className="mt-2 text-sm leading-7 text-white/48">{body}</p></section>)}</div></main></div>;
}
