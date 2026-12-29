import { trStatic } from "@/i18n/translator";
import { supabase } from "./supabase";
import { apiFetch, hasRemoteApiBackend, isOfflineModeActive } from "./cloudConfig";
import { describeCron } from "./cronUtils";
import { sortMilestones } from "./utils";
import { normalizeStoredMediaUrl, rewriteLegacyMediaUrlsInText } from "./mediaUrl";
import {
  Workspace,
  Account,
  Project,
  ProjectUpdate,
  ActivityLog,
  Issue,
  Milestone,
  Habit,
  Tag,
  ProjectFolder,
  IssueList,
  PomodoroSession,
  TimelineEvent,
  IssueComment,
  IssueAttachment,
} from "@/types";

function mapWorkspaceRow(w: any, roleOverride?: Workspace["role"]): Workspace {
  const rawIcon = typeof w?.icon === "string" ? w.icon.trim() : "";
  const isUrlIcon =
    rawIcon.startsWith("http://") ||
    rawIcon.startsWith("https://") ||
    rawIcon.startsWith("/") ||
    rawIcon.startsWith("data:image/");
  const normalizedLogo = isUrlIcon ? normalizeStoredMediaUrl(rawIcon) : null;
  return {
    id: w.id,
    identifier: w.identifier,
    internalId: w.internal_id,
    name: w.name,
    slug: w.slug,
    icon: normalizedLogo || rawIcon || "chrono",
    logoUrl: normalizedLogo,
    iconBg: w.icon_bg || "#121419",
    iconColor: w.icon_color || "#71717a",
    plan: w.plan || "Pro",
    role: roleOverride || (w.role as Workspace["role"]) || "member",
    createdAt: w.created_at,
    updatedAt: w.updated_at,
  };
}

function mapProjectsCollection(params: {
  projects: any[];
  milestones: any[];
  projectLinks: any[];
  projectClients?: any[];
  projectMembers?: any[];
  projectUpdates?: any[];
  activityLogs?: any[];
}): Project[] {
  const clientIdsByProject: Record<string, string[]> = {};
  for (const association of params.projectClients || []) {
    if (!clientIdsByProject[association.project_id]) {
      clientIdsByProject[association.project_id] = [];
    }
    clientIdsByProject[association.project_id].push(String(association.client_id));
  }

  const milestonesByProject: Record<string, Milestone[]> = {};
  for (const m of params.milestones || []) {
    const ms: Milestone = {
      id: m.id,
      name: m.name,
      targetDate: m.target_date,
      completed: Boolean(m.completed),
      projectId: m.project_id,
      sortOrder: m.sort_order || 0,
    };
    if (!milestonesByProject[m.project_id]) milestonesByProject[m.project_id] = [];
    milestonesByProject[m.project_id].push(ms);
  }

  const linksByProject: Record<string, import("@/types").ProjectLink[]> = {};
  for (const l of params.projectLinks || []) {
    const link = { id: l.id, title: l.title, url: l.url, category: l.category };
    if (!linksByProject[l.project_id]) linksByProject[l.project_id] = [];
    linksByProject[l.project_id].push(link);
  }

  const membersByProject: Record<string, Project["projectMembers"]> = {};
  for (const member of params.projectMembers || []) {
    if (!membersByProject[member.project_id]) membersByProject[member.project_id] = [];
    membersByProject[member.project_id]!.push({
      accountId: member.account_id,
      role: member.role || "member",
    });
  }

  const updatesByProject: Record<string, ProjectUpdate[]> = {};
  for (const u of params.projectUpdates || []) {
    const upd: ProjectUpdate = {
      id: u.id,
      body: u.body,
      status: u.status || "on_track",
      projectId: u.project_id,
      authorId: u.author_id || "",
      source: u.source || "user",
      metadata: u.metadata || undefined,
      createdAt: u.created_at,
    };
    if (!updatesByProject[u.project_id]) updatesByProject[u.project_id] = [];
    updatesByProject[u.project_id].push(upd);
  }

  const activitiesByProject: Record<string, ActivityLog[]> = {};
  for (const a of params.activityLogs || []) {
    if (!a.project_id) continue;
    const act: ActivityLog = {
      id: a.id,
      userId: a.user_id || "",
      action: a.action,
      entityType: a.entity_type || undefined,
      entityId: a.entity_id || undefined,
      projectId: a.project_id,
      source: a.source || "user",
      details: a.details || null,
      createdAt: a.created_at,
    };
    if (!activitiesByProject[a.project_id]) activitiesByProject[a.project_id] = [];
    activitiesByProject[a.project_id].push(act);
  }

  return (params.projects || []).map((p: any) => ({
    id: p.id,
    identifier: p.identifier,
    internalId: p.internal_id,
    workspaceId: p.workspace_id,
    teamId: p.team_id || "team-1",
    name: p.name,
    slug: p.slug,
    summary: p.summary || "",
    description: rewriteLegacyMediaUrlsInText(p.description || "") || "",
    status: p.status || "Planned",
    priority: p.priority || "medium",
    leadId: p.lead_id,
    projectMembers: membersByProject[p.id] || [],
    startDate: p.start_date,
    targetDate: p.target_date,
    icon: (p.icon ? normalizeStoredMediaUrl(p.icon) : null) || p.icon || "P",
    iconBg: (p.icon_bg ? normalizeStoredMediaUrl(p.icon_bg) : null) || p.icon_bg || "#121419",
    iconColor: p.icon_color || "#71717a",
    iconSymbol: p.icon_symbol,
    iconCustomEmoji: p.icon_custom_emoji,
    iconShape: p.icon_shape || "squircle",
    coverUrl: normalizeStoredMediaUrl(p.cover_url),
    coverGradient: p.cover_gradient,
    folderId: p.folder_id || null,
    parentProjectId: p.parent_project_id,
    relatedProjectIds: p.related_project_ids || [],
    category: p.category || null,
    externalRef: p.external_ref || null,
    repoUrl: p.repo_url || null,
    clientId: p.client_id ? String(p.client_id) : null,
    clientIds: Array.isArray(p.client_ids)
      ? p.client_ids.map((id: string) => String(id))
      : clientIdsByProject[p.id] ||
        (p.client_id ? [String(p.client_id)] : []),
    milestones: sortMilestones(milestonesByProject[p.id] || []),
    links: linksByProject[p.id] || [],
    updates: updatesByProject[p.id] || [],
    activities: activitiesByProject[p.id] || [],
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));
}

export interface SupabaseHealth {
  connected: boolean;
  latencyMs: number;
  error?: string;
}

export const supabaseSync = {
  /**
   * Check connection health with Supabase PostgreSQL
   */
  async checkConnection(): Promise<SupabaseHealth> {
    if (isOfflineModeActive()) {
      return {
        connected: false,
        latencyMs: 0,
        error: trStatic("Local offline mode is active.", "Modalità locale offline attiva."),
      };
    }
    const startTime = performance.now();
    try {
      const { data, error } = await supabase
        .from("workspaces")
        .select("id")
        .limit(1);

      const latencyMs = Math.round(performance.now() - startTime);

      if (error) {
        return { connected: false, latencyMs, error: error.message };
      }

      return { connected: true, latencyMs };
    } catch (err: any) {
      const latencyMs = Math.round(performance.now() - startTime);
      return { connected: false, latencyMs, error: err.message || "Failed to reach Supabase" };
    }
  },

  /**
   * Format Project to Supabase snake_case columns
   */
  formatProjectRow(p: Project, workspaceId?: string) {
    const wsId = p.workspaceId || workspaceId || "";
    const teamId = p.teamId && p.teamId !== "team-1" ? p.teamId : (wsId ? `team-${wsId}` : "");
    return {
      id: p.id,
      identifier: p.identifier || `PRJ-${Math.floor(Math.random() * 1000)}`,
      internal_id: p.internalId || `prj_${p.id}`,
      workspace_id: wsId,
      team_id: teamId,
      name: p.name || "Untitled Project",
      slug: p.slug || `project-${Date.now()}`,
      summary: p.summary || null,
      description: rewriteLegacyMediaUrlsInText(p.description || null),
      status: p.status || "Planned",
      priority: p.priority || "medium",
      lead_id: p.leadId || p.lead?.id || null,
      start_date: p.startDate || null,
      target_date: p.targetDate || null,
      icon: (p.icon ? normalizeStoredMediaUrl(p.icon) : null) || p.icon || p.name?.charAt(0) || "P",
      icon_bg: (p.iconBg ? normalizeStoredMediaUrl(p.iconBg) : null) || p.iconBg || "#121419",
      icon_color: p.iconColor || "#5e6ad2",
      icon_symbol: p.iconSymbol || null,
      icon_custom_emoji: p.iconCustomEmoji || null,
      icon_shape: p.iconShape || "squircle",
      cover_url: normalizeStoredMediaUrl(p.coverUrl),
      cover_gradient: p.coverGradient || null,
      folder_id: p.folderId || null,
      parent_project_id: p.parentProjectId || null,
      related_project_ids: p.relatedProjectIds || [],
      category: p.category || null,
      ...(p.externalRef !== undefined ? { external_ref: p.externalRef } : {}),
      ...(p.repoUrl !== undefined ? { repo_url: p.repoUrl } : {}),
      ...(p.clientIds !== undefined || p.clientId !== undefined
        ? { client_id: p.clientIds?.[0] ?? p.clientId ?? null }
        : {}),
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Format Milestone to Supabase snake_case columns
   */
  formatMilestoneRow(m: Milestone, projectId: string) {
    return {
      id: m.id,
      project_id: m.projectId || projectId,
      name: m.name,
      target_date: m.targetDate || null,
      completed: Boolean(m.completed),
      sort_order: m.sortOrder || 0,
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Format Issue to Supabase snake_case columns
   */
  formatIssueRow(i: Issue, workspaceId?: string) {
    const wsId = i.workspaceId || workspaceId || "";
    const teamId = i.teamId && i.teamId !== "team-1" ? i.teamId : (wsId ? `team-${wsId}` : "");
    return {
      id: i.id,
      identifier: i.identifier || `ISS-${Math.floor(Math.random() * 1000)}`,
      internal_id: i.internalId || `iss_${i.id}`,
      workspace_id: wsId,
      team_id: teamId,
      parent_issue_id: i.parentIssueId || null,
      project_id: i.projectId || null,
      milestone_id: i.milestoneId || null,
      assignee_id: i.assigneeId || i.assignee?.id || null,
      creator_id: i.creatorId || i.creator?.id || null,
      title: i.title || "Untitled Issue",
      description: i.description || null,
      status: i.status || "todo",
      priority: i.priority || "none",
      due_date: i.dueDate || null,
      due_time: i.dueTime || null,
      reminder_date: i.reminderDate || null,
      reminder_time: i.reminderTime || null,
      recurrence: i.cronExpression ? `cron:${i.cronExpression}` : (i.recurrence || "none"),
      recurrence_days: i.recurrenceDays || [],
      recurrence_interval: i.recurrenceInterval ?? null,
      eisenhower_quadrant: i.eisenhowerQuadrant || null,
      labels: i.labels || [],
      tags: i.tags || [],
      estimate: i.estimate || null,
      sort_order: i.sortOrder || 1,
      blocked_by_ids: Array.isArray(i.blockedByIds) ? i.blockedByIds : [],
      attachments: Array.isArray(i.attachments)
        ? i.attachments.map((att) => ({
            ...att,
            url: normalizeStoredMediaUrl(att.url) || att.url,
          }))
        : [],
      pr_url: i.prUrl || null,
      ...(i.externalRef !== undefined ? { external_ref: i.externalRef } : {}),
      completed_at: i.completedAt || null,
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Format Habit to Supabase snake_case columns
   */
  formatHabitRow(h: Habit, workspaceId?: string, accountId?: string) {
    return {
      id: h.id,
      workspace_id: h.workspaceId || workspaceId || "",
      account_id: accountId || "user-1",
      title: h.title,
      category: h.category || "General",
      icon: h.icon || "flame",
      color: h.color || "#5e6ad2",
      frequency: h.frequency || "daily",
      target_days: h.targetDays || [1, 2, 3, 4, 5, 6, 7],
      completed_dates: h.completedDates || [],
      streak: h.streak || 0,
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Format Tag to Supabase snake_case columns
   */
  formatTagRow(t: Tag, workspaceId?: string) {
    return {
      id: t.id,
      workspace_id: t.workspaceId || workspaceId || "",
      name: t.name,
      color: t.color || "#5e6ad2",
      description: t.description || null,
    };
  },

  /**
   * Format Folder to Supabase snake_case columns
   */
  formatFolderRow(f: ProjectFolder, workspaceId?: string) {
    return {
      id: f.id,
      workspace_id: f.workspaceId || workspaceId || "",
      name: f.name,
      icon: f.icon || "folder",
      color: f.color || "#5e6ad2",
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Format IssueList to Supabase snake_case columns
   */
  formatIssueListRow(l: IssueList, workspaceId?: string) {
    return {
      id: l.id,
      workspace_id: l.workspaceId || workspaceId || "",
      name: l.name,
      color: l.color || "#5e6ad2",
      icon: l.icon || null,
      filters: l.filters || {},
      sort_by: l.sortBy || "createdAt",
      sort_dir: l.sortDir || "desc",
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Format PomodoroSession to Supabase snake_case columns
   */
  formatPomodoroRow(s: PomodoroSession, workspaceId?: string, accountId?: string) {
    return {
      id: s.id,
      workspace_id: s.workspaceId || workspaceId || "",
      account_id: accountId || "user-1",
      issue_id: s.issueId || null,
      duration: s.duration,
      type: s.type || "focus",
      completed_at: s.completedAt || new Date().toISOString(),
    };
  },

  /**
   * Format Workspace to Supabase snake_case columns
   */
  formatWorkspaceRow(w: Workspace) {
    const persistedIcon = w.logoUrl
      ? normalizeStoredMediaUrl(w.logoUrl)
      : w.icon || "chrono";
    return {
      id: w.id,
      identifier: w.identifier || "WS-1",
      internal_id: w.internalId || `wrk_${w.id}`,
      name: w.name,
      slug: w.slug,
      icon: persistedIcon,
      icon_bg: w.iconBg || "#121419",
      icon_color: w.iconColor || "#5e6ad2",
      plan: w.plan || "Pro",
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Safe server-side API call to bypass RLS in client runtime
   */
  async callApiSync(action: string, payload: any) {
    if (typeof window !== "undefined") {
      try {
        if (isOfflineModeActive() || !hasRemoteApiBackend()) {
          return null;
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          return null;
        }

        const res = await apiFetch("/api/sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ action, payload }),
        });
        const result = await res.json().catch(() => null);
        if (res.ok) return result;
        console.warn(`[supabaseSync] ${action} failed (${res.status}):`, result?.error || res.statusText);
        return { success: false, error: result?.error || res.statusText, status: res.status };
      } catch (err) {
        console.warn("[supabaseSync] API call notice:", err);
      }
    }
    return null;
  },

  /**
   * Sync single project to Supabase, including its milestones
   */
  async syncProject(project: Project) {
    if (isOfflineModeActive()) return;
    const row = this.formatProjectRow(project);
    const apiRes = await this.callApiSync("sync_project_bundle", {
      project: row,
      ...(project.clientIds !== undefined
        ? { projectClients: project.clientIds }
        : {}),
      ...(project.projectMembers !== undefined
        ? {
            projectMembers: project.projectMembers.map((member) => ({
              account_id: member.accountId,
              role: member.role,
            })),
          }
        : {}),
      milestones: (project.milestones || []).map((milestone) =>
        this.formatMilestoneRow(milestone, project.id),
      ),
      links: (project.links || []).map((link) => ({
        id: link.id,
        title: link.title,
        url: link.url,
        category: link.category || "custom",
      })),
    });
    if (!apiRes || !apiRes.success) {
      try {
        const { error } = await supabase.from("projects").upsert(row);
        if (error) {
          console.warn("Supabase syncProject notice:", error.message || error.details || error);
        }
        if (project.projectMembers !== undefined) {
          const memberRows = project.projectMembers.map((member) => ({
            project_id: project.id,
            account_id: member.accountId,
            role: member.role,
          }));
          if (memberRows.length > 0) {
            const { error: memberUpsertError } = await supabase
              .from("project_members")
              .upsert(memberRows, { onConflict: "project_id,account_id" });
            if (memberUpsertError) {
              console.warn("Supabase syncProject members notice:", memberUpsertError.message);
            }
          }
          let memberDeleteQuery = supabase
            .from("project_members")
            .delete()
            .eq("project_id", project.id);
          const memberIds = memberRows.map((member) => member.account_id);
          if (memberIds.length > 0) {
            memberDeleteQuery = memberDeleteQuery.not("account_id", "in", `(${memberIds.join(",")})`);
          }
          const { error: memberDeleteError } = await memberDeleteQuery;
          if (memberDeleteError) {
            console.warn("Supabase syncProject member removal notice:", memberDeleteError.message);
          }
        }
        if (project.clientIds !== undefined) {
          let canReconcileClients = true;
          const clientRows = project.clientIds.map((clientId) => ({
            project_id: project.id,
            client_id: clientId,
            workspace_id: project.workspaceId || row.workspace_id,
          }));
          if (clientRows.length > 0) {
            const { error: clientUpsertError } = await supabase
              .from("project_clients")
              .upsert(clientRows, { onConflict: "project_id,client_id" });
            if (clientUpsertError) {
              console.warn("Supabase syncProject clients notice:", clientUpsertError.message);
              canReconcileClients = false;
            }
          }
          if (canReconcileClients) {
            const { data: existingClients, error: existingClientsError } = await supabase
              .from("project_clients")
              .select("client_id")
              .eq("project_id", project.id);
            if (existingClientsError) {
              console.warn(
                "Supabase syncProject client lookup notice:",
                existingClientsError.message
              );
            } else {
              const selectedIds = new Set(project.clientIds);
              const staleIds = (existingClients || [])
                .map((client) => client.client_id)
                .filter((clientId) => !selectedIds.has(clientId));
              if (staleIds.length > 0) {
                const { error: clientDeleteError } = await supabase
                  .from("project_clients")
                  .delete()
                  .eq("project_id", project.id)
                  .in("client_id", staleIds);
                if (clientDeleteError) {
                  console.warn(
                    "Supabase syncProject client removal notice:",
                    clientDeleteError.message
                  );
                }
              }
            }
          }
        }
      } catch (err: any) {
        console.warn("Supabase syncProject failed:", err?.message || err);
      }
      if (project.milestones && project.milestones.length > 0) {
        await Promise.all(project.milestones.map((milestone) => this.syncMilestone(milestone, project.id)));
      }
      if (project.links !== undefined) {
        await this.syncProjectLinks(project.id, project.links || []);
      }
    }
  },

  /**
   * Replace all links for a project atomically
   */
  async syncProjectLinks(projectId: string, links: import("@/types").ProjectLink[]) {
    if (isOfflineModeActive()) return;
    const res = await this.callApiSync("sync_project_links", {
      project_id: projectId,
      links: links.map((l) => ({
        id: l.id,
        title: l.title,
        url: l.url,
        category: l.category || "custom",
      })),
    });
    if (!res || !res.success) {
      console.warn("syncProjectLinks via API failed, skipping direct fallback");
    }
  },

  /**
   * Delete project from Supabase
   */
  async deleteProject(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_project", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("projects").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteProject notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteProject failed:", err?.message || err);
    }
  },

  /**
   * Sync single milestone to Supabase
   */
  async syncMilestone(milestone: Milestone, projectId: string) {
    if (isOfflineModeActive()) return;
    const row = this.formatMilestoneRow(milestone, projectId);
    const apiRes = await this.callApiSync("upsert_milestone", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("project_milestones").upsert(row);
      if (error) {
        console.warn("Supabase syncMilestone notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncMilestone failed:", err?.message || err);
    }
  },

  /**
   * Delete milestone from Supabase
   */
  async deleteMilestone(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_milestone", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("project_milestones").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteMilestone notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteMilestone failed:", err?.message || err);
    }
  },

  /**
   * Sync single issue to Supabase
   */
  async syncIssue(issue: Issue) {
    if (isOfflineModeActive()) return;
    const row = this.formatIssueRow(issue);
    const apiRes = await this.callApiSync("upsert_issue", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("issues").upsert(row);
      if (error) {
        console.warn("Supabase syncIssue notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncIssue failed:", err?.message || err);
    }
  },

  /**
   * Delete issue from Supabase
   */
  async deleteIssue(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_issue", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("issues").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteIssue notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteIssue failed:", err?.message || err);
    }
  },

  /**
   * Sync single habit to Supabase
   */
  async syncHabit(habit: Habit, workspaceId?: string, accountId?: string) {
    if (isOfflineModeActive()) return;
    const row = this.formatHabitRow(habit, workspaceId, accountId);
    const apiRes = await this.callApiSync("upsert_habit", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("habits").upsert(row);
      if (error) {
        console.warn("Supabase syncHabit notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncHabit failed:", err?.message || err);
    }
  },

  /**
   * Delete habit from Supabase
   */
  async deleteHabit(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_habit", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("habits").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteHabit notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteHabit failed:", err?.message || err);
    }
  },

  /**
   * Sync single tag to Supabase
   */
  async syncTag(tag: Tag, workspaceId?: string) {
    if (isOfflineModeActive()) return;
    const row = this.formatTagRow(tag, workspaceId);
    const apiRes = await this.callApiSync("upsert_tag", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("tags").upsert(row);
      if (error) {
        console.warn("Supabase syncTag notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncTag failed:", err?.message || err);
    }
  },

  /**
   * Delete tag from Supabase
   */
  async deleteTag(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_tag", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("tags").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteTag notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteTag failed:", err?.message || err);
    }
  },

  /**
   * Sync single project folder to Supabase
   */
  async syncFolder(folder: ProjectFolder, workspaceId?: string) {
    if (isOfflineModeActive()) return;
    const row = this.formatFolderRow(folder, workspaceId);
    const apiRes = await this.callApiSync("upsert_folder", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("project_folders").upsert(row);
      if (error) {
        console.warn("Supabase syncFolder notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncFolder failed:", err?.message || err);
    }
  },

  /**
   * Delete project folder from Supabase
   */
  async deleteFolder(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_folder", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("project_folders").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteFolder notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteFolder failed:", err?.message || err);
    }
  },

  /**
   * Sync single issue list to Supabase
   */
  async syncIssueList(list: IssueList, workspaceId?: string) {
    if (isOfflineModeActive()) return;
    const row = this.formatIssueListRow(list, workspaceId);
    const apiRes = await this.callApiSync("upsert_issue_list", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("issue_lists").upsert(row);
      if (error) {
        console.warn("Supabase syncIssueList notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncIssueList failed:", err?.message || err);
    }
  },

  /**
   * Delete issue list from Supabase
   */
  async deleteIssueList(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_issue_list", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("issue_lists").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteIssueList notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteIssueList failed:", err?.message || err);
    }
  },

  /**
   * Sync single pomodoro session to Supabase
   */
  async syncPomodoroSession(session: PomodoroSession, workspaceId?: string, accountId?: string) {
    if (isOfflineModeActive()) return;
    const row = this.formatPomodoroRow(session, workspaceId, accountId);
    const apiRes = await this.callApiSync("upsert_pomodoro", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("pomodoro_sessions").upsert(row);
      if (error) {
        console.warn("Supabase syncPomodoroSession notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncPomodoroSession failed:", err?.message || err);
    }
  },

  /**
   * Sync single workspace to Supabase
   */
  async syncWorkspace(workspace: Workspace): Promise<{ success: boolean; error?: string }> {
    if (isOfflineModeActive()) return { success: true };
    const row = this.formatWorkspaceRow(workspace);
    const apiRes = await this.callApiSync("upsert_workspace", row);
    if (apiRes && apiRes.success) return { success: true };
    if (apiRes && !apiRes.success) {
      return {
        success: false,
        error:
          apiRes.error ||
          trStatic(
            "Unable to save the workspace on Supabase",
            "Impossibile salvare il workspace su Supabase"
          ),
      };
    }

    try {
      const { error } = await supabase.from("workspaces").upsert(row);
      if (error) {
        console.warn("Supabase syncWorkspace notice:", error.message || error.details || error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      console.warn("Supabase syncWorkspace failed:", err?.message || err);
      return { success: false, error: err?.message || "Failed to sync workspace" };
    }
  },

  /**
   * Delete workspace from Supabase
   */
  async deleteWorkspace(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_workspace", { id });
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("workspaces").delete().eq("id", id);
      if (error) {
        console.warn("Supabase deleteWorkspace notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase deleteWorkspace failed:", err?.message || err);
    }
  },

  /**
   * Sync single account profile to Supabase
   */
  async syncAccount(account: Partial<Account> & { id: string }) {
    if (isOfflineModeActive()) return;
    const row: Record<string, any> = {
      id: account.id,
      name: account.name,
      username: account.username,
      email: account.email,
      avatar_url: normalizeStoredMediaUrl(account.avatarUrl),
      role: account.role || "member",
    };
    if (account.coverUrl !== undefined) row.cover_url = normalizeStoredMediaUrl(account.coverUrl);
    if (account.coverGradient !== undefined) row.cover_gradient = account.coverGradient;
    if (account.department !== undefined) row.department = account.department;
    if (account.title !== undefined) row.title = account.title;
    if (account.bio !== undefined) row.bio = account.bio;
    if (account.location !== undefined) row.location = account.location;
    if (account.phone !== undefined) row.phone = account.phone;
    if (account.github !== undefined) row.github = account.github;
    if (account.twitter !== undefined) row.twitter = account.twitter;
    if (account.website !== undefined) row.website = account.website;
    if (account.timezone !== undefined) row.timezone = account.timezone;
    if (account.availabilityStatus !== undefined) {
      row.availability_status = account.availabilityStatus;
    }
    if (account.statusText !== undefined) row.status_text = account.statusText;
    if (account.lastSeenAt !== undefined) row.last_seen_at = account.lastSeenAt;

    const apiRes = await this.callApiSync("upsert_account", row);
    if (apiRes && apiRes.success) return;

    try {
      const { error } = await supabase.from("accounts").upsert(row);
      if (error) {
        if (error.message?.includes("column") || (error as any).code === "42703") {
          await supabase.from("accounts").upsert({
            id: account.id,
            name: account.name,
            username: account.username,
            email: account.email,
            avatar_url: row.avatar_url,
            role: row.role,
          });
          return;
        }
        console.warn("Supabase syncAccount notice:", error.message || error.details || error);
      }
    } catch (err: any) {
      console.warn("Supabase syncAccount failed:", err?.message || err);
    }
  },

  /**
   * Log activity to Supabase activity_logs
   */
  async logActivity(data: { action: string; details?: string; projectId?: string; issueId?: string; userId?: string; workspaceId?: string }) {
    if (isOfflineModeActive()) return;
    await this.callApiSync("log_activity", {
      workspace_id: data.workspaceId || null,
      action: data.action,
      details: data.details,
      project_id: data.projectId || null,
      issue_id: data.issueId || null,
      user_id: data.userId || null,
    });
  },

  /**
   * Sync a structured project update to Supabase project_updates
   */
  async syncProjectUpdate(update: ProjectUpdate, workspaceId?: string) {
    if (isOfflineModeActive()) return;
    const row = {
      id: update.id,
      workspace_id: workspaceId || null,
      project_id: update.projectId,
      author_id: update.authorId || null,
      status: update.status || "on_track",
      body: update.body,
      source: update.source || "user",
      metadata: update.metadata || {},
      created_at: update.createdAt,
    };
    const apiRes = await this.callApiSync("upsert_project_update", row);
    if (apiRes && apiRes.success) return;

    try {
      await supabase.from("project_updates").upsert(row);
    } catch (err: any) {
      console.warn("Supabase syncProjectUpdate notice:", err?.message || err);
    }
  },

  /**
   * Sync an issue comment to Supabase issue_comments
   */
  async syncIssueComment(comment: IssueComment, workspaceId?: string) {
    if (isOfflineModeActive()) return;
    const normalizedAttachments: IssueAttachment[] = (comment.attachments || []).map((att) => ({
      ...att,
      url: normalizeStoredMediaUrl(att.url) || att.url,
    }));
    const row = {
      id: comment.id,
      workspace_id: comment.workspaceId || workspaceId || null,
      issue_id: comment.issueId,
      author_id: comment.authorId || null,
      author_name: comment.authorName || trStatic("Collaborator", "Collaboratore"),
      body: comment.body,
      attachments: normalizedAttachments,
      source: comment.source || "user",
      created_at: comment.createdAt,
      updated_at: comment.updatedAt || comment.createdAt,
    };
    const apiRes = await this.callApiSync("upsert_issue_comment", row);
    if (apiRes && apiRes.success) return;

    try {
      await supabase.from("issue_comments").upsert(row);
    } catch (err: any) {
      console.warn("Supabase syncIssueComment notice:", err?.message || err);
    }
  },

  /**
   * Delete an issue comment from Supabase
   */
  async deleteIssueComment(id: string) {
    if (isOfflineModeActive()) return;
    const apiRes = await this.callApiSync("delete_issue_comment", { id });
    if (apiRes && apiRes.success) return;

    try {
      await supabase.from("issue_comments").delete().eq("id", id);
    } catch (err: any) {
      console.warn("Supabase deleteIssueComment notice:", err?.message || err);
    }
  },

  /**
   * Pull all workspace data from Supabase
   */
  async pullAllFromSupabase(workspaceId?: string) {
    if (isOfflineModeActive()) return null;
    // 1. Try server sync endpoint first
    const apiRes = await this.callApiSync("pull_all", {
      workspace_id: workspaceId || undefined,
    });
    if (apiRes && apiRes.success) {
      const mappedProjects = mapProjectsCollection({
        projects: apiRes.projects || [],
        milestones: apiRes.milestones || [],
        projectLinks: apiRes.projectLinks || [],
        projectMembers: apiRes.projectMembers || [],
        projectUpdates: apiRes.projectUpdates || [],
        activityLogs: apiRes.activityLogs || [],
      });

      const mappedIssues: Issue[] = (apiRes.issues || []).map((i: any) => ({
        id: i.id,
        identifier: i.identifier,
        internalId: i.internal_id,
        workspaceId: i.workspace_id,
        teamId: i.team_id || "team-1",
        parentIssueId: i.parent_issue_id || null,
        projectId: i.project_id,
        milestoneId: i.milestone_id || null,
        assigneeId: i.assignee_id,
        creatorId: i.creator_id,
        title: i.title,
        description: i.description || "",
        status: i.status || "todo",
        priority: i.priority || "none",
        dueDate: i.due_date,
        dueTime: i.due_time,
        reminderDate: i.reminder_date,
        reminderTime: i.reminder_time,
        recurrence: (i.recurrence && i.recurrence.startsWith("cron:")) ? "custom" : (i.recurrence || "none"),
        recurrenceDays: i.recurrence_days || [],
        recurrenceInterval: i.recurrence_interval ?? null,
        cronExpression: (i.recurrence && i.recurrence.startsWith("cron:")) ? i.recurrence.replace("cron:", "") : null,
        cronHumanReadable: (i.recurrence && i.recurrence.startsWith("cron:")) ? describeCron(i.recurrence.replace("cron:", "")) : null,
        eisenhowerQuadrant: i.eisenhower_quadrant,
        labels: i.labels || [],
        tags: i.tags || [],
        estimate: i.estimate,
        sortOrder: i.sort_order,
        blockedByIds: Array.isArray(i.blocked_by_ids) ? i.blocked_by_ids : [],
        attachments: Array.isArray(i.attachments)
          ? i.attachments.map((att: any) => ({
              ...att,
              url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
            }))
          : [],
        prUrl: i.pr_url || null,
        completedAt: i.completed_at,
        createdAt: i.created_at,
        updatedAt: i.updated_at,
      }));

      const mappedIssueComments: IssueComment[] = (apiRes.issueComments || []).map((c: any) => ({
        id: c.id,
        issueId: c.issue_id,
        workspaceId: c.workspace_id,
        authorId: c.author_id || "",
        authorName: c.author_name || trStatic("Collaborator", "Collaboratore"),
        body: c.body || "",
        attachments: Array.isArray(c.attachments)
          ? c.attachments.map((att: any) => ({
              ...att,
              url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
            }))
          : [],
        source: c.source || "user",
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      }));

      const mappedWorkspaces: Workspace[] = (apiRes.workspaces || []).map((w: any) =>
        mapWorkspaceRow(w)
      );

      const mappedHabits: Habit[] = (apiRes.habits || []).map((h: any) => ({
        id: h.id,
        workspaceId: h.workspace_id,
        accountId: h.account_id,
        title: h.title,
        category: h.category || "General",
        icon: h.icon || "flame",
        color: h.color || "#5e6ad2",
        frequency: h.frequency || "daily",
        targetDays: h.target_days || [1, 2, 3, 4, 5, 6, 7],
        completedDates: h.completed_dates || [],
        streak: h.streak || 0,
        createdAt: h.created_at,
      }));

      const mappedTags: Tag[] = (apiRes.tags || []).map((t: any) => ({
        id: t.id,
        workspaceId: t.workspace_id,
        name: t.name,
        color: t.color || "#5e6ad2",
        description: t.description || "",
      }));

      const mappedFolders: ProjectFolder[] = (apiRes.folders || []).map((f: any) => ({
        id: f.id,
        workspaceId: f.workspace_id,
        name: f.name,
        icon: f.icon || "folder",
        color: f.color || "#5e6ad2",
        createdAt: f.created_at,
      }));

      const mappedIssueLists: IssueList[] = (apiRes.issueLists || []).map((l: any) => ({
        id: l.id,
        workspaceId: l.workspace_id,
        name: l.name,
        color: l.color || "#5e6ad2",
        icon: l.icon || undefined,
        filters: l.filters || {},
        sortBy: l.sort_by || "createdAt",
        sortDir: l.sort_dir || "desc",
        createdAt: l.created_at,
        updatedAt: l.updated_at,
      }));

      const mappedPomodoros: PomodoroSession[] = (apiRes.pomodoroSessions || []).map((s: any) => ({
        id: s.id,
        workspaceId: s.workspace_id,
        issueId: s.issue_id || null,
        duration: s.duration,
        type: s.type || "focus",
        completedAt: s.completed_at,
      }));

      const mappedAccounts: Account[] = (apiRes.accounts || []).map((a: any) => ({
        id: a.id,
        identifier: a.identifier,
        internalId: a.internal_id || a.internalId,
        name: a.name,
        username: a.username,
        email: a.email || "",
        avatarUrl: normalizeStoredMediaUrl(a.avatar_url ?? a.avatarUrl),
        coverUrl: normalizeStoredMediaUrl(a.cover_url ?? a.coverUrl),
        coverGradient: a.cover_gradient ?? a.coverGradient ?? null,
        role: a.workspaceRole || a.workspace_role || a.role || "member",
        department: a.department ?? null,
        title: a.title ?? null,
        bio: a.bio ?? null,
        location: a.location ?? null,
        timezone: a.timezone ?? null,
        phone: a.phone ?? null,
        github: a.github ?? null,
        twitter: a.twitter ?? null,
        website: a.website ?? null,
        availabilityStatus: a.availability_status ?? a.availabilityStatus ?? "online",
        statusText: a.status_text ?? a.statusText ?? null,
        lastSeenAt: a.last_seen_at ?? a.lastSeenAt ?? null,
        workspaces: a.workspaces || [],
        activeWorkspaceId: a.active_workspace_id || a.activeWorkspaceId,
        createdAt: a.created_at || a.createdAt || new Date().toISOString(),
      }));

      return {
        scopedWorkspaceIds: Array.isArray(apiRes.scopedWorkspaceIds)
          ? (apiRes.scopedWorkspaceIds as string[])
          : workspaceId
            ? [workspaceId]
            : mappedWorkspaces.map((w) => w.id),
        workspaces: mappedWorkspaces,
        projects: mappedProjects,
        issues: mappedIssues,
        issueComments: mappedIssueComments,
        habits: mappedHabits,
        tags: mappedTags,
        folders: mappedFolders,
        issueLists: mappedIssueLists,
        pomodoroSessions: mappedPomodoros,
        accounts: mappedAccounts,
      };
    }

    // Direct Supabase fallback
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        return null;
      }

      // Query account ID first, because workspace_members references account_id, not auth user.id
      let effectiveAccountId = user.id;
      if (user.email) {
        const { data: userAccount } = await supabase
          .from("accounts")
          .select("id")
          .ilike("email", user.email)
          .maybeSingle();
        if (userAccount?.id) {
          effectiveAccountId = userAccount.id;
        }
      }

      // Query workspaces where user is an explicit member
      const { data: memberships } = await supabase
        .from("workspace_members")
        .select("workspace_id, role")
        .or(`account_id.eq.${effectiveAccountId},account_id.eq.${user.id}`);

      const roleByWsId = new Map<string, Workspace["role"]>(
        (memberships || []).map((m: any) => [m.workspace_id, (m.role as Workspace["role"]) || "member"])
      );
      const userWsIds = (memberships || []).map((m: any) => m.workspace_id);
      if (userWsIds.length === 0) {
        return {
          workspaces: [],
          projects: [],
          issues: [],
          habits: [],
          tags: [],
          folders: [],
          accounts: [],
        };
      }

      const targetWsIds = workspaceId && userWsIds.includes(workspaceId) ? [workspaceId] : userWsIds;

      const [
        { data: workspaces },
        { data: projects },
        { data: projectMembers },
        { data: milestones },
        { data: issues },
        { data: habits },
        { data: tags },
        { data: folders },
        { data: issueLists },
        { data: pomodoroSessions },
        { data: accounts },
        { data: projectLinks },
        { data: projectClients },
        { data: projectUpdates },
        { data: activityLogs },
        { data: issueComments },
      ] = await Promise.all([
        supabase.from("workspaces").select("*").in("id", userWsIds),
        supabase.from("projects").select("*").in("workspace_id", targetWsIds),
        supabase.from("project_members").select("*"),
        supabase.from("project_milestones").select("*").order("sort_order", { ascending: true }).order("target_date", { ascending: true }),
        supabase.from("issues").select("*").in("workspace_id", targetWsIds),
        supabase.from("habits").select("*").in("workspace_id", targetWsIds),
        supabase.from("tags").select("*").in("workspace_id", targetWsIds),
        supabase.from("project_folders").select("*").in("workspace_id", targetWsIds),
        supabase.from("issue_lists").select("*").in("workspace_id", targetWsIds),
        supabase.from("pomodoro_sessions").select("*").in("workspace_id", targetWsIds).order("completed_at", { ascending: false }).limit(200),
        supabase.from("accounts").select("*"),
        supabase.from("project_links").select("*"),
        supabase.from("project_clients").select("project_id, client_id").in("workspace_id", targetWsIds),
        supabase.from("project_updates").select("*").in("workspace_id", targetWsIds).order("created_at", { ascending: false }).limit(200),
        supabase.from("activity_logs").select("*").in("workspace_id", targetWsIds).order("created_at", { ascending: false }).limit(250),
        supabase.from("issue_comments").select("*").in("workspace_id", targetWsIds).order("created_at", { ascending: true }).limit(500),
      ]);

      const mappedProjects = mapProjectsCollection({
        projects: projects || [],
        milestones: milestones || [],
        projectLinks: projectLinks || [],
        projectClients: projectClients || [],
        projectMembers: projectMembers || [],
        projectUpdates: projectUpdates || [],
        activityLogs: activityLogs || [],
      });

      const mappedIssues: Issue[] = (issues || []).map((i: any) => ({
        id: i.id,
        identifier: i.identifier,
        internalId: i.internal_id,
        workspaceId: i.workspace_id,
        teamId: i.team_id || "team-1",
        parentIssueId: i.parent_issue_id || null,
        projectId: i.project_id,
        milestoneId: i.milestone_id || null,
        assigneeId: i.assignee_id,
        creatorId: i.creator_id,
        title: i.title,
        description: i.description || "",
        status: i.status || "todo",
        priority: i.priority || "none",
        dueDate: i.due_date,
        dueTime: i.due_time,
        reminderDate: i.reminder_date,
        reminderTime: i.reminder_time,
        recurrence: (i.recurrence && i.recurrence.startsWith("cron:")) ? "custom" : (i.recurrence || "none"),
        recurrenceDays: i.recurrence_days || [],
        recurrenceInterval: i.recurrence_interval ?? null,
        cronExpression: (i.recurrence && i.recurrence.startsWith("cron:")) ? i.recurrence.replace("cron:", "") : null,
        cronHumanReadable: (i.recurrence && i.recurrence.startsWith("cron:")) ? describeCron(i.recurrence.replace("cron:", "")) : null,
        eisenhowerQuadrant: i.eisenhower_quadrant,
        labels: i.labels || [],
        tags: i.tags || [],
        estimate: i.estimate,
        sortOrder: i.sort_order,
        blockedByIds: Array.isArray(i.blocked_by_ids) ? i.blocked_by_ids : [],
        attachments: Array.isArray(i.attachments)
          ? i.attachments.map((att: any) => ({
              ...att,
              url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
            }))
          : [],
        prUrl: i.pr_url || null,
        completedAt: i.completed_at,
        createdAt: i.created_at,
        updatedAt: i.updated_at,
      }));

      const mappedIssueComments: IssueComment[] = (issueComments || []).map((c: any) => ({
        id: c.id,
        issueId: c.issue_id,
        workspaceId: c.workspace_id,
        authorId: c.author_id || "",
        authorName: c.author_name || trStatic("Collaborator", "Collaboratore"),
        body: c.body || "",
        attachments: Array.isArray(c.attachments)
          ? c.attachments.map((att: any) => ({
              ...att,
              url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
            }))
          : [],
        source: c.source || "user",
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      }));

      const mappedWorkspaces: Workspace[] = (workspaces || []).map((w: any) =>
        mapWorkspaceRow(w, roleByWsId.get(w.id) || "member")
      );

      const mappedHabits: Habit[] = (habits || []).map((h: any) => ({
        id: h.id,
        workspaceId: h.workspace_id,
        accountId: h.account_id,
        title: h.title,
        category: h.category || "General",
        icon: h.icon || "flame",
        color: h.color || "#5e6ad2",
        frequency: h.frequency || "daily",
        targetDays: h.target_days || [1, 2, 3, 4, 5, 6, 7],
        completedDates: h.completed_dates || [],
        streak: h.streak || 0,
        createdAt: h.created_at,
      }));

      const mappedTags: Tag[] = (tags || []).map((t: any) => ({
        id: t.id,
        workspaceId: t.workspace_id,
        name: t.name,
        color: t.color || "#5e6ad2",
        description: t.description || "",
      }));

      const mappedFolders: ProjectFolder[] = (folders || []).map((f: any) => ({
        id: f.id,
        workspaceId: f.workspace_id,
        name: f.name,
        icon: f.icon || "folder",
        color: f.color || "#5e6ad2",
        createdAt: f.created_at,
      }));

      const mappedIssueLists: IssueList[] = (issueLists || []).map((l: any) => ({
        id: l.id,
        workspaceId: l.workspace_id,
        name: l.name,
        color: l.color || "#5e6ad2",
        icon: l.icon || undefined,
        filters: l.filters || {},
        sortBy: l.sort_by || "createdAt",
        sortDir: l.sort_dir || "desc",
        createdAt: l.created_at,
        updatedAt: l.updated_at,
      }));

      const mappedPomodoros: PomodoroSession[] = (pomodoroSessions || []).map((s: any) => ({
        id: s.id,
        workspaceId: s.workspace_id,
        issueId: s.issue_id || null,
        duration: s.duration,
        type: s.type || "focus",
        completedAt: s.completed_at,
      }));

      let cachedAccounts: Account[] = [];
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("chrono_app_store_v8");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.state?.accounts) {
              cachedAccounts = parsed.state.accounts;
            }
          }
        } catch {}
      }

      const mappedAccounts: Account[] = (accounts || []).map((a: any) => {
        const localAcc = cachedAccounts.find((c) => c.id === a.id);
        return {
          id: a.id,
          identifier: a.identifier || localAcc?.identifier,
          internalId: a.internal_id || a.internalId || localAcc?.internalId,
          name: a.name || localAcc?.name,
          username: a.username || localAcc?.username,
          email: a.email || localAcc?.email,
          avatarUrl: normalizeStoredMediaUrl(a.avatar_url !== undefined ? a.avatar_url : (localAcc?.avatarUrl || null)),
          role: a.role || localAcc?.role || "member",
          workspaces: a.workspaces || localAcc?.workspaces || [],
          activeWorkspaceId: a.active_workspace_id || a.activeWorkspaceId || localAcc?.activeWorkspaceId,
          coverUrl: normalizeStoredMediaUrl(a.cover_url !== undefined ? a.cover_url : (localAcc?.coverUrl || null)),
          coverGradient: a.cover_gradient !== undefined ? a.cover_gradient : (localAcc?.coverGradient || null),
          department: a.department !== undefined ? a.department : (localAcc?.department || null),
          title: a.title !== undefined ? a.title : (localAcc?.title || null),
          bio: a.bio !== undefined ? a.bio : (localAcc?.bio || null),
          location: a.location !== undefined ? a.location : (localAcc?.location || null),
          timezone: a.timezone !== undefined ? a.timezone : (localAcc?.timezone || null),
          phone: a.phone !== undefined ? a.phone : (localAcc?.phone || null),
          github: a.github !== undefined ? a.github : (localAcc?.github || null),
          twitter: a.twitter !== undefined ? a.twitter : (localAcc?.twitter || null),
          website: a.website !== undefined ? a.website : (localAcc?.website || null),
          availabilityStatus:
            a.availability_status !== undefined
              ? a.availability_status
              : (localAcc?.availabilityStatus || "online"),
          statusText:
            a.status_text !== undefined ? a.status_text : (localAcc?.statusText || null),
          lastSeenAt:
            a.last_seen_at !== undefined ? a.last_seen_at : (localAcc?.lastSeenAt || null),
          createdAt: a.created_at || a.createdAt || localAcc?.createdAt || new Date().toISOString(),
        };
      });

      return {
        scopedWorkspaceIds: targetWsIds,
        workspaces: mappedWorkspaces,
        projects: mappedProjects,
        issues: mappedIssues,
        issueComments: mappedIssueComments,
        habits: mappedHabits,
        tags: mappedTags,
        folders: mappedFolders,
        issueLists: mappedIssueLists,
        pomodoroSessions: mappedPomodoros,
        accounts: mappedAccounts,
      };
    } catch (err) {
      console.warn("Supabase pull warning:", err);
      return null;
    }
  },

  /**
   * Push full local state to Supabase
   */
  async pushAllToSupabase(data: {
    workspaces: Workspace[];
    accounts: Account[];
    projects: Project[];
    issues: Issue[];
    habits: Habit[];
    tags: Tag[];
    folders: ProjectFolder[];
    issueLists?: IssueList[];
    pomodoroSessions?: PomodoroSession[];
    workspaceId: string;
  }) {
    try {
      if (isOfflineModeActive()) {
        return {
          success: false,
          error: trStatic("Local offline mode is active.", "Modalità locale offline attiva."),
        };
      }
      const wsRows = data.workspaces.map((w) => this.formatWorkspaceRow(w));
      const projRows = data.projects.map((p) => this.formatProjectRow(p, data.workspaceId));
      const projectClientRows = data.projects.flatMap((project) =>
        (project.clientIds ?? (project.clientId ? [project.clientId] : [])).map((clientId) => ({
          project_id: project.id,
          client_id: clientId,
          workspace_id: project.workspaceId || data.workspaceId,
        }))
      );
      const issueRows = data.issues.map((i) => this.formatIssueRow(i, data.workspaceId));
      const habitRows = (data.habits || []).map((h) => this.formatHabitRow(h, data.workspaceId));
      const tagRows = (data.tags || []).map((t) => this.formatTagRow(t, data.workspaceId));
      const folderRows = (data.folders || []).map((f) => this.formatFolderRow(f, data.workspaceId));
      const issueListRows = (data.issueLists || []).map((l) => this.formatIssueListRow(l, data.workspaceId));
      const pomodoroRows = (data.pomodoroSessions || []).map((s) => this.formatPomodoroRow(s, data.workspaceId));

      const milestoneRows: any[] = [];
      data.projects.forEach((p) => {
        (p.milestones || []).forEach((m) => {
          milestoneRows.push(this.formatMilestoneRow(m, p.id));
        });
      });

      const apiRes = await this.callApiSync("bulk_sync", {
        workspaces: wsRows,
        projects: projRows,
        projectClients: projectClientRows,
        milestones: milestoneRows,
        issues: issueRows,
        habits: habitRows,
        tags: tagRows,
        folders: folderRows,
        issueLists: issueListRows,
        pomodoroSessions: pomodoroRows,
      });

      if (apiRes && apiRes.success) {
        return { success: true };
      }

      // Fallback
      if (wsRows.length > 0) await supabase.from("workspaces").upsert(wsRows);
      if (folderRows.length > 0) await supabase.from("project_folders").upsert(folderRows);
      if (projRows.length > 0) await supabase.from("projects").upsert(projRows);
      if (projectClientRows.length > 0) {
        const { error: projectClientsError } = await supabase
          .from("project_clients")
          .upsert(projectClientRows, { onConflict: "project_id,client_id" });
        if (projectClientsError) {
          return { success: false, error: projectClientsError.message };
        }
      }
      if (milestoneRows.length > 0) await supabase.from("project_milestones").upsert(milestoneRows);
      if (issueRows.length > 0) await supabase.from("issues").upsert(issueRows);
      if (habitRows.length > 0) await supabase.from("habits").upsert(habitRows);
      if (tagRows.length > 0) await supabase.from("tags").upsert(tagRows);
      if (issueListRows.length > 0) await supabase.from("issue_lists").upsert(issueListRows);
      if (pomodoroRows.length > 0) await supabase.from("pomodoro_sessions").upsert(pomodoroRows);

      return { success: true };
    } catch (err: any) {
      console.warn("Supabase push error:", err);
      return { success: false, error: err.message };
    }
  },

  /**
   * General syncRecord helper for backwards compatibility
   */
  async syncRecord(table: string, action: "upsert" | "delete", record: any) {
    if (isOfflineModeActive()) {
      return;
    }
    // Ignore non-existent tables safely
    if (table === "timeline_events" || table === "trash") {
      return;
    }
    try {
      if (action === "upsert") {
        await supabase.from(table).upsert(record);
      } else if (action === "delete") {
        await supabase.from(table).delete().eq("id", record.id);
      }
    } catch (err) {
      console.warn(`Supabase background sync notice for ${table}:`, err);
    }
  },

  /**
   * Subscribe to Postgres Realtime Changes across projects, issues, workspaces, invitations, members and notifications
   */
  subscribeToRealtime(
    onProjectChange: (type: "INSERT" | "UPDATE" | "DELETE", row: any) => void,
    onIssueChange: (type: "INSERT" | "UPDATE" | "DELETE", row: any) => void,
    onWorkspaceChange: (type: "INSERT" | "UPDATE" | "DELETE", row: any) => void,
    onInviteChange?: (type: "INSERT" | "UPDATE" | "DELETE", row: any) => void,
    onMemberChange?: (type: "INSERT" | "UPDATE" | "DELETE", row: any) => void,
    onNotificationChange?: (type: "INSERT" | "UPDATE" | "DELETE", row: any) => void,
    onAnyChange?: (table: string, type: "INSERT" | "UPDATE" | "DELETE", row: any) => void
  ) {
    const channel = supabase
      .channel("chrono-global-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "projects" },
        (payload) => {
          onProjectChange(payload.eventType as any, payload.new || payload.old);
          onAnyChange?.("projects", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "issues" },
        (payload) => {
          onIssueChange(payload.eventType as any, payload.new || payload.old);
          onAnyChange?.("issues", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workspaces" },
        (payload) => {
          onWorkspaceChange(payload.eventType as any, payload.new || payload.old);
          onAnyChange?.("workspaces", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workspace_invitations" },
        (payload) => {
          onInviteChange?.(payload.eventType as any, payload.new || payload.old);
          onAnyChange?.("workspace_invitations", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workspace_members" },
        (payload) => {
          onMemberChange?.(payload.eventType as any, payload.new || payload.old);
          onAnyChange?.("workspace_members", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workspace_notifications" },
        (payload) => {
          onNotificationChange?.(payload.eventType as any, payload.new || payload.old);
          onAnyChange?.("workspace_notifications", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_milestones" },
        (payload) => {
          onAnyChange?.("project_milestones", payload.eventType as any, payload.new || payload.old);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "habits" },
        (payload) => {
          onAnyChange?.("habits", payload.eventType as any, payload.new || payload.old);
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          console.log("[Supabase Realtime] Streaming active across all tables.");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
