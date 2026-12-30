import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  listWorkspaceOrProjectAssets,
} from "@/lib/projectAssetService";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const projectId = req.nextUrl.searchParams.get("projectId");
    const includeAggregated = req.nextUrl.searchParams.get("aggregated") !== "0";
    const includeAllVersions = req.nextUrl.searchParams.get("versions") === "1";

    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const result = await listWorkspaceOrProjectAssets({
      auth,
      projectId,
      includeAggregated,
      includeAllVersions,
    });

    const totalBytes = result.assets.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
    const byProject: Record<string, { count: number; bytes: number }> = {};
    for (const item of result.assets) {
      const bucket = byProject[item.projectId] || { count: 0, bytes: 0 };
      bucket.count += 1;
      bucket.bytes += item.sizeBytes || 0;
      byProject[item.projectId] = bucket;
    }

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      assets: result.assets,
      missingTable: result.missingTable,
      storageStatus: result.storageStatus,
      stats: {
        totalCount: result.assets.length,
        totalBytes,
        byProject,
      },
    });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to load workspace assets";
    return NextResponse.json({ error: message }, { status });
  }
}
