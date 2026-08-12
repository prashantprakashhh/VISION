import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { EnrollStudentForm } from "@/components/dashboard/EnrollStudentForm";
import { Badge } from "@/components/ui/badge";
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
        <h1 className="text-2xl font-bold text-white">Students</h1>
        <p className="text-white/40 text-sm mt-1">{enrollments.length} enrolled student{enrollments.length !== 1 ? "s" : ""}</p>
      </div>

      <EnrollStudentForm />

      {enrollments.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-white/10 rounded-2xl">
          <Users className="w-9 h-9 text-white/20 mx-auto mb-3" />
          <p className="text-white/40 text-sm">No students enrolled yet</p>
          <p className="text-xs text-white/25 mt-1">Use the form above to enroll students by email</p>
        </div>
      ) : (
        <div className="card-surface divide-y divide-white/[0.06]">
          {enrollments.map((e) => (
            <div key={e.id} className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="font-medium text-white text-sm">{e.student.name}</p>
                <p className="text-xs text-white/40">{e.student.email}</p>
              </div>
              <div className="text-right">
                <Badge variant="outline" className="bg-white/[0.04] text-white/40 border-white/10 text-xs">{e.student._count.attempts} attempts</Badge>
                <p className="text-xs text-white/25 mt-1">Enrolled {new Date(e.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
