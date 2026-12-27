import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { MediaRequestError, parseMediaUploadRequest } from "@/lib/mediaRequestParser";
import { CHRONO_MEDIA_BUCKET, buildPublicMediaUrl } from "@/lib/mediaUrl";
import { getSupabaseAdmin, uploadOptimizedMedia } from "@/lib/supabaseStorage";

export interface StoredMediaAssetItem {
  path: string;
  name: string;
  kind: "cover" | "icon" | "attachment" | "other";
  url: string;
  size: number | null;
  mimeType: string | null;
  updatedAt: string | null;
  workspaceScoped: boolean;
}

async function listBucketMediaRecursive(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  prefix: string,
  depth = 0
): Promise<StoredMediaAssetItem[]> {
  if (depth > 4) return [];
  const { data, error } = await supabase.storage
    .from(CHRONO_MEDIA_BUCKET)
    .list(prefix, { limit: 200, sortBy: { column: "name", order: "asc" } });

  if (error || !data) return [];

  const nested: StoredMediaAssetItem[] = [];
  for (const entry of data) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (!entry.id) {
      const sub = await listBucketMediaRecursive(supabase, fullPath, depth + 1);
      nested.push(...sub);
      continue;
    }

    const kind: StoredMediaAssetItem["kind"] = fullPath.includes("/cover/")
      ? "cover"
      : fullPath.includes("/icon/")
        ? "icon"
        : fullPath.includes("/attachment/")
          ? "attachment"
          : "other";

    nested.push({
      path: fullPath,
      name: entry.name,
      kind,
      url: buildPublicMediaUrl(fullPath),
      size: typeof entry.metadata?.size === "number" ? entry.metadata.size : null,
      mimeType: typeof entry.metadata?.mimetype === "string" ? entry.metadata.mimetype : null,
      updatedAt: entry.updated_at ? String(entry.updated_at) : null,
      workspaceScoped: false,
    });
  }
  return nested;
}

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const kindFilter = req.nextUrl.searchParams.get("kind");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const allObjects = await listBucketMediaRecursive(supabase, "");
    const assets = allObjects
      .map((item) => ({
        ...item,
        workspaceScoped: item.path.startsWith(`${auth.workspaceId}/`),
      }))
      .filter((item) => !kindFilter || item.kind === kindFilter)
      .sort((a, b) => {
        if (a.workspaceScoped !== b.workspaceScoped) return a.workspaceScoped ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      bucket: CHRONO_MEDIA_BUCKET,
      assets,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to list storage media" },
      { status: 500 }
    );
  }
}

async function resolveWorkspaceProject(workspaceId: string, projectRef: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("projects")
    .select("id, name, slug, identifier")
    .eq("workspace_id", workspaceId)
    .or(
      `id.eq.${projectRef},slug.eq.${projectRef},identifier.eq.${projectRef},external_ref.eq.${projectRef}`
    )
    .limit(1)
    .maybeSingle();

  return data;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "upload",
      allowCookieSession: true,
    });

    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = await parseMediaUploadRequest(req);
    let resolvedProject: { id: string; name: string; slug: string; identifier: string } | null = null;

    if (parsed.projectId) {
      resolvedProject = await resolveWorkspaceProject(auth.workspaceId, parsed.projectId);
      if (!resolvedProject) {
        return NextResponse.json(
          { error: `Project '${parsed.projectId}' not found` },
          { status: 404 }
        );
      }
    }

    const stored = await uploadOptimizedMedia({
      buffer: parsed.buffer,
      mimeType: parsed.mimeType,
      filename: resolvedProject ? `${resolvedProject.slug}-${parsed.kind}` : parsed.filename,
      workspaceId: auth.workspaceId,
      kind: parsed.kind,
      format: parsed.format,
    });

    const targetField =
      parsed.attachAs ||
      (parsed.kind === "cover" ? "cover" : parsed.kind === "icon" ? "icon" : null);
    let updatedProject: Record<string, any> | null = null;

    if (resolvedProject && targetField) {
      const supabase = getSupabaseAdmin();
      const updates: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (targetField === "cover") {
        updates.cover_url = stored.url;
        updates.cover_gradient = null;
      } else if (targetField === "icon") {
        updates.icon = stored.url;
      }

      const { data: projData, error: projErr } = await supabase
        .from("projects")
        .update(updates)
        .eq("id", resolvedProject.id)
        .eq("workspace_id", auth.workspaceId)
        .select("id, identifier, name, slug, cover_url, icon")
        .single();

      if (projErr) {
        return NextResponse.json({ error: projErr.message }, { status: 500 });
      }
      updatedProject = projData;

      void supabase.from("activity_logs").insert({
        workspace_id: auth.workspaceId,
        project_id: resolvedProject.id,
        user_id: auth.accountId,
        entity_type: "project",
        entity_id: resolvedProject.id,
        action: targetField === "cover" ? "project.cover_updated" : "project.icon_updated",
        details: `Updated ${targetField} (${stored.width}x${stored.height}, ${stored.size} bytes, -${stored.savingsPct}%)`,
        source: auth.authType === "api_key" ? "agent" : "user",
      });
    }

    return NextResponse.json({
      success: true,
      media: stored,
      project: updatedProject,
    });
  } catch (error: any) {
    const status = error instanceof MediaRequestError ? error.status : 500;
    console.error("[API v1 Media] error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process media" },
      { status }
    );
  }
}
