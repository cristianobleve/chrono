import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  restoreProjectAssetVersion,
} from "@/lib/projectAssetService";

type RouteContext = { params: Promise<{ projectId: string; assetId: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId, assetId } = await context.params;
    const result = await restoreProjectAssetVersion({
      auth,
      projectRef: decodeURIComponent(projectId),
      assetId: decodeURIComponent(assetId),
    });

    return NextResponse.json({
      success: true,
      asset: result.asset,
      versions: result.versions,
    });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to restore asset version";
    return NextResponse.json({ error: message }, { status });
  }
}
