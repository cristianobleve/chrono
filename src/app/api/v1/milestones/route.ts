import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  findProjectInWorkspace,
  recordActivityLog,
  upsertMilestonesBatch,
} from "@/lib/chronoApiService";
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

    const projectRef = req.nextUrl.searchParams.get("projectId")?.trim();
    if (!projectRef) {
      return NextResponse.json({ error: "projectId query param is required" }, { status: 400 });
    }

    const project = await findProjectInWorkspace(auth.workspaceId, projectRef);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("project_milestones")
      .select("*")
      .eq("project_id", project.id)
      .order("sort_order", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, projectId: project.id, milestones: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list milestones" }, { status: 500 });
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
    const projectRef = typeof body?.projectId === "string" ? body.projectId.trim() : "";
    if (!projectRef) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const project = await findProjectInWorkspace(auth.workspaceId, projectRef);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const items = Array.isArray(body?.milestones)
      ? body.milestones
      : body?.name
      ? [body]
      : [];

    if (items.length === 0) {
      return NextResponse.json({ error: "Provide milestone name or milestones array" }, { status: 400 });
    }

    const saved = await upsertMilestonesBatch(project.id, items);

    await recordActivityLog(auth, {
      action: "milestone.upserted",
      details: `Upserted ${saved.length} milestone(s) on ${project.name}`,
      projectId: project.id,
      entityType: "milestone",
      entityId: saved[0]?.id || null,
    });

    return NextResponse.json(
      {
        success: true,
        milestone: saved.length === 1 ? saved[0] : undefined,
        milestones: saved,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to upsert milestone" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const milestoneId = typeof body?.milestoneId === "string" ? body.milestoneId.trim() : "";
    if (!milestoneId) {
      return NextResponse.json({ error: "milestoneId is required" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("project_milestones")
      .select("id, project_id, name")
      .eq("id", milestoneId)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
    }

    const { data: proj } = await supabase
      .from("projects")
      .select("id")
      .eq("id", existing.project_id)
      .eq("workspace_id", auth.workspaceId)
      .maybeSingle();

    if (!proj) {
      return NextResponse.json({ error: "Milestone access denied" }, { status: 403 });
    }

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.completed !== undefined) updates.completed = Boolean(body.completed);
    if (body.targetDate !== undefined) updates.target_date = body.targetDate;
    if (body.sortOrder !== undefined) updates.sort_order = body.sortOrder;

    const { data: updated, error } = await supabase
      .from("project_milestones")
      .update(updates)
      .eq("id", milestoneId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordActivityLog(auth, {
      action: updated.completed ? "milestone.completed" : "milestone.updated",
      details: `Milestone: ${updated.name}`,
      projectId: proj.id,
      entityType: "milestone",
      entityId: updated.id,
    });

    return NextResponse.json({ success: true, milestone: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update milestone" }, { status: 500 });
  }
}
