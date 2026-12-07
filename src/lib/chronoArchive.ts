import {
  Account,
  Habit,
  Issue,
  IssueList,
  PomodoroSession,
  Project,
  ProjectFolder,
  Tag,
  UserPreferences,
  Workspace,
} from "@/types";
import { isDesktopApp } from "./desktop";
import {
  getLocalAvatar,
  getLocalCover,
  saveLocalAvatar,
  saveLocalCover,
} from "./storage";

export const CHRONO_ARCHIVE_VERSION = 2;

export type ArchiveImportMode = "new_workspace" | "merge" | "replace";

export interface ChronoArchiveData {
  workspaces: Workspace[];
  projects: Project[];
  issues: Issue[];
  habits: Habit[];
  tags: Tag[];
  projectFolders: ProjectFolder[];
  issueLists: IssueList[];
  pomodoroSessions: PomodoroSession[];
  accounts?: Account[];
  preferences?: Partial<UserPreferences>;
}

export interface ChronoArchiveV2 {
  schemaVersion: number;
  app: "chrono";
  exportedAt: string;
  sourcePlatform: "desktop" | "web";
  scope: "workspace" | "all";
  sourceWorkspaceId?: string;
  data: ChronoArchiveData;
  media: Record<string, string>;
}

export interface ChronoArchivePreview {
  archive: ChronoArchiveV2;
  counts: {
    workspaces: number;
    projects: number;
    issues: number;
    habits: number;
    tags: number;
    folders: number;
    issueLists: number;
    pomodoros: number;
    media: number;
  };
  conflicts: {
    workspaces: number;
    projects: number;
    issues: number;
  };
}

export interface BuildArchiveOptions {
  scope: "workspace" | "all";
  workspaceId?: string;
  includeSecrets?: boolean;
  state: {
    workspaces: Workspace[];
    currentWorkspaceId: string;
    projects: Project[];
    issues: Issue[];
    habits: Habit[];
    tags: Tag[];
    projectFolders: ProjectFolder[];
    issueLists: IssueList[];
    pomodoro: { sessions?: PomodoroSession[] };
    accounts: Account[];
    preferences: UserPreferences;
  };
}

function sanitizePreferences(
  prefs: UserPreferences,
  includeSecrets: boolean
): Partial<UserPreferences> {
  if (includeSecrets) return { ...prefs };
  const sanitizedConfigs: UserPreferences["agentConfigs"] = {};
  if (prefs.agentConfigs) {
    for (const [key, cfg] of Object.entries(prefs.agentConfigs)) {
      const { apiKey: _removed, ...rest } = cfg;
      sanitizedConfigs[key] = rest as typeof cfg;
    }
  }
  return {
    ...prefs,
    geminiApiKey: undefined,
    apiKeys: undefined,
    agentConfigs: sanitizedConfigs,
  };
}

export async function buildChronoArchive(
  options: BuildArchiveOptions
): Promise<ChronoArchiveV2> {
  const { scope, state, includeSecrets = false } = options;
  const targetWsId = options.workspaceId || state.currentWorkspaceId;

  const workspaces =
    scope === "workspace"
      ? state.workspaces.filter((w) => w.id === targetWsId)
      : [...state.workspaces];

  const wsIds = new Set(workspaces.map((w) => w.id));
  const matchesScope = (wsId?: string) =>
    scope === "all" || !wsId || wsIds.has(wsId);

  const projects = state.projects.filter((p) => matchesScope(p.workspaceId));
  const issues = state.issues.filter((i) => matchesScope(i.workspaceId));
  const habits = state.habits.filter((h) => matchesScope(h.workspaceId));
  const tags = state.tags.filter((t) => matchesScope(t.workspaceId));
  const projectFolders = state.projectFolders.filter((f) =>
    matchesScope(f.workspaceId)
  );
  const issueLists = (state.issueLists || []).filter((l) =>
    matchesScope(l.workspaceId)
  );
  const pomodoroSessions = (state.pomodoro?.sessions || []).filter((s) =>
    matchesScope(s.workspaceId)
  );

  const media: Record<string, string> = {};
  const collectMediaRef = async (ref?: string | null) => {
    if (!ref) return;
    if (ref.startsWith("local-avatar:") && !media[ref]) {
      const id = ref.slice("local-avatar:".length);
      const val = await getLocalAvatar(id);
      if (val) media[ref] = val;
    } else if (ref.startsWith("local-cover:") && !media[ref]) {
      const id = ref.slice("local-cover:".length);
      const val = await getLocalCover(id);
      if (val) media[ref] = val;
    }
  };

  for (const acc of state.accounts || []) {
    await collectMediaRef(acc.avatarUrl);
    await collectMediaRef(acc.coverUrl);
  }
  for (const proj of projects) {
    await collectMediaRef(proj.coverUrl);
  }

  return {
    schemaVersion: CHRONO_ARCHIVE_VERSION,
    app: "chrono",
    exportedAt: new Date().toISOString(),
    sourcePlatform: isDesktopApp() ? "desktop" : "web",
    scope,
    sourceWorkspaceId: scope === "workspace" ? targetWsId : undefined,
    data: {
      workspaces,
      projects,
      issues,
      habits,
      tags,
      projectFolders,
      issueLists,
      pomodoroSessions,
      accounts: state.accounts,
      preferences: sanitizePreferences(state.preferences, includeSecrets),
    },
    media,
  };
}

export function parseAndPreviewChronoArchive(
  rawText: string,
  currentState: {
    workspaces: Workspace[];
    projects: Project[];
    issues: Issue[];
  }
): ChronoArchivePreview {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("File JSON non valido.");
  }

  let archive: ChronoArchiveV2;

  if (parsed.app === "chrono" && parsed.data) {
    archive = {
      schemaVersion: Number(parsed.schemaVersion) || CHRONO_ARCHIVE_VERSION,
      app: "chrono",
      exportedAt: parsed.exportedAt || new Date().toISOString(),
      sourcePlatform: parsed.sourcePlatform === "desktop" ? "desktop" : "web",
      scope: parsed.scope === "workspace" ? "workspace" : "all",
      sourceWorkspaceId: parsed.sourceWorkspaceId,
      data: {
        workspaces: Array.isArray(parsed.data.workspaces) ? parsed.data.workspaces : [],
        projects: Array.isArray(parsed.data.projects) ? parsed.data.projects : [],
        issues: Array.isArray(parsed.data.issues) ? parsed.data.issues : [],
        habits: Array.isArray(parsed.data.habits) ? parsed.data.habits : [],
        tags: Array.isArray(parsed.data.tags) ? parsed.data.tags : [],
        projectFolders: Array.isArray(parsed.data.projectFolders) ? parsed.data.projectFolders : [],
        issueLists: Array.isArray(parsed.data.issueLists) ? parsed.data.issueLists : [],
        pomodoroSessions: Array.isArray(parsed.data.pomodoroSessions) ? parsed.data.pomodoroSessions : [],
        accounts: Array.isArray(parsed.data.accounts) ? parsed.data.accounts : undefined,
        preferences: parsed.data.preferences,
      },
      media: parsed.media && typeof parsed.media === "object" ? parsed.media : {},
    };
  } else if (parsed.state && Array.isArray(parsed.state.workspaces)) {
    // Support raw Zustand persisted store JSON (chrono_app_store_v8)
    const st = parsed.state;
    archive = {
      schemaVersion: 1,
      app: "chrono",
      exportedAt: new Date().toISOString(),
      sourcePlatform: "web",
      scope: "all",
      data: {
        workspaces: st.workspaces || [],
        projects: st.projects || [],
        issues: st.issues || [],
        habits: st.habits || [],
        tags: st.tags || [],
        projectFolders: st.projectFolders || [],
        issueLists: st.issueLists || [],
        pomodoroSessions: st.pomodoro?.sessions || [],
        accounts: st.accounts,
        preferences: st.preferences,
      },
      media: {},
    };
  } else {
    throw new Error("Formato archivio Chrono non riconosciuto.");
  }

  const existingWsIds = new Set(currentState.workspaces.map((w) => w.id));
  const existingWsSlugs = new Set(currentState.workspaces.map((w) => w.slug));
  const existingProjIds = new Set(currentState.projects.map((p) => p.id));
  const existingProjSlugs = new Set(currentState.projects.map((p) => p.slug));
  const existingIssueIds = new Set(currentState.issues.map((i) => i.id));

  return {
    archive,
    counts: {
      workspaces: archive.data.workspaces.length,
      projects: archive.data.projects.length,
      issues: archive.data.issues.length,
      habits: archive.data.habits.length,
      tags: archive.data.tags.length,
      folders: archive.data.projectFolders.length,
      issueLists: archive.data.issueLists.length,
      pomodoros: archive.data.pomodoroSessions.length,
      media: Object.keys(archive.media).length,
    },
    conflicts: {
      workspaces: archive.data.workspaces.filter(
        (w) => existingWsIds.has(w.id) || existingWsSlugs.has(w.slug)
      ).length,
      projects: archive.data.projects.filter(
        (p) => existingProjIds.has(p.id) || existingProjSlugs.has(p.slug)
      ).length,
      issues: archive.data.issues.filter((i) => existingIssueIds.has(i.id)).length,
    },
  };
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function restoreArchiveMedia(media: Record<string, string>): Promise<void> {
  for (const [ref, dataUrl] of Object.entries(media || {})) {
    if (!dataUrl) continue;
    if (ref.startsWith("local-avatar:")) {
      const id = ref.slice("local-avatar:".length);
      await saveLocalAvatar(id, dataUrl);
    } else if (ref.startsWith("local-cover:")) {
      const id = ref.slice("local-cover:".length);
      await saveLocalCover(id, dataUrl);
    }
  }
}

function mergeByUpdatedAt<T extends { id: string; updatedAt?: string }>(
  existing: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const item of incoming) {
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else if (item.updatedAt && prev.updatedAt) {
      if (new Date(item.updatedAt).getTime() >= new Date(prev.updatedAt).getTime()) {
        map.set(item.id, item);
      }
    } else {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function computeImportedState(
  archive: ChronoArchiveV2,
  mode: ArchiveImportMode,
  currentState: {
    workspaces: Workspace[];
    workspace: Workspace;
    currentWorkspaceId: string;
    projects: Project[];
    issues: Issue[];
    habits: Habit[];
    tags: Tag[];
    projectFolders: ProjectFolder[];
    issueLists: IssueList[];
    pomodoro: { sessions?: PomodoroSession[] };
    preferences: UserPreferences;
  }
) {
  const now = new Date().toISOString();

  if (mode === "replace") {
    const workspaces =
      archive.data.workspaces.length > 0
        ? archive.data.workspaces
        : currentState.workspaces;
    const activeWs = workspaces[0] || currentState.workspace;
    return {
      workspaces,
      workspace: activeWs,
      currentWorkspaceId: activeWs.id,
      projects: archive.data.projects,
      issues: archive.data.issues,
      habits: archive.data.habits,
      tags: archive.data.tags,
      projectFolders: archive.data.projectFolders,
      issueLists: archive.data.issueLists,
      pomodoroSessions: archive.data.pomodoroSessions,
      preferences: archive.data.preferences
        ? { ...currentState.preferences, ...archive.data.preferences }
        : currentState.preferences,
    };
  }

  if (mode === "merge") {
    const workspaces = mergeByUpdatedAt(
      currentState.workspaces,
      archive.data.workspaces
    );
    const activeWs =
      workspaces.find((w) => w.id === currentState.currentWorkspaceId) ||
      workspaces[0] ||
      currentState.workspace;

    return {
      workspaces,
      workspace: activeWs,
      currentWorkspaceId: activeWs.id,
      projects: mergeByUpdatedAt(currentState.projects, archive.data.projects),
      issues: mergeByUpdatedAt(currentState.issues, archive.data.issues),
      habits: mergeByUpdatedAt(currentState.habits, archive.data.habits),
      tags: mergeByUpdatedAt(currentState.tags, archive.data.tags),
      projectFolders: mergeByUpdatedAt(
        currentState.projectFolders,
        archive.data.projectFolders
      ),
      issueLists: mergeByUpdatedAt(
        currentState.issueLists,
        archive.data.issueLists
      ),
      pomodoroSessions: mergeByUpdatedAt(
        currentState.pomodoro.sessions || [],
        archive.data.pomodoroSessions
      ),
      preferences: currentState.preferences,
    };
  }

  // mode === "new_workspace": clone with fresh IDs and preserve internal references
  const wsIdMap = new Map<string, string>();
  const folderIdMap = new Map<string, string>();
  const projectIdMap = new Map<string, string>();
  const milestoneIdMap = new Map<string, string>();
  const issueIdMap = new Map<string, string>();

  const suffix = Date.now().toString().slice(-4);
  const importedWorkspaces: Workspace[] = archive.data.workspaces.map((w) => {
    const newId = makeUuid();
    wsIdMap.set(w.id, newId);
    const slugTaken = currentState.workspaces.some((ew) => ew.slug === w.slug);
    return {
      ...w,
      id: newId,
      name: slugTaken ? `${w.name} (Import)` : w.name,
      slug: slugTaken ? `${w.slug}-import-${suffix}` : w.slug,
      updatedAt: now,
    };
  });

  const fallbackWsId = importedWorkspaces[0]?.id || currentState.currentWorkspaceId;
  const mapWsId = (oldId?: string) =>
    (oldId && wsIdMap.get(oldId)) || fallbackWsId;

  const importedFolders: ProjectFolder[] = archive.data.projectFolders.map((f) => {
    const newId = makeUuid();
    folderIdMap.set(f.id, newId);
    return {
      ...f,
      id: newId,
      workspaceId: mapWsId(f.workspaceId),
    };
  });

  const importedProjects: Project[] = archive.data.projects.map((p) => {
    const newProjId = makeUuid();
    projectIdMap.set(p.id, newProjId);
    const newMilestones = (p.milestones || []).map((m) => {
      const newMsId = makeUuid();
      milestoneIdMap.set(m.id, newMsId);
      return {
        ...m,
        id: newMsId,
        projectId: newProjId,
      };
    });
    return {
      ...p,
      id: newProjId,
      workspaceId: mapWsId(p.workspaceId),
      folderId: p.folderId ? folderIdMap.get(p.folderId) || null : null,
      milestones: newMilestones,
      updatedAt: now,
    };
  });

  // Pre-allocate issue IDs so parentIssueId links resolve regardless of ordering
  for (const iss of archive.data.issues) {
    issueIdMap.set(iss.id, makeUuid());
  }

  const importedIssues: Issue[] = archive.data.issues.map((i) => ({
    ...i,
    id: issueIdMap.get(i.id) || makeUuid(),
    workspaceId: mapWsId(i.workspaceId),
    projectId: i.projectId ? projectIdMap.get(i.projectId) || null : null,
    milestoneId: i.milestoneId ? milestoneIdMap.get(i.milestoneId) || null : null,
    parentIssueId: i.parentIssueId ? issueIdMap.get(i.parentIssueId) || null : null,
    updatedAt: now,
  }));

  const importedHabits: Habit[] = archive.data.habits.map((h) => ({
    ...h,
    id: makeUuid(),
    workspaceId: mapWsId(h.workspaceId),
  }));

  const importedTags: Tag[] = archive.data.tags.map((t) => ({
    ...t,
    id: makeUuid(),
    workspaceId: mapWsId(t.workspaceId),
  }));

  const importedIssueLists: IssueList[] = archive.data.issueLists.map((l) => ({
    ...l,
    id: makeUuid(),
    workspaceId: mapWsId(l.workspaceId),
    updatedAt: now,
  }));

  const importedPomodoros: PomodoroSession[] = archive.data.pomodoroSessions.map((s) => ({
    ...s,
    id: makeUuid(),
    workspaceId: mapWsId(s.workspaceId),
    issueId: s.issueId ? issueIdMap.get(s.issueId) || null : null,
  }));

  const allWorkspaces = [...currentState.workspaces, ...importedWorkspaces];
  const nextActiveWs = importedWorkspaces[0] || currentState.workspace;

  return {
    workspaces: allWorkspaces,
    workspace: nextActiveWs,
    currentWorkspaceId: nextActiveWs.id,
    projects: [...importedProjects, ...currentState.projects],
    issues: [...importedIssues, ...currentState.issues],
    habits: [...importedHabits, ...currentState.habits],
    tags: [...importedTags, ...currentState.tags],
    projectFolders: [...importedFolders, ...currentState.projectFolders],
    issueLists: [...importedIssueLists, ...currentState.issueLists],
    pomodoroSessions: [...importedPomodoros, ...(currentState.pomodoro.sessions || [])],
    preferences: currentState.preferences,
  };
}
