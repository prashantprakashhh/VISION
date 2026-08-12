import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";

export default async function TeacherResultsPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const assignments = await prisma.assignment.findMany({
    where: { teacherId: userId, status: "COMPLETED" },
    include: {
      student: { select: { name: true, email: true } },
      mock: { select: { title: true, examType: true } },
      attempt: true,
    },
    orderBy: { assignedAt: "desc" },
  });

  const avg = assignments.length > 0
    ? Math.round(assignments.reduce((s, a) => s + (a.attempt?.score ?? 0), 0) / assignments.length)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Results</h1>
        <p className="text-white/40 text-sm mt-1">{assignments.length} completed · Class avg: <strong className="text-white">{avg}%</strong></p>
      </div>

      {assignments.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-white/10 rounded-2xl">
          <Clock className="w-9 h-9 text-white/20 mx-auto mb-3" />
          <p className="text-white/40 text-sm">No completed assignments yet</p>
        </div>
      ) : (
        <div className="card-surface divide-y divide-white/[0.06]">
          {assignments.map((a) => (
            <div key={a.id} className="flex items-center justify-between px-5 py-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-white text-sm">{a.student.name}</p>
                  <Badge variant="outline" className="bg-white/[0.04] text-white/40 border-white/10 text-xs">{a.mock.title}</Badge>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="w-32 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                    <div className="h-full bg-white/40 rounded-full" style={{ width: `${a.attempt?.score ?? 0}%` }} />
                  </div>
                  <span className="text-xs text-white/30">{a.attempt?.correct}/{a.attempt?.totalQuestions} correct</span>
                </div>
              </div>
              <div className="text-right ml-4 shrink-0">
                <p className="text-lg font-bold text-white">{a.attempt?.score ?? 0}%</p>
                {a.attempt?.completedAt && (
                  <p className="text-xs text-white/30">{new Date(a.attempt.completedAt).toLocaleDateString()}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
