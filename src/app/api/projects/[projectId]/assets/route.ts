import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { findProjectInWorkspace } from "@/lib/chronoApiService";
import {
  AssetServiceError,
  listWorkspaceOrProjectAssets,
  uploadBufferAsProjectAsset,
} from "@/lib/projectAssetService";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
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

    const { projectId } = await context.params;
    const project = await findProjectInWorkspace(
      auth.workspaceId,
      decodeURIComponent(projectId)
    );
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const result = await listWorkspaceOrProjectAssets({
      auth,
      projectId: project.id,
      includeAggregated,
      includeAllVersions,
    });

    return NextResponse.json({
      success: true,
      projectId: project.id,
      ...result,
    });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to list project files";
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "upload",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId } = await context.params;
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Expected multipart/form-data or use /upload-url for direct upload" },
        { status: 415 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "Missing file field in form-data" }, { status: 400 });
    }

    const readStr = (key: string) => {
      const val = formData.get(key);
      return typeof val === "string" && val.trim() ? val.trim() : null;
    };

    const asset = await uploadBufferAsProjectAsset({
      auth,
      projectRef: decodeURIComponent(projectId),
      buffer: Buffer.from(await file.arrayBuffer()),
      filename: file.name || "asset",
      mimeType: file.type || "application/octet-stream",
      title: readStr("title") || undefined,
      category: readStr("category"),
      visibility: readStr("visibility"),
      sourceKind: readStr("sourceKind"),
      issueId: readStr("issueId"),
      costEntryId: readStr("costEntryId"),
      clientId: readStr("clientId"),
      versionGroupId: readStr("versionGroupId"),
    });

    return NextResponse.json({ success: true, asset }, { status: 201 });
  } catch (error) {
    const status = error instanceof AssetServiceError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Failed to upload project file";
    return NextResponse.json({ error: message }, { status });
  }
}
