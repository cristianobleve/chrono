import { NextRequest, NextResponse } from "next/server";
import {
  hashInboundToken,
  safeEqualString,
  verifyHmacSha256,
} from "@/lib/nodes/crypto";
import {
  executeNodeWorkflow,
  loadConnectionMaterial,
  mapNodeWorkflowRow,
} from "@/lib/nodes/engine";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

type RouteContext = { params: Promise<{ nodeId: string }> };

function extractWebhookToken(req: NextRequest): string | null {
  const headerToken = req.headers.get("x-chrono-webhook-token")?.trim();
  if (headerToken) return headerToken;

  const tgSecret = req.headers.get("x-telegram-bot-api-secret-token")?.trim();
  if (tgSecret) return tgSecret;

  const auth = req.headers.get("authorization");
  const bearer = auth?.match(/^Bearer\s+(.+)$/i);
  if (bearer?.[1]) return bearer[1].trim();

  const queryToken = req.nextUrl.searchParams.get("token")?.trim();
  return queryToken || null;
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { nodeId } = await context.params;
    const rawBody = await req.text();
    const supabase = getSupabaseAdmin();

    const { data: nodeRow, error } = await supabase
      .from("nodes")
      .select("*")
      .eq("id", decodeURIComponent(nodeId))
      .maybeSingle();

    if (error || !nodeRow) {
      return NextResponse.json({ error: "Node endpoint not found" }, { status: 404 });
    }

    if (!nodeRow.enabled) {
      return NextResponse.json({ error: "Node is paused" }, { status: 409 });
    }

    const node = mapNodeWorkflowRow(nodeRow);
    const providedToken = extractWebhookToken(req);
    const expectedHash = nodeRow.inbound_token_hash as string | null;

    let authorized = false;

    if (expectedHash && providedToken) {
      const providedHash = hashInboundToken(providedToken);
      if (safeEqualString(providedHash, expectedHash)) {
        authorized = true;
      }
    }

    if (!authorized && node.triggerConnectionId) {
      const conn = await loadConnectionMaterial(node.workspaceId, node.triggerConnectionId);
      const hmacSecret =
        conn?.credentials?.webhookSecret || conn?.credentials?.signingSecret || "";
      const sigHeader =
        req.headers.get("x-hub-signature-256") || req.headers.get("x-chrono-signature");
      if (hmacSecret && sigHeader && verifyHmacSha256(hmacSecret, rawBody, sigHeader)) {
        authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json({ error: "Invalid webhook signature or token" }, { status: 401 });
    }

    let payload: Record<string, unknown> = {};
    if (rawBody.trim()) {
      try {
        const parsed = JSON.parse(rawBody);
        payload = parsed && typeof parsed === "object" ? parsed : { value: parsed };
      } catch {
        payload = { text: rawBody };
      }
    }

    // Flatten common text fields for easier {{text}} templates across Gmail/Discord/Telegram
    if (typeof payload.text !== "string") {
      const msg = payload.message as Record<string, unknown> | undefined;
      if (msg && typeof msg.text === "string") {
        payload.text = msg.text;
      } else if (typeof payload.body === "string") {
        payload.text = payload.body;
      } else if (typeof payload.content === "string") {
        payload.text = payload.content;
      }
    }

    const idempotencyKey =
      req.headers.get("x-idempotency-key")?.trim() ||
      req.headers.get("x-github-delivery")?.trim() ||
      (typeof payload.externalId === "string" ? payload.externalId.trim() : null);

    const accountId =
      typeof nodeRow.created_by === "string" && nodeRow.created_by
        ? nodeRow.created_by
        : "system";

    const run = await executeNodeWorkflow({
      node,
      accountId,
      inputPayload: payload,
      idempotencyKey,
    });

    return NextResponse.json(
      {
        ok: run.status === "success",
        runId: run.id,
        status: run.status,
        output: run.outputPayload,
        error: run.errorMessage,
      },
      { status: run.status === "success" ? 200 : 500 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Webhook execution error" },
      { status: 500 }
    );
  }
}
