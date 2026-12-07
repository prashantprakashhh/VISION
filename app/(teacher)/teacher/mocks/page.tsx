import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { ChevronRight, FileText, Globe, PlusCircle } from "lucide-react";
import Link from "next/link";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/dashboard/EmptyState";

export default async function TeacherMocksPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const mocks = await prisma.mock.findMany({
    where: { createdById: userId },
    include: { _count: { select: { questions: true, assignments: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-title !mb-1">Library</p>
          <h1 className="text-2xl font-bold tracking-tight text-white">My mocks</h1>
          <p className="mt-1 text-sm text-white/50">{mocks.length} mock{mocks.length !== 1 ? "s" : ""} created</p>
        </div>
        <Link href="/teacher/create" className="btn-primary"><PlusCircle className="h-4 w-4" /> Create new</Link>
      </div>

      {mocks.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No mocks yet"
          description="Generate your first paper from official patterns or your own material."
          action={<Link href="/teacher/create" className="btn-primary">Create mock</Link>}
        />
      ) : (
        <ul className="space-y-2">
          {mocks.map((mock) => (
            <li key={mock.id}>
              <Link href={`/teacher/mocks/${mock.id}`} className="card-interactive group !flex items-center gap-4 p-4 sm:p-5">
                <span className="icon-box shrink-0">{mock.sourceMode === "WEB_SEARCH" ? <Globe className="h-4 w-4" /> : <FileText className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-white">{mock.title}</p>
                    <span className={cn("badge capitalize", mock.status === "PUBLISHED" && "badge-white")}>{mock.status.toLowerCase()}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-white/40">{EXAM_CATALOG[mock.examType]?.name ?? mock.examType} · {mock._count.questions} questions · {mock._count.assignments} assigned</p>
                </div>
                <span className="hidden shrink-0 text-xs text-white/40 tabular sm:block">{new Date(mock.createdAt).toLocaleDateString()}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-white/30 transition-colors group-hover:text-brand-ink" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
