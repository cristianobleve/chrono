import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  normalizeRepoUrl,
  recordActivityLog,
  resolveWorkspaceProjectMatch,
  upsertProjectRecord,
} from "@/lib/chronoApiService";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { normalizeProjectMediaFields } from "@/lib/mediaUrl";

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const sp = req.nextUrl.searchParams;
    const externalRef = sp.get("externalRef")?.trim();
    const repoUrl = sp.get("repoUrl")?.trim();
    const slug = sp.get("slug")?.trim();

    if (externalRef || repoUrl || slug) {
      const matched = await resolveWorkspaceProjectMatch(auth.workspaceId, {
        externalRef,
        repoUrl,
        slug,
      });
      return NextResponse.json({
        workspaceId: auth.workspaceId,
        count: matched ? 1 : 0,
        projects: matched ? [matched] : [],
      });
    }

    const supabase = getSupabaseAdmin();
    const status = sp.get("status")?.trim();
    const priority = sp.get("priority")?.trim();
    const search = sp.get("search")?.trim();
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 50)));

    let query = supabase
      .from("projects")
      .select(
        "id, identifier, internal_id, workspace_id, name, slug, summary, status, priority, start_date, target_date, icon, icon_bg, icon_color, cover_url, cover_gradient, external_ref, repo_url, category, created_at, updated_at"
      )
      .eq("workspace_id", auth.workspaceId)
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (status) query = query.eq("status", status);
    if (priority) query = query.eq("priority", priority);
    if (search) query = query.ilike("name", `%${search}%`);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const normalizedProjects = (data || []).map((p) => normalizeProjectMediaFields(p));

    return NextResponse.json({
      workspaceId: auth.workspaceId,
      count: normalizedProjects.length,
      projects: normalizedProjects,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list projects" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    if (!body?.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json({ error: "Project name is required" }, { status: 400 });
    }

    const result = await upsertProjectRecord(auth, {
      id: body.id,
      name: body.name.trim(),
      slug: body.slug,
      externalRef: body.externalRef,
      repoUrl: normalizeRepoUrl(body.repoUrl),
      summary: body.summary,
      description: body.description,
      status: body.status,
      priority: body.priority,
      startDate: body.startDate,
      targetDate: body.targetDate,
      leadId: body.leadId,
      folderId: body.folderId,
      category: body.category,
      icon: body.icon,
      iconBg: body.iconBg,
      iconColor: body.iconColor,
      coverUrl: body.coverUrl,
      coverGradient: body.coverGradient,
      links: Array.isArray(body.links) ? body.links : undefined,
    });

    await recordActivityLog(auth, {
      action: result.created ? "project.created" : "project.updated",
      details: `${result.created ? "Created" : "Updated"} project ${result.project.name}`,
      projectId: result.project.id,
      entityType: "project",
      entityId: result.project.id,
    });

    return NextResponse.json(
      {
        success: true,
        created: result.created,
        project: result.project,
      },
      { status: result.created ? 201 : 200 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to upsert project" }, { status: 500 });
  }
}
