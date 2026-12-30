import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  getSignedProjectAssetUrl,
} from "@/lib/projectAssetService";

type RouteContext = { params: Promise<{ projectId: string; assetId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const download = req.nextUrl.searchParams.get("download") === "1";

    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId, assetId } = await context.params;
    const signed = await getSignedProjectAssetUrl({
      auth,
      projectRef: decodeURIComponent(projectId),
      assetId: decodeURIComponent(assetId),
      download,
    });

    return NextResponse.json({
      success: true,
      url: signed.url,
      expiresAt: signed.expiresAt,
      asset: signed.asset,
    });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to sign asset URL";
    return NextResponse.json({ error: message }, { status });
  }
}
