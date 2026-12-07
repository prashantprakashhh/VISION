import { prisma } from "../lib/prisma";
import { semanticOverlap } from "../lib/question-quality";

interface GateResult {
  metric: string;
  value: number;
  target: string;
  pass: boolean;
}

async function main() {
  const [questions, documents, attempts, runs] = await Promise.all([
    prisma.question.findMany({
      include: { concepts: true, evidence: true, mock: { select: { sourceMode: true } } },
      orderBy: { mock: { createdAt: "desc" } },
      take: 2_000,
    }),
    prisma.document.findMany({ include: { _count: { select: { chunks: true } } } }),
    prisma.attempt.findMany({ where: { completedAt: { not: null } }, include: { responses: true } }),
    prisma.aIRun.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
  ]);

  let nearDuplicatePairs = 0;
  let comparedPairs = 0;
  for (let left = 0; left < questions.length; left += 1) {
    for (let right = left + 1; right < Math.min(questions.length, left + 80); right += 1) {
      comparedPairs += 1;
      if (semanticOverlap(questions[left].questionText, questions[right].questionText) >= 0.82) nearDuplicatePairs += 1;
    }
  }

  const documentQuestions = questions.filter((question) => question.mock.sourceMode === "DOCUMENT");
  const completedWithResponses = attempts.filter((attempt) => attempt.responses.length === attempt.totalQuestions);
  const successfulRuns = runs.filter((run) => run.status === "SUCCEEDED");
  const measuredLatency = successfulRuns.length
    ? successfulRuns.reduce((sum, run) => sum + run.latencyMs, 0) / successfulRuns.length
    : 0;

  const percent = (numerator: number, denominator: number) => denominator ? numerator / denominator * 100 : 100;
  const gates: GateResult[] = [
    { metric: "Concept coverage", value: percent(questions.filter((question) => question.concepts.length > 0).length, questions.length), target: ">= 95%", pass: percent(questions.filter((question) => question.concepts.length > 0).length, questions.length) >= 95 },
    { metric: "Document citation coverage", value: percent(documentQuestions.filter((question) => question.evidence.length > 0).length, documentQuestions.length), target: ">= 90% for newly generated document questions", pass: !documentQuestions.length || percent(documentQuestions.filter((question) => question.evidence.length > 0).length, documentQuestions.length) >= 90 },
    { metric: "Normalized attempt coverage", value: percent(completedWithResponses.length, attempts.length), target: ">= 95%", pass: percent(completedWithResponses.length, attempts.length) >= 95 },
    { metric: "Near-duplicate pair rate", value: comparedPairs ? percent(nearDuplicatePairs, comparedPairs) : 0, target: "<= 2%", pass: !comparedPairs || percent(nearDuplicatePairs, comparedPairs) <= 2 },
    { metric: "Document ingestion readiness", value: percent(documents.filter((document) => document.status === "READY" && document._count.chunks > 0).length, documents.length), target: ">= 95% when documents exist", pass: !documents.length || percent(documents.filter((document) => document.status === "READY" && document._count.chunks > 0).length, documents.length) >= 95 },
    { metric: "AI run success rate", value: percent(successfulRuns.length, runs.length), target: ">= 95% after traffic", pass: !runs.length || percent(successfulRuns.length, runs.length) >= 95 },
    { metric: "Average AI latency (ms)", value: measuredLatency, target: "Observe; no hard gate yet", pass: true },
  ];

  console.table(gates.map((gate) => ({ metric: gate.metric, value: Number(gate.value.toFixed(2)), target: gate.target, pass: gate.pass })));
  const summary = {
    questions: questions.length,
    documentQuestions: documentQuestions.length,
    documents: documents.length,
    completedAttempts: attempts.length,
    aiRuns: runs.length,
    failedGates: gates.filter((gate) => !gate.pass).map((gate) => gate.metric),
  };
  console.log(JSON.stringify(summary, null, 2));
  if (summary.failedGates.length) process.exitCode = 2;
}

main().finally(() => prisma.$disconnect());
