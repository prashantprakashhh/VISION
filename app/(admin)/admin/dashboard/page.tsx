import Link from "next/link";
import {
  Activity, ArrowRight, BarChart3, BrainCircuit, ChevronRight, Database, FileText, Shield, Sparkles, Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { EmptyState } from "@/components/dashboard/EmptyState";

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
    { label: "Users", value: userCount, detail: "Registered accounts", icon: Users, href: "/admin/users" },
    { label: "Practice sets", value: mockCount, detail: "Created by teachers", icon: FileText, href: "/admin/mocks" },
    { label: "Completed tests", value: attemptCount, detail: "Submitted attempts", icon: BarChart3, href: "/admin/analytics" },
    { label: "AI updates", value: pendingUpdates, detail: "Awaiting review", icon: Sparkles, href: "/admin/ai-updates" },
  ];

  const health = [
    { label: "AI failures · 24h", value: failedAiRuns, icon: Activity, problem: failedAiRuns > 0, ok: "All runs healthy", bad: "Check AI traces" },
    { label: "Failed documents", value: failedDocuments, icon: Database, problem: failedDocuments > 0, ok: "Ingestion healthy", bad: "Re-upload or inspect" },
    { label: "Canonical concepts", value: conceptCount, icon: BrainCircuit, problem: false, ok: "In the knowledge graph", bad: "" },
    { label: "Pending governance", value: pendingUpdates, icon: Sparkles, problem: pendingUpdates > 0, ok: "Queue is clear", bad: "Needs a decision" },
  ];

  return (
    <div className="space-y-8">
      <DashboardHero
        eyebrow="Platform overview"
        title="Administration"
        description="Monitor learner outcomes, educator activity, evidence quality, AI operations and governance from one view."
        icon={<Shield className="h-5 w-5" />}
        actions={<>
          <Link href="/admin/analytics" className="btn-primary"><Activity className="h-4 w-4" /> Open observability</Link>
          <Link href="/admin/users" className="btn-ghost"><Users className="h-4 w-4" /> Manage users</Link>
        </>}
      />

      {pendingUpdates > 0 ? (
        <Link href="/admin/ai-updates" className="card-interactive card-accent group !flex items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="icon-box shrink-0"><Sparkles className="h-4 w-4" /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                {pendingUpdates} AI update{pendingUpdates !== 1 ? "s" : ""} pending review
              </p>
              <p className="mt-0.5 truncate text-xs text-white/45">Accept or reject what the model learned during generation.</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-ink" />
        </Link>
      ) : null}

      <section aria-label="Platform stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon, href }) => (
          <Link key={label} href={href} className="stat-card group transition-colors hover:border-line-hover">
            <div className="flex items-center justify-between"><p className="stat-label">{label}</p><Icon className="h-4 w-4 text-white/30 group-hover:text-brand-ink" /></div>
            <p className="stat-value mt-2 tabular">{value}</p>
            <p className="truncate text-xs text-white/40">{detail}</p>
          </Link>
        ))}
      </section>

      <section aria-label="System health">
        <p className="section-title">System health</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {health.map(({ label, value, icon: Icon, problem, ok, bad }) => (
            <div key={label} className={cn("card-surface p-4 sm:p-5", problem && "card-accent")}>
              <div className="flex items-center justify-between gap-2">
                <p className="stat-label">{label}</p>
                <Icon className={cn("h-4 w-4", problem ? "text-brand-ink" : "text-white/30")} />
              </div>
              <p className={cn("mt-2 text-2xl font-bold tabular", problem ? "text-brand-ink" : "text-white")}>{value}</p>
              <p className="mt-1 truncate text-xs text-white/40">{problem ? bad : ok}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div><p className="section-title !mb-1">Recent users</p><p className="text-xs text-white/40">Newest accounts</p></div>
            <Link href="/admin/users" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-white/60 hover:text-white">View all <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          {recentUsers.length === 0 ? (
            <EmptyState icon={Users} title="No users yet" description="Accounts appear here after their first sign-in." bare />
          ) : (
            <ul className="divide-y divide-line">
              {recentUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-3 text-xs font-semibold text-white">
                      {u.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{u.name}</p>
                      <p className="truncate text-xs text-white/40">{u.email}</p>
                    </div>
                  </div>
                  <span className={cn("badge shrink-0 capitalize", u.role === "ADMIN" && "badge-red")}>{u.role.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div><p className="section-title !mb-1">Recent practice sets</p><p className="text-xs text-white/40">Latest across all teachers</p></div>
            <Link href="/admin/mocks" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-white/60 hover:text-white">View all <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          {recentMocks.length === 0 ? (
            <EmptyState icon={FileText} title="No practice sets yet" description="Sets created by teachers will be listed here." bare />
          ) : (
            <ul className="divide-y divide-line">
              {recentMocks.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{m.title}</p>
                    <p className="mt-0.5 truncate text-xs text-white/40">by {m.createdBy.name} · {m._count.questions}Q</p>
                  </div>
                  <span className={cn("badge shrink-0 capitalize", m.status === "PUBLISHED" && "badge-white")}>{m.status.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
