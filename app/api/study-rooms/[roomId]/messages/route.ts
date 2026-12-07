import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

type Params = { params: Promise<{ roomId: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const { roomId } = await params;
  const query = req.nextUrl.searchParams.toString();
  return proxyToBackend(req, `/api/study-rooms/${encodeURIComponent(roomId)}/messages${query ? `?${query}` : ""}`);
}

export async function POST(req: NextRequest, { params }: Params) {
  const { roomId } = await params;
  return proxyToBackend(req, `/api/study-rooms/${encodeURIComponent(roomId)}/messages`);
}
