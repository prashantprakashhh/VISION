import { createHash, randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";

export interface AIRunHandle {
  id: string;
  traceId: string;
  startedAt: number;
  operation: string;
}

export async function ensurePromptVersion(params: { key: string; version: number; content: string; model?: string }) {
  const contentHash = createHash("sha256").update(params.content).digest("hex");
  return prisma.promptVersion.upsert({
    where: { key_version: { key: params.key, version: params.version } },
    create: { key: params.key, version: params.version, contentHash, model: params.model },
    update: { contentHash, model: params.model },
  });
}

export async function startAIRun(params: {
  userId?: string | null;
  operation: string;
  model: string;
  provider?: string;
  promptKey?: string;
  promptVersion?: number;
  traceId?: string;
}): Promise<AIRunHandle> {
  const traceId = params.traceId ?? randomUUID();
  const created = await prisma.aIRun.create({
    data: {
      userId: params.userId ?? null,
      traceId,
      operation: params.operation,
      provider: params.provider ?? "google",
      model: params.model,
      promptKey: params.promptKey,
      promptVersion: params.promptVersion,
      status: "RUNNING",
    },
  });
  return { id: created.id, traceId, operation: params.operation, startedAt: Date.now() };
}

export async function finishAIRun(handle: AIRunHandle, params: {
  status: "SUCCEEDED" | "FAILED" | "CANCELLED";
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  validation?: Record<string, unknown> | string;
  error?: unknown;
}) {
  const errorMessage = params.error instanceof Error ? params.error.message : params.error ? String(params.error) : null;
  await prisma.aIRun.update({
    where: { id: handle.id },
    data: {
      status: params.status,
      latencyMs: Date.now() - handle.startedAt,
      inputTokens: params.inputTokens ?? 0,
      outputTokens: params.outputTokens ?? 0,
      costUsd: params.costUsd ?? 0,
      validation: typeof params.validation === "string" ? params.validation : params.validation ? JSON.stringify(params.validation) : null,
      errorMessage: errorMessage?.slice(0, 2_000) ?? null,
    },
  });
}
