import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { vectorStoreHealth } from "@/lib/vector-store";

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
  const successfulRuns = aiRuns.filter((run) => run.status === "SUCCEEDED");
  const aiSuccessRate = aiRuns.length ? Math.round(successfulRuns.length / aiRuns.length * 100) : 100;
  const averageLatency = successfulRuns.length ? Math.round(successfulRuns.reduce((sum, run) => sum + run.latencyMs, 0) / successfulRuns.length) : 0;
  const readyDocuments = documents.filter((document) => document.status === "READY").length;
  const [conceptCount, edgeCount, questionCount, questionConceptCount, responseCount, learnerStateCount] = semanticCounts;
  const conceptCoverage = questionCount ? Math.round(questionConceptCount / questionCount * 100) : 100;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Analytics</h1>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Avg Score", value: `${avgScore}%` },
          { label: "Pass Rate (≥50%)", value: `${passRate}%` },
          { label: "Avg Time", value: `${avgTime} min` },
        ].map(({ label, value }) => (
          <div key={label} className="stat-card text-center">
            <p className="text-2xl font-bold text-white">{value}</p>
            <p className="text-xs text-white/40 mt-1">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-white">Mocks by Exam Type</h2>
          </div>
          <div className="p-5 space-y-3">
            {mocksByExam.map((e) => (
              <div key={e.examType}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-white/60">{EXAM_CATALOG[e.examType]?.name ?? e.examType}</span>
                  <span className="text-white/40 font-medium">{e._count.id}</span>
                </div>
                <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                  <div className="h-full bg-white/30 rounded-full" style={{ width: `${(e._count.id / topExamCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-white">Users by Role</h2>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {usersByRole.map((r) => (
              <div key={r.role} className="flex items-center justify-between px-5 py-3">
                <span className="text-sm text-white/60">{r.role}</span>
                <span className="text-lg font-bold text-white">{r._count.id}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="section-title">AI &amp; Knowledge System</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
          {[
            { label: "Concept coverage", value: `${conceptCoverage}%`, detail: `${questionConceptCount}/${questionCount} question links` },
            { label: "Knowledge graph", value: edgeCount, detail: `${conceptCount} canonical concepts` },
            { label: "AI success", value: `${aiSuccessRate}%`, detail: averageLatency ? `${averageLatency}ms average` : "Awaiting new traffic" },
            { label: "Indexed documents", value: readyDocuments, detail: `${documents.length - readyDocuments} pending/failed` },
            { label: "Vector search", value: vectorHealth.ready ? "HNSW" : vectorHealth.configured ? "Offline" : "Local", detail: vectorHealth.ready ? `${vectorHealth.indexedChunks} indexed chunks` : vectorHealth.configured ? "Check pgvector connection" : "Configure PGVECTOR_DATABASE_URL" },
          ].map((item) => (
            <div key={item.label} className="stat-card">
              <p className="text-xl font-black text-white">{item.value}</p>
              <p className="mt-1 text-xs font-semibold text-white/45">{item.label}</p>
              <p className="mt-1 text-[10px] text-white/25">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="card-surface overflow-hidden">
          <div className="border-b border-white/[0.06] px-5 py-4">
            <h2 className="text-sm font-semibold text-white">Recent AI traces</h2>
          </div>
          {aiRuns.length ? (
            <div className="divide-y divide-white/[0.05]">
              {aiRuns.slice(0, 10).map((run) => (
                <div key={run.id} className="flex items-center gap-4 px-5 py-3 text-xs">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${run.status === "SUCCEEDED" ? "bg-emerald-400" : run.status === "RUNNING" ? "bg-amber-400" : "bg-red-400"}`} />
                  <div className="min-w-0 flex-1"><p className="truncate font-medium text-white/65">{run.operation}</p><p className="truncate text-[10px] text-white/20">{run.traceId}</p></div>
                  <span className="text-white/25">{run._count.retrievalRuns} retrievals</span>
                  <span className="text-white/25">{run.latencyMs}ms</span>
                  <span className="text-white/25">{run.inputTokens + run.outputTokens} tok</span>
                </div>
              ))}
            </div>
          ) : <p className="px-5 py-10 text-center text-xs text-white/25">New AI calls will appear here with trace IDs, latency, tokens, and retrieval counts.</p>}
        </div>

        <div className="card-surface p-5">
          <h2 className="text-sm font-semibold text-white">Learning evidence</h2>
          <div className="mt-4 space-y-3">
            {[{ label: "Normalized responses", value: responseCount }, { label: "Learner concept states", value: learnerStateCount }, { label: "Reviewed graph edges", value: edgeCount }, { label: "Canonical concepts", value: conceptCount }].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"><span className="text-xs text-white/40">{item.label}</span><span className="text-sm font-bold text-white">{item.value}</span></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
