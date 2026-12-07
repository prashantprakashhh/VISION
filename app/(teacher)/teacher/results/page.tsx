import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/dashboard/EmptyState";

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
  const below = assignments.filter((a) => (a.attempt?.score ?? 0) < 50).length;
  const students = new Set(assignments.map((a) => a.studentId)).size;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-title !mb-1">Outcomes</p>
        <h1 className="text-2xl font-bold tracking-tight text-white">Results</h1>
        <p className="mt-1 text-sm text-white/50">Completed submissions across your classes.</p>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No completed submissions yet"
          description="Results appear here as soon as students submit an assigned mock."
          action={<Link href="/teacher/mocks" className="btn-primary">Assign a mock</Link>}
        />
      ) : (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Submissions", value: assignments.length },
              { label: "Class average", value: `${avg}%` },
              { label: "Students", value: students },
              { label: "Below 50%", value: below, red: below > 0 },
            ].map(({ label, value, red }) => (
              <div key={label} className="stat-card">
                <p className="stat-label">{label}</p>
                <p className={cn("stat-value mt-2", red && "!text-brand-ink")}>{value}</p>
              </div>
            ))}
          </section>

          <div className="card-surface overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th className="hidden md:table-cell">Mock</th>
                  <th className="hidden sm:table-cell">Score</th>
                  <th className="hidden !text-right lg:table-cell">Correct</th>
                  <th className="hidden !text-right lg:table-cell">Completed</th>
                  <th className="!text-right sm:hidden">Score</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => {
                  const score = a.attempt?.score ?? 0;
                  return (
                    <tr key={a.id}>
                      <td className="max-w-0 w-1/3">
                        <span className="block truncate font-medium text-white">{a.student.name}</span>
                        <span className="block truncate text-xs text-white/40 md:hidden">{a.mock.title}</span>
                      </td>
                      <td className="hidden max-w-0 w-1/3 md:table-cell">
                        <span className="block truncate">{a.mock.title}</span>
                        <span className="block truncate text-xs text-white/40">{EXAM_CATALOG[a.mock.examType]?.name ?? a.mock.examType}</span>
                      </td>
                      <td className="hidden sm:table-cell">
                        <div className="flex items-center gap-3">
                          <div className="progress-track w-24"><div className="progress-fill" style={{ width: `${score}%` }} /></div>
                          <span className={cn("font-semibold tabular", score >= 50 ? "text-white" : "text-brand-ink")}>{score}%</span>
                        </div>
                      </td>
                      <td className="hidden text-right tabular lg:table-cell">{a.attempt?.correct}/{a.attempt?.totalQuestions}</td>
                      <td className="hidden whitespace-nowrap text-right tabular lg:table-cell">{a.attempt?.completedAt ? new Date(a.attempt.completedAt).toLocaleDateString() : "—"}</td>
                      <td className="text-right sm:hidden"><span className={cn("font-semibold tabular", score >= 50 ? "text-white" : "text-brand-ink")}>{score}%</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
