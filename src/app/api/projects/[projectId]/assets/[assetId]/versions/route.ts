import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  listProjectAssetVersions,
} from "@/lib/projectAssetService";

type RouteContext = { params: Promise<{ projectId: string; assetId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId, assetId } = await context.params;
    const result = await listProjectAssetVersions({
      auth,
      projectRef: decodeURIComponent(projectId),
      assetId: decodeURIComponent(assetId),
    });

    return NextResponse.json({
      success: true,
      current: result.current,
      versions: result.versions,
    });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to load asset versions";
    return NextResponse.json({ error: message }, { status });
  }
}
