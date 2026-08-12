import { auth } from "@/lib/google-auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const { session, userId } = await auth();
  if (!userId || !session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { role } = await req.json();
  if (!["STUDENT", "TEACHER"].includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const email = session.user.email;
  const name = session.user.name ?? email;

  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId, email, name, role },
    update: { role },
  });

  return NextResponse.json({ success: true });
}
