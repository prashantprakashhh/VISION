import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

type Params = { params: Promise<{ personaId: string }> };

/** List this tutor's conversations (most recent first). */
export async function GET(req: NextRequest, { params }: Params) {
  const { personaId } = await params;
  return proxyToBackend(req, `/api/persona/${encodeURIComponent(personaId)}/sessions`);
}

/** Start a new conversation, optionally focused on a topic. */
export async function POST(req: NextRequest, { params }: Params) {
  const { personaId } = await params;
  return proxyToBackend(req, `/api/persona/${encodeURIComponent(personaId)}/session`);
}
