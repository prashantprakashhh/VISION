import { NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";

export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

type ProxyOptions = {
  method?: string;
  /** Override the forwarded body; defaults to the incoming request body for write methods. */
  body?: string;
};

/** FastAPI reports errors as `{detail}` (string or validation list); expose a flat `error` string too. */
function withErrorMessage(data: unknown, ok: boolean) {
  if (ok || !data || typeof data !== "object") return data;
  const record = data as { detail?: unknown; error?: unknown };
  if (typeof record.error === "string") return data;
  const detail = record.detail;
  const message = typeof detail === "string"
    ? detail
    : Array.isArray(detail)
      ? detail.map((item) => (item && typeof item === "object" && "msg" in item ? String(item.msg) : String(item))).join("; ")
      : "Request failed";
  return { ...record, error: message };
}

export async function backendToken() {
  const { userId, getToken } = await auth();
  return { userId, token: await getToken() };
}

/** Forward a request to the FastAPI service with a short-lived backend JWT. */
export async function proxyToBackend(req: Request, path: string, options: ProxyOptions = {}) {
  const { token } = await backendToken();
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const method = options.method ?? req.method;
  const body = options.body ?? (["GET", "HEAD", "DELETE"].includes(method) ? undefined : await req.text());

  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body || undefined,
      cache: "no-store",
    });
    if (res.status === 204 || res.status === 304) return new NextResponse(null, { status: res.status });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(withErrorMessage(data, res.ok), { status: res.status });
  } catch (error) {
    console.error(`[backend-proxy] ${method} ${path}`, error);
    return NextResponse.json({ error: "Service is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
