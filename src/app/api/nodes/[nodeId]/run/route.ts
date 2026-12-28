import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { executeNodeWorkflow, mapNodeWorkflowRow } from "@/lib/nodes/engine";
import { normalizeInboundWebhookPayload } from "@/lib/nodes/safety";
import { getNodePlugin } from "@/lib/nodes/registry";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

type RouteContext = { params: Promise<{ nodeId: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const body = await req.json().catch(() => ({}));
    const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { nodeId } = await context.params;
    const supabase = getSupabaseAdmin();
    const { data: nodeRow, error } = await supabase
      .from("nodes")
      .select("*")
      .eq("id", decodeURIComponent(nodeId))
      .eq("workspace_id", auth.workspaceId)
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!nodeRow) return NextResponse.json({ error: "Node non trovato" }, { status: 404 });

    const node = mapNodeWorkflowRow(nodeRow);
    const plugin = getNodePlugin(node.triggerProvider);
    const triggerDef = plugin?.triggers.find((t) => t.id === node.triggerEvent);

    const streamMode =
      req.nextUrl.searchParams.get("stream") === "1" || body?.stream === true;

    const rawPayload =
      body?.payload && typeof body.payload === "object"
        ? (body.payload as Record<string, unknown>)
        : ((triggerDef?.samplePayload || { manualTest: true }) as Record<string, unknown>);
    const { payload } = normalizeInboundWebhookPayload(rawPayload);

    if (streamMode) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const pushEvent = (ev: unknown) => {
            try {
              controller.enqueue(encoder.encode(`${JSON.stringify(ev)}\n`));
            } catch {
              // Ignore enqueue after client disconnect
            }
          };
          try {
            await executeNodeWorkflow({
              node,
              accountId: auth.accountId,
              inputPayload: payload,
              onProgress: pushEvent,
            });
          } catch (err: any) {
            pushEvent({
              type: "error",
              error: err?.message || "Esecuzione fallita",
            });
          } finally {
            try {
              controller.close();
            } catch {
              // Stream already closed
            }
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const run = await executeNodeWorkflow({
      node,
      accountId: auth.accountId,
      inputPayload: payload,
    });

    return NextResponse.json({
      success: run.status === "success",
      run,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Esecuzione manuale fallita" },
      { status: 500 }
    );
  }
}
