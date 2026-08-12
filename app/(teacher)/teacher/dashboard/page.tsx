import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { PlusCircle, FileText, Users, BarChart3, CheckCircle, ArrowRight, UserPlus, TrendingUp, GraduationCap } from "lucide-react";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { DashboardHero } from "@/components/dashboard/DashboardHero";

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
    { label: "Total Mocks", value: totalMocks, icon: FileText },
    { label: "Students", value: enrollments, icon: Users },
    { label: "Assignments", value: totalAssignments, icon: BarChart3 },
    { label: "Completion", value: `${completionRate}%`, icon: CheckCircle },
  ];

  return (
    <div className="space-y-8">
      <DashboardHero
        eyebrow="Teaching overview"
        title={<>Welcome back, {teacher?.name.split(" ")[0] ?? "Teacher"}.</>}
        description="See learner momentum, assign purposeful practice, and turn outcomes into the next teaching decision. Question generation is one tool inside the wider learning cycle."
        icon={<GraduationCap className="h-5 w-5" />}
        actions={<><Link href="/teacher/students" className="btn-ghost px-5 py-3"><UserPlus className="h-4 w-4" /> Learners</Link><Link href="/teacher/create" className="btn-primary px-5 py-3"><PlusCircle className="h-4 w-4" /> Create practice</Link></>}
      />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="stat-card">
            <Icon className="w-4 h-4 text-[#fda4af]/70" />
            <p className="stat-value">{value}</p>
            <p className="stat-label">{label}</p>
          </div>
        ))}
      </div>

      <section className="grid gap-3 sm:grid-cols-3"><Link href="/teacher/students" className="card-interactive group p-5"><Users className="h-5 w-5 text-[#fda4af]" /><p className="mt-4 text-sm font-bold text-white">Guide learner growth</p><p className="mt-1 text-xs leading-5 dashboard-important-copy">Review enrolment and use outcomes to decide who needs support next.</p><p className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#fda4af]">View learners <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></p></Link><Link href="/teacher/create/docs" className="card-interactive group p-5"><FileText className="h-5 w-5 text-[#fda4af]" /><p className="mt-4 text-sm font-bold text-white">Build cited practice</p><p className="mt-1 text-xs leading-5 dashboard-important-copy">Turn trusted teaching material into concept-linked, evidence-backed practice.</p><p className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#fda4af]">Use material <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></p></Link><Link href="/teacher/results" className="card-interactive group p-5"><TrendingUp className="h-5 w-5 text-[#fda4af]" /><p className="mt-4 text-sm font-bold text-white">Review learning outcomes</p><p className="mt-1 text-xs leading-5 dashboard-important-copy">{recentAverage === null ? "Student outcomes will appear after submissions." : `Recent completed average: ${recentAverage}%. Use it to plan the next intervention.`}</p><p className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#fda4af]">Open results <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></p></Link></section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Mocks */}
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <p className="text-sm font-semibold text-white">Recent Mocks</p>
            <Link href="/teacher/mocks" className="text-xs text-white/40 hover:text-white transition-colors">View all</Link>
          </div>
          {mocks.length === 0 ? (
            <div className="px-5 py-10 text-center text-white/30 text-sm">No mocks yet. Create your first one.</div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {mocks.map((m) => (
                <Link key={m.id} href={`/teacher/mocks/${m.id}`} className="flex items-center justify-between px-5 py-3.5 hover:bg-white/[0.02] transition-colors">
                  <div>
                    <p className="text-sm font-medium text-white/90 truncate max-w-[200px]">{m.title}</p>
                    <p className="text-xs text-white/35 mt-0.5">
                      {EXAM_CATALOG[m.examType]?.name ?? m.examType} · {m._count.questions}Q
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${m.status === "PUBLISHED" ? "badge-white" : ""}`}>{m.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Assignments */}
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <p className="text-sm font-semibold text-white">Recent Assignments</p>
            <Link href="/teacher/results" className="text-xs text-white/40 hover:text-white transition-colors">View all</Link>
          </div>
          {recentAssignments.length === 0 ? (
            <div className="px-5 py-10 text-center text-white/30 text-sm">No assignments yet.</div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {recentAssignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-white/90">{a.student.name}</p>
                    <p className="text-xs text-white/35 mt-0.5 truncate max-w-[180px]">{a.mock.title}</p>
                  </div>
                  <div className="text-right">
                    {a.attempt?.completedAt ? (
                      <p className="text-sm font-semibold text-white">{a.attempt.score}%</p>
                    ) : (
                      <span className="badge">{a.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
