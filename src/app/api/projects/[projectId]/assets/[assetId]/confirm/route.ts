import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  confirmProjectAssetUpload,
} from "@/lib/projectAssetService";

type RouteContext = { params: Promise<{ projectId: string; assetId: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "upload",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId, assetId } = await context.params;
    const asset = await confirmProjectAssetUpload({
      auth,
      projectRef: decodeURIComponent(projectId),
      assetId: decodeURIComponent(assetId),
      sha256Checksum:
        typeof body.sha256Checksum === "string" ? body.sha256Checksum : null,
      metadata:
        body.metadata && typeof body.metadata === "object"
          ? (body.metadata as Record<string, unknown>)
          : undefined,
    });

    return NextResponse.json({ success: true, asset });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to confirm asset upload";
    return NextResponse.json({ error: message }, { status });
  }
}
