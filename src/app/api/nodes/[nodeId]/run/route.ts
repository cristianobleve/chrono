import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { executeNodeWorkflow, mapNodeWorkflowRow } from "@/lib/nodes/engine";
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

    const payload =
      body?.payload && typeof body.payload === "object"
        ? body.payload
        : triggerDef?.samplePayload || { manualTest: true };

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
