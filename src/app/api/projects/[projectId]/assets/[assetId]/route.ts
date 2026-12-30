import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  AssetServiceError,
  deleteProjectAsset,
  updateProjectAssetMetadata,
} from "@/lib/projectAssetService";
import type { ProjectAssetCategory, ProjectAssetVisibility } from "@/types";

type RouteContext = { params: Promise<{ projectId: string; assetId: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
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
    const asset = await updateProjectAssetMetadata({
      auth,
      projectRef: decodeURIComponent(projectId),
      assetId: decodeURIComponent(assetId),
      patch: {
        title: typeof body.title === "string" ? body.title : undefined,
        category: body.category as ProjectAssetCategory | undefined,
        visibility: body.visibility as ProjectAssetVisibility | undefined,
        issueId: body.issueId === null ? null : typeof body.issueId === "string" ? body.issueId : undefined,
        costEntryId:
          body.costEntryId === null
            ? null
            : typeof body.costEntryId === "string"
              ? body.costEntryId
              : undefined,
        clientId:
          body.clientId === null
            ? null
            : typeof body.clientId === "string"
              ? body.clientId
              : undefined,
        tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
      },
    });

    return NextResponse.json({ success: true, asset });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to update asset";
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const permanentParam = req.nextUrl.searchParams.get("permanent");
    const permanent = permanentParam !== "0" && permanentParam !== "false";

    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId, assetId } = await context.params;
    await deleteProjectAsset({
      auth,
      projectRef: decodeURIComponent(projectId),
      assetId: decodeURIComponent(assetId),
      permanent,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to delete asset";
    return NextResponse.json({ error: message }, { status });
  }
}
