import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { AssignForm } from "@/components/mock/AssignForm";

export default async function AssignMockPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;
  const { id } = await params;

  const [mock, enrollments] = await Promise.all([
    prisma.mock.findUnique({ where: { id, createdById: userId } }),
    prisma.enrollment.findMany({
      where: { teacherId: userId },
      include: { student: { select: { id: true, name: true, email: true } } },
    }),
  ]);

  if (!mock) return notFound();

  const alreadyAssigned = await prisma.assignment.findMany({
    where: { mockId: id },
    select: { studentId: true },
  });
  const assignedIds = new Set(alreadyAssigned.map((a) => a.studentId));

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Assign Mock</h1>
        <p className="text-white/40 text-sm mt-1">{mock.title}</p>
      </div>
      <AssignForm mockId={mock.id} students={enrollments.map((e) => e.student)} assignedIds={[...assignedIds]} />
    </div>
  );
}
