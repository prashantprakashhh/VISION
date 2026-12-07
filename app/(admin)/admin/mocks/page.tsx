import { FileText, Globe } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { EmptyState } from "@/components/dashboard/EmptyState";

export default async function AdminMocksPage() {
  const mocks = await prisma.mock.findMany({
    orderBy: { createdAt: "desc" },
    include: { createdBy: { select: { name: true } }, _count: { select: { questions: true, assignments: true } } },
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="section-title !mb-1">Admin</p>
        <h1 className="text-2xl font-bold tracking-tight text-white">All practice sets</h1>
        <p className="mt-1 text-sm text-white/50">{mocks.length} set{mocks.length !== 1 ? "s" : ""} in the system</p>
      </header>

      {mocks.length === 0 ? (
        <EmptyState icon={FileText} title="No practice sets yet" description="Sets created by teachers will be listed here." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Set</th>
                <th className="hidden md:table-cell">Author</th>
                <th className="hidden !text-right sm:table-cell">Questions</th>
                <th className="hidden !text-right lg:table-cell">Assigned</th>
                <th className="hidden !text-right lg:table-cell">Created</th>
                <th className="!text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {mocks.map((m) => {
                const Icon = m.sourceMode === "WEB_SEARCH" ? Globe : FileText;
                return (
                  <tr key={m.id}>
                    <td className="max-w-0 w-full">
                      <div className="flex items-center gap-3">
                        <span className="icon-box shrink-0"><Icon className="h-4 w-4" /></span>
                        <div className="min-w-0">
                          <span className="block truncate font-medium text-white">{m.title}</span>
                          <span className="block truncate text-xs text-white/40">{EXAM_CATALOG[m.examType]?.name ?? m.examType}</span>
                        </div>
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap md:table-cell">{m.createdBy.name}</td>
                    <td className="hidden text-right tabular sm:table-cell">{m._count.questions}</td>
                    <td className="hidden text-right tabular lg:table-cell">{m._count.assignments}</td>
                    <td className="hidden whitespace-nowrap text-right tabular lg:table-cell">{new Date(m.createdAt).toLocaleDateString()}</td>
                    <td className="text-right">
                      <span className={cn("badge capitalize", m.status === "PUBLISHED" && "badge-white", m.status === "ARCHIVED" && "opacity-60")}>
                        {m.status.toLowerCase()}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
