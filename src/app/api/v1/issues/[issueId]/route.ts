import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  findIssueInWorkspace,
  findProjectInWorkspace,
  recordActivityLog,
} from "@/lib/chronoApiService";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { normalizeStoredMediaUrl } from "@/lib/mediaUrl";

type RouteContext = { params: Promise<{ issueId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { issueId } = await context.params;
    const issue = await findIssueInWorkspace(auth.workspaceId, decodeURIComponent(issueId));
    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    const [{ data: subtasks }, { data: comments }] = await Promise.all([
      supabase
        .from("issues")
        .select("id, identifier, title, status, priority, external_ref")
        .eq("workspace_id", auth.workspaceId)
        .eq("parent_issue_id", issue.id),
      supabase
        .from("issue_comments")
        .select("*")
        .eq("workspace_id", auth.workspaceId)
        .eq("issue_id", issue.id)
        .order("created_at", { ascending: true }),
    ]);

    return NextResponse.json({
      success: true,
      issue: {
        ...issue,
        attachments: Array.isArray(issue.attachments)
          ? issue.attachments.map((att: any) => ({
              ...att,
              url: normalizeStoredMediaUrl(att?.url) || att?.url,
            }))
          : [],
      },
      subtasks: subtasks || [],
      comments: comments || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to get issue" }, { status: 500 });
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

    const { issueId } = await context.params;
    const existing = await findIssueInWorkspace(auth.workspaceId, decodeURIComponent(issueId));
    if (!existing) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const body = await req.json();
    const now = new Date().toISOString();
    const updates: Record<string, any> = { updated_at: now };

    if (body.title !== undefined) updates.title = String(body.title).trim();
    if (body.description !== undefined) updates.description = body.description;
    if (body.status !== undefined) {
      updates.status = body.status;
      updates.completed_at = body.status === "done" ? now : null;
    }
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.assigneeId !== undefined) updates.assignee_id = body.assigneeId;
    if (body.milestoneId !== undefined) updates.milestone_id = body.milestoneId;
    if (body.parentIssueId !== undefined) updates.parent_issue_id = body.parentIssueId;
    if (body.estimate !== undefined) updates.estimate = body.estimate;
    if (body.dueDate !== undefined) updates.due_date = body.dueDate;
    if (body.labels !== undefined) updates.labels = body.labels;
    if (body.tags !== undefined) updates.tags = body.tags;
    if (body.quadrant !== undefined) updates.eisenhower_quadrant = body.quadrant;
    if (body.externalRef !== undefined) updates.external_ref = body.externalRef;
    if (body.prUrl !== undefined) {
      updates.pr_url = typeof body.prUrl === "string" ? body.prUrl.trim() || null : null;
    }
    if (Array.isArray(body.blockedByIds)) {
      updates.blocked_by_ids = Array.from(
        new Set(
          body.blockedByIds
            .filter((bid: unknown): bid is string => typeof bid === "string" && bid.trim().length > 0 && bid !== existing.id)
        )
      );
    }
    if (Array.isArray(body.attachments)) {
      updates.attachments = body.attachments
        .filter((att: any) => att && typeof att.url === "string" && att.url.trim())
        .map((att: any, idx: number) => ({
          id: att.id || `att-${Date.now()}-${idx}`,
          name: String(att.name || "allegato"),
          url: normalizeStoredMediaUrl(att.url) || att.url,
          mimeType: att.mimeType || undefined,
          size: typeof att.size === "number" ? att.size : undefined,
          createdAt: att.createdAt || now,
        }));
    }

    if (body.projectId !== undefined) {
      if (body.projectId === null) {
        updates.project_id = null;
      } else {
        const proj = await findProjectInWorkspace(auth.workspaceId, String(body.projectId));
        if (!proj) {
          return NextResponse.json({ error: "Target project not found" }, { status: 404 });
        }
        updates.project_id = proj.id;
      }
    }

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from("issues")
      .update(updates)
      .eq("id", existing.id)
      .eq("workspace_id", auth.workspaceId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordActivityLog(auth, {
      action: body.status ? `issue.status_${body.status}` : "issue.updated",
      details: `${updated.identifier}: ${updated.title}`,
      projectId: updated.project_id,
      issueId: updated.id,
      entityType: "issue",
      entityId: updated.id,
    });

    void dispatchChronoNodeEvent({
      workspaceId: auth.workspaceId,
      accountId: auth.accountId,
      event: "issue.updated",
      projectId: updated.project_id,
      payload: { issue: updated, previousStatus: existing.status },
    });

    if (body.status === "done" && existing.status !== "done") {
      void dispatchChronoNodeEvent({
        workspaceId: auth.workspaceId,
        accountId: auth.accountId,
        event: "issue.completed",
        projectId: updated.project_id,
        payload: { issue: updated },
      });
    }

    return NextResponse.json({ success: true, issue: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update issue" }, { status: 500 });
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

    const { issueId } = await context.params;
    const existing = await findIssueInWorkspace(auth.workspaceId, decodeURIComponent(issueId));
    if (!existing) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("issues")
      .delete()
      .eq("id", existing.id)
      .eq("workspace_id", auth.workspaceId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete issue" }, { status: 500 });
  }
}
