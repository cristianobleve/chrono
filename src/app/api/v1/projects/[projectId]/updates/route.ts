import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  createProjectUpdateRecord,
  findProjectInWorkspace,
  recordActivityLog,
} from "@/lib/chronoApiService";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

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
    const project = await findProjectInWorkspace(auth.workspaceId, decodeURIComponent(projectId));
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || 25)));
    const supabase = getSupabaseAdmin();

    const [{ data: updates }, { data: activities }] = await Promise.all([
      supabase
        .from("project_updates")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false })
        .limit(limit),
      supabase
        .from("activity_logs")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false })
        .limit(limit),
    ]);

    return NextResponse.json({
      success: true,
      projectId: project.id,
      updates: updates || [],
      activities: activities || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list updates" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId } = await context.params;
    const project = await findProjectInWorkspace(auth.workspaceId, decodeURIComponent(projectId));
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = await req.json();
    const updateBody = typeof body?.body === "string" ? body.body.trim() : "";
    const activityOnly = Boolean(body?.activityOnly);

    if (!updateBody && !activityOnly) {
      return NextResponse.json({ error: "Update body is required" }, { status: 400 });
    }

    let update: any = null;
    if (updateBody && !activityOnly) {
      update = await createProjectUpdateRecord(auth, project.id, {
        body: updateBody,
        status: body.status,
        source: body.source || (auth.authType === "api_key" ? "agent" : "user"),
        metadata: body.metadata,
      });
    }

    await recordActivityLog(auth, {
      action: body?.action || "project.update_posted",
      details: body?.details || updateBody.slice(0, 240) || "Session activity recorded",
      projectId: project.id,
      entityType: "project",
      entityId: project.id,
      source: body?.source || (auth.authType === "api_key" ? "agent" : "user"),
      metadata: body?.metadata || {},
    });

    if (update) {
      void dispatchChronoNodeEvent({
        workspaceId: auth.workspaceId,
        accountId: auth.accountId,
        event: "project.update_posted",
        projectId: project.id,
        payload: {
          project: { id: project.id, identifier: project.identifier, name: project.name },
          update,
        },
        idempotencyKey: `project.update:${update.id}`,
      });
    }

    return NextResponse.json({ success: true, update }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to post update" }, { status: 500 });
  }
}
