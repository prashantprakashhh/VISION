import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get("status");
  const allowedStatuses = ["PENDING", "ACCEPTED", "REJECTED"];
  const statusFilter = status && allowedStatuses.includes(status)
    ? (status as "PENDING" | "ACCEPTED" | "REJECTED")
    : undefined;

  const updates = await prisma.aIUpdate.findMany({
    where: statusFilter ? { status: statusFilter } : {},
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ updates });
}

export async function PATCH(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  const { id, status, adminNotes } = await req.json();

  const update = await prisma.aIUpdate.update({
    where: { id },
    data: { status, adminNotes: adminNotes ?? null, reviewedAt: new Date() },
  });

  return NextResponse.json({ update });
}
