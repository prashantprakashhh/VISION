import { auth } from "@/lib/google-auth";
import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8000";

async function proxy(req: NextRequest, path: string) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = `${BACKEND}${path}`;
  const body = req.method !== "GET" && req.method !== "DELETE" ? await req.text() : undefined;

  const res = await fetch(url, {
    method: req.method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body,
  });

  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}

export async function POST(req: NextRequest) {
  return proxy(req, "/api/persona/create");
}

export async function GET(req: NextRequest) {
  return proxy(req, "/api/persona/list");
}
