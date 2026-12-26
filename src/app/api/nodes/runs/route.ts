import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { isMissingRelationError } from "@/lib/costService";
import { mapNodeRunRow } from "@/lib/nodes/engine";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const nodeId = req.nextUrl.searchParams.get("nodeId")?.trim();
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || 40)));

    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("node_runs")
      .select("*")
      .eq("workspace_id", auth.workspaceId)
      .order("executed_at", { ascending: false })
      .limit(limit);

    if (nodeId) query = query.eq("node_id", nodeId);

    const { data, error } = await query;
    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          success: true,
          workspaceId: auth.workspaceId,
          missingTable: true,
          runs: [],
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      runs: (data || []).map(mapNodeRunRow),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare i log esecuzione" },
      { status: 500 }
    );
  }
}
