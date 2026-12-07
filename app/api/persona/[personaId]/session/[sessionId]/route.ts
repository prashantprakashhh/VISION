import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

type Params = { params: Promise<{ personaId: string; sessionId: string }> };

const path = async (params: Params["params"]) => {
  const { personaId, sessionId } = await params;
  return `/api/persona/${encodeURIComponent(personaId)}/session/${encodeURIComponent(sessionId)}`;
};

export async function GET(req: NextRequest, { params }: Params) {
  return proxyToBackend(req, await path(params));
}

export async function DELETE(req: NextRequest, { params }: Params) {
  return proxyToBackend(req, await path(params));
}
