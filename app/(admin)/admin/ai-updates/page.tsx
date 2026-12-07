import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AIUpdateCard } from "@/components/dashboard/AIUpdateCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { UpdateTabs } from "./UpdateTabs";

export default async function AIUpdatesPage() {
  const [pending, accepted, rejected] = await Promise.all([
    prisma.aIUpdate.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" } }),
    prisma.aIUpdate.findMany({ where: { status: "ACCEPTED" }, orderBy: { reviewedAt: "desc" }, take: 20 }),
    prisma.aIUpdate.findMany({ where: { status: "REJECTED" }, orderBy: { reviewedAt: "desc" }, take: 20 }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="section-title !mb-1">Admin</p>
        <h1 className="text-2xl font-bold tracking-tight text-white">AI updates</h1>
        <p className="mt-1 max-w-2xl text-sm text-white/50">
          Review what the model learned during web-search generation. Accepted updates are injected into future generation prompts.
        </p>
      </header>

      <UpdateTabs
        tabs={[
          {
            id: "pending",
            label: "Pending",
            count: pending.length,
            panel: pending.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="No pending updates"
                description="Updates appear when teachers create web-search practice sets."
              />
            ) : (
              <div className="space-y-4">
                {pending.map((u) => <AIUpdateCard key={u.id} update={u} />)}
              </div>
            ),
          },
          {
            id: "accepted",
            label: "Accepted",
            count: accepted.length,
            panel: accepted.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nothing accepted yet" description="Accepted updates will be listed here." />
            ) : (
              <div className="space-y-3">
                {accepted.map((u) => (
                  <article key={u.id} className="card-surface p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="badge badge-white">{u.examType}</span>
                      {u.subject ? <span className="badge">{u.subject}</span> : null}
                      {u.reviewedAt ? (
                        <span className="ml-auto text-xs text-white/40 tabular">Accepted {new Date(u.reviewedAt).toLocaleDateString()}</span>
                      ) : null}
                    </div>
                    <p className="text-sm leading-relaxed text-white/75">{u.proposedPromptChange}</p>
                  </article>
                ))}
              </div>
            ),
          },
          {
            id: "rejected",
            label: "Rejected",
            count: rejected.length,
            panel: rejected.length === 0 ? (
              <EmptyState icon={XCircle} title="Nothing rejected" description="Rejected updates and their notes will be listed here." />
            ) : (
              <div className="space-y-3">
                {rejected.map((u) => (
                  <article key={u.id} className="card-surface p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="badge">{u.examType}</span>
                      {u.subject ? <span className="text-xs text-white/40">{u.subject}</span> : null}
                    </div>
                    <p className="text-sm text-white/40 line-through">{u.proposedPromptChange}</p>
                    {u.adminNotes ? <p className="mt-2 text-xs text-white/50">Notes: {u.adminNotes}</p> : null}
                  </article>
                ))}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
