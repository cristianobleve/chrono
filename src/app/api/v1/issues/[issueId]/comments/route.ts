import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { findIssueInWorkspace, recordActivityLog } from "@/lib/chronoApiService";
import { normalizeStoredMediaUrl } from "@/lib/mediaUrl";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

type RouteContext = { params: Promise<{ issueId: string }> };

function normalizeCommentRow(row: any) {
  const rawAttachments = Array.isArray(row?.attachments) ? row.attachments : [];
  return {
    id: row.id,
    issueId: row.issue_id,
    workspaceId: row.workspace_id,
    authorId: row.author_id || "",
    authorName: row.author_name || "Collaboratore",
    body: row.body || "",
    attachments: rawAttachments.map((att: any) => ({
      ...att,
      url: normalizeStoredMediaUrl(att?.url) || att?.url || "",
    })),
    source: row.source || "user",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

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
    const { data, error } = await supabase
      .from("issue_comments")
      .select("*")
      .eq("workspace_id", auth.workspaceId)
      .eq("issue_id", issue.id)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      issueId: issue.id,
      comments: (data || []).map(normalizeCommentRow),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list comments" }, { status: 500 });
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

    const { issueId } = await context.params;
    const issue = await findIssueInWorkspace(auth.workspaceId, decodeURIComponent(issueId));
    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const bodyJson = await req.json();
    const commentBody = typeof bodyJson?.body === "string" ? bodyJson.body.trim() : "";
    const rawAttachments = Array.isArray(bodyJson?.attachments) ? bodyJson.attachments : [];

    if (!commentBody && rawAttachments.length === 0) {
      return NextResponse.json({ error: "Comment body or attachment is required" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: account } = await supabase
      .from("accounts")
      .select("name")
      .eq("id", auth.accountId)
      .maybeSingle();

    const cleanAttachments = rawAttachments
      .filter((att: any) => att && typeof att.url === "string" && att.url.trim())
      .map((att: any, idx: number) => ({
        id: att.id || `att-${Date.now()}-${idx}`,
        name: String(att.name || "allegato"),
        url: normalizeStoredMediaUrl(att.url) || att.url,
        mimeType: att.mimeType || undefined,
        size: typeof att.size === "number" ? att.size : undefined,
        createdAt: att.createdAt || new Date().toISOString(),
      }));

    const now = new Date().toISOString();
    const newRow = {
      id: typeof bodyJson?.id === "string" && bodyJson.id.trim() ? bodyJson.id.trim() : `cmt-${Date.now()}-${randomBytes(2).toString("hex")}`,
      workspace_id: auth.workspaceId,
      issue_id: issue.id,
      author_id: auth.accountId,
      author_name: account?.name || (typeof bodyJson?.authorName === "string" ? bodyJson.authorName : "Collaboratore"),
      body: commentBody,
      attachments: cleanAttachments,
      source: bodyJson?.source || (auth.authType === "api_key" ? "agent" : "user"),
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from("issue_comments")
      .insert(newRow)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordActivityLog(auth, {
      action: "issue.comment_added",
      details: `${issue.identifier}: ${commentBody.slice(0, 140) || "Allegato aggiunto"}`,
      projectId: issue.project_id,
      issueId: issue.id,
      entityType: "issue",
      entityId: issue.id,
    });

    return NextResponse.json({ success: true, comment: normalizeCommentRow(data) }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to add comment" }, { status: 500 });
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
    const issue = await findIssueInWorkspace(auth.workspaceId, decodeURIComponent(issueId));
    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const commentId =
      req.nextUrl.searchParams.get("commentId")?.trim() ||
      (await req.json().catch(() => ({})))?.commentId;

    if (!commentId) {
      return NextResponse.json({ error: "commentId required" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("issue_comments")
      .delete()
      .eq("id", commentId)
      .eq("issue_id", issue.id)
      .eq("workspace_id", auth.workspaceId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete comment" }, { status: 500 });
  }
}
