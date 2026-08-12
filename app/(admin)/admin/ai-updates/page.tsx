import { prisma } from "@/lib/prisma";
import { AIUpdateCard } from "@/components/dashboard/AIUpdateCard";
import { Sparkles } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default async function AIUpdatesPage() {
  const [pending, accepted, rejected] = await Promise.all([
    prisma.aIUpdate.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" } }),
    prisma.aIUpdate.findMany({ where: { status: "ACCEPTED" }, orderBy: { reviewedAt: "desc" }, take: 20 }),
    prisma.aIUpdate.findMany({ where: { status: "REJECTED" }, orderBy: { reviewedAt: "desc" }, take: 20 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">AI Updates</h1>
        <p className="text-white/40 text-sm mt-1">
          Review what the AI learned during web-search generation. Accepted updates are automatically injected into future generation prompts.
        </p>
      </div>

      <Tabs defaultValue="pending">
        <TabsList className="bg-white/[0.04] border border-white/10">
          <TabsTrigger value="pending">Pending ({pending.length})</TabsTrigger>
          <TabsTrigger value="accepted">Accepted ({accepted.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected ({rejected.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          {pending.length === 0 ? (
            <div className="text-center py-16 border-2 border-dashed border-white/10 rounded-2xl">
              <Sparkles className="w-9 h-9 text-white/20 mx-auto mb-3" />
              <p className="text-white/40 text-sm">No pending AI updates</p>
              <p className="text-xs text-white/25 mt-1">Updates are generated when teachers create web-search mocks</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pending.map((u) => <AIUpdateCard key={u.id} update={u} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="accepted" className="mt-4 space-y-3">
          {accepted.map((u) => (
            <div key={u.id} className="card-surface p-4">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs font-medium text-white/60 bg-white/[0.06] border border-white/10 px-2 py-0.5 rounded-full">{u.examType}</span>
                {u.subject && <span className="text-xs text-white/30">{u.subject}</span>}
              </div>
              <p className="text-sm text-white/70">{u.proposedPromptChange}</p>
              {u.reviewedAt && <p className="text-xs text-white/25 mt-2">Accepted {new Date(u.reviewedAt).toLocaleDateString()}</p>}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="rejected" className="mt-4 space-y-3">
          {rejected.map((u) => (
            <div key={u.id} className="card-surface p-4 opacity-50">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs font-medium text-white/40 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-full">{u.examType}</span>
              </div>
              <p className="text-sm text-white/50 line-through">{u.proposedPromptChange}</p>
              {u.adminNotes && <p className="text-xs text-white/30 mt-1">Notes: {u.adminNotes}</p>}
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
