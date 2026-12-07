import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

type Params = { params: Promise<{ personaId: string }> };

export async function DELETE(req: NextRequest, { params }: Params) {
  const { personaId } = await params;
  return proxyToBackend(req, `/api/persona/${encodeURIComponent(personaId)}`);
}
