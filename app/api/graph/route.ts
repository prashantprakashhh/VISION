import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { buildGraphView } from "@/lib/graph-view";

/** GET /api/graph?exam=CBSE_G10 — curriculum graph for one exam with the viewer's mastery overlay. */
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const view = await buildGraphView(req.nextUrl.searchParams.get("exam") ?? "", { userId, role: user.role });
  if (!view) return NextResponse.json({ error: "Unknown exam" }, { status: 400 });
  return NextResponse.json(view, { headers: { "Cache-Control": "private, max-age=30" } });
}
