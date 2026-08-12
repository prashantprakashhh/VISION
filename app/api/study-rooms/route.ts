import { auth } from "@/lib/google-auth";
import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8000";

async function proxy(req: NextRequest, path: string) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = `${BACKEND}${path}`;
  const body = req.method !== "GET" ? await req.text() : undefined;

  try {
    const res = await fetch(url, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body,
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("[Study rooms proxy]", error);
    return NextResponse.json({ error: "Study-room service is unavailable" }, { status: 503 });
  }
}

// GET/POST /api/study-rooms
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const examType = searchParams.get("examType");
  const path = examType ? `/api/study-rooms/?exam_type=${examType}` : "/api/study-rooms/";
  return proxy(req, path);
}

export async function POST(req: NextRequest) {
  return proxy(req, "/api/study-rooms/");
}
