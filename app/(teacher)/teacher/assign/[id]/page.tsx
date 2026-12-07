import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/teacher/mocks/${mock.id}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-white/50 transition-colors hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to mock
        </Link>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">Assign mock</h1>
        <p className="mt-1 truncate text-sm text-white/50">{mock.title}</p>
      </div>
      <AssignForm mockId={mock.id} students={enrollments.map((e) => e.student)} assignedIds={[...assignedIds]} />
    </div>
  );
}
