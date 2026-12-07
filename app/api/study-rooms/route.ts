import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

export async function GET(req: NextRequest) {
  const examType = req.nextUrl.searchParams.get("examType");
  return proxyToBackend(req, `/api/study-rooms/${examType ? `?exam_type=${encodeURIComponent(examType)}` : ""}`);
}

export async function POST(req: NextRequest) {
  return proxyToBackend(req, "/api/study-rooms/");
}
