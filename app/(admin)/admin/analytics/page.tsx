import { Activity } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { vectorStoreHealth } from "@/lib/vector-store";
import { EmptyState } from "@/components/dashboard/EmptyState";

export default async function AnalyticsPage() {
  const [attempts, mocksByExam, usersByRole, aiRuns, documents, semanticCounts, vectorHealth] = await Promise.all([
    prisma.attempt.findMany({ where: { completedAt: { not: null } }, select: { score: true, correct: true, totalQuestions: true, timeTakenSecs: true } }),
    prisma.mock.groupBy({ by: ["examType"], _count: { id: true }, orderBy: { _count: { id: "desc" } } }),
    prisma.user.groupBy({ by: ["role"], _count: { id: true } }),
    prisma.aIRun.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { _count: { select: { retrievalRuns: true } } } }),
    prisma.document.findMany({ select: { status: true } }),
    Promise.all([
      prisma.learningConcept.count(),
      prisma.conceptEdge.count({ where: { reviewStatus: "APPROVED" } }),
      prisma.question.count(),
      prisma.questionConcept.count(),
      prisma.attemptResponse.count(),
      prisma.learnerConceptState.count(),
    ]),
    vectorStoreHealth(),
  ]);

  const avgScore = attempts.length > 0 ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length) : 0;
  const avgTime = attempts.length > 0 ? Math.round(attempts.reduce((s, a) => s + a.timeTakenSecs, 0) / attempts.length / 60) : 0;
  const passRate = attempts.length > 0 ? Math.round((attempts.filter((a) => a.score >= 50).length / attempts.length) * 100) : 0;

  const topExamCount = mocksByExam[0]?._count.id ?? 1;
  const totalUsers = usersByRole.reduce((sum, r) => sum + r._count.id, 0) || 1;
  const successfulRuns = aiRuns.filter((run) => run.status === "SUCCEEDED");
  const aiSuccessRate = aiRuns.length ? Math.round(successfulRuns.length / aiRuns.length * 100) : 100;
  const averageLatency = successfulRuns.length ? Math.round(successfulRuns.reduce((sum, run) => sum + run.latencyMs, 0) / successfulRuns.length) : 0;
  const readyDocuments = documents.filter((document) => document.status === "READY").length;
  const [conceptCount, edgeCount, questionCount, questionConceptCount, responseCount, learnerStateCount] = semanticCounts;
  const conceptCoverage = questionCount ? Math.round(questionConceptCount / questionCount * 100) : 100;

  const outcomeStats = [
    { label: "Average score", value: `${avgScore}%`, detail: `${attempts.length} completed attempts` },
    { label: "Pass rate", value: `${passRate}%`, detail: "Scored 50% or more" },
    { label: "Average time", value: `${avgTime} min`, detail: "Per completed attempt" },
  ];

  const systemStats = [
    { label: "Concept coverage", value: `${conceptCoverage}%`, detail: `${questionConceptCount}/${questionCount} question links`, problem: conceptCoverage < 60 },
    { label: "Knowledge graph", value: edgeCount, detail: `${conceptCount} canonical concepts`, problem: false },
    { label: "AI success", value: `${aiSuccessRate}%`, detail: averageLatency ? `${averageLatency}ms average` : "Awaiting new traffic", problem: aiSuccessRate < 90 },
    { label: "Indexed documents", value: readyDocuments, detail: `${documents.length - readyDocuments} pending or failed`, problem: false },
    {
      label: "Vector search",
      value: vectorHealth.ready ? "HNSW" : vectorHealth.configured ? "Offline" : "Local",
      detail: vectorHealth.ready ? `${vectorHealth.indexedChunks} indexed chunks` : vectorHealth.configured ? "Check pgvector connection" : "Configure PGVECTOR_DATABASE_URL",
      problem: vectorHealth.configured && !vectorHealth.ready,
    },
  ];

  const evidence = [
    { label: "Normalised responses", value: responseCount },
    { label: "Learner concept states", value: learnerStateCount },
    { label: "Reviewed graph edges", value: edgeCount },
    { label: "Canonical concepts", value: conceptCount },
  ];

  return (
    <div className="space-y-8">
      <header>
        <p className="section-title !mb-1">Admin</p>
        <h1 className="text-2xl font-bold tracking-tight text-white">Analytics</h1>
        <p className="mt-1 text-sm text-white/50">Learner outcomes, content mix and AI system health.</p>
      </header>

      <section aria-label="Learner outcomes" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
        {outcomeStats.map(({ label, value, detail }) => (
          <div key={label} className="stat-card">
            <p className="stat-label">{label}</p>
            <p className="stat-value mt-2 tabular">{value}</p>
            <p className="truncate text-xs text-white/40">{detail}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface min-w-0 overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <p className="section-title !mb-1">Practice sets by exam</p>
            <p className="text-xs text-white/40">Relative to the most common exam</p>
          </div>
          {mocksByExam.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-white/40">No practice sets yet.</p>
          ) : (
            <div className="space-y-3.5 p-5">
              {mocksByExam.map((e) => (
                <div key={e.examType}>
                  <div className="mb-1.5 flex justify-between gap-3 text-xs">
                    <span className="truncate text-white/70">{EXAM_CATALOG[e.examType]?.name ?? e.examType}</span>
                    <span className="font-semibold text-white tabular">{e._count.id}</span>
                  </div>
                  <div className="progress-track"><div className="progress-fill" style={{ width: `${(e._count.id / topExamCount) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card-surface min-w-0 overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <p className="section-title !mb-1">Users by role</p>
            <p className="text-xs text-white/40">Share of all registered accounts</p>
          </div>
          <div className="space-y-3.5 p-5">
            {usersByRole.map((r) => (
              <div key={r.role}>
                <div className="mb-1.5 flex justify-between gap-3 text-xs">
                  <span className="capitalize text-white/70">{r.role.toLowerCase()}</span>
                  <span className="font-semibold text-white tabular">{r._count.id}</span>
                </div>
                <div className="progress-track"><div className="progress-fill" style={{ width: `${(r._count.id / totalUsers) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section aria-label="AI and knowledge system">
        <p className="section-title">AI &amp; knowledge system</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
          {systemStats.map((item) => (
            <div key={item.label} className={cn("stat-card", item.problem && "card-accent")}>
              <p className="stat-label">{item.label}</p>
              <p className={cn("stat-value mt-2 tabular", item.problem && "!text-brand-ink")}>{item.value}</p>
              <p className="text-xs leading-5 text-white/40">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="card-surface min-w-0 overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <p className="section-title !mb-1">Recent AI traces</p>
            <p className="text-xs text-white/40">Last 10 model calls</p>
          </div>
          {aiRuns.length ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Operation</th>
                    <th className="hidden !text-right sm:table-cell">Retrievals</th>
                    <th className="!text-right">Latency</th>
                    <th className="hidden !text-right md:table-cell">Tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {aiRuns.slice(0, 10).map((run) => (
                    <tr key={run.id}>
                      <td className="max-w-0 w-full">
                        <div className="flex items-center gap-3">
                          <span
                            aria-label={run.status.toLowerCase()}
                            title={run.status.toLowerCase()}
                            className={cn("h-2 w-2 shrink-0 rounded-full", run.status === "SUCCEEDED" ? "bg-white" : "bg-brand")}
                          />
                          <div className="min-w-0">
                            <span className="block truncate font-medium text-white">{run.operation}</span>
                            <span className="block truncate font-mono text-[11px] text-white/35">{run.traceId}</span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden text-right tabular sm:table-cell">{run._count.retrievalRuns}</td>
                      <td className="whitespace-nowrap text-right tabular">{run.latencyMs}ms</td>
                      <td className="hidden text-right tabular md:table-cell">{run.inputTokens + run.outputTokens}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={Activity}
              title="No AI traces yet"
              description="New AI calls appear here with trace IDs, latency, tokens and retrieval counts."
              bare
            />
          )}
        </section>

        <section className="card-surface p-5">
          <p className="section-title !mb-1">Learning evidence</p>
          <p className="text-xs text-white/40">Signals feeding the learner model</p>
          <ul className="mt-4 space-y-2">
            {evidence.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
                <span className="text-xs text-white/50">{item.label}</span>
                <span className="text-sm font-semibold text-white tabular">{item.value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
