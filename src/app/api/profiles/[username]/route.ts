import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { normalizeStoredMediaUrl } from "@/lib/mediaUrl";

type RouteContext = { params: Promise<{ username: string }> };

function quotePg(val: string): string {
  return `"${val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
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

    const { username } = await context.params;
    const rawParam = decodeURIComponent(username || "").trim();
    const cleanHandle = rawParam.startsWith("@") ? rawParam.slice(1).trim() : rawParam;

    if (!cleanHandle) {
      return NextResponse.json({ found: false, error: "Profile not found" }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    let account: any = null;

    if (cleanHandle.toLowerCase() === "me") {
      const { data } = await supabase
        .from("accounts")
        .select("*")
        .eq("id", auth.accountId)
        .maybeSingle();
      account = data;
    } else {
      const qRaw = quotePg(rawParam);
      const qHandle = quotePg(cleanHandle);
      const { data } = await supabase
        .from("accounts")
        .select("*")
        .or(
          `id.eq.${qRaw},internal_id.eq.${qRaw},username.ilike.${qHandle},identifier.ilike.${qHandle}`
        )
        .limit(1)
        .maybeSingle();
      account = data;
    }

    if (!account) {
      return NextResponse.json(
        { found: false, error: `Profile '${cleanHandle}' not found` },
        { status: 404 }
      );
    }

    // Check workspaces in common with the viewer so we only expose shared workspace context
    const [{ data: viewerWs }, { data: targetWs }] = await Promise.all([
      supabase
        .from("workspace_members")
        .select("workspace_id, role")
        .eq("account_id", auth.accountId),
      supabase
        .from("workspace_members")
        .select("workspace_id, role")
        .eq("account_id", account.id),
    ]);

    const viewerWsSet = new Set((viewerWs || []).map((w) => w.workspace_id));
    const sharedWsIds = (targetWs || [])
      .map((w) => w.workspace_id)
      .filter((id) => viewerWsSet.has(id));

    const requestedWorkspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || "";
    const activeWorkspaceId =
      requestedWorkspaceId && viewerWsSet.has(requestedWorkspaceId)
        ? requestedWorkspaceId
        : auth.workspaceId;

    const targetMembershipInActive =
      (targetWs || []).find((w) => w.workspace_id === activeWorkspaceId) ||
      (targetWs || []).find((w) => viewerWsSet.has(w.workspace_id));

    const isSelf = account.id === auth.accountId;

    let recentActivities: any[] = [];
    if (sharedWsIds.length > 0 || isSelf) {
      const scopeWsIds = sharedWsIds.length > 0 ? sharedWsIds : [auth.workspaceId];
      const [{ data: logs }, { data: updates }] = await Promise.all([
        supabase
          .from("activity_logs")
          .select("id, action, details, project_id, issue_id, source, created_at")
          .in("workspace_id", scopeWsIds)
          .eq("user_id", account.id)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("project_updates")
          .select("id, body, status, project_id, source, created_at")
          .in("workspace_id", scopeWsIds)
          .eq("author_id", account.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      recentActivities = [
        ...(updates || []).map((u) => ({
          id: u.id,
          action: `Aggiornamento (${u.status})`,
          entityTitle: u.project_id,
          description: u.body,
          timestamp: u.created_at,
          source: u.source || "user",
        })),
        ...(logs || []).map((l) => ({
          id: l.id,
          action: l.action,
          entityTitle: l.project_id || l.issue_id || "Workspace",
          description: l.details || "",
          timestamp: l.created_at,
          source: l.source || "user",
        })),
      ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }

    return NextResponse.json({
      found: true,
      isSelf,
      sharesWorkspace: sharedWsIds.length > 0,
      account: {
        id: account.id,
        identifier: account.identifier,
        internalId: account.internal_id,
        name: account.name,
        username: account.username,
        email: isSelf || sharedWsIds.length > 0 ? account.email : "",
        avatarUrl: normalizeStoredMediaUrl(account.avatar_url),
        coverUrl: normalizeStoredMediaUrl(account.cover_url),
        coverGradient: account.cover_gradient || null,
        role: targetMembershipInActive?.role || account.role || "member",
        department: account.department || null,
        title: account.title || null,
        bio: account.bio || null,
        location: account.location || null,
        timezone: account.timezone || null,
        phone: isSelf || sharedWsIds.length > 0 ? account.phone || null : null,
        github: account.github || null,
        twitter: account.twitter || null,
        website: account.website || null,
        createdAt: account.created_at,
      },
      recentActivities,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load profile" },
      { status: 500 }
    );
  }
}
