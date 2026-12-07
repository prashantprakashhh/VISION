import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EnrollStudentForm } from "@/components/dashboard/EnrollStudentForm";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Users } from "lucide-react";

export default async function StudentsPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const enrollments = await prisma.enrollment.findMany({
    where: { teacherId: userId },
    include: {
      student: {
        select: {
          id: true, name: true, email: true,
          _count: { select: { attempts: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="section-title !mb-1">Class</p>
        <h1 className="text-2xl font-bold tracking-tight text-white">Students</h1>
        <p className="mt-1 text-sm text-white/50">{enrollments.length} enrolled student{enrollments.length !== 1 ? "s" : ""}</p>
      </div>

      <EnrollStudentForm />

      {enrollments.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students enrolled yet"
          description="Enrol students by the email they use to sign in to VISION."
        />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th className="!text-right">Attempts</th>
                <th className="hidden !text-right sm:table-cell">Enrolled</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((e) => (
                <tr key={e.id}>
                  <td className="max-w-0 w-full">
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-3 text-xs font-semibold text-white">{e.student.name.charAt(0).toUpperCase()}</span>
                      <div className="min-w-0">
                        <span className="block truncate font-medium text-white">{e.student.name}</span>
                        <span className="block truncate text-xs text-white/40">{e.student.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="text-right"><span className="badge tabular">{e.student._count.attempts}</span></td>
                  <td className="hidden whitespace-nowrap text-right tabular sm:table-cell">{new Date(e.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
