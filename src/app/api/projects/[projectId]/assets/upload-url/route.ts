import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  createPresignedProjectAssetUpload,
} from "@/lib/projectAssetService";

type RouteContext = { params: Promise<{ projectId: string }> };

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

    const filename = typeof body.filename === "string" ? body.filename.trim() : "";
    if (!filename) {
      return NextResponse.json({ error: "filename is required" }, { status: 400 });
    }

    const sizeBytes = Number(body.sizeBytes ?? 0);
    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.trim()
        ? body.mimeType.trim()
        : "application/octet-stream";

    const { projectId } = await context.params;
    const result = await createPresignedProjectAssetUpload({
      auth,
      projectRef: decodeURIComponent(projectId),
      filename,
      mimeType,
      sizeBytes,
      title: typeof body.title === "string" ? body.title : undefined,
      category: body.category,
      visibility: body.visibility,
      sourceKind: body.sourceKind,
      issueId: typeof body.issueId === "string" ? body.issueId : null,
      costEntryId: typeof body.costEntryId === "string" ? body.costEntryId : null,
      clientId: typeof body.clientId === "string" ? body.clientId : null,
      versionGroupId: typeof body.versionGroupId === "string" ? body.versionGroupId : null,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
    });

    return NextResponse.json({
      success: true,
      asset: result.asset,
      uploadTarget: result.uploadTarget,
    });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message =
      error instanceof Error ? error.message : "Failed to initialize direct file upload";
    return NextResponse.json({ error: message }, { status });
  }
}
