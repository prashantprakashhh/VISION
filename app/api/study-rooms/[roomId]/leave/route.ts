import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

export async function POST(req: NextRequest, { params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return proxyToBackend(req, `/api/study-rooms/${encodeURIComponent(roomId)}/leave`, { body: "" });
}
