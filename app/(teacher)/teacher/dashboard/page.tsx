import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, ChevronRight, ClipboardList, FileText, GraduationCap, Network, PlusCircle, UserPlus, Users } from "lucide-react";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { EmptyState } from "@/components/dashboard/EmptyState";

const STATUS_LABEL: Record<string, string> = { PENDING: "Not started", IN_PROGRESS: "In progress", COMPLETED: "Completed" };

export default async function TeacherDashboard() {
  const { userId } = await auth();
  if (!userId) return null;

  const [teacher, mocks, enrollments, totalAssignments, completedAssignments, recentAssignments] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.mock.findMany({
      where: { createdById: userId },
      include: { _count: { select: { questions: true, assignments: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.enrollment.count({ where: { teacherId: userId } }),
    prisma.assignment.count({ where: { teacherId: userId } }),
    prisma.assignment.count({ where: { teacherId: userId, status: "COMPLETED" } }),
    prisma.assignment.findMany({
      where: { teacherId: userId },
      include: {
        student: { select: { name: true } },
        mock: { select: { title: true, examType: true } },
        attempt: { select: { score: true, completedAt: true } },
      },
      orderBy: { assignedAt: "desc" },
      take: 5,
    }),
  ]);

  const totalMocks = await prisma.mock.count({ where: { createdById: userId } });
  const completedScores = recentAssignments.filter((assignment) => assignment.attempt?.completedAt).map((assignment) => assignment.attempt?.score ?? 0);
  const recentAverage = completedScores.length ? Math.round(completedScores.reduce((sum, score) => sum + score, 0) / completedScores.length) : null;
  const completionRate = totalAssignments ? Math.round(completedAssignments / totalAssignments * 100) : 0;

  const stats = [
    { label: "Mocks", value: totalMocks, detail: `${mocks.filter((mock) => mock.status === "PUBLISHED").length} recent published`, icon: FileText },
    { label: "Students", value: enrollments, detail: "enrolled", icon: Users },
    { label: "Completion", value: `${completionRate}%`, detail: `${completedAssignments}/${totalAssignments} assignments`, icon: CheckCircle2 },
    { label: "Recent average", value: recentAverage === null ? "—" : `${recentAverage}%`, detail: "latest submissions", icon: BarChart3 },
  ];

  const quickActions = [
    { href: "/teacher/create", icon: PlusCircle, title: "Create", description: "Generate cited practice from the web or your notes" },
    { href: "/teacher/graph", icon: Network, title: "Knowledge graph", description: "See class mastery across connected concepts" },
    { href: "/teacher/mocks", icon: ClipboardList, title: "Mocks", description: "Review, publish and assign your papers" },
    { href: "/teacher/students", icon: Users, title: "Students", description: "Enrol learners and track their attempts" },
  ];

  return (
    <div className="space-y-8">
      <DashboardHero
        eyebrow="Teaching overview"
        title={<>Welcome back, {teacher?.name.split(" ")[0] ?? "Teacher"}.</>}
        description={recentAverage === null
          ? "Create a paper, assign it to your class, and use the results to plan the next lesson."
          : <>Recent submissions average <span className="dashboard-important-copy">{recentAverage}%</span>. Review results to decide who needs support next.</>}
        icon={<GraduationCap className="h-5 w-5" />}
        actions={<>
          <Link href="/teacher/create" className="btn-primary"><PlusCircle className="h-4 w-4" /> Create practice</Link>
          <Link href="/teacher/students" className="btn-ghost"><UserPlus className="h-4 w-4" /> Enrol students</Link>
        </>}
      />

      <section aria-label="Quick actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {quickActions.map(({ href, icon: Icon, title, description }) => (
          <Link key={title} href={href} className="card-interactive group !flex flex-col p-4 sm:p-5">
            <span className="icon-box w-fit"><Icon className="h-4 w-4" /></span>
            <p className="mt-4 flex items-center justify-between gap-2 text-sm font-semibold text-white">
              {title}
              <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-ink" />
            </p>
            <p className="mt-1 text-xs leading-5 text-white/45">{description}</p>
          </Link>
        ))}
      </section>

      <section aria-label="Class stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <div key={label} className="stat-card">
            <div className="flex items-center justify-between"><p className="stat-label">{label}</p><Icon className="h-4 w-4 text-white/30" /></div>
            <p className="stat-value mt-2">{value}</p>
            <p className="truncate text-xs text-white/40">{detail}</p>
            {label === "Completion" ? <div className="progress-track mt-2"><div className="progress-fill" style={{ width: `${completionRate}%` }} /></div> : null}
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="card-surface min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div><p className="section-title !mb-1">Recent results</p><p className="text-xs text-white/40">Latest assignments across your class</p></div>
            <Link href="/teacher/results" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-white/60 hover:text-white">All results <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          {recentAssignments.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No assignments yet"
              description="Publish a mock and assign it to see submissions here."
              action={<Link href="/teacher/mocks" className="btn-ghost">Go to mocks</Link>}
              bare
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead><tr><th>Student</th><th className="hidden sm:table-cell">Mock</th><th>Status</th><th className="!text-right">Score</th></tr></thead>
                <tbody>
                  {recentAssignments.map((assignment) => {
                    const score = assignment.attempt?.completedAt ? assignment.attempt.score : null;
                    return (
                      <tr key={assignment.id}>
                        <td className="max-w-0 w-1/3">
                          <span className="block truncate font-medium text-white">{assignment.student.name}</span>
                          <span className="block truncate text-xs text-white/40 sm:hidden">{assignment.mock.title}</span>
                        </td>
                        <td className="hidden max-w-0 w-1/3 sm:table-cell"><span className="block truncate">{assignment.mock.title}</span></td>
                        <td><span className={cn("badge", assignment.status === "COMPLETED" ? "badge-white" : assignment.status === "IN_PROGRESS" && "badge-red")}>{STATUS_LABEL[assignment.status] ?? assignment.status}</span></td>
                        <td className="text-right"><span className={cn("font-semibold tabular", score === null ? "text-white/30" : score >= 50 ? "text-white" : "text-brand-ink")}>{score === null ? "—" : `${score}%`}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card-surface min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div><p className="section-title !mb-1">Recent mocks</p><p className="text-xs text-white/40">Your latest papers</p></div>
            <Link href="/teacher/mocks" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-white/60 hover:text-white">View all <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          {mocks.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No mocks yet"
              description="Create your first paper from the web or your own material."
              action={<Link href="/teacher/create" className="btn-primary">Create practice</Link>}
              bare
            />
          ) : (
            <ul className="divide-y divide-line">
              {mocks.map((mock) => (
                <li key={mock.id}>
                  <Link href={`/teacher/mocks/${mock.id}`} className="group flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{mock.title}</p>
                      <p className="mt-0.5 truncate text-xs text-white/40">{EXAM_CATALOG[mock.examType]?.name ?? mock.examType} · {mock._count.questions}Q · {mock._count.assignments} assigned</p>
                    </div>
                    <MockStatusBadge status={mock.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function MockStatusBadge({ status }: { status: string }) {
  return <span className={cn("badge shrink-0 capitalize", status === "PUBLISHED" && "badge-white")}>{status.toLowerCase()}</span>;
}
