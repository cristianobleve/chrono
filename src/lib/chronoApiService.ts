import { randomBytes } from "crypto";
import {
  type AuthenticatedApiContext,
  getDefaultTeamId,
  getNextIssueIdentifier,
  getNextProjectIdentifier,
  slugifyName,
} from "./apiAuth";
import { matchProjectVisuals } from "./projectIconMatcher";
import { getSupabaseAdmin } from "./supabaseStorage";
import {
  normalizeProjectMediaFields,
  normalizeStoredMediaUrl,
  rewriteLegacyMediaUrlsInText,
} from "./mediaUrl";

export type ProjectUpdateHealth = "on_track" | "at_risk" | "off_track";

export interface SyncMilestoneInput {
  id?: string;
  name: string;
  targetDate?: string | null;
  completed?: boolean;
  sortOrder?: number;
}

export interface SyncLinkInput {
  id?: string;
  title: string;
  url: string;
  category?: string;
}

export interface SyncIssueInput {
  id?: string;
  identifier?: string;
  externalRef?: string;
  title: string;
  description?: string | null;
  status?: "backlog" | "todo" | "in_progress" | "done" | "canceled";
  priority?: "urgent" | "high" | "medium" | "low" | "none";
  assigneeId?: string | null;
  milestoneId?: string | null;
  milestoneName?: string | null;
  parentIssueId?: string | null;
  parentExternalRef?: string | null;
  estimate?: number | null;
  dueDate?: string | null;
  labels?: string[];
  tags?: string[];
  quadrant?: "q1" | "q2" | "q3" | "q4" | null;
  blockedByIds?: string[];
  prUrl?: string | null;
  attachments?: any[];
}

export function normalizeRepoUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Convert SSH git@github.com:owner/repo.git to https://github.com/owner/repo
  const sshMatch = cleaned.match(/^git@([^:]+):(.+)$/i);
  if (sshMatch) {
    cleaned = `https://${sshMatch[1]}/${sshMatch[2]}`;
  }
  cleaned = cleaned.replace(/\.git$/i, "").replace(/\/+$/, "");
  return cleaned;
}

export function deriveExternalRefFromRepoOrPath(repoUrl?: string | null, localPath?: string | null, fallbackName?: string): string | null {
  const normalizedRepo = normalizeRepoUrl(repoUrl);
  if (normalizedRepo) {
    try {
      const parsed = new URL(normalizedRepo);
      const repoPath = parsed.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
      if (repoPath) {
        return `repo:${parsed.hostname.toLowerCase()}/${repoPath}`;
      }
    } catch {
      // Ignore invalid URL and continue fallback chain
    }
  }
  if (localPath && localPath.trim()) {
    const baseName = localPath.trim().replace(/[/\\]+$/, "").split(/[/\\]/).pop() || "";
    if (baseName) {
      return `local:${slugifyName(baseName, "workspace")}`;
    }
  }
  if (fallbackName && fallbackName.trim()) {
    return `local:${slugifyName(fallbackName, "project")}`;
  }
  return null;
}

function quotePostgrestValue(val: string): string {
  return `"${val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export interface ProjectSummaryLookup {
  id: string;
  identifier: string | null;
  name: string;
  client_id?: string | null;
}

export async function findProjectInWorkspace(workspaceId: string, ref: string) {
  const supabase = getSupabaseAdmin();
  const cleanRef = ref.trim();
  if (!cleanRef) return null;

  const q = quotePostgrestValue(cleanRef);
  const { data } = await supabase
    .from("projects")
    .select("*")
    .eq("workspace_id", workspaceId)
    .or(`id.eq.${q},slug.eq.${q},identifier.eq.${q},external_ref.eq.${q}`)
    .limit(1)
    .maybeSingle();

  return data ? normalizeProjectMediaFields(data) : null;
}

export async function findProjectSummaryInWorkspace(
  workspaceId: string,
  ref: string
): Promise<ProjectSummaryLookup | null> {
  const supabase = getSupabaseAdmin();
  const cleanRef = ref.trim();
  if (!cleanRef) return null;

  const q = quotePostgrestValue(cleanRef);
  const { data } = await supabase
    .from("projects")
    .select("id, identifier, name, client_id")
    .eq("workspace_id", workspaceId)
    .or(`id.eq.${q},slug.eq.${q},identifier.eq.${q},external_ref.eq.${q}`)
    .limit(1)
    .maybeSingle();

  return data
    ? {
        id: String(data.id),
        identifier: data.identifier ? String(data.identifier) : null,
        name: String(data.name || ""),
        client_id: data.client_id ? String(data.client_id) : null,
      }
    : null;
}

export async function findIssueInWorkspace(workspaceId: string, ref: string) {
  const supabase = getSupabaseAdmin();
  const cleanRef = ref.trim();
  if (!cleanRef) return null;

  const q = quotePostgrestValue(cleanRef);
  const { data } = await supabase
    .from("issues")
    .select("*")
    .eq("workspace_id", workspaceId)
    .or(`id.eq.${q},identifier.eq.${q},external_ref.eq.${q}`)
    .limit(1)
    .maybeSingle();

  return data;
}

export async function resolveWorkspaceProjectMatch(
  workspaceId: string,
  params: {
    projectId?: string | null;
    externalRef?: string | null;
    repoUrl?: string | null;
    slug?: string | null;
    name?: string | null;
  }
) {
  const supabase = getSupabaseAdmin();

  if (params.projectId) {
    const direct = await findProjectInWorkspace(workspaceId, params.projectId);
    if (direct) return direct;
  }

  if (params.externalRef) {
    const { data } = await supabase
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("external_ref", params.externalRef.trim())
      .maybeSingle();
    if (data) return data;
  }

  const normalizedRepo = normalizeRepoUrl(params.repoUrl);
  if (normalizedRepo) {
    const { data: byRepo } = await supabase
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("repo_url", normalizedRepo)
      .maybeSingle();
    if (byRepo) return byRepo;

    const { data: linkMatch } = await supabase
      .from("project_links")
      .select("project_id")
      .ilike("url", `${normalizedRepo}%`)
      .limit(1)
      .maybeSingle();

    if (linkMatch?.project_id) {
      const { data: linkedProj } = await supabase
        .from("projects")
        .select("*")
        .eq("id", linkMatch.project_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      if (linkedProj) return linkedProj;
    }
  }

  if (params.slug) {
    const { data: bySlug } = await supabase
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("slug", params.slug.trim())
      .maybeSingle();
    if (bySlug) return bySlug;
  }

  if (params.name) {
    const { data: byName } = await supabase
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .ilike("name", params.name.trim())
      .limit(1)
      .maybeSingle();
    if (byName) return byName;
  }

  return null;
}

async function ensureUniqueProjectSlug(workspaceId: string, desiredSlug: string): Promise<string> {
  const supabase = getSupabaseAdmin();
  const base = slugifyName(desiredSlug, "project");
  const { data: existing } = await supabase
    .from("projects")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("slug", base)
    .maybeSingle();

  if (!existing) return base;
  return `${base}-${randomBytes(2).toString("hex")}`;
}

export async function upsertProjectLinks(
  projectId: string,
  links: SyncLinkInput[],
  mode: "merge" | "replace" = "merge"
) {
  const supabase = getSupabaseAdmin();

  if (mode === "replace") {
    await supabase.from("project_links").delete().eq("project_id", projectId);
  }

  const { data: existingLinks } = await supabase
    .from("project_links")
    .select("id, url, title, category")
    .eq("project_id", projectId);

  const byUrl = new Map((existingLinks || []).map((l) => [l.url.replace(/\/+$/, "").toLowerCase(), l]));
  const toInsert: Array<{ id: string; project_id: string; title: string; url: string; category: string }> = [];

  for (const link of links) {
    const cleanUrl = (link.url || "").trim();
    if (!cleanUrl) continue;
    const key = cleanUrl.replace(/\/+$/, "").toLowerCase();
    const existing = byUrl.get(key);
    if (existing) {
      if (existing.title !== link.title || (link.category && existing.category !== link.category)) {
        await supabase
          .from("project_links")
          .update({ title: link.title, category: link.category || existing.category })
          .eq("id", existing.id);
      }
      continue;
    }

    const row = {
      id: link.id || `link-${randomBytes(4).toString("hex")}`,
      project_id: projectId,
      title: link.title || "Link",
      url: cleanUrl,
      category: link.category || (cleanUrl.includes("github.com") ? "github" : "web"),
    };
    byUrl.set(key, row);
    toInsert.push(row);
  }

  if (toInsert.length > 0) {
    await supabase.from("project_links").insert(toInsert);
  }
}

export async function upsertProjectRecord(
  auth: AuthenticatedApiContext,
  input: {
    id?: string;
    name: string;
    slug?: string;
    externalRef?: string | null;
    repoUrl?: string | null;
    summary?: string | null;
    description?: string | null;
    status?: "Planned" | "In Progress" | "Completed" | "Backlog" | "Paused" | "Canceled";
    priority?: "urgent" | "high" | "medium" | "low" | "none";
    startDate?: string | null;
    targetDate?: string | null;
    leadId?: string | null;
    folderId?: string | null;
    category?: string | null;
    icon?: string | null;
    iconBg?: string | null;
    iconColor?: string | null;
    coverUrl?: string | null;
    coverGradient?: string | null;
    links?: SyncLinkInput[];
  }
) {
  const supabase = getSupabaseAdmin();
  const normalizedRepo = normalizeRepoUrl(input.repoUrl);
  const externalRef =
    input.externalRef?.trim() ||
    deriveExternalRefFromRepoOrPath(normalizedRepo, null, input.name);

  const existing = await resolveWorkspaceProjectMatch(auth.workspaceId, {
    projectId: input.id,
    externalRef,
    repoUrl: normalizedRepo,
    slug: input.slug,
  });

  const now = new Date().toISOString();

  if (existing) {
    const updates: Record<string, any> = { updated_at: now };
    if (input.name !== undefined) updates.name = input.name;
    if (input.summary !== undefined) updates.summary = input.summary;
    if (input.description !== undefined) {
      updates.description = rewriteLegacyMediaUrlsInText(input.description);
    }
    if (input.status !== undefined) updates.status = input.status;
    if (input.priority !== undefined) updates.priority = input.priority;
    if (input.startDate !== undefined) updates.start_date = input.startDate;
    if (input.targetDate !== undefined) updates.target_date = input.targetDate;
    if (input.leadId !== undefined) updates.lead_id = input.leadId;
    if (input.folderId !== undefined) updates.folder_id = input.folderId;
    if (input.category !== undefined) updates.category = input.category;
    if (input.icon !== undefined) {
      updates.icon = input.icon === null ? null : normalizeStoredMediaUrl(input.icon) ?? input.icon;
    }
    if (input.iconBg !== undefined) {
      updates.icon_bg = input.iconBg === null ? null : normalizeStoredMediaUrl(input.iconBg) ?? input.iconBg;
    }
    if (input.iconColor !== undefined) updates.icon_color = input.iconColor;
    if (input.coverUrl !== undefined) {
      const normalizedCover = normalizeStoredMediaUrl(input.coverUrl);
      updates.cover_url = normalizedCover;
      if (normalizedCover) updates.cover_gradient = null;
    }
    if (input.coverGradient !== undefined) {
      updates.cover_gradient = input.coverGradient;
      if (input.coverGradient && !input.coverUrl) updates.cover_url = null;
    }
    if (externalRef && !existing.external_ref) updates.external_ref = externalRef;
    if (normalizedRepo && !existing.repo_url) updates.repo_url = normalizedRepo;

    const { data: updated, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", existing.id)
      .select()
      .single();

    if (error) throw new Error(error.message);

    const linksToMerge = [...(input.links || [])];
    if (normalizedRepo && !linksToMerge.some((l) => normalizeRepoUrl(l.url) === normalizedRepo)) {
      linksToMerge.push({
        title: "Repository",
        url: normalizedRepo,
        category: normalizedRepo.includes("github.com") ? "github" : "web",
      });
    }
    if (linksToMerge.length > 0) {
      await upsertProjectLinks(existing.id, linksToMerge, "merge");
    }

    return { created: false, project: normalizeProjectMediaFields(updated) };
  }

  const [teamId, identifier, uniqueSlug] = await Promise.all([
    getDefaultTeamId(auth.workspaceId),
    getNextProjectIdentifier(auth.workspaceId),
    ensureUniqueProjectSlug(auth.workspaceId, input.slug || input.name),
  ]);

  const visuals = matchProjectVisuals(input.name, input.summary);
  const id = input.id || `proj-${Date.now()}-${randomBytes(2).toString("hex")}`;

  const normalizedCoverUrl = input.coverUrl ? normalizeStoredMediaUrl(input.coverUrl) : null;
  const normalizedIcon = input.icon ? normalizeStoredMediaUrl(input.icon) ?? input.icon : visuals.icon;
  const normalizedIconBg = input.iconBg ? normalizeStoredMediaUrl(input.iconBg) ?? input.iconBg : visuals.iconBg;

  const newProjectRow = {
    id,
    identifier,
    internal_id: `prj_${id}`,
    workspace_id: auth.workspaceId,
    team_id: teamId,
    folder_id: input.folderId || null,
    name: input.name,
    slug: uniqueSlug,
    summary: input.summary ?? null,
    description: rewriteLegacyMediaUrlsInText(input.description ?? null),
    status: input.status || "In Progress",
    priority: input.priority || "medium",
    lead_id: input.leadId || auth.accountId,
    start_date: input.startDate || now,
    target_date: input.targetDate || null,
    icon: normalizedIcon,
    icon_bg: normalizedIconBg,
    icon_color: input.iconColor || visuals.iconColor,
    icon_shape: "squircle",
    cover_url: normalizedCoverUrl,
    cover_gradient: normalizedCoverUrl ? null : (input.coverGradient ?? visuals.coverGradient),
    category: input.category ?? null,
    external_ref: externalRef,
    repo_url: normalizedRepo,
    created_at: now,
    updated_at: now,
  };

  const { data: created, error } = await supabase
    .from("projects")
    .insert(newProjectRow)
    .select()
    .single();

  if (error) throw new Error(error.message);

  const initialLinks = [...(input.links || [])];
  if (normalizedRepo && !initialLinks.some((l) => normalizeRepoUrl(l.url) === normalizedRepo)) {
    initialLinks.push({
      title: "Repository",
      url: normalizedRepo,
      category: normalizedRepo.includes("github.com") ? "github" : "web",
    });
  }
  if (initialLinks.length > 0) {
    await upsertProjectLinks(created.id, initialLinks, "merge");
  }

  return { created: true, project: normalizeProjectMediaFields(created) };
}

export async function upsertMilestonesBatch(
  projectId: string,
  milestones: SyncMilestoneInput[]
) {
  if (!milestones || milestones.length === 0) return [];
  const supabase = getSupabaseAdmin();

  const { data: existingRows } = await supabase
    .from("project_milestones")
    .select("*")
    .eq("project_id", projectId)
    .order("sort_order", { ascending: true });

  const byId = new Map((existingRows || []).map((m) => [m.id, m]));
  const byName = new Map((existingRows || []).map((m) => [m.name.trim().toLowerCase(), m]));
  const now = new Date().toISOString();
  const saved: any[] = [];

  for (let i = 0; i < milestones.length; i++) {
    const item = milestones[i];
    if (!item.name || !item.name.trim()) continue;
    const matched =
      (item.id ? byId.get(item.id) : undefined) ||
      byName.get(item.name.trim().toLowerCase());

    if (matched) {
      const updates: Record<string, any> = {
        name: item.name.trim(),
        updated_at: now,
      };
      if (item.targetDate !== undefined) updates.target_date = item.targetDate;
      if (item.completed !== undefined) updates.completed = Boolean(item.completed);
      if (item.sortOrder !== undefined) updates.sort_order = item.sortOrder;

      const { data, error } = await supabase
        .from("project_milestones")
        .update(updates)
        .eq("id", matched.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      saved.push(data);
    } else {
      const row = {
        id: item.id || `ms-${randomBytes(4).toString("hex")}`,
        project_id: projectId,
        name: item.name.trim(),
        target_date: item.targetDate ?? null,
        completed: Boolean(item.completed),
        sort_order: item.sortOrder ?? (existingRows?.length || 0) + i + 1,
        created_at: now,
        updated_at: now,
      };
      const { data, error } = await supabase
        .from("project_milestones")
        .insert(row)
        .select()
        .single();
      if (error) throw new Error(error.message);
      byName.set(row.name.toLowerCase(), data);
      saved.push(data);
    }
  }

  return saved;
}

export async function upsertIssuesBatch(
  auth: AuthenticatedApiContext,
  defaultProjectId: string | null,
  issuesInput: SyncIssueInput[]
) {
  if (!issuesInput || issuesInput.length === 0) return [];
  const supabase = getSupabaseAdmin();

  const teamId = await getDefaultTeamId(auth.workspaceId);

  // Build milestone lookup by name for convenience
  const milestoneIdByName = new Map<string, string>();
  if (defaultProjectId) {
    const { data: msRows } = await supabase
      .from("project_milestones")
      .select("id, name")
      .eq("project_id", defaultProjectId);
    for (const m of msRows || []) {
      milestoneIdByName.set(m.name.trim().toLowerCase(), m.id);
    }
  }

  // Load existing issues for matching by id, identifier, or external_ref
  const { data: existingIssues } = await supabase
    .from("issues")
    .select("id, identifier, external_ref, status")
    .eq("workspace_id", auth.workspaceId);

  const byId = new Map((existingIssues || []).map((i) => [i.id, i]));
  const byIdentifier = new Map((existingIssues || []).map((i) => [i.identifier.toUpperCase(), i]));
  const byExternalRef = new Map<string, { id: string; identifier: string; external_ref: string | null; status: string }>();
  let maxIssueNum = 0;

  for (const row of existingIssues || []) {
    if (row.external_ref) byExternalRef.set(row.external_ref, row);
    const m = typeof row.identifier === "string" ? row.identifier.match(/^CHR-(\d+)$/i) : null;
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxIssueNum) maxIssueNum = n;
    }
  }

  const now = new Date().toISOString();
  const results: any[] = [];

  // Pass 1: upsert all issues (resolving parent_issue_id when parent already exists)
  const pendingParentLinks: Array<{ issueId: string; parentExternalRef: string }> = [];

  for (const item of issuesInput) {
    if (!item.title || !item.title.trim()) continue;

    const extRef = item.externalRef?.trim() || null;
    const matched =
      (item.id ? byId.get(item.id) : undefined) ||
      (item.identifier ? byIdentifier.get(item.identifier.toUpperCase()) : undefined) ||
      (extRef ? byExternalRef.get(extRef) : undefined);

    const resolvedMilestoneId =
      item.milestoneId !== undefined
        ? item.milestoneId
        : item.milestoneName
        ? milestoneIdByName.get(item.milestoneName.trim().toLowerCase()) || null
        : undefined;

    const resolvedParentId =
      item.parentIssueId !== undefined
        ? item.parentIssueId
        : item.parentExternalRef
        ? byExternalRef.get(item.parentExternalRef.trim())?.id || null
        : undefined;

    if (matched) {
      const updates: Record<string, any> = { updated_at: now };
      if (item.title !== undefined) updates.title = item.title.trim();
      if (item.description !== undefined) updates.description = item.description;
      if (item.status !== undefined) {
        updates.status = item.status;
        if (item.status === "done" && matched.status !== "done") {
          updates.completed_at = now;
        } else if (item.status !== "done") {
          updates.completed_at = null;
        }
      }
      if (item.priority !== undefined) updates.priority = item.priority;
      if (item.assigneeId !== undefined) updates.assignee_id = item.assigneeId;
      if (resolvedMilestoneId !== undefined) updates.milestone_id = resolvedMilestoneId;
      if (resolvedParentId !== undefined) updates.parent_issue_id = resolvedParentId;
      if (item.estimate !== undefined) updates.estimate = item.estimate;
      if (item.dueDate !== undefined) updates.due_date = item.dueDate;
      if (item.labels !== undefined) updates.labels = item.labels;
      if (item.tags !== undefined) updates.tags = item.tags;
      if (item.quadrant !== undefined) updates.eisenhower_quadrant = item.quadrant;
      if (item.prUrl !== undefined) updates.pr_url = item.prUrl ? item.prUrl.trim() : null;
      if (Array.isArray(item.blockedByIds)) {
        updates.blocked_by_ids = item.blockedByIds.filter((id) => typeof id === "string" && id !== matched.id);
      }
      if (Array.isArray(item.attachments)) {
        updates.attachments = item.attachments.map((att: any) => ({
          ...att,
          url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
        }));
      }
      if (defaultProjectId) updates.project_id = defaultProjectId;
      if (extRef && !matched.external_ref) updates.external_ref = extRef;

      const { data, error } = await supabase
        .from("issues")
        .update(updates)
        .eq("id", matched.id)
        .select()
        .single();

      if (error) throw new Error(error.message);
      results.push(data);
      if (item.parentExternalRef && !resolvedParentId) {
        pendingParentLinks.push({ issueId: data.id, parentExternalRef: item.parentExternalRef.trim() });
      }
    } else {
      maxIssueNum += 1;
      const id = item.id || `issue-${Date.now()}-${randomBytes(2).toString("hex")}`;
      const identifier = item.identifier || `CHR-${maxIssueNum}`;
      const status = item.status || "todo";

      const newRow = {
        id,
        identifier,
        internal_id: `iss_${id}`,
        workspace_id: auth.workspaceId,
        team_id: teamId,
        project_id: defaultProjectId,
        milestone_id: resolvedMilestoneId ?? null,
        parent_issue_id: resolvedParentId ?? null,
        assignee_id: item.assigneeId ?? auth.accountId,
        creator_id: auth.accountId,
        title: item.title.trim(),
        description: item.description ?? null,
        status,
        priority: item.priority || "medium",
        estimate: item.estimate ?? null,
        due_date: item.dueDate ?? null,
        labels: item.labels || [],
        tags: item.tags || [],
        eisenhower_quadrant: item.quadrant ?? null,
        blocked_by_ids: Array.isArray(item.blockedByIds) ? item.blockedByIds : [],
        attachments: Array.isArray(item.attachments)
          ? item.attachments.map((att: any) => ({
              ...att,
              url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
            }))
          : [],
        pr_url: item.prUrl ? item.prUrl.trim() : null,
        external_ref: extRef,
        completed_at: status === "done" ? now : null,
        created_at: now,
        updated_at: now,
      };

      const { data, error } = await supabase
        .from("issues")
        .insert(newRow)
        .select()
        .single();

      if (error) throw new Error(error.message);
      byId.set(data.id, data);
      byIdentifier.set(data.identifier.toUpperCase(), data);
      if (data.external_ref) byExternalRef.set(data.external_ref, data);
      results.push(data);

      if (item.parentExternalRef && !resolvedParentId) {
        pendingParentLinks.push({ issueId: data.id, parentExternalRef: item.parentExternalRef.trim() });
      }
    }
  }

  // Pass 2: link subtasks whose parents were created later in the same batch
  for (const link of pendingParentLinks) {
    const parent = byExternalRef.get(link.parentExternalRef);
    if (parent && parent.id !== link.issueId) {
      await supabase
        .from("issues")
        .update({ parent_issue_id: parent.id, updated_at: now })
        .eq("id", link.issueId);
    }
  }

  return results;
}

export async function createProjectUpdateRecord(
  auth: AuthenticatedApiContext,
  projectId: string,
  params: {
    body: string;
    status?: ProjectUpdateHealth;
    source?: "user" | "agent" | "hook";
    metadata?: Record<string, any>;
  }
) {
  const supabase = getSupabaseAdmin();
  const id = `upd-${Date.now()}-${randomBytes(2).toString("hex")}`;
  const status: ProjectUpdateHealth =
    params.status === "at_risk" || params.status === "off_track" ? params.status : "on_track";

  const { data, error } = await supabase
    .from("project_updates")
    .insert({
      id,
      workspace_id: auth.workspaceId,
      project_id: projectId,
      author_id: auth.accountId,
      status,
      body: params.body.trim(),
      source: params.source || (auth.authType === "api_key" ? "agent" : "user"),
      metadata: params.metadata || {},
      created_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function recordActivityLog(
  auth: AuthenticatedApiContext,
  params: {
    action: string;
    details?: string | null;
    projectId?: string | null;
    issueId?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    source?: "user" | "agent" | "hook";
    metadata?: Record<string, any>;
  }
) {
  const supabase = getSupabaseAdmin();
  await supabase.from("activity_logs").insert({
    workspace_id: auth.workspaceId,
    project_id: params.projectId ?? null,
    issue_id: params.issueId ?? null,
    user_id: auth.accountId,
    entity_type: params.entityType ?? null,
    entity_id: params.entityId ?? null,
    action: params.action,
    details: params.details ?? null,
    source: params.source || (auth.authType === "api_key" ? "agent" : "user"),
    metadata: params.metadata || {},
  });
}

export async function getProjectSnapshot(
  workspaceId: string,
  projectRef: string,
  options: { compact?: boolean } = {}
) {
  const project = await findProjectInWorkspace(workspaceId, projectRef);
  if (!project) return null;

  const supabase = getSupabaseAdmin();
  const [milestonesRes, linksRes, issuesRes, updatesRes, activitiesRes] = await Promise.all([
    supabase
      .from("project_milestones")
      .select("id, name, target_date, completed, sort_order")
      .eq("project_id", project.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("project_links")
      .select("id, title, url, category")
      .eq("project_id", project.id),
    supabase
      .from("issues")
      .select(
        options.compact
          ? "id, identifier, title, status, priority, milestone_id, parent_issue_id, external_ref, updated_at"
          : "*"
      )
      .eq("project_id", project.id)
      .order("created_at", { ascending: false })
      .limit(options.compact ? 40 : 200),
    supabase
      .from("project_updates")
      .select("id, status, body, source, metadata, author_id, created_at")
      .eq("project_id", project.id)
      .order("created_at", { ascending: false })
      .limit(options.compact ? 5 : 25),
    supabase
      .from("activity_logs")
      .select("id, action, details, source, issue_id, created_at")
      .eq("project_id", project.id)
      .order("created_at", { ascending: false })
      .limit(options.compact ? 10 : 30),
  ]);

  const milestones = milestonesRes.data || [];
  const issues: any[] = issuesRes.data || [];
  const doneIssues = issues.filter((i) => i.status === "done").length;
  const doneMilestones = milestones.filter((m) => m.completed).length;
  const totalItems = issues.length + milestones.length;
  const overallPct =
    totalItems > 0 ? Math.round(((doneIssues + doneMilestones) / totalItems) * 100) : 0;

  return {
    project,
    milestones,
    links: linksRes.data || [],
    issues,
    updates: updatesRes.data || [],
    activities: activitiesRes.data || [],
    metrics: {
      totalIssues: issues.length,
      openIssues: issues.filter((i) => i.status !== "done" && i.status !== "canceled").length,
      doneIssues,
      totalMilestones: milestones.length,
      completedMilestones: doneMilestones,
      overallPct,
    },
  };
}
