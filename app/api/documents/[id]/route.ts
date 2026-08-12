import { NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  const document = await prisma.document.findFirst({
    where: { id, ...(user?.role === "ADMIN" ? {} : { mock: { createdById: userId } }) },
    select: { id: true, fileName: true, status: true, errorMessage: true, pageCount: true, _count: { select: { chunks: true } } },
  });
  if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  return NextResponse.json({ document });
}
