import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (user.role === "STUDENT") {
    const assignments = await prisma.assignment.findMany({
      where: { studentId: userId },
      include: {
        mock: { select: { id: true, title: true, examType: true, totalQuestions: true, durationMinutes: true } },
        attempt: { select: { score: true, completedAt: true } },
      },
      orderBy: { assignedAt: "desc" },
    });
    return NextResponse.json({ assignments });
  }

  if (user.role === "TEACHER") {
    const assignments = await prisma.assignment.findMany({
      where: { teacherId: userId },
      include: {
        mock: { select: { id: true, title: true, examType: true } },
        student: { select: { id: true, name: true, email: true } },
        attempt: { select: { score: true, completedAt: true } },
      },
      orderBy: { assignedAt: "desc" },
    });
    return NextResponse.json({ assignments });
  }

  return NextResponse.json({ assignments: [] });
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const teacher = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!teacher || !["TEACHER", "ADMIN"].includes(teacher.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { mockId, studentIds, dueDate } = await req.json();
  if (!Array.isArray(studentIds) || !studentIds.length || studentIds.length > 200) return NextResponse.json({ error: "Select 1-200 students" }, { status: 400 });

  // Verify mock exists and belongs to this teacher
  const mock = await prisma.mock.findUnique({ where: { id: mockId } });
  if (!mock || mock.createdById !== userId) {
    return NextResponse.json({ error: "Mock not found" }, { status: 404 });
  }

  const assignments = await prisma.$transaction(
    studentIds.map((studentId: string) =>
      prisma.assignment.create({
        data: {
          mockId,
          studentId,
          teacherId: userId,
          dueDate: dueDate ? new Date(dueDate) : null,
        },
      })
    )
  );

  // Notify each student
  await prisma.notification.createMany({
    data: assignments.map((assignment) => ({
      userId: assignment.studentId,
      title: "New Mock Assigned",
      message: `You have been assigned: "${mock.title}". ${dueDate ? `Due: ${new Date(dueDate).toLocaleDateString()}` : ""}`,
      type: "assignment",
      metadata: JSON.stringify({ mockId, assignmentId: assignment.id }),
    })),
  });

  return NextResponse.json({ assignments });
}
