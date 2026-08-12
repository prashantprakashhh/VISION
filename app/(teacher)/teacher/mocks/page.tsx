import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { FileText, Globe, PlusCircle } from "lucide-react";
import Link from "next/link";
import { EXAM_CATALOG } from "@/lib/exam-catalog";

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">My Mocks</h1>
          <p className="text-white/50 text-sm mt-1">{mocks.length} mock{mocks.length !== 1 ? "s" : ""} created</p>
        </div>
        <Link href="/teacher/create">
          <button className="btn-primary flex items-center gap-2">
            <PlusCircle className="w-4 h-4" /> Create New
          </button>
        </Link>
      </div>

      {mocks.length === 0 ? (
        <div className="text-center py-20 rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.02]">
          <div className="inline-flex p-5 rounded-full bg-white/[0.06] border border-white/10 mb-4">
            <FileText className="w-10 h-10 text-white/40" />
          </div>
          <p className="text-white/70 font-semibold text-base mb-1">No mocks yet</p>
          <p className="text-white/40 text-sm mb-5">Create your first mock exam</p>
          <Link href="/teacher/create">
            <button className="btn-ghost">Create Mock</button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {mocks.map((mock) => (
            <Link key={mock.id} href={`/teacher/mocks/${mock.id}`} className="group flex items-center justify-between p-5 rounded-2xl border border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04] transition-all">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
                  {mock.sourceMode === "WEB_SEARCH" ? <Globe className="w-5 h-5 text-white/60" /> : <FileText className="w-5 h-5 text-white/60" />}
                </div>
                <div>
                  <p className="font-semibold text-white">{mock.title}</p>
                  <p className="text-xs text-white/40 mt-0.5">{EXAM_CATALOG[mock.examType]?.name ?? mock.examType} · {mock._count.questions} questions · {mock._count.assignments} assigned</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Badge className={`text-xs font-medium ${mock.status === "PUBLISHED" ? "bg-white/10 text-white border-white/20" : mock.status === "ARCHIVED" ? "bg-white/[0.04] text-white/40 border-white/10" : "bg-white/[0.06] text-white/60 border-white/10"}`}>
                  {mock.status}
                </Badge>
                <p className="text-xs text-white/40">{new Date(mock.createdAt).toLocaleDateString()}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
