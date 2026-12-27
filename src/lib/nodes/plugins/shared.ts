import type { AuthenticatedApiContext } from "@/lib/apiAuth";
import { interpolateTemplate } from "@/lib/nodes/crypto";
import type { NodeExecutionContext } from "@/lib/nodes/types";

export function readTemplateParam(
  params: Record<string, string | number | boolean | null>,
  key: string,
  ctx: NodeExecutionContext,
  fallback = ""
): string {
  const raw = params[key];
  if (raw === undefined || raw === null) return fallback;
  const text = String(raw);
  return interpolateTemplate(text, {
    ...ctx.payload,
    payload: ctx.payload,
    steps: ctx.stepOutputs,
    trigger: {
      ...ctx.payload,
      provider: ctx.triggerProvider,
      event: ctx.triggerEvent,
    },
    workspaceId: ctx.workspaceId,
  }).trim();
}

export function buildSystemApiContext(ctx: NodeExecutionContext): AuthenticatedApiContext {
  return {
    authType: "api_key",
    accountId: ctx.accountId,
    workspaceId: ctx.workspaceId,
    role: "admin",
    email: "nodes@chrono.local",
    scopes: ["read", "write", "upload"],
  };
}

export async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 12000
): Promise<{ status: number; ok: boolean; data: any; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { status: res.status, ok: res.ok, data, text };
  } finally {
    clearTimeout(timer);
  }
}
