import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  findProjectInWorkspace,
  getProjectSnapshot,
  normalizeRepoUrl,
  recordActivityLog,
  upsertProjectLinks,
} from "@/lib/chronoApiService";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import {
  normalizeProjectMediaFields,
  normalizeStoredMediaUrl,
  rewriteLegacyMediaUrlsInText,
} from "@/lib/mediaUrl";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId } = await context.params;
    const compact = req.nextUrl.searchParams.get("compact") === "1";
    const snapshot = await getProjectSnapshot(auth.workspaceId, decodeURIComponent(projectId), {
      compact,
    });

    if (!snapshot) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, ...snapshot });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to fetch project" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId } = await context.params;
    const existing = await findProjectInWorkspace(auth.workspaceId, decodeURIComponent(projectId));
    if (!existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = await req.json();
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.summary !== undefined) updates.summary = body.summary;
    if (body.description !== undefined) {
      updates.description = rewriteLegacyMediaUrlsInText(body.description);
    }
    if (body.status !== undefined) updates.status = body.status;
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.startDate !== undefined) updates.start_date = body.startDate;
    if (body.targetDate !== undefined) updates.target_date = body.targetDate;
    if (body.leadId !== undefined) updates.lead_id = body.leadId;
    if (body.folderId !== undefined) updates.folder_id = body.folderId;
    if (body.category !== undefined) updates.category = body.category;
    if (body.icon !== undefined) {
      updates.icon = body.icon === null ? null : normalizeStoredMediaUrl(body.icon) ?? body.icon;
    }
    if (body.iconBg !== undefined) {
      updates.icon_bg = body.iconBg === null ? null : normalizeStoredMediaUrl(body.iconBg) ?? body.iconBg;
    }
    if (body.iconColor !== undefined) updates.icon_color = body.iconColor;
    if (body.externalRef !== undefined) updates.external_ref = body.externalRef;
    if (body.repoUrl !== undefined) updates.repo_url = normalizeRepoUrl(body.repoUrl);
    if (body.clientId !== undefined) updates.client_id = body.clientId || null;
    if (body.coverUrl !== undefined) {
      const normalizedCover = normalizeStoredMediaUrl(body.coverUrl);
      updates.cover_url = normalizedCover;
      if (normalizedCover) updates.cover_gradient = null;
    }
    if (body.coverGradient !== undefined) {
      updates.cover_gradient = body.coverGradient;
      if (body.coverGradient && !body.coverUrl) updates.cover_url = null;
    }

    const supabase = getSupabaseAdmin();
    let { data: updated, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", existing.id)
      .eq("workspace_id", auth.workspaceId)
      .select()
      .single();

    if (error && (error.code === "42703" || error.code === "PGRST204" || error.message?.includes("client_id"))) {
      const { client_id: _omitted, ...safeUpdates } = updates;
      ({ data: updated, error } = await supabase
        .from("projects")
        .update(safeUpdates)
        .eq("id", existing.id)
        .eq("workspace_id", auth.workspaceId)
        .select()
        .single());
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (Array.isArray(body.links)) {
      await upsertProjectLinks(existing.id, body.links, body.replaceLinks ? "replace" : "merge");
    }

    await recordActivityLog(auth, {
      action: "project.updated",
      details: `Updated fields on ${updated.name}`,
      projectId: updated.id,
      entityType: "project",
      entityId: updated.id,
    });

    return NextResponse.json({ success: true, project: normalizeProjectMediaFields(updated) });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update project" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId } = await context.params;
    const existing = await findProjectInWorkspace(auth.workspaceId, decodeURIComponent(projectId));
    if (!existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("projects")
      .delete()
      .eq("id", existing.id)
      .eq("workspace_id", auth.workspaceId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete project" }, { status: 500 });
  }
}
