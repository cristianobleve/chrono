import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { normalizeStoredMediaUrl } from "@/lib/mediaUrl";
import type { AccountRole, UserAvailabilityStatus } from "@/types";

type RouteContext = { params: Promise<{ username: string }> };

const VALID_AVAILABILITY = new Set<UserAvailabilityStatus>([
  "online",
  "away",
  "busy",
  "offline",
]);
const VALID_ROLES = new Set<AccountRole>(["owner", "admin", "member", "guest"]);

function quotePg(val: string): string {
  return `"${val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

async function resolveProfileTarget(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  rawParam: string,
  authAccountId: string
) {
  const cleanHandle = rawParam.startsWith("@") ? rawParam.slice(1).trim() : rawParam.trim();
  if (!cleanHandle) return null;

  const lower = cleanHandle.toLowerCase();
  if (lower === "me") {
    const { data } = await supabase
      .from("accounts")
      .select("*")
      .eq("id", authAccountId)
      .maybeSingle();
    return data;
  }

  const qRaw = quotePg(rawParam);
  const qHandle = quotePg(cleanHandle);
  const { data: matched } = await supabase
    .from("accounts")
    .select("*")
    .or(
      `id.eq.${qRaw},internal_id.eq.${qRaw},username.ilike.${qHandle},identifier.ilike.${qHandle}`
    )
    .limit(1)
    .maybeSingle();

  if (matched) return matched;

  // Treat literal /u/user as a clean alias for the signed-in user when no explicit "user" handle exists
  if (lower === "user") {
    const { data: selfAcc } = await supabase
      .from("accounts")
      .select("*")
      .eq("id", authAccountId)
      .maybeSingle();
    return selfAcc;
  }

  return null;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const requestedWorkspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { username } = await context.params;
    const rawParam = decodeURIComponent(username || "").trim();
    const supabase = getSupabaseAdmin();
    const account = await resolveProfileTarget(supabase, rawParam, auth.accountId);

    if (!account) {
      return NextResponse.json(
        { found: false, error: `Profilo '${rawParam}' non trovato` },
        { status: 404 }
      );
    }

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

    const isSelf = account.id === auth.accountId;
    if (!isSelf && sharedWsIds.length === 0) {
      return NextResponse.json(
        { found: false, error: "Profilo non accessibile in questo workspace" },
        { status: 403 }
      );
    }

    const activeWorkspaceId =
      requestedWorkspaceId && viewerWsSet.has(requestedWorkspaceId)
        ? requestedWorkspaceId
        : auth.workspaceId;

    const viewerMembershipInActive = (viewerWs || []).find(
      (w) => w.workspace_id === activeWorkspaceId
    );
    const viewerRole = (viewerMembershipInActive?.role || auth.role || "member") as AccountRole;
    const viewerIsAdmin = viewerRole === "owner" || viewerRole === "admin";
    const targetMembershipInActive = (targetWs || []).find(
      (w) => w.workspace_id === activeWorkspaceId
    );
    const canViewFull = isSelf || (viewerIsAdmin && Boolean(targetMembershipInActive));
    const canEdit = canViewFull;

    // Refresh last_seen_at when viewing own profile without blocking profile reads before migration.
    const nowIso = new Date().toISOString();
    if (isSelf) {
      const { error: presenceError } = await supabase
        .from("accounts")
        .update({ last_seen_at: nowIso })
        .eq("id", auth.accountId);
      if (presenceError) {
        console.warn(
          "[Profiles] Unable to refresh last_seen_at:",
          presenceError.message
        );
      }
    }

    const scopeWsIds = isSelf
      ? sharedWsIds.length > 0
        ? sharedWsIds
        : [activeWorkspaceId]
      : [activeWorkspaceId];
    let recentActivities: Array<{
      id: string;
      action: string;
      entityTitle: string;
      description: string;
      timestamp: string;
      source: string;
    }> = [];

    const { data: sharedProjectRows } = await supabase
      .from("projects")
      .select("id, identifier, slug, name, status")
      .in("workspace_id", scopeWsIds)
      .eq("lead_id", account.id)
      .order("updated_at", { ascending: false })
      .limit(24);

    if (canViewFull) {
      const [{ data: logs }, { data: updates }] = await Promise.all([
        supabase
          .from("activity_logs")
          .select("id, action, details, project_id, issue_id, source, created_at")
          .in("workspace_id", scopeWsIds)
          .eq("user_id", account.id)
          .order("created_at", { ascending: false })
          .limit(25),
        supabase
          .from("project_updates")
          .select("id, body, status, project_id, source, created_at")
          .in("workspace_id", scopeWsIds)
          .eq("author_id", account.id)
          .order("created_at", { ascending: false })
          .limit(25),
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

    const rawAvail = String(account.availability_status || "online").toLowerCase();
    const availabilityStatus: UserAvailabilityStatus = VALID_AVAILABILITY.has(
      rawAvail as UserAvailabilityStatus
    )
      ? (rawAvail as UserAvailabilityStatus)
      : "online";

    return NextResponse.json({
      found: true,
      isSelf,
      sharesWorkspace: sharedWsIds.length > 0,
      viewerRole,
      viewerIsAdmin,
      canViewFull,
      canEdit,
      accessLevel: isSelf ? "self" : canViewFull ? "admin" : "basic",
      account: {
        id: account.id,
        identifier: account.identifier || null,
        internalId: canViewFull ? account.internal_id || null : null,
        name: account.name,
        username: account.username,
        email: canViewFull ? account.email || "" : "",
        avatarUrl: normalizeStoredMediaUrl(account.avatar_url),
        coverUrl: normalizeStoredMediaUrl(account.cover_url),
        coverGradient: account.cover_gradient || null,
        role: (targetMembershipInActive?.role || account.role || "member") as AccountRole,
        department: account.department || null,
        title: account.title || null,
        bio: account.bio || null,
        location: account.location || null,
        timezone: account.timezone || null,
        phone: canViewFull ? account.phone || null : null,
        github: account.github || null,
        twitter: account.twitter || null,
        website: account.website || null,
        availabilityStatus,
        statusText: account.status_text || null,
        lastSeenAt: isSelf ? nowIso : account.last_seen_at || null,
        createdAt: account.created_at,
      },
      sharedProjects: (sharedProjectRows || []).map((p) => ({
        id: p.id,
        identifier: p.identifier,
        slug: p.slug,
        name: p.name,
        status: p.status,
      })),
      recentActivities,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare il profilo" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const body = await req.json().catch(() => ({}));
    const requestedWorkspaceId =
      typeof body?.workspaceId === "string"
        ? body.workspaceId.trim()
        : req.nextUrl.searchParams.get("workspaceId")?.trim() || null;

    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { username } = await context.params;
    const rawParam = decodeURIComponent(username || "").trim();
    const supabase = getSupabaseAdmin();
    const account = await resolveProfileTarget(supabase, rawParam, auth.accountId);

    if (!account) {
      return NextResponse.json({ error: "Profilo non trovato" }, { status: 404 });
    }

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

    const activeWorkspaceId = requestedWorkspaceId || auth.workspaceId;
    const viewerMembership = (viewerWs || []).find(
      (w) => w.workspace_id === activeWorkspaceId
    );
    const targetMembership = (targetWs || []).find(
      (w) => w.workspace_id === activeWorkspaceId
    );

    const viewerRole = (viewerMembership?.role || auth.role || "member") as AccountRole;
    const viewerIsAdmin = viewerRole === "owner" || viewerRole === "admin";
    const isSelf = account.id === auth.accountId;

    if (!isSelf && (!viewerIsAdmin || !targetMembership)) {
      return NextResponse.json(
        { error: "Permessi insufficienti per modificare questo profilo" },
        { status: 403 }
      );
    }

    const updates: Record<string, any> = {};
    if (typeof body?.name === "string" && body.name.trim()) updates.name = body.name.trim();
    if (body?.title !== undefined) updates.title = body.title ? String(body.title).trim() : null;
    if (body?.department !== undefined) {
      updates.department = body.department ? String(body.department).trim() : null;
    }
    if (body?.bio !== undefined) updates.bio = body.bio ? String(body.bio).trim() : null;
    if (body?.location !== undefined) {
      updates.location = body.location ? String(body.location).trim() : null;
    }
    if (body?.timezone !== undefined) {
      updates.timezone = body.timezone ? String(body.timezone).trim() : null;
    }
    if (body?.phone !== undefined) updates.phone = body.phone ? String(body.phone).trim() : null;
    if (body?.github !== undefined) updates.github = body.github ? String(body.github).trim() : null;
    if (body?.twitter !== undefined) {
      updates.twitter = body.twitter ? String(body.twitter).trim() : null;
    }
    if (body?.website !== undefined) {
      updates.website = body.website ? String(body.website).trim() : null;
    }
    if (body?.avatarUrl !== undefined) {
      updates.avatar_url = body.avatarUrl ? normalizeStoredMediaUrl(String(body.avatarUrl)) : null;
    }
    if (body?.coverUrl !== undefined) {
      updates.cover_url = body.coverUrl ? normalizeStoredMediaUrl(String(body.coverUrl)) : null;
    }
    if (body?.coverGradient !== undefined) {
      updates.cover_gradient = body.coverGradient ? String(body.coverGradient) : null;
    }
    if (
      typeof body?.availabilityStatus === "string" &&
      VALID_AVAILABILITY.has(body.availabilityStatus as UserAvailabilityStatus)
    ) {
      updates.availability_status = body.availabilityStatus;
      updates.last_seen_at = new Date().toISOString();
    }
    if (body?.statusText !== undefined) {
      updates.status_text = body.statusText ? String(body.statusText).trim().slice(0, 120) : null;
      updates.last_seen_at = new Date().toISOString();
    }

    let presenceWarning = false;
    if (Object.keys(updates).length > 0) {
      let { error } = await supabase.from("accounts").update(updates).eq("id", account.id);
      if (
        error &&
        (String(error.code || "") === "42703" ||
          String(error.code || "") === "PGRST204" ||
          String(error.message || "").includes("column"))
      ) {
        const {
          availability_status: _a,
          status_text: _s,
          last_seen_at: _l,
          ...fallbackUpdates
        } = updates;
        presenceWarning = true;
        if (Object.keys(fallbackUpdates).length > 0) {
          const retry = await supabase
            .from("accounts")
            .update(fallbackUpdates)
            .eq("id", account.id);
          error = retry.error;
        } else {
          error = null;
        }
      }
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    if (
      viewerIsAdmin &&
      !isSelf &&
      targetMembership &&
      typeof body?.role === "string" &&
      VALID_ROLES.has(body.role as AccountRole)
    ) {
      const nextRole = body.role as AccountRole;
      if ((nextRole === "owner" || nextRole === "admin" || targetMembership.role === "owner") && viewerRole !== "owner") {
        return NextResponse.json(
          { error: "Solo il proprietario puo modificare ruoli Owner o Admin" },
          { status: 403 }
        );
      }
      const { error: roleErr } = await supabase
        .from("workspace_members")
        .update({ role: nextRole })
        .eq("workspace_id", activeWorkspaceId)
        .eq("account_id", account.id);
      if (roleErr) {
        return NextResponse.json({ error: roleErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      presenceMigrationPending: presenceWarning,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile aggiornare il profilo" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const requestedWorkspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { username } = await context.params;
    const rawParam = decodeURIComponent(username || "").trim();
    const supabase = getSupabaseAdmin();
    const account = await resolveProfileTarget(supabase, rawParam, auth.accountId);
    if (!account) {
      return NextResponse.json({ error: "Profilo non trovato" }, { status: 404 });
    }

    const activeWorkspaceId = requestedWorkspaceId || auth.workspaceId;
    const [{ data: viewerMem }, { data: targetMem }] = await Promise.all([
      supabase
        .from("workspace_members")
        .select("role")
        .eq("workspace_id", activeWorkspaceId)
        .eq("account_id", auth.accountId)
        .maybeSingle(),
      supabase
        .from("workspace_members")
        .select("role")
        .eq("workspace_id", activeWorkspaceId)
        .eq("account_id", account.id)
        .maybeSingle(),
    ]);

    const viewerRole = (viewerMem?.role || auth.role || "member") as AccountRole;
    if (viewerRole !== "owner" && viewerRole !== "admin") {
      return NextResponse.json({ error: "Permessi admin richiesti" }, { status: 403 });
    }
    if (account.id === auth.accountId) {
      return NextResponse.json(
        { error: "Non puoi rimuovere te stesso da questa vista" },
        { status: 400 }
      );
    }
    if (targetMem?.role === "owner") {
      return NextResponse.json(
        { error: "Impossibile rimuovere il proprietario del workspace" },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("workspace_members")
      .delete()
      .eq("workspace_id", activeWorkspaceId)
      .eq("account_id", account.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile rimuovere il membro" },
      { status: 500 }
    );
  }
}
