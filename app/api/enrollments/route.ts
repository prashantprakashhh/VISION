import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

// GET: Teacher gets their enrolled students
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || !["TEACHER", "ADMIN"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const enrollments = await prisma.enrollment.findMany({
    where: { teacherId: userId },
    include: { student: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ enrollments });
}

// POST: Enroll a student under a teacher
export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const teacher = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!teacher || !["TEACHER", "ADMIN"].includes(teacher.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { studentEmail } = await req.json();
  const student = await prisma.user.findUnique({ where: { email: studentEmail } });
  if (!student || student.role !== "STUDENT") {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const existing = await prisma.enrollment.findFirst({
    where: { studentId: student.id, teacherId: userId },
  });
  if (existing) return NextResponse.json({ error: "Already enrolled" }, { status: 409 });

  const enrollment = await prisma.enrollment.create({
    data: { studentId: student.id, teacherId: userId },
    include: { student: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json({ enrollment });
}
