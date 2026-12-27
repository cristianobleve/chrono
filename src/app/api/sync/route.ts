import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  normalizeAccountMediaFields,
  normalizeProjectMediaFields,
  normalizeStoredMediaUrl,
} from "@/lib/mediaUrl";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";

const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const supabaseKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL and SUPABASE_SECRET_KEY environment variables");
}

const supabaseServer = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, payload } = body;

    if (!action) {
      return NextResponse.json({ error: "Missing action" }, { status: 400 });
    }

    const auth = await authenticateRequest(req);
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    let workspaceId = await resolveWorkspaceId(action, payload);
    if (!workspaceId) {
      const { data: defaultMembership } = await supabaseServer
        .from("workspace_members")
        .select("workspace_id")
        .eq("account_id", auth.accountId)
        .order("joined_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      workspaceId = defaultMembership?.workspace_id || null;
      if (workspaceId && payload && typeof payload === "object") {
        if (!payload.workspace_id) payload.workspace_id = workspaceId;
        if (payload.project && !payload.project.workspace_id) payload.project.workspace_id = workspaceId;
      }
    }
    if (action === "pull_all" && workspaceId && payload) {
      payload.workspace_id = workspaceId;
    }

    const workspaceAdminActions = new Set(["upsert_account", "upsert_workspace"]);
    if (!workspaceId && !workspaceAdminActions.has(action) && action !== "pull_all") {
      return NextResponse.json({ error: "Workspace scope is required" }, { status: 400 });
    }

    if (action === "upsert_workspace") {
      const { data: existingWorkspace } = await supabaseServer
        .from("workspaces")
        .select("id")
        .eq("id", payload.id)
        .maybeSingle();

      if (existingWorkspace) {
        const isMember = await hasWorkspaceAccess(payload.id, auth.accountId);
        if (!isMember) {
          return NextResponse.json({ error: "Workspace access denied" }, { status: 403 });
        }
      }
    } else if (workspaceId && action !== "pull_all") {
      const isMember = await hasWorkspaceAccess(workspaceId, auth.accountId);
      if (!isMember) {
        return NextResponse.json({ error: "Workspace access denied" }, { status: 403 });
      }
    } else if (action === "upsert_account") {
      const isSelf = payload.id === auth.accountId;
      if (!isSelf && !canManageAccounts(auth.role)) {
        return NextResponse.json({ error: "Workspace administration required" }, { status: 403 });
      }
    }

    if (["delete_workspace", "delete_account"].includes(action) && auth.role !== "owner") {
      return NextResponse.json({ error: "Owner permission required" }, { status: 403 });
    }

    switch (action) {
      // 1. PROJECTS
      case "upsert_project": {
          const projectWsId = payload.workspace_id || workspaceId;
          const projectTeamId =
            payload.team_id && payload.team_id !== "team-1"
              ? payload.team_id
              : `team-${projectWsId}`;
          const projectRow = normalizeProjectMediaFields({
            ...payload,
            identifier: payload.identifier || `PRJ-${Math.floor(Math.random() * 9000 + 1000)}`,
            internal_id: payload.internal_id || `prj_${payload.id || Date.now()}`,
            workspace_id: projectWsId,
            team_id: projectTeamId,
            updated_at: new Date().toISOString(),
          });
        let { error } = await supabaseServer.from("projects").upsert(projectRow);
        if (error && (error.code === "42703" || error.code === "PGRST204" || error.message?.includes("client_id"))) {
          const { client_id: _omitted, ...fallbackRow } = projectRow;
          ({ error } = await supabaseServer.from("projects").upsert(fallbackRow));
        }
        if (error) {
          console.error("[API Sync] upsert_project error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_project": {
        const { error } = await supabaseServer
          .from("projects")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_project error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 2. MILESTONES
      case "upsert_milestone": {
        const milestoneRow = {
          id: payload.id,
          project_id: payload.project_id,
          name: payload.name,
          target_date: payload.target_date || null,
          completed: Boolean(payload.completed),
          sort_order: payload.sort_order || 0,
          updated_at: new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("project_milestones").upsert(milestoneRow);
        if (error) {
          console.error("[API Sync] upsert_milestone error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_milestone": {
        const { error } = await supabaseServer
          .from("project_milestones")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_milestone error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 3. ISSUES
      case "upsert_issue": {
          const issueWsId = payload.workspace_id || workspaceId;
          const issueTeamId =
            payload.team_id && payload.team_id !== "team-1"
              ? payload.team_id
              : `team-${issueWsId}`;
          const normalizedIssueAttachments = Array.isArray(payload.attachments)
            ? payload.attachments.map((att: any) => ({
                ...att,
                url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
              }))
            : undefined;
          const issueRow = {
            ...payload,
            ...(normalizedIssueAttachments !== undefined ? { attachments: normalizedIssueAttachments } : {}),
            identifier: payload.identifier || `ISS-${Math.floor(Math.random() * 9000 + 1000)}`,
            internal_id: payload.internal_id || `iss_${payload.id || Date.now()}`,
            workspace_id: issueWsId,
            team_id: issueTeamId,
            updated_at: new Date().toISOString(),
          };
          const { data: existingIssue } = await supabaseServer
            .from("issues")
            .select("id, status")
            .eq("id", issueRow.id)
            .maybeSingle();

        const { error } = await supabaseServer.from("issues").upsert(issueRow);
        if (error) {
          console.error("[API Sync] upsert_issue error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }

        const eventName = existingIssue ? "issue.updated" : "issue.created";
        void dispatchChronoNodeEvent({
          workspaceId: issueWsId,
          accountId: auth.accountId,
          event: eventName,
          projectId: issueRow.project_id || null,
          payload: { issue: issueRow, previousStatus: existingIssue?.status || null },
        });
        if (issueRow.status === "done" && existingIssue?.status !== "done") {
          void dispatchChronoNodeEvent({
            workspaceId: issueWsId,
            accountId: auth.accountId,
            event: "issue.completed",
            projectId: issueRow.project_id || null,
            payload: { issue: issueRow },
          });
        }

        return NextResponse.json({ success: true });
      }

      case "delete_issue": {
        const { error } = await supabaseServer
          .from("issues")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_issue error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 4. HABITS
      case "upsert_habit": {
        const habitRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          account_id: payload.account_id || auth.accountId,
          title: payload.title,
          category: payload.category || "General",
          icon: payload.icon || "flame",
          color: payload.color || "#5e6ad2",
          frequency: payload.frequency || "daily",
          target_days: payload.target_days || [1, 2, 3, 4, 5, 6, 7],
          completed_dates: payload.completed_dates || [],
          streak: payload.streak || 0,
          updated_at: new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("habits").upsert(habitRow);
        if (error) {
          console.error("[API Sync] upsert_habit error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_habit": {
        const { error } = await supabaseServer
          .from("habits")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_habit error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 5. TAGS
      case "upsert_tag": {
        const tagRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          name: payload.name,
          color: payload.color || "#5e6ad2",
          description: payload.description || null,
        };
        const { error } = await supabaseServer.from("tags").upsert(tagRow);
        if (error) {
          console.error("[API Sync] upsert_tag error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_tag": {
        const { error } = await supabaseServer
          .from("tags")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_tag error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 6. PROJECT FOLDERS
      case "upsert_folder": {
        const folderRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          name: payload.name,
          icon: payload.icon || "folder",
          color: payload.color || "#5e6ad2",
          updated_at: new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("project_folders").upsert(folderRow);
        if (error) {
          console.error("[API Sync] upsert_folder error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_folder": {
        const { error } = await supabaseServer
          .from("project_folders")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_folder error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 6b. ISSUE LISTS
      case "upsert_issue_list": {
        const listRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          name: payload.name,
          color: payload.color || "#5e6ad2",
          icon: payload.icon || null,
          filters: payload.filters || {},
          sort_by: payload.sort_by || "createdAt",
          sort_dir: payload.sort_dir || "desc",
          updated_at: new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("issue_lists").upsert(listRow);
        if (error) {
          console.error("[API Sync] upsert_issue_list error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_issue_list": {
        const { error } = await supabaseServer
          .from("issue_lists")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_issue_list error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 6c. POMODORO SESSIONS
      case "upsert_pomodoro": {
        const pomoRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          account_id: payload.account_id || auth.accountId,
          issue_id: payload.issue_id || null,
          duration: payload.duration || 1500,
          type: payload.type || "focus",
          completed_at: payload.completed_at || new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("pomodoro_sessions").upsert(pomoRow);
        if (error) {
          console.error("[API Sync] upsert_pomodoro error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 7. WORKSPACES
      case "upsert_workspace": {
        const wsRow = {
          id: payload.id,
          identifier: payload.identifier || "WS-1",
          internal_id: payload.internal_id || `wrk_${payload.id}`,
          name: payload.name || "Nuovo Workspace",
          slug: payload.slug || `workspace-${Date.now()}`,
          icon: payload.icon || "chrono",
          icon_bg: payload.icon_bg || payload.iconBg || "#121419",
          icon_color: payload.icon_color || payload.iconColor || "#5e6ad2",
          plan: payload.plan || "Pro",
          updated_at: new Date().toISOString(),
        };

        const { error: wsError } = await supabaseServer.from("workspaces").upsert(wsRow);
        if (wsError) {
          console.error("[API Sync] upsert_workspace error:", wsError);
          return NextResponse.json({ error: wsError.message }, { status: 500 });
        }

        // Always register the creating user as owner in workspace_members
        const { error: memberError } = await supabaseServer.from("workspace_members").upsert(
          {
            workspace_id: payload.id,
            account_id: auth.accountId,
            role: "owner",
            joined_at: new Date().toISOString(),
          },
          { onConflict: "workspace_id,account_id" }
        );
        if (memberError) {
          console.warn("[API Sync] upsert_workspace member notice:", memberError.message);
        }

        // Ensure default team exists for this workspace
        const { data: existingTeam } = await supabaseServer
          .from("teams")
          .select("id")
          .eq("workspace_id", payload.id)
          .limit(1)
          .maybeSingle();

        if (!existingTeam) {
          const teamKey = (payload.name || "TEM")
            .replace(/[^a-zA-Z0-9]/g, "")
            .slice(0, 3)
            .toUpperCase() || "TEM";

          await supabaseServer.from("teams").insert({
            id: `team-${payload.id}`,
            identifier: `TEM-${Date.now().toString().slice(-4)}`,
            internal_id: `team_${payload.id}`,
            name: payload.name || "Default Team",
            key: teamKey,
            icon: payload.icon || "zap",
            color: payload.icon_color || payload.iconColor || "#5e6ad2",
            workspace_id: payload.id,
          });
        }

        return NextResponse.json({ success: true, workspace: wsRow });
      }

      case "delete_workspace": {
        const { error } = await supabaseServer
          .from("workspaces")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_workspace error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 8. ACCOUNTS
      case "upsert_account": {
        const accountRow: Record<string, any> = {
          id: payload.id,
          name: payload.name,
          username: payload.username,
          email: payload.email,
          avatar_url: payload.avatar_url !== undefined ? payload.avatar_url : (payload.avatarUrl !== undefined ? payload.avatarUrl : null),
          role: payload.role || "member",
        };
        if (payload.cover_url !== undefined || payload.coverUrl !== undefined) {
          accountRow.cover_url = payload.cover_url !== undefined ? payload.cover_url : payload.coverUrl;
        }
        if (payload.cover_gradient !== undefined || payload.coverGradient !== undefined) {
          accountRow.cover_gradient = payload.cover_gradient !== undefined ? payload.cover_gradient : payload.coverGradient;
        }
        if (payload.bio !== undefined) accountRow.bio = payload.bio;
        if (payload.department !== undefined) accountRow.department = payload.department;
        if (payload.title !== undefined) accountRow.title = payload.title;
        if (payload.location !== undefined) accountRow.location = payload.location;
        if (payload.phone !== undefined) accountRow.phone = payload.phone;
        if (payload.github !== undefined) accountRow.github = payload.github;
        if (payload.twitter !== undefined) accountRow.twitter = payload.twitter;
        if (payload.website !== undefined) accountRow.website = payload.website;
        if (payload.timezone !== undefined) accountRow.timezone = payload.timezone;
        if (
          payload.availability_status !== undefined ||
          payload.availabilityStatus !== undefined
        ) {
          accountRow.availability_status =
            payload.availability_status !== undefined
              ? payload.availability_status
              : payload.availabilityStatus;
        }
        if (payload.status_text !== undefined || payload.statusText !== undefined) {
          accountRow.status_text =
            payload.status_text !== undefined ? payload.status_text : payload.statusText;
        }
        if (payload.last_seen_at !== undefined || payload.lastSeenAt !== undefined) {
          accountRow.last_seen_at =
            payload.last_seen_at !== undefined
              ? payload.last_seen_at
              : payload.lastSeenAt;
        }

        const normalizedAccountRow = normalizeAccountMediaFields(accountRow);
        const { error } = await supabaseServer.from("accounts").upsert(normalizedAccountRow);
        if (error) {
          // If columns do not exist yet on remote Supabase instance, fall back to core schema
          if (error.message?.includes("column") || (error as any).code === "42703") {
            const fallbackRow = {
              id: payload.id,
              name: payload.name,
              username: payload.username,
              email: payload.email,
              avatar_url: normalizedAccountRow.avatar_url,
              role: payload.role || "member",
            };
            const fallbackRes = await supabaseServer.from("accounts").upsert(fallbackRow);
            if (fallbackRes.error) {
              console.error("[API Sync] upsert_account fallback error:", fallbackRes.error);
              return NextResponse.json({ error: fallbackRes.error.message }, { status: 500 });
            }
            return NextResponse.json({ success: true, notice: "Saved core profile" });
          }
          console.error("[API Sync] upsert_account error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 9. ACTIVITY LOG & PROJECT UPDATES
      case "log_activity": {
        const { error } = await supabaseServer
          .from("activity_logs")
          .insert({
            workspace_id: payload.workspace_id || workspaceId || null,
            action: payload.action,
            details: payload.details || payload.description || null,
            project_id: payload.project_id || null,
            issue_id: payload.issue_id || null,
            user_id: payload.user_id || auth.accountId || null,
            entity_type: payload.entity_type || null,
            entity_id: payload.entity_id || null,
            source: payload.source || "user",
          });
        if (error) {
          console.warn("[API Sync] log_activity notice:", error.message);
        }
        return NextResponse.json({ success: true });
      }

      case "upsert_project_update": {
        const updateRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          project_id: payload.project_id,
          author_id: payload.author_id || auth.accountId,
          status: payload.status || "on_track",
          body: payload.body,
          source: payload.source || "user",
          metadata: payload.metadata || {},
          created_at: payload.created_at || new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("project_updates").upsert(updateRow);
        if (error) {
          console.error("[API Sync] upsert_project_update error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        void dispatchChronoNodeEvent({
          workspaceId: updateRow.workspace_id,
          accountId: auth.accountId,
          event: "project.update_posted",
          projectId: updateRow.project_id || null,
          payload: {
            project: { id: updateRow.project_id },
            update: updateRow,
          },
          idempotencyKey: `project.update:${updateRow.id}`,
        });
        return NextResponse.json({ success: true });
      }

      case "upsert_issue_comment": {
        const rawAttachments = Array.isArray(payload.attachments) ? payload.attachments : [];
        const commentRow = {
          id: payload.id,
          workspace_id: payload.workspace_id || workspaceId,
          issue_id: payload.issue_id,
          author_id: payload.author_id || auth.accountId,
          author_name: payload.author_name || "Collaboratore",
          body: payload.body || "",
          attachments: rawAttachments.map((att: any) => ({
            ...att,
            url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
          })),
          source: payload.source || "user",
          created_at: payload.created_at || new Date().toISOString(),
          updated_at: payload.updated_at || new Date().toISOString(),
        };
        const { error } = await supabaseServer.from("issue_comments").upsert(commentRow);
        if (error) {
          console.error("[API Sync] upsert_issue_comment error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      case "delete_issue_comment": {
        const { error } = await supabaseServer
          .from("issue_comments")
          .delete()
          .eq("id", payload.id);
        if (error) {
          console.error("[API Sync] delete_issue_comment error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 9. BULK SYNC (Push All)
      case "bulk_sync": {
        const { workspaces, projects, projectClients, milestones, issues, habits, tags, folders, issueLists, pomodoroSessions } = payload;
        const results: Record<string, any> = {};

        // Order matters for FK constraints:
        // workspaces -> folders -> projects -> milestones -> issues -> rest

        if (workspaces && workspaces.length > 0) {
          const { error: wsErr } = await supabaseServer
            .from("workspaces")
            .upsert(workspaces);
          results.workspaces = wsErr ? wsErr.message : "ok";
        }

        if (folders && folders.length > 0) {
          const { error: fdErr } = await supabaseServer
            .from("project_folders")
            .upsert(folders);
          results.folders = fdErr ? fdErr.message : "ok";
        }

        if (projects && projects.length > 0) {
          const { error: prjErr } = await supabaseServer
            .from("projects")
            .upsert(projects);
          results.projects = prjErr ? prjErr.message : "ok";
        }

        if (projectClients && projectClients.length > 0) {
          const { error: projectClientsError } = await supabaseServer
            .from("project_clients")
            .upsert(projectClients, { onConflict: "project_id,client_id" });
          if (projectClientsError) {
            console.error("[API Sync] bulk_sync project clients error:", projectClientsError);
            return NextResponse.json({ error: projectClientsError.message }, { status: 500 });
          }
          results.projectClients = "ok";
        }

        if (milestones && milestones.length > 0) {
          const { error: msErr } = await supabaseServer
            .from("project_milestones")
            .upsert(milestones);
          results.milestones = msErr ? msErr.message : "ok";
        }

        if (issues && issues.length > 0) {
          // Build the set of project IDs that exist in this batch or already in DB
          const batchProjectIds = new Set((projects || []).map((p: any) => p.id));

          // Nullify project_id if the referenced project wasn't pushed in this batch
          // (it might already exist in DB, but to avoid FK errors on missing refs we clear it)
          const { data: existingProjects } = await supabaseServer
            .from("projects")
            .select("id");
          const dbProjectIds = new Set((existingProjects || []).map((p: any) => p.id));

          const safeIssues = issues.map((i: any) => ({
            ...i,
            project_id:
              i.project_id && (batchProjectIds.has(i.project_id) || dbProjectIds.has(i.project_id))
                ? i.project_id
                : null,
          }));

          const { error: issErr } = await supabaseServer
            .from("issues")
            .upsert(safeIssues);
          results.issues = issErr ? issErr.message : "ok";
        }

        if (habits && habits.length > 0) {
          const { error: hbErr } = await supabaseServer
            .from("habits")
            .upsert(habits);
          results.habits = hbErr ? hbErr.message : "ok";
        }

        if (tags && tags.length > 0) {
          const { error: tgErr } = await supabaseServer
            .from("tags")
            .upsert(tags);
          results.tags = tgErr ? tgErr.message : "ok";
        }

        if (issueLists && issueLists.length > 0) {
          const { error: ilErr } = await supabaseServer
            .from("issue_lists")
            .upsert(issueLists);
          results.issueLists = ilErr ? ilErr.message : "ok";
        }

        if (pomodoroSessions && pomodoroSessions.length > 0) {
          const safePomos = pomodoroSessions.map((s: any) => ({
            ...s,
            account_id: s.account_id || auth.accountId,
          }));
          const { error: pmErr } = await supabaseServer
            .from("pomodoro_sessions")
            .upsert(safePomos);
          results.pomodoroSessions = pmErr ? pmErr.message : "ok";
        }

        return NextResponse.json({ success: true, results });
      }

      // 10. PROJECT BUNDLE - project, milestones and links in one request
      case "sync_project_bundle": {
        const { project, milestones = [], links = [], projectMembers, projectClients } = payload || {};
        if (!project?.id) {
          return NextResponse.json({ error: "Missing project" }, { status: 400 });
        }

        const { data: existingProject, error: existingProjectError } = await supabaseServer
          .from("projects")
          .select("workspace_id")
          .eq("id", project.id)
          .maybeSingle();
        if (existingProjectError) {
          return NextResponse.json({ error: existingProjectError.message }, { status: 500 });
        }
        if (existingProject && existingProject.workspace_id !== project.workspace_id) {
          return NextResponse.json({ error: "Project workspace cannot be changed" }, { status: 403 });
        }

        let projectClientRows: Array<{ project_id: string; client_id: string; workspace_id: string }> | null = null;
        if (Array.isArray(projectClients)) {
          if (
            projectClients.some(
              (clientId: unknown) =>
                typeof clientId !== "string" || !clientId.trim() || clientId !== clientId.trim()
            )
          ) {
            return NextResponse.json({ error: "Invalid project client" }, { status: 400 });
          }
          const clientIds = [...new Set(projectClients as string[])];
          if (clientIds.length !== projectClients.length) {
            return NextResponse.json({ error: "Duplicate project client" }, { status: 400 });
          }
          const { data: workspaceClients, error: workspaceClientsError } =
            clientIds.length > 0
              ? await supabaseServer
                  .from("clients")
                  .select("id")
                  .eq("workspace_id", project.workspace_id)
                  .in("id", clientIds)
              : { data: [], error: null };
          if (workspaceClientsError) {
            return NextResponse.json({ error: workspaceClientsError.message }, { status: 500 });
          }
          if ((workspaceClients || []).length !== clientIds.length) {
            return NextResponse.json(
              { error: "Project clients must belong to the project workspace" },
              { status: 400 }
            );
          }
          projectClientRows = clientIds.map((clientId) => ({
            project_id: project.id,
            client_id: clientId,
            workspace_id: project.workspace_id,
          }));
        }

        let projectMemberRows: Array<{ account_id: string; role: string }> | null = null;
        if (Array.isArray(projectMembers)) {
          const projectMemberRoles = new Set(["lead", "member", "viewer"]);
          if (
            projectMembers.some(
              (member: any) =>
                typeof member?.account_id !== "string" ||
                !member.account_id.trim() ||
                member.account_id !== member.account_id.trim() ||
                (member.role !== undefined && !projectMemberRoles.has(member.role))
            )
          ) {
            return NextResponse.json({ error: "Invalid project member or role" }, { status: 400 });
          }
          const accountIds = [...new Set(projectMembers.map((member: any) => member.account_id))];
          if (accountIds.length !== projectMembers.length) {
            return NextResponse.json({ error: "Duplicate project member" }, { status: 400 });
          }
          if (
            projectMembers.some(
              (member: any) =>
                member.role === "lead" && member.account_id !== project.lead_id
            )
          ) {
            return NextResponse.json(
              { error: "Only the project lead can have the lead role" },
              { status: 400 }
            );
          }

          const memberRowsByAccount = new Map<string, { account_id: string; role: string }>(
            projectMembers.map((member: any) => [
              member.account_id,
              { account_id: member.account_id, role: member.role || "member" },
            ])
          );
          if (project.lead_id) {
            memberRowsByAccount.set(project.lead_id, {
              account_id: project.lead_id,
              role: "lead",
            });
          }
          projectMemberRows = [...memberRowsByAccount.values()];
          const memberAccountIds = projectMemberRows.map((member) => member.account_id);
          const { data: workspaceMembers, error: workspaceMembersError } =
            memberAccountIds.length > 0
              ? await supabaseServer
                  .from("workspace_members")
                  .select("account_id")
                  .eq("workspace_id", project.workspace_id)
                  .in("account_id", memberAccountIds)
              : { data: [], error: null };
          if (workspaceMembersError) {
            return NextResponse.json({ error: workspaceMembersError.message }, { status: 500 });
          }
          if ((workspaceMembers || []).length !== memberAccountIds.length) {
            return NextResponse.json(
              { error: "Project members must belong to the project workspace" },
              { status: 400 }
            );
          }
        }

        let { error: projectError } = await supabaseServer
          .from("projects")
          .upsert(project);
        if (
          projectError &&
          (projectError.code === "42703" ||
            projectError.code === "PGRST204" ||
            projectError.message?.includes("client_id"))
        ) {
          const { client_id: _omitted, ...fallbackProject } = project;
          ({ error: projectError } = await supabaseServer
            .from("projects")
            .upsert(fallbackProject));
        }
        if (projectError) {
          console.error("[API Sync] sync_project_bundle project error:", projectError);
          return NextResponse.json({ error: projectError.message }, { status: 500 });
        }

        if (projectClientRows) {
          if (projectClientRows.length > 0) {
            const { error: clientsUpsertError } = await supabaseServer
              .from("project_clients")
              .upsert(projectClientRows, { onConflict: "project_id,client_id" });
            if (clientsUpsertError) {
              console.error("[API Sync] sync_project_bundle clients error:", clientsUpsertError);
              return NextResponse.json({ error: clientsUpsertError.message }, { status: 500 });
            }
          }
          const { data: existingProjectClients, error: existingClientsError } =
            await supabaseServer
              .from("project_clients")
              .select("client_id")
              .eq("project_id", project.id);
          if (existingClientsError) {
            return NextResponse.json({ error: existingClientsError.message }, { status: 500 });
          }
          const selectedClientIds = projectClientRows.map((client) => client.client_id);
          const staleClientIds = (existingProjectClients || [])
            .map((client) => client.client_id)
            .filter((clientId) => !selectedClientIds.includes(clientId));
          if (staleClientIds.length > 0) {
            const { error: clientsDeleteError } = await supabaseServer
              .from("project_clients")
              .delete()
              .eq("project_id", project.id)
              .in("client_id", staleClientIds);
            if (clientsDeleteError) {
              console.error("[API Sync] sync_project_bundle client removal error:", clientsDeleteError);
              return NextResponse.json({ error: clientsDeleteError.message }, { status: 500 });
            }
          }
        }

        if (projectMemberRows) {
          const memberAccountIds = projectMemberRows.map((member) => member.account_id);
          if (projectMemberRows.length > 0) {
            const { error: membersUpsertError } = await supabaseServer
              .from("project_members")
              .upsert(
                projectMemberRows.map((member) => ({
                  project_id: project.id,
                  account_id: member.account_id,
                  role: member.role,
                })),
                { onConflict: "project_id,account_id" }
              );
            if (membersUpsertError) {
              console.error("[API Sync] sync_project_bundle members error:", membersUpsertError);
              return NextResponse.json({ error: membersUpsertError.message }, { status: 500 });
            }
          }

          const { data: existingProjectMembers, error: existingMembersError } =
            await supabaseServer
              .from("project_members")
              .select("account_id")
              .eq("project_id", project.id);
          if (existingMembersError) {
            return NextResponse.json({ error: existingMembersError.message }, { status: 500 });
          }
          const staleMemberIds = (existingProjectMembers || [])
            .map((member) => member.account_id)
            .filter((accountId) => !memberAccountIds.includes(accountId));
          if (staleMemberIds.length > 0) {
            const { error: membersDeleteError } = await supabaseServer
              .from("project_members")
              .delete()
              .eq("project_id", project.id)
              .in("account_id", staleMemberIds);
            if (membersDeleteError) {
              console.error("[API Sync] sync_project_bundle member removal error:", membersDeleteError);
              return NextResponse.json({ error: membersDeleteError.message }, { status: 500 });
            }
          }
        }

        const milestonePromise = milestones.length > 0
          ? supabaseServer.from("project_milestones").upsert(milestones)
          : Promise.resolve({ error: null });
        const linksPromise = (async () => {
          const { error: deleteError } = await supabaseServer
            .from("project_links")
            .delete()
            .eq("project_id", project.id);
          if (deleteError) return { error: deleteError };
          if (links.length === 0) return { error: null };
          return supabaseServer.from("project_links").insert(
            links.map((link: any) => ({
              id: link.id,
              project_id: project.id,
              title: link.title,
              url: link.url,
              category: link.category || "custom",
            })),
          );
        })();

        const [{ error: milestoneError }, { error: linksError }] = await Promise.all([
          milestonePromise,
          linksPromise,
        ]);
        const error = milestoneError || linksError;
        if (error) {
          console.error("[API Sync] sync_project_bundle child error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      // 11. PROJECT LINKS - replace all links for a project atomically
      case "sync_project_links": {
        const { project_id, links } = payload;
        if (!project_id) {
          return NextResponse.json({ error: "Missing project_id" }, { status: 400 });
        }
        // Delete all existing links for the project, then insert the new set
        const { error: delErr } = await supabaseServer
          .from("project_links")
          .delete()
          .eq("project_id", project_id);
        if (delErr) {
          console.error("[API Sync] sync_project_links delete error:", delErr);
          return NextResponse.json({ error: delErr.message }, { status: 500 });
        }
        if (links && links.length > 0) {
          const rows = links.map((l: any) => ({
            id: l.id,
            project_id,
            title: l.title,
            url: l.url,
            category: l.category || "custom",
          }));
          const { error: insErr } = await supabaseServer
            .from("project_links")
            .insert(rows);
          if (insErr) {
            console.error("[API Sync] sync_project_links insert error:", insErr);
            return NextResponse.json({ error: insErr.message }, { status: 500 });
          }
        }
        return NextResponse.json({ success: true });
      }

      // 11. PULL ALL
      case "pull_all": {
        const workspaceFilter = payload?.workspace_id;
        const { data: userMemberships } = await supabaseServer
          .from("workspace_members")
          .select("workspace_id, role")
          .eq("account_id", auth.accountId);
        const memberWsIds = (userMemberships || []).map((m) => m.workspace_id);
        const roleByWsId = new Map((userMemberships || []).map((m) => [m.workspace_id, m.role]));

        // CRITICAL GUARD: If user has NO memberships, return completely empty state!
        // DO NOT auto-assign. DO NOT leak other workspaces.
        if (memberWsIds.length === 0) {
          return NextResponse.json({
            success: true,
            workspaces: [],
            projects: [],
            projectClients: [],
            milestones: [],
            issues: [],
            habits: [],
            tags: [],
            folders: [],
            issueLists: [],
            pomodoroSessions: [],
            accounts: [],
            projectLinks: [],
            projectMembers: [],
            projectUpdates: [],
            activityLogs: [],
          });
        }

        const effectiveWsIds = (workspaceFilter && memberWsIds.includes(workspaceFilter))
          ? [workspaceFilter]
          : memberWsIds;

        const [
          { data: workspaces },
          { data: projects },
          { data: habits },
          { data: tags },
          { data: folders },
          { data: issueLists },
          { data: pomodoroSessions },
        ] = await Promise.all([
          supabaseServer
            .from("workspaces")
            .select("id, identifier, internal_id, name, slug, icon, icon_bg, icon_color, plan, created_at, updated_at")
            .in("id", memberWsIds)
            .order("created_at", { ascending: true }),
          supabaseServer
            .from("projects")
            .select("id, identifier, internal_id, workspace_id, team_id, folder_id, name, slug, summary, description, status, priority, lead_id, start_date, target_date, icon, icon_bg, icon_color, icon_symbol, icon_custom_emoji, icon_shape, cover_url, cover_gradient, parent_project_id, related_project_ids, category, external_ref, repo_url, client_id, created_at, updated_at")
            .in("workspace_id", effectiveWsIds)
            .order("created_at", { ascending: false }),
          supabaseServer
            .from("habits")
            .select("id, workspace_id, account_id, title, category, icon, color, frequency, target_days, completed_dates, streak, created_at")
            .in("workspace_id", effectiveWsIds)
            .order("created_at", { ascending: false }),
          supabaseServer
            .from("tags")
            .select("id, workspace_id, name, color, description")
            .in("workspace_id", effectiveWsIds)
            .order("created_at", { ascending: true }),
          supabaseServer
            .from("project_folders")
            .select("id, workspace_id, name, icon, color, created_at")
            .in("workspace_id", effectiveWsIds)
            .order("created_at", { ascending: true }),
          supabaseServer
            .from("issue_lists")
            .select("id, workspace_id, name, color, icon, filters, sort_by, sort_dir, created_at, updated_at")
            .in("workspace_id", effectiveWsIds)
            .order("created_at", { ascending: true }),
          supabaseServer
            .from("pomodoro_sessions")
            .select("id, workspace_id, account_id, issue_id, duration, type, completed_at")
            .in("workspace_id", effectiveWsIds)
            .order("completed_at", { ascending: false })
            .limit(200),
        ]);

        // Paginate issues in 1000-row batches so workspaces with >500 issues never truncate silently
        const issues: any[] = [];
        const PAGE_SIZE = 1000;
        for (let page = 0; page < 10; page++) {
          const from = page * PAGE_SIZE;
          const to = from + PAGE_SIZE - 1;
          const { data: issueBatch, error: issueErr } = await supabaseServer
            .from("issues")
            .select("id, identifier, internal_id, workspace_id, team_id, project_id, milestone_id, parent_issue_id, assignee_id, creator_id, title, description, status, priority, due_date, due_time, reminder_date, reminder_time, recurrence, recurrence_days, recurrence_interval, eisenhower_quadrant, labels, tags, estimate, sort_order, blocked_by_ids, attachments, pr_url, external_ref, completed_at, created_at, updated_at")
            .in("workspace_id", effectiveWsIds)
            .order("created_at", { ascending: false })
            .range(from, to);
          if (issueErr || !issueBatch || issueBatch.length === 0) break;
          issues.push(...issueBatch);
          if (issueBatch.length < PAGE_SIZE) break;
        }

        const projectIds = (projects || []).map((project) => project.id);
        const [{ data: milestones }, { data: projectLinks }, { data: projectMembers, error: projectMembersError }, { data: projectUpdates }, { data: activityLogs }, { data: issueComments }, { data: memberAccounts }, { data: projectClients, error: projectClientsError }] = await Promise.all([
          projectIds.length > 0
            ? supabaseServer.from("project_milestones").select("id, project_id, name, target_date, completed, sort_order").in("project_id", projectIds).order("sort_order", { ascending: true }).order("target_date", { ascending: true })
            : Promise.resolve({ data: [] }),
          projectIds.length > 0
            ? supabaseServer.from("project_links").select("id, project_id, title, url, category").in("project_id", projectIds)
            : Promise.resolve({ data: [] }),
          projectIds.length > 0
            ? supabaseServer.from("project_members").select("project_id, account_id, role").in("project_id", projectIds)
            : Promise.resolve({ data: [], error: null }),
          projectIds.length > 0
            ? supabaseServer.from("project_updates").select("id, workspace_id, project_id, author_id, status, body, source, metadata, created_at").in("project_id", projectIds).order("created_at", { ascending: false }).limit(200)
            : Promise.resolve({ data: [] }),
          projectIds.length > 0
            ? supabaseServer.from("activity_logs").select("id, workspace_id, project_id, issue_id, user_id, entity_type, entity_id, action, details, source, created_at").in("project_id", projectIds).order("created_at", { ascending: false }).limit(250)
            : Promise.resolve({ data: [] }),
          supabaseServer.from("issue_comments").select("id, workspace_id, issue_id, author_id, author_name, body, attachments, source, created_at, updated_at").in("workspace_id", effectiveWsIds).order("created_at", { ascending: true }).limit(500),
          supabaseServer.from("workspace_members").select("workspace_id, account_id, role").in("workspace_id", effectiveWsIds),
          projectIds.length > 0
            ? supabaseServer.from("project_clients").select("project_id, client_id, workspace_id").in("project_id", projectIds)
            : Promise.resolve({ data: [], error: null }),
        ]);
        if (
          projectMembersError &&
          projectMembersError.code !== "42P01" &&
          projectMembersError.code !== "PGRST205"
        ) {
          return NextResponse.json({ error: projectMembersError.message }, { status: 500 });
        }
        if (projectMembersError) {
          console.warn("[API Sync] project_members migration is not applied yet");
        }
        if (
          projectClientsError &&
          projectClientsError.code !== "42P01" &&
          projectClientsError.code !== "PGRST205"
        ) {
          return NextResponse.json({ error: projectClientsError.message }, { status: 500 });
        }
        if (projectClientsError) {
          console.warn("[API Sync] project_clients migration is not applied yet");
        }

        const targetActiveWsId =
          (workspaceFilter && effectiveWsIds.includes(workspaceFilter) && workspaceFilter) ||
          effectiveWsIds[0];
        const targetViewerRole = roleByWsId.get(targetActiveWsId) || auth.role || "member";
        const accountIds = [...new Set((memberAccounts || []).map((m: any) => m.account_id))];
        const accountRoleMap = new Map<string, string>();
        for (const m of memberAccounts || []) {
          if (m.workspace_id === targetActiveWsId || !accountRoleMap.has(m.account_id)) {
            accountRoleMap.set(m.account_id, m.role || "member");
          }
        }
        const { data: accounts } = accountIds.length > 0
          ? await supabaseServer.from("accounts").select("*").in("id", accountIds)
          : { data: [] };

        const viewerIsAdmin = canManageAccounts(targetViewerRole);
        const sanitizedAccounts = (accounts || []).map((a: any) => {
          const normalized = normalizeAccountMediaFields(a);
          const wsRole = accountRoleMap.get(a.id) || normalized.role || "member";
          const isSelfAcc = a.id === auth.accountId;
          if (!viewerIsAdmin && !isSelfAcc) {
            return {
              id: normalized.id,
              identifier: normalized.identifier,
              name: normalized.name,
              username: normalized.username,
              email: "",
              avatar_url: normalized.avatar_url,
              cover_url: normalized.cover_url,
              cover_gradient: normalized.cover_gradient,
              role: wsRole,
              workspaceRole: wsRole,
              department: normalized.department || null,
              title: normalized.title || null,
              bio: normalized.bio || null,
              location: normalized.location || null,
              timezone: normalized.timezone || null,
              github: normalized.github || null,
              twitter: normalized.twitter || null,
              website: normalized.website || null,
              availability_status: normalized.availability_status || "online",
              status_text: normalized.status_text || null,
              last_seen_at: normalized.last_seen_at || null,
              created_at: normalized.created_at,
            };
          }
          return {
            ...normalized,
            role: wsRole,
            workspaceRole: wsRole,
          };
        });

        const enrichedWorkspaces = (workspaces || []).map((ws) => ({
          ...ws,
          role: roleByWsId.get(ws.id) || "member",
        }));

        return NextResponse.json({
          success: true,
          scopedWorkspaceIds: effectiveWsIds,
          workspaces: enrichedWorkspaces,
          projects: (projects || []).map((project) =>
            normalizeProjectMediaFields({
              ...project,
              client_ids: (() => {
                const linkedClientIds = (projectClients || [])
                .filter((row: any) => row.project_id === project.id)
                .map((row: any) => row.client_id);
                return linkedClientIds.length > 0
                  ? linkedClientIds
                  : project.client_id
                    ? [project.client_id]
                    : [];
              })(),
            })
          ),
          milestones: milestones || [],
          issues: (issues || []).map((iss: any) => ({
            ...iss,
            attachments: Array.isArray(iss.attachments)
              ? iss.attachments.map((att: any) => ({
                  ...att,
                  url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
                }))
              : [],
          })),
          issueComments: (issueComments || []).map((c: any) => ({
            ...c,
            attachments: Array.isArray(c.attachments)
              ? c.attachments.map((att: any) => ({
                  ...att,
                  url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
                }))
              : [],
          })),
          habits: habits || [],
          tags: tags || [],
          folders: folders || [],
          issueLists: issueLists || [],
          pomodoroSessions: pomodoroSessions || [],
          accounts: sanitizedAccounts,
          projectLinks: projectLinks || [],
          projectMembers: projectMembers || [],
          projectUpdates: projectUpdates || [],
          activityLogs: activityLogs || [],
        });
      }

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (err: any) {
    console.error("[API Sync] Unexpected error:", err);
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

type AuthContext = {
  accountId: string;
  role: string;
  email: string;
};

async function authenticateRequest(req: Request): Promise<AuthContext | null> {
  const authorization = req.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;

  const { data: { user }, error: userError } = await supabaseServer.auth.getUser(token);
  if (userError || !user?.email) return null;

  let { data: account, error: accountError } = await supabaseServer
    .from("accounts")
    .select("id, role, email")
    .ilike("email", user.email)
    .maybeSingle();

  if (!account) {
    const baseUsername = (user.email.split("@")[0] || "user").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40);
    const { data: created } = await supabaseServer
      .from("accounts")
      .insert({
        name: user.user_metadata?.full_name || user.user_metadata?.name || baseUsername,
        username: `${baseUsername}_${randomBytes(3).toString("hex")}`,
        email: user.email,
        role: "member",
      })
      .select("id, role, email")
      .single();
    account = created;
  }

  if (!account) return null;
  return { accountId: account.id, role: account.role || "member", email: user.email };
}

function canManageAccounts(role: string) {
  return role === "owner" || role === "admin";
}

async function hasWorkspaceAccess(workspaceId: string, accountId: string): Promise<boolean> {
  if (!workspaceId || !accountId) return false;
  const { data, error } = await supabaseServer
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("account_id", accountId)
    .maybeSingle();

  return !error && Boolean(data);
}


async function resolveWorkspaceId(action: string, payload: any): Promise<string | null> {
  const directWorkspaceId = payload?.workspace_id || payload?.project?.workspace_id;
  if (directWorkspaceId) return directWorkspaceId;

  if (action === "pull_all") return payload?.workspace_id || null;
  if (action === "upsert_workspace" || action === "delete_workspace") return payload?.id || null;

  const id = payload?.id;
  if (["upsert_project", "delete_project", "sync_project_bundle"].includes(action)) {
    if (action === "sync_project_bundle") return payload?.project?.workspace_id || null;
    return lookupWorkspaceId("projects", id);
  }
  if (["upsert_issue", "delete_issue"].includes(action)) return lookupWorkspaceId("issues", id);
  if (action === "upsert_project_update") return payload?.workspace_id || lookupWorkspaceId("projects", payload?.project_id);
  if (["upsert_habit", "delete_habit"].includes(action)) return lookupWorkspaceId("habits", id);
  if (["upsert_tag", "delete_tag"].includes(action)) return lookupWorkspaceId("tags", id);
  if (["upsert_folder", "delete_folder"].includes(action)) return lookupWorkspaceId("project_folders", id);
  if (["upsert_issue_list", "delete_issue_list"].includes(action)) return lookupWorkspaceId("issue_lists", id);
  if (action === "upsert_pomodoro") return lookupWorkspaceId("pomodoro_sessions", id);

  if (["upsert_milestone", "delete_milestone"].includes(action)) {
    if (action === "upsert_milestone" && payload?.project_id) {
      return lookupWorkspaceId("projects", payload.project_id);
    }
    const { data } = await supabaseServer
      .from("project_milestones")
      .select("project_id")
      .eq("id", id)
      .maybeSingle();
    return data?.project_id ? lookupWorkspaceId("projects", data.project_id) : null;
  }

  if (action === "sync_project_links") {
    return lookupWorkspaceId("projects", payload?.project_id);
  }

  if (action === "log_activity") {
    if (payload?.workspace_id) return payload.workspace_id;
    if (payload?.project_id) return lookupWorkspaceId("projects", payload.project_id);
    if (payload?.issue_id) return lookupWorkspaceId("issues", payload.issue_id);
  }

  if (action === "bulk_sync") {
    const workspaceIds = new Set<string>();
    for (const collection of [payload?.projects, payload?.issues, payload?.habits, payload?.tags, payload?.folders, payload?.issueLists, payload?.pomodoroSessions]) {
      for (const row of collection || []) {
        if (row.workspace_id) workspaceIds.add(row.workspace_id);
      }
    }
    if (workspaceIds.size > 1) {
      throw new Error("Bulk sync cannot span multiple workspaces");
    }
    return [...workspaceIds][0] || null;
  }

  return null;
}

async function lookupWorkspaceId(table: string, id?: string) {
  if (!id) return null;
  const { data } = await supabaseServer.from(table).select("workspace_id").eq("id", id).maybeSingle();
  return data?.workspace_id || null;
}
