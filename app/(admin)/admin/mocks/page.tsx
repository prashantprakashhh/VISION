import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Globe, FileText } from "lucide-react";
import { EXAM_CATALOG } from "@/lib/exam-catalog";

export default async function AdminMocksPage() {
  const mocks = await prisma.mock.findMany({
    orderBy: { createdAt: "desc" },
    include: { createdBy: { select: { name: true } }, _count: { select: { questions: true, assignments: true } } },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">All Mocks</h1>
        <p className="text-white/40 text-sm mt-1">{mocks.length} mocks in the system</p>
      </div>
      <div className="card-surface divide-y divide-white/[0.06]">
        {mocks.map((m) => (
          <div key={m.id} className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-white/[0.06] border border-white/10">
                {m.sourceMode === "WEB_SEARCH" ? <Globe className="w-4 h-4 text-white/50" /> : <FileText className="w-4 h-4 text-white/50" />}
              </div>
              <div>
                <p className="font-medium text-white text-sm">{m.title}</p>
                <p className="text-xs text-white/30 mt-0.5">{EXAM_CATALOG[m.examType]?.name ?? m.examType} · {m._count.questions}Q · by {m.createdBy.name} · {m._count.assignments} assigned</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="bg-white/[0.04] text-white/40 border-white/10 text-xs">{m.status}</Badge>
              <p className="text-xs text-white/25">{new Date(m.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
