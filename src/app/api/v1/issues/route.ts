import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  findProjectInWorkspace,
  recordActivityLog,
  type SyncIssueInput,
  upsertIssuesBatch,
} from "@/lib/chronoApiService";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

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
    const projectRef = sp.get("projectId")?.trim();
    const status = sp.get("status")?.trim();
    const priority = sp.get("priority")?.trim();
    const search = sp.get("search")?.trim();
    const externalRef = sp.get("externalRef")?.trim();
    const limit = Math.min(200, Math.max(1, Number(sp.get("limit") || 50)));

    let resolvedProjectId: string | null = null;
    if (projectRef) {
      const project = await findProjectInWorkspace(auth.workspaceId, projectRef);
      if (!project) {
        return NextResponse.json({ error: "Project not found" }, { status: 404 });
      }
      resolvedProjectId = project.id;
    }

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("issues")
      .select("*")
      .eq("workspace_id", auth.workspaceId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (resolvedProjectId) query = query.eq("project_id", resolvedProjectId);
    if (status) query = query.eq("status", status);
    if (priority) query = query.eq("priority", priority);
    if (externalRef) query = query.eq("external_ref", externalRef);
    if (search) query = query.ilike("title", `%${search}%`);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      workspaceId: auth.workspaceId,
      count: data?.length || 0,
      issues: data || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list issues" }, { status: 500 });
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
    let resolvedProjectId: string | null = null;

    if (typeof body?.projectId === "string" && body.projectId.trim()) {
      const proj = await findProjectInWorkspace(auth.workspaceId, body.projectId.trim());
      if (!proj) {
        return NextResponse.json(
          { error: `Project '${body.projectId}' not found` },
          { status: 404 }
        );
      }
      resolvedProjectId = proj.id;
    }

    const items: SyncIssueInput[] = Array.isArray(body?.issues)
      ? body.issues
      : body?.title
      ? [body]
      : [];

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Provide issue title or issues array" },
        { status: 400 }
      );
    }

    const saved = await upsertIssuesBatch(auth, resolvedProjectId, items);

    await recordActivityLog(auth, {
      action: saved.length > 1 ? "issues.batch_upserted" : "issue.upserted",
      details:
        saved.length > 1
          ? `Upserted ${saved.length} issues`
          : `Upserted ${saved[0]?.identifier}: ${saved[0]?.title}`,
      projectId: resolvedProjectId,
      issueId: saved.length === 1 ? saved[0]?.id : null,
      entityType: "issue",
      entityId: saved.length === 1 ? saved[0]?.id : null,
    });

    for (const item of saved) {
      void dispatchChronoNodeEvent({
        workspaceId: auth.workspaceId,
        accountId: auth.accountId,
        event: "issue.created",
        projectId: item.project_id || resolvedProjectId,
        payload: { issue: item },
      });
    }

    return NextResponse.json(
      {
        success: true,
        count: saved.length,
        issue: saved.length === 1 ? saved[0] : undefined,
        issues: saved,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to upsert issues" }, { status: 500 });
  }
}
