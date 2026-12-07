import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { proxyToBackend } from "@/lib/backend-proxy";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  return proxyToBackend(req, "/api/persona/list");
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`persona-create:${userId}`, 6, 60 * 60 * 1000).allowed) {
    return NextResponse.json({ error: "You can create up to 6 tutors an hour. Try again later." }, { status: 429 });
  }
  return proxyToBackend(req, "/api/persona/create");
}
