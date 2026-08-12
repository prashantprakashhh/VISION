import { prisma } from "@/lib/prisma";
import { Users, FileText, BarChart3, Sparkles, Shield, Activity, Database, BrainCircuit } from "lucide-react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DashboardHero } from "@/components/dashboard/DashboardHero";

export default async function AdminDashboard() {
  const [userCount, mockCount, attemptCount, pendingUpdates, recentUsers, recentMocks, failedAiRuns, failedDocuments, conceptCount] = await Promise.all([
    prisma.user.count(),
    prisma.mock.count(),
    prisma.attempt.count({ where: { completedAt: { not: null } } }),
    prisma.aIUpdate.count({ where: { status: "PENDING" } }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, email: true, role: true, createdAt: true } }),
    prisma.mock.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { createdBy: { select: { name: true } }, _count: { select: { questions: true } } } }),
    prisma.aIRun.count({ where: { status: "FAILED", createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
    prisma.document.count({ where: { status: "FAILED" } }),
    prisma.learningConcept.count(),
  ]);

  const stats = [
    { label: "Total Users",     value: userCount,      icon: Users,     href: "/admin/users" },
    { label: "Total Mocks",     value: mockCount,      icon: FileText,  href: "/admin/mocks" },
    { label: "Completed Tests", value: attemptCount,   icon: BarChart3, href: "/admin/analytics" },
    { label: "AI Updates",      value: pendingUpdates, icon: Sparkles,  href: "/admin/ai-updates" },
  ];

  return (
    <div className="space-y-8">
      <DashboardHero
        eyebrow="Platform overview"
        title="Administration"
        description="Monitor learner outcomes, educator activity, evidence quality, AI operations, and governance from one consistent platform view."
        icon={<Shield className="h-5 w-5" />}
        actions={<Link href="/admin/analytics" className="btn-primary px-5 py-3"><Activity className="h-4 w-4" /> Open observability</Link>}
      />

      {/* AI Updates alert */}
      {pendingUpdates > 0 && (
        <Link href="/admin/ai-updates" className="flex items-center justify-between card-surface px-5 py-4 hover:border-white/20 transition-colors">
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-white/50" />
            <div>
              <p className="text-sm font-semibold text-white">
                {pendingUpdates} AI Update{pendingUpdates !== 1 ? "s" : ""} Pending Review
              </p>
              <p className="text-xs text-white/40 mt-0.5">Review and accept/reject AI learnings</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-white/30" />
        </Link>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href} className="stat-card hover:border-white/20 transition-colors">
            <Icon className="w-4 h-4 text-white/30" />
            <p className="stat-value">{value}</p>
            <p className="stat-label">{label}</p>
          </Link>
        ))}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[{ label: "AI failures · 24h", value: failedAiRuns, icon: Activity, tone: failedAiRuns ? "text-red-300" : "text-emerald-300" }, { label: "Failed documents", value: failedDocuments, icon: Database, tone: failedDocuments ? "text-red-300" : "text-emerald-300" }, { label: "Canonical concepts", value: conceptCount, icon: BrainCircuit, tone: "text-[#fda4af]" }, { label: "Pending governance", value: pendingUpdates, icon: Sparkles, tone: pendingUpdates ? "text-amber-300" : "text-emerald-300" }].map(({ label, value, icon: Icon, tone }) => <div key={label} className="card-surface p-5"><Icon className={`h-4 w-4 ${tone}`} /><p className="mt-3 text-2xl font-black text-white">{value}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/30">{label}</p></div>)}</section>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Users */}
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <p className="text-sm font-semibold text-white">Recent Users</p>
            <Link href="/admin/users" className="text-xs text-white/40 hover:text-white transition-colors">View all</Link>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {recentUsers.map((u) => (
              <div key={u.id} className="flex items-center justify-between px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white/[0.08] flex items-center justify-center text-xs font-bold text-white/70">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white/90">{u.name}</p>
                    <p className="text-xs text-white/35">{u.email}</p>
                  </div>
                </div>
                <span className="badge">{u.role}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Mocks */}
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <p className="text-sm font-semibold text-white">Recent Mocks</p>
            <Link href="/admin/mocks" className="text-xs text-white/40 hover:text-white transition-colors">View all</Link>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {recentMocks.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-5 py-3.5">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white/90 truncate">{m.title}</p>
                  <p className="text-xs text-white/35">by {m.createdBy.name} · {m._count.questions}Q</p>
                </div>
                <span className={`badge ml-3 shrink-0 ${m.status === "PUBLISHED" ? "badge-white" : ""}`}>{m.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
