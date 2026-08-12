import { auth } from "@/lib/google-auth";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8000";

export async function POST(_: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { roomId } = await params;
  const response = await fetch(`${BACKEND}/api/study-rooms/${roomId}/leave`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 204) return new NextResponse(null, { status: 204 });
  const data = await response.json().catch(() => ({}));
  return NextResponse.json(data, { status: response.status });
}
