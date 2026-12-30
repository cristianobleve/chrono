import { create } from "zustand";
import { persist, createJSONStorage, StateStorage } from "zustand/middleware";
import { hasConsent } from "@/lib/privacy/consent";
import { normalizeLanguage, setRuntimeLanguage, trStatic, type SupportedLanguage } from "@/i18n/translator";
import {
  applyChronoAppearance,
  CHRONO_PALETTE_STORAGE_KEY,
  CHRONO_THEME_STORAGE_KEY,
  normalizeChronoPalette,
  normalizeChronoThemeMode,
  persistChronoAppearance,
} from "@/lib/theme";
import {
  Project,
  Issue,
  Milestone,
  ProjectUpdate,
  ActivityLog,
  User,
  Workspace,
  Account,
  AccountRole,
  Team,
  UserPreferences,
  ToastMessage,
  ChatMessage,
  AgentChatSession,
  Tag,
  Habit,
  ProjectFolder,
  PomodoroSession,
  EisenhowerQuadrant,
  IssueStatus,
  IssuePriority,
  IssueRecurrence,
  SupabaseSyncStatus,
  TrashItem,
  TrashCategory,
  TimelineEvent,
  TimelineActionType,
  TimelineEntityType,
  TimelineDiffItem,
  IssueList,
  IssueComment,
  IssueAttachment,
} from "@/types";
import { ParsedProjectImport } from "@/lib/markdownProjectParser";
import { supabaseSync } from "@/lib/supabaseSync";
import { supabase } from "@/lib/supabase";
import { isDesktopApp } from "@/lib/desktop";
import {
  getCloudConfig,
  saveCloudConfig,
  isSupabaseConfigured,
  hasRemoteApiBackend,
  isOfflineModeActive,
} from "@/lib/cloudConfig";
import {
  LOCAL_USER_ID,
  LOCAL_WORKSPACE_ID,
  enqueueSqliteWrite,
  readStandaloneMeta,
  syncDesktopStorageOnBoot,
  writeStandaloneMeta,
} from "@/lib/desktopStorage";
import { formatUserDisplayName } from "@/lib/userUtils";
import { sortMilestones } from "@/lib/utils";

let desktopBootstrapPromise: Promise<void> | null = null;
let activePullPromise: Promise<boolean> | null = null;
let lastPullCompletedAt = 0;
const PULL_COOLDOWN_MS = 4000;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const initialAccounts: Account[] = [];
const initialWorkspaces: Workspace[] = [];
const initialMilestones: Milestone[] = [];
const initialProjects: Project[] = [];
const initialIssues: Issue[] = [];

const DEMO_MILESTONES_TEMPLATE: Milestone[] = [];

const DEMO_PROJECTS_TEMPLATE: Project[] = [];

const DEMO_ISSUES_TEMPLATE: Issue[] = [];

const initialTags: Tag[] = [];

const initialHabits: Habit[] = [];

const initialProjectFolders: ProjectFolder[] = [];

const initialUser: User = {
  id: "",
  identifier: "USR-0",
  internalId: "usr_guest",
  name: "",
  username: "",
  email: "",
  role: "member",
  avatar: null,
};

export const emptyWorkspace: Workspace = {
  id: "",
  identifier: "",
  internalId: "",
  name: "",
  slug: "",
  icon: "chrono",
  iconBg: "#121419",
  iconColor: "#5e6ad2",
  createdAt: "",
  updatedAt: "",
};

const initialWorkspace: Workspace = emptyWorkspace;

const initialTeam: Team = {
  id: "",
  identifier: "TEM-1",
  internalId: "team_core",
  name: "Core",
  key: "COR",
  icon: "zap",
  workspaceId: "",
  members: [],
};

const getSavedLang = (): SupportedLanguage => {
  if (typeof window !== "undefined" && (hasConsent("preferences") || isDesktopApp())) {
    try {
      const saved = window.localStorage.getItem("chrono_language");
      if (saved) {
        return setRuntimeLanguage(saved);
      }
    } catch (_) {}
  }
  return setRuntimeLanguage("en");
};

const getSavedTheme = (): "dark" | "light" | "system" => {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(CHRONO_THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light" || saved === "system") {
        return saved;
      }
    } catch (_) {}
  }
  return "dark";
};

const getSavedColorPalette = () => {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(CHRONO_PALETTE_STORAGE_KEY);
      if (saved) return normalizeChronoPalette(saved);
    } catch (_) {}
  }
  return "monochrome" as const;
};

const initialPreferences: UserPreferences = {
  defaultHomeView: "projects",
  displayNames: "full_name",
  firstDayOfWeek: "sunday",
  convertEmoticons: true,
  sendCommentsOn: "ctrl_enter",
  fontSize: "default",
  usePointerCursors: false,
  underlineLinks: false,
  theme: getSavedTheme(),
  colorPalette: getSavedColorPalette(),
  language: getSavedLang(),
  geminiApiKey: "",
  aiModel: "gemini-flash-lite-latest",
};

const initialSessionId = "session-1";
const initialChatSessions: AgentChatSession[] = [
  {
    id: initialSessionId,
    title: "Chrono Agent",
    messages: [
      {
        id: "msg-welcome-1",
        sender: "agent",
        text: trStatic(
          `Hello! I am your **Chrono Agent**, connected in real time to your workspace.

How can I support your team today?
- Break down features and requirements into detailed issues
- Plan new projects and define high-precision roadmaps
- Track task progress in the backlog and execute bulk actions`,
          `Ciao! Sono il tuo **Chrono Agent** collegato in tempo reale al workspace.

Come posso supportare il tuo team oggi?
- Scomporre feature e requisiti in issue dettagliate
- Pianificare nuovi progetti e definire roadmap ad alta precisione
- Monitorare l'avanzamento dei task nel backlog ed eseguire azioni di massa`
        ),
        timestamp: "12:00",
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const initialTimelineEvents: TimelineEvent[] = [];

export interface PomodoroState {
  activeIssueId: string | null;
  mode: "focus" | "short_break" | "long_break";
  timeLeft: number; // in seconds
  isRunning: boolean;
  completedSessions: number;
  sessions?: PomodoroSession[];
}

interface LinearState {
  currentUser: User;
  workspace: Workspace;
  workspaces: Workspace[];
  currentWorkspaceId: string;
  accounts: Account[];
  currentAccountId: string;
  supabaseStatus: SupabaseSyncStatus;
  team: Team;
  projects: Project[];
  issues: Issue[];
  issueComments: IssueComment[];
  habits: Habit[];
  tags: Tag[];
  projectFolders: ProjectFolder[];
  trash: TrashItem[];
  issueLists: IssueList[];
  pomodoro: PomodoroState;
  preferences: UserPreferences;
  chatSessions: AgentChatSession[];
  activeSessionId: string;
  activeModal: "new_project" | "new_issue" | "import_project" | "command_menu" | "new_workspace" | "new_account" | null;
  selectedIssueId: string | null;
  sidebarCollapsed: boolean;
  toasts: ToastMessage[];

  // Timeline / Historical Cronoprogramma
  timelineEvents: TimelineEvent[];
  isTimelineDrawerOpen: boolean;
  setTimelineDrawerOpen: (open: boolean) => void;
  toggleTimelineDrawer: () => void;
  addTimelineEvent: (eventData: {
    action: TimelineActionType;
    entityType: TimelineEntityType;
    entityId: string;
    entityIdentifier?: string;
    entityTitle: string;
    entityHref?: string;
    description: string;
    diff?: TimelineDiffItem[];
    metadata?: Record<string, any>;
    workspaceId?: string;
  }) => TimelineEvent;
  clearTimeline: (workspaceId?: string) => void;

  // Workspace & Desktop Hydration Actions
  _hasHydrated: boolean;
  _desktopStorageReady: boolean;
  setHasHydrated: (ready: boolean) => void;
  bootstrapDesktopStorage: () => Promise<void>;
  ensureLocalStandaloneWorkspace: () => Workspace | null;
  isWorkspaceLoading: boolean;
  switchWorkspace: (workspaceId: string, router?: any) => Promise<void>;
  createWorkspace: (workspaceData: Partial<Workspace>, includeDemoData?: boolean) => Promise<Workspace>;
  updateWorkspace: (id: string, updates: Partial<Workspace>) => void;
  deleteWorkspace: (id: string) => void;

  // Account Actions
  switchAccount: (accountId: string) => void;
  addAccount: (accountData: Partial<Account>) => Account;
  updateAccount: (id: string, updates: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  updateCurrentUser: (updates: Partial<User>) => void;

  // Supabase Sync Actions
  syncWithSupabase: () => Promise<void>;
  pushToSupabase: () => Promise<{ success: boolean; error?: string }>;
  pullFromSupabase: (force?: boolean) => Promise<boolean>;
  syncLocalWorkspaceToCloud: (workspaceId?: string) => Promise<{
    success: boolean;
    error?: string;
    cloudWorkspaceId?: string;
  }>;
  disconnectCloudAccount: () => Promise<void>;
  restorePreviousUserData: () => Promise<void>;

  // Trash & Soft-Delete Actions
  restoreFromTrash: (trashId: string) => void;
  permanentDeleteFromTrash: (trashId: string) => void;
  emptyTrash: (category?: TrashCategory) => void;

  // Actions
  setActiveModal: (modal: "new_project" | "new_issue" | "import_project" | "command_menu" | "new_workspace" | "new_account" | null) => void;
  setSelectedIssueId: (id: string | null) => void;
  toggleSidebar: () => void;
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  removeToast: (id: string) => void;

  createProject: (projectData: Partial<Project>) => Project;
  updateProject: (id: string, updates: Partial<Project>) => void;
  bulkUpdateProjects: (
    filter: "all" | string | string[],
    updates: Partial<Project>,
    options?: { exclude?: string | string[] }
  ) => number;
  deleteProject: (id: string) => void;

  importProjectFromMarkdown: (parsedData: ParsedProjectImport) => Project;
  importBulkProjectsFromMarkdown: (projectsData: ParsedProjectImport[]) => Project[];

  createIssue: (issueData: Partial<Issue>) => Issue;
  updateIssue: (id: string, updates: Partial<Issue>) => void;
  bulkUpdateIssues: (
    filter: "all" | string | string[],
    updates: Partial<Issue>,
    options?: { exclude?: string | string[] }
  ) => number;
  deleteIssue: (id: string) => void;
  bulkDeleteIssues: (ids: string[]) => void;
  moveIssueToStatus: (id: string, status: IssueStatus) => void;
  moveIssueToQuadrant: (id: string, quadrant: EisenhowerQuadrant) => void;
  addIssueComment: (issueId: string, body: string, attachments?: IssueAttachment[]) => IssueComment | null;
  deleteIssueComment: (commentId: string) => void;
  toggleIssueBlockedBy: (issueId: string, blockerId: string) => void;

  // Habit Actions
  addHabit: (habitData: Omit<Habit, "id" | "streak" | "completedDates" | "createdAt">) => Habit;
  toggleHabitDate: (habitId: string, dateStr: string) => void;
  deleteHabit: (habitId: string) => void;

  // Tag Actions
  addTag: (tagData: Omit<Tag, "id">) => Tag;
  updateTag: (id: string, updates: Partial<Tag>) => void;
  deleteTag: (id: string) => void;

  // IssueList Actions
  createIssueList: (listData: Omit<IssueList, 'id' | 'createdAt' | 'updatedAt'>) => IssueList;
  updateIssueList: (id: string, updates: Partial<IssueList>) => void;
  deleteIssueList: (id: string) => void;

  // Project Folder Actions
  addProjectFolder: (folderData: Omit<ProjectFolder, "id">) => ProjectFolder;
  deleteProjectFolder: (id: string) => void;

  // Pomodoro Actions
  setPomodoroMode: (mode: "focus" | "short_break" | "long_break") => void;
  setPomodoroRunning: (isRunning: boolean) => void;
  setPomodoroActiveIssue: (issueId: string | null) => void;
  tickPomodoro: () => void;
  resetPomodoro: () => void;

  addMilestone: (projectId: string, milestone: Omit<Milestone, "id" | "projectId">) => void;
  toggleMilestone: (projectId: string, milestoneId: string) => void;
  deleteMilestone: (projectId: string, milestoneId: string) => void;

  addProjectUpdate: (projectId: string, body: string, status: "on_track" | "at_risk" | "off_track") => void;

  updatePreferences: (updates: Partial<UserPreferences>) => void;
  getUserDisplayName: (user?: Partial<User> | null) => string;

  // Chat Session Actions
  createChatSession: (title?: string) => string;
  switchChatSession: (id: string) => void;
  deleteChatSession: (id: string) => void;
  renameChatSession: (id: string, title: string) => void;
  addMessageToActiveSession: (msg: ChatMessage) => void;
  clearActiveSessionMessages: () => void;
}

const safeStorage: StateStorage = {
  getItem: (name: string) => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch (e) {
      return null;
    }
  },
  setItem: (name: string, value: string) => {
    if (typeof window === "undefined") return;
    if (isDesktopApp()) {
      enqueueSqliteWrite(name, value);
    }
    try {
      window.localStorage.setItem(name, value);
    } catch (err) {
      console.warn("[Storage Quota] LocalStorage quota exceeded. Purging older version keys...", err);
      const staleKeys = [
        "chrono_app_store",
        "chrono_app_store_v1",
        "chrono_app_store_v2",
        "chrono_app_store_v3",
        "chrono_app_store_v4",
        "chrono_app_store_v5",
        "chrono_app_store_v6",
      ];
      for (const k of staleKeys) {
        try {
          window.localStorage.removeItem(k);
        } catch (_) {}
      }
      try {
        window.localStorage.setItem(name, value);
      } catch (finalErr) {
        console.warn("[Storage Quota] Still exceeded after purge. Falling back to sessionStorage.", finalErr);
        try {
          window.sessionStorage.setItem(name, value);
        } catch (_) {}
      }
    }
  },
  removeItem: (name: string) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch (_) {}
  },
};

export const useLinearStore = create<LinearState>()(
  persist(
    (set, get) => ({
      currentUser: initialUser,
      workspace: initialWorkspace,
      workspaces: initialWorkspaces,
      currentWorkspaceId: "",
      _hasHydrated: false,
      _desktopStorageReady: false,
      setHasHydrated: (ready) => set({ _hasHydrated: ready }),
      isWorkspaceLoading: false,
      accounts: initialAccounts,
      currentAccountId: "",
      supabaseStatus:
        typeof window !== "undefined" && isOfflineModeActive()
          ? "local"
          : "connected",
      team: initialTeam,
      projects: initialProjects,
      issues: initialIssues,
      habits: initialHabits,
      tags: initialTags,
      projectFolders: initialProjectFolders,
      issueComments: [],
      trash: [],
      issueLists: [],
      pomodoro: {
        activeIssueId: null,
        mode: "focus",
        timeLeft: 25 * 60,
        isRunning: false,
        completedSessions: 0,
        sessions: [],
      },
      preferences: initialPreferences,
      chatSessions: initialChatSessions,
      activeSessionId: initialSessionId,
      activeModal: null,
      selectedIssueId: null,
      sidebarCollapsed: false,
      toasts: [],

      // Timeline / Cronoprogramma Storico
      timelineEvents: initialTimelineEvents,
      isTimelineDrawerOpen: false,
      setTimelineDrawerOpen: (open) => set({ isTimelineDrawerOpen: open }),
      toggleTimelineDrawer: () => set((s) => ({ isTimelineDrawerOpen: !s.isTimelineDrawerOpen })),
      addTimelineEvent: (eventData) => {
        const state = get();
        const author = state.currentUser;
        const targetWorkspaceId = eventData.workspaceId || state.currentWorkspaceId || state.workspace?.id || "";

        const newEvent: TimelineEvent = {
          id: "evt-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
          timestamp: new Date().toISOString(),
          workspaceId: targetWorkspaceId,
          authorId: author.id || "user",
          authorName: author.name || trStatic("User", "Utente"),
          authorUsername: author.username || "user",
          authorAvatar: author.avatarUrl || null,
          authorRole: author.role || "member",
          action: eventData.action,
          entityType: eventData.entityType,
          entityId: eventData.entityId,
          entityIdentifier: eventData.entityIdentifier,
          entityTitle: eventData.entityTitle,
          entityHref: eventData.entityHref,
          description: eventData.description,
          diff: eventData.diff,
          metadata: eventData.metadata,
        };

        set((s) => ({
          timelineEvents: [newEvent, ...s.timelineEvents],
        }));

        supabaseSync.syncRecord("timeline_events", "upsert", {
          id: newEvent.id,
          timestamp: newEvent.timestamp,
          workspace_id: newEvent.workspaceId,
          author_id: newEvent.authorId,
          author_name: newEvent.authorName,
          action: newEvent.action,
          entity_type: newEvent.entityType,
          entity_id: newEvent.entityId,
          entity_title: newEvent.entityTitle,
          description: newEvent.description,
          diff: newEvent.diff ? JSON.stringify(newEvent.diff) : null,
        });

        return newEvent;
      },
      clearTimeline: (workspaceId) => {
        const state = get();
        const targetWs = workspaceId || state.currentWorkspaceId;
        set((s) => ({
          timelineEvents: targetWs ? s.timelineEvents.filter((e) => e.workspaceId !== targetWs) : [],
        }));
        get().addToast({
          title: trStatic("History Cleared", "Cronologia Azzerata"),
          description: trStatic(
            "Workspace timeline history has been cleared.",
            "La cronologia del workspace è stata ripulita."
          ),
          type: "info",
        });
      },

      // Trash Actions
      restoreFromTrash: (trashId) => {
        const state = get();
        const item = state.trash.find((t) => t.id === trashId);
        if (!item) return;

        const remainingTrash = state.trash.filter((t) => t.id !== trashId);

        if (item.category === "project") {
          set({
            trash: remainingTrash,
            projects: [item.payload, ...state.projects],
          });
          void supabaseSync.syncProject(item.payload);
        } else if (item.category === "issue") {
          set({
            trash: remainingTrash,
            issues: [item.payload, ...state.issues],
          });
          void supabaseSync.syncIssue(item.payload);
        } else if (item.category === "habit") {
          set({
            trash: remainingTrash,
            habits: [item.payload, ...state.habits],
          });
          void supabaseSync.syncHabit(item.payload, state.currentWorkspaceId, state.currentUser.id);
        } else if (item.category === "tag") {
          set({
            trash: remainingTrash,
            tags: [item.payload, ...state.tags],
          });
          void supabaseSync.syncTag(item.payload, state.currentWorkspaceId);
        } else if (item.category === "folder") {
          set({
            trash: remainingTrash,
            projectFolders: [item.payload, ...state.projectFolders],
          });
          void supabaseSync.syncFolder(item.payload, state.currentWorkspaceId);
        }

        get().addTimelineEvent({
          action: item.category === "project" ? "project_restored" : "issue_restored",
          entityType: item.category as any,
          entityId: item.originalId,
          entityTitle: item.title,
          description: trStatic(
            'Restored from Trash: "{{title}}"',
            'Ripristinato dal Cestino: "{{title}}"',
            { title: item.title }
          ),
        });

        get().addToast({
          title: trStatic("Item Restored", "Elemento Ripristinato"),
          description: trStatic(
            '"{{title}}" has been restored from Trash.',
            '"{{title}}" è stato ripristinato dal Cestino.',
            { title: item.title }
          ),
          type: "success",
        });
      },

      permanentDeleteFromTrash: (trashId) => {
        const state = get();
        const item = state.trash.find((t) => t.id === trashId);
        if (!item) return;

        set({
          trash: state.trash.filter((t) => t.id !== trashId),
        });

        const tableMap: Record<TrashCategory, string> = {
          project: "projects",
          issue: "issues",
          habit: "habits",
          tag: "tags",
          folder: "project_folders",
        };

        const table = tableMap[item.category];
        if (table) {
          supabaseSync.syncRecord(table, "delete", { id: item.originalId });
        }

        get().addToast({
          title: trStatic("Permanently Deleted", "Eliminazione Definitiva"),
          description: trStatic(
            '"{{title}}" has been permanently removed.',
            '"{{title}}" è stato rimosso per sempre.',
            { title: item.title }
          ),
          type: "info",
        });
      },

      emptyTrash: (category) => {
        const state = get();
        if (category) {
          set({
            trash: state.trash.filter((t) => t.category !== category),
          });
          get().addToast({
            title: trStatic("Trash Emptied", "Cestino Svuotato"),
            description: trStatic(
              "All items in category {{category}} have been deleted.",
              "Tutti gli elementi nella categoria {{category}} sono stati eliminati.",
              { category }
            ),
            type: "info",
          });
        } else {
          set({ trash: [] });
          get().addToast({
            title: trStatic("Trash Emptied", "Cestino Svuotato"),
            description: trStatic(
              "All items in Trash have been deleted.",
              "Tutti gli elementi nel cestino sono stati eliminati."
            ),
            type: "info",
          });
        }
      },

      // Multi-Workspace Actions
      switchWorkspace: async (workspaceId, router) => {
        const state = get();
        const targetWorkspace = state.workspaces.find((w) => w.id === workspaceId);
        if (!targetWorkspace) return;

        // Instant optimistic switch without full-screen freeze overlay
        set({
          workspace: targetWorkspace,
          currentWorkspaceId: workspaceId,
          ...(targetWorkspace.role
            ? {
                currentUser: {
                  ...state.currentUser,
                  role: targetWorkspace.role,
                },
              }
            : {}),
          selectedIssueId: null,
          activeModal: null,
        });

        const viewToPath: Record<string, string> = {
          agent: "/projects",
          projects: "/projects",
          all_issues: "/issues",
          my_issues: "/my-issues",
          inbox: "/inbox",
          active_issues: "/issues",
          current_cycle: "/cycles",
        };
        const preferredHome = viewToPath[get().preferences?.defaultHomeView || "projects"] || "/projects";

        if (router && typeof router.push === "function") {
          if (typeof window !== "undefined" && window.location.pathname.startsWith("/project")) {
            router.push(preferredHome);
          }
        }

        try {
          await get().pullFromSupabase(true);
        } catch (e) {
          console.warn("Supabase pull on workspace switch:", e);
        }

        get().addToast({
          title: trStatic("Active Workspace", "Workspace Attivo"),
          description: trStatic(
            'Switched to workspace "{{name}}"',
            'Passato al workspace "{{name}}"',
            { name: targetWorkspace.name }
          ),
          type: "info",
        });
      },

      createWorkspace: async (workspaceData, includeDemoData = false) => {
        const state = get();
        const isLocalDesktop = isOfflineModeActive();
        const id =
          workspaceData.id || (isLocalDesktop ? "ws-local-" + Date.now() : "ws-" + Date.now());
        const wsCount = state.workspaces.length + 1;
        const slug = workspaceData.slug || (workspaceData.name || "workspace")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-");

        const newWorkspace: Workspace = {
          id,
          identifier: workspaceData.identifier || `WS-${wsCount}`,
          internalId: workspaceData.internalId || `wrk_${Math.random().toString(36).substring(2, 9)}`,
          name: workspaceData.name || trStatic("New Workspace", "Nuovo Workspace"),
          slug,
          icon: workspaceData.icon || "chrono",
          iconBg: workspaceData.iconBg || "#121419",
          iconColor: workspaceData.iconColor || "#5e6ad2",
          logoUrl: workspaceData.logoUrl || null,
          fiscalYearStart: workspaceData.fiscalYearStart || "January",
          region: workspaceData.region || "European Union",
          role: workspaceData.role || "owner",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        const syncResult = await supabaseSync.syncWorkspace(newWorkspace);
        if (syncResult && syncResult.success === false) {
          if (isDesktopApp() || isOfflineModeActive()) {
            console.warn("[Local Mode] Supabase sync skipped; continuing with local storage.", syncResult.error);
          } else {
            throw new Error(
              syncResult.error ||
                trStatic(
                  "Unable to save workspace to Supabase.",
                  "Impossibile salvare il workspace su Supabase."
                )
            );
          }
        }

        let updatedProjects = [...state.projects];
        let updatedIssues = [...state.issues];

        const filteredWorkspaces = state.workspaces.filter((w) => w.id && w.id !== newWorkspace.id);
        set({
          workspaces: [...filteredWorkspaces, newWorkspace],
          workspace: newWorkspace,
          currentWorkspaceId: id,
          projects: updatedProjects,
          issues: updatedIssues,
        });

        get().addTimelineEvent({
          action: "workspace_created",
          entityType: "workspace",
          entityId: newWorkspace.id,
          entityIdentifier: newWorkspace.identifier,
          entityTitle: newWorkspace.name,
          description: trStatic(
            'Initialized new workspace "{{name}}"',
            'Inizializzato nuovo workspace "{{name}}"',
            { name: newWorkspace.name }
          ),
          workspaceId: newWorkspace.id,
        });

        get().addToast({
          title: trStatic("Workspace Created", "Workspace Creato"),
          description: trStatic(
            'Workspace "{{name}}" is now active and saved to Supabase.',
            'Il workspace "{{name}}" è ora attivo e salvato su Supabase.',
            { name: newWorkspace.name }
          ),
          type: "success",
        });

        return newWorkspace;
      },

      updateWorkspace: (id, updates) => {
        set((state) => {
          const updatedList = state.workspaces.map((w) =>
            w.id === id ? { ...w, ...updates, updatedAt: new Date().toISOString() } : w
          );
          const currentWs = id === state.currentWorkspaceId
            ? { ...state.workspace, ...updates, updatedAt: new Date().toISOString() }
            : state.workspace;

          return {
            workspaces: updatedList,
            workspace: currentWs,
          };
        });

        const target = get().workspaces.find((w) => w.id === id);
        if (target) {
          supabaseSync.syncWorkspace(target);
        }
      },

      deleteWorkspace: (id) => {
        const state = get();
        if (state.workspaces.length <= 1) {
          get().addToast({
            title: trStatic("Action Not Allowed", "Operazione Non Consentita"),
            description: trStatic(
              "You must keep at least one active workspace.",
              "Devi mantenere almeno un workspace attivo."
            ),
            type: "warning",
          });
          return;
        }

        const remaining = state.workspaces.filter((w) => w.id !== id);
        const nextActive = state.currentWorkspaceId === id ? remaining[0] : state.workspace;

        set({
          workspaces: remaining,
          workspace: nextActive,
          currentWorkspaceId: nextActive.id,
        });

        supabaseSync.deleteWorkspace(id);

        get().addToast({
          title: trStatic("Workspace Deleted", "Workspace Eliminato"),
          description: trStatic(
            "The workspace has also been removed from Supabase.",
            "Il workspace è stato rimosso anche da Supabase."
          ),
          type: "info",
        });
      },

      // Multi-Account Actions
      switchAccount: (accountId) => {
        const state = get();
        const targetAcc = state.accounts.find((a) => a.id === accountId);
        if (!targetAcc) return;

        const updatedUser: User = {
          id: targetAcc.id,
          identifier: targetAcc.identifier || "USR-1",
          internalId: targetAcc.internalId || "usr_01",
          name: targetAcc.name,
          username: targetAcc.username,
          email: targetAcc.email,
          role: targetAcc.role,
          avatarUrl: targetAcc.avatarUrl || undefined,
        };

        set({
          currentAccountId: accountId,
          currentUser: updatedUser,
        });

        get().addToast({
          title: trStatic("Account Switched", "Account Cambiato"),
          description: trStatic("Signed in as {{name}}", "Accesso effettuato come {{name}}", {
            name: targetAcc.name,
          }),
          type: "info",
        });
      },

      addAccount: (accountData) => {
        const state = get();
        const id = "user-" + Date.now();
        const accCount = state.accounts.length + 1;

        const newAccount: Account = {
          id,
          identifier: accountData.identifier || `ACC-${accCount}`,
          internalId: accountData.internalId || `acc_${Math.random().toString(36).substring(2, 9)}`,
          name: accountData.name || trStatic("New Member", "Nuovo Membro"),
          username: accountData.username || `user_${Math.random().toString(36).substring(2, 6)}`,
          email: accountData.email || `user${accCount}@chrono.engineering`,
          avatarUrl: accountData.avatarUrl || null,
          role: accountData.role || "member",
          workspaces: [state.currentWorkspaceId],
          activeWorkspaceId: state.currentWorkspaceId,
          createdAt: new Date().toISOString(),
        };

        set((s) => ({
          accounts: [...s.accounts, newAccount],
        }));

        supabaseSync.syncRecord("accounts", "upsert", {
          id: newAccount.id,
          name: newAccount.name,
          username: newAccount.username,
          email: newAccount.email,
          avatar_url: newAccount.avatarUrl,
          role: newAccount.role,
        });

        get().addToast({
          title: trStatic("Account Added", "Account Aggiunto"),
          description: trStatic(
            "Account for {{name}} registered.",
            "Account per {{name}} registrato.",
            { name: newAccount.name }
          ),
          type: "success",
        });

        return newAccount;
      },

      updateAccount: (id, updates) => {
        set((state) => {
          const updatedAccounts = state.accounts.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          );
          const isCurrentUser =
            id === state.currentAccountId || id === state.currentUser.id;
          const updatedCurrentUser = isCurrentUser
            ? {
                ...state.currentUser,
                ...updates,
                name: updates.name || state.currentUser.name,
                username: updates.username || state.currentUser.username,
                email: updates.email || state.currentUser.email,
                avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : state.currentUser.avatarUrl,
                coverUrl: updates.coverUrl !== undefined ? updates.coverUrl : state.currentUser.coverUrl,
                coverGradient: updates.coverGradient !== undefined ? updates.coverGradient : state.currentUser.coverGradient,
              }
            : state.currentUser;

          return {
            accounts: updatedAccounts,
            currentUser: updatedCurrentUser,
          };
        });

        const target = get().accounts.find((a) => a.id === id);
        if (target) {
          supabaseSync.syncAccount(target);
        }
      },

      updateCurrentUser: (updates) => {
        set((state) => {
          const updatedUser = {
            ...state.currentUser,
            ...updates,
            avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : state.currentUser.avatarUrl,
            avatar: updates.avatarUrl !== undefined ? updates.avatarUrl : state.currentUser.avatar,
          };
          const targetId = state.currentUser.id;
          const targetEmail = state.currentUser.email?.toLowerCase();
          const updatedAccounts = state.accounts.map((a) => {
            const isMatch =
              a.id === state.currentAccountId ||
              (targetId && a.id === targetId) ||
              (targetEmail && a.email?.toLowerCase() === targetEmail);
            if (!isMatch) return a;
            return {
              ...a,
              name: updates.name !== undefined ? updates.name : a.name,
              username: updates.username !== undefined ? updates.username : a.username,
              email: updates.email !== undefined ? updates.email : a.email,
              avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : a.avatarUrl,
              role: (updates.role as AccountRole) || a.role,
              department: (updates as any).department !== undefined ? (updates as any).department : a.department,
              title: (updates as any).title !== undefined ? (updates as any).title : a.title,
              bio: (updates as any).bio !== undefined ? (updates as any).bio : a.bio,
              location: (updates as any).location !== undefined ? (updates as any).location : a.location,
              timezone: (updates as any).timezone !== undefined ? (updates as any).timezone : a.timezone,
              phone: (updates as any).phone !== undefined ? (updates as any).phone : a.phone,
              github: (updates as any).github !== undefined ? (updates as any).github : a.github,
              twitter: (updates as any).twitter !== undefined ? (updates as any).twitter : a.twitter,
              website: (updates as any).website !== undefined ? (updates as any).website : a.website,
              coverUrl: (updates as any).coverUrl !== undefined ? (updates as any).coverUrl : a.coverUrl,
              coverGradient: (updates as any).coverGradient !== undefined ? (updates as any).coverGradient : a.coverGradient,
              availabilityStatus: (updates as any).availabilityStatus !== undefined ? (updates as any).availabilityStatus : a.availabilityStatus,
              statusText: (updates as any).statusText !== undefined ? (updates as any).statusText : a.statusText,
              lastSeenAt: (updates as any).lastSeenAt !== undefined ? (updates as any).lastSeenAt : a.lastSeenAt,
            };
          });
          return {
            currentUser: updatedUser,
            currentAccountId: targetId || state.currentAccountId,
            accounts: updatedAccounts,
          };
        });

        const state = get();
        const effectiveId = state.currentUser.id || state.currentAccountId;
        supabaseSync.syncAccount({
          id: effectiveId,
          name: state.currentUser.name,
          username: state.currentUser.username,
          email: state.currentUser.email,
          avatarUrl: state.currentUser.avatarUrl || null,
          role: state.currentUser.role as AccountRole,
          coverUrl: state.currentUser.coverUrl || null,
          coverGradient: state.currentUser.coverGradient || null,
          department: state.currentUser.department || null,
          title: state.currentUser.title || null,
          bio: state.currentUser.bio || null,
          location: state.currentUser.location || null,
          phone: state.currentUser.phone || null,
          github: state.currentUser.github || null,
          twitter: state.currentUser.twitter || null,
          website: state.currentUser.website || null,
        });

        get().addToast({
          title: trStatic("Profile Saved", "Profilo Salvato"),
          description: trStatic(
            "Your account settings have been updated and synced.",
            "Le impostazioni del tuo account sono state aggiornate e sincronizzate."
          ),
          type: "success",
        });
      },

      deleteAccount: (id) => {
        const state = get();
        if (state.accounts.length <= 1) {
          get().addToast({
            title: trStatic("Action Not Allowed", "Operazione Non Consentita"),
            description: trStatic(
              "You must keep at least one active account.",
              "Devi mantenere almeno un account attivo."
            ),
            type: "warning",
          });
          return;
        }

        const remaining = state.accounts.filter((a) => a.id !== id);
        const nextActive = state.currentAccountId === id ? remaining[0] : null;

        set({
          accounts: remaining,
        });

        if (nextActive) {
          get().switchAccount(nextActive.id);
        }

        supabaseSync.syncRecord("accounts", "delete", { id });
      },

      // Supabase Direct Sync routines
      syncWithSupabase: async () => {
        set({ supabaseStatus: "syncing" });
        const health = await supabaseSync.checkConnection();
        if (health.connected) {
          set({ supabaseStatus: "connected" });
          get().addToast({
            title: trStatic("Supabase Connected", "Supabase Connesso"),
            description: trStatic(
              "PostgreSQL online with {{latency}}ms latency",
              "PostgreSQL online con latenza {{latency}}ms",
              { latency: health.latencyMs }
            ),
            type: "success",
          });
        } else {
          set({ supabaseStatus: "error" });
          get().addToast({
            title: trStatic("Supabase Connection Failed", "Connessione Supabase Fallita"),
            description:
              health.error ||
              trStatic("Unable to reach the database", "Impossibile raggiungere il database"),
            type: "error",
          });
        }
      },

      bootstrapDesktopStorage: async () => {
        if (typeof window === "undefined" || !isDesktopApp()) {
          set({ _desktopStorageReady: true });
          return;
        }
        if (!desktopBootstrapPromise) {
          desktopBootstrapPromise = (async () => {
            try {
              const { restoredFromSqlite } = await syncDesktopStorageOnBoot();
              if (restoredFromSqlite) {
                await useLinearStore.persist.rehydrate();
              }
            } finally {
              set({ _desktopStorageReady: true });
            }
          })();
        }
        await desktopBootstrapPromise;
      },

      ensureLocalStandaloneWorkspace: () => {
        const state = get();
        if (!state._hasHydrated || !state._desktopStorageReady) {
          return null;
        }

        const defaultLocalUser: User = {
          id: state.currentUser.id || LOCAL_USER_ID,
          identifier: state.currentUser.identifier || "USR-1",
          internalId: state.currentUser.internalId || "usr_local_owner",
          name: state.currentUser.name || trStatic("Local User", "Utente Locale"),
          username: state.currentUser.username || trStatic("local", "locale"),
          email: state.currentUser.email || "",
          role:
            state.currentUser.role === "member" && !state.currentUser.id
              ? "owner"
              : state.currentUser.role || "owner",
          avatar: state.currentUser.avatar ?? null,
          avatarUrl: state.currentUser.avatarUrl,
        };

        if (state.workspaces.length > 0) {
          const existingActive =
            state.workspaces.find((w) => w.id === state.currentWorkspaceId) || state.workspaces[0];
          const isLocalMode = isOfflineModeActive();
          const needsRepair =
            state.currentWorkspaceId !== existingActive.id ||
            state.workspace?.id !== existingActive.id ||
            !state.currentUser.id ||
            (isLocalMode && state.supabaseStatus !== "local");

          if (needsRepair) {
            set({
              currentWorkspaceId: existingActive.id,
              workspace: existingActive,
              currentUser: defaultLocalUser,
              supabaseStatus: isLocalMode ? "local" : state.supabaseStatus,
              isWorkspaceLoading: false,
            });
          }

          const meta = readStandaloneMeta();
          if (!meta?.bootstrapped) {
            writeStandaloneMeta({
              bootstrapped: true,
              primaryWorkspaceId: existingActive.id,
              createdAt: existingActive.createdAt || new Date().toISOString(),
            });
          }
          return existingActive;
        }

        const meta = readStandaloneMeta();
        const targetId = meta?.primaryWorkspaceId || LOCAL_WORKSPACE_ID;
        const now = new Date().toISOString();

        const localWorkspace: Workspace = {
          id: targetId,
          identifier: "CHR-1",
          internalId: "ws_local_personal",
          name: trStatic("Personal Workspace", "Workspace Personale"),
          slug: trStatic("personal-workspace", "workspace-personale"),
          icon: "chrono",
          iconBg: "#121419",
          iconColor: "#e4e4e7",
          region: "Local SQLite",
          createdAt: now,
          updatedAt: now,
        };

        const localTeam: Team = {
          id: `team-${targetId}`,
          identifier: "TEM-1",
          internalId: "team_local_core",
          name: "Core",
          key: "COR",
          icon: "zap",
          workspaceId: targetId,
          members: [defaultLocalUser],
        };

        writeStandaloneMeta({
          bootstrapped: true,
          primaryWorkspaceId: targetId,
          createdAt: now,
        });

        const localAccount: Account = {
          id: defaultLocalUser.id,
          identifier: defaultLocalUser.identifier || "USR-1",
          internalId: defaultLocalUser.internalId || "usr_local_owner",
          name: defaultLocalUser.name,
          username: defaultLocalUser.username,
          email: defaultLocalUser.email,
          role: "owner",
          avatarUrl: defaultLocalUser.avatarUrl,
          createdAt: now,
        };

        set({
          workspaces: [localWorkspace],
          workspace: localWorkspace,
          currentWorkspaceId: localWorkspace.id,
          team: localTeam,
          currentUser: defaultLocalUser,
          accounts: state.accounts.length > 0 ? state.accounts : [localAccount],
          currentAccountId: state.currentAccountId || defaultLocalUser.id,
          supabaseStatus: isOfflineModeActive() ? "local" : state.supabaseStatus,
          isWorkspaceLoading: false,
        });

        return localWorkspace;
      },

      syncLocalWorkspaceToCloud: async (workspaceId) => {
        const state = get();
        const targetId = workspaceId || state.currentWorkspaceId || state.workspace?.id;
        const sourceWs = state.workspaces.find((w) => w.id === targetId);
        if (!sourceWs) {
          return {
            success: false,
            error: trStatic("Local workspace not found.", "Workspace locale non trovato."),
          };
        }

        if (!isSupabaseConfigured()) {
          return {
            success: false,
            error: trStatic(
              "Configure the Chrono server address in Settings first.",
              "Configura prima l'indirizzo del server Chrono nelle impostazioni."
            ),
          };
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) {
          return {
            success: false,
            error: trStatic(
              "Sign in to your online Chrono account first to sync.",
              "Accedi prima al tuo account Chrono online per sincronizzare."
            ),
          };
        }

        if (!hasRemoteApiBackend()) {
          return {
            success: false,
            error: trStatic(
              "Enter the URL of your online Chrono instance (e.g. https://your-domain.com) to complete database upload.",
              "Inserisci l'URL della tua istanza Chrono online (es. https://tuo-dominio.com) per completare il caricamento su database."
            ),
          };
        }

        set({ supabaseStatus: "syncing" });

        // Cloud Postgres workspace IDs must be valid RFC-4122 UUIDs
        const cloudWorkspaceId = UUID_REGEX.test(sourceWs.id) ? sourceWs.id : crypto.randomUUID();
        const oldId = sourceWs.id;
        const now = new Date().toISOString();

        const cloudWorkspace: Workspace = {
          ...sourceWs,
          id: cloudWorkspaceId,
          region: sourceWs.region === "Local SQLite" ? "eu-central-1" : sourceWs.region,
          updatedAt: now,
        };

        saveCloudConfig({
          mode: "cloud",
          linkedEmail: session.user?.email || null,
        });

        const wsSyncRes = await supabaseSync.syncWorkspace(cloudWorkspace);
        if (!wsSyncRes.success) {
          set({ supabaseStatus: "error" });
          return {
            success: false,
            error:
              wsSyncRes.error ||
              trStatic(
                "Remote workspace creation failed.",
                "Creazione workspace remoto non riuscita."
              ),
          };
        }

        // Remap all child entities linked to the old local workspace ID, local owner ID, and local team ID
        const authEmail = session.user?.email?.toLowerCase();
        const matchedCloudAcc = authEmail
          ? state.accounts.find((a) => a.email?.toLowerCase() === authEmail)
          : null;
        const targetOwnerId = matchedCloudAcc?.id || state.currentAccountId || session.user?.id || null;
        const localUserIds = new Set([LOCAL_USER_ID, "user-1", "usr-local-owner"]);
        const remapOwner = (id?: string | null) =>
          id && localUserIds.has(id) ? targetOwnerId : (id ?? null);
        const targetTeamId = `team-${cloudWorkspaceId}`;

        if (oldId !== cloudWorkspaceId) {
          set((curr) => ({
            workspaces: curr.workspaces.map((w) => (w.id === oldId ? cloudWorkspace : w)),
            workspace: curr.workspace?.id === oldId ? cloudWorkspace : curr.workspace,
            currentWorkspaceId:
              curr.currentWorkspaceId === oldId ? cloudWorkspaceId : curr.currentWorkspaceId,
            team:
              curr.team.workspaceId === oldId
                ? { ...curr.team, id: targetTeamId, workspaceId: cloudWorkspaceId }
                : curr.team,
            projects: curr.projects.map((p) =>
              p.workspaceId === oldId
                ? {
                    ...p,
                    workspaceId: cloudWorkspaceId,
                    teamId: targetTeamId,
                    leadId: remapOwner(p.leadId) || undefined,
                  }
                : p
            ),
            issues: curr.issues.map((i) =>
              i.workspaceId === oldId
                ? {
                    ...i,
                    workspaceId: cloudWorkspaceId,
                    teamId: targetTeamId,
                    assigneeId: remapOwner(i.assigneeId),
                    creatorId: remapOwner(i.creatorId),
                  }
                : i
            ),
            habits: curr.habits.map((h) =>
              h.workspaceId === oldId ? { ...h, workspaceId: cloudWorkspaceId } : h
            ),
            tags: curr.tags.map((t) =>
              t.workspaceId === oldId ? { ...t, workspaceId: cloudWorkspaceId } : t
            ),
            projectFolders: curr.projectFolders.map((f) =>
              f.workspaceId === oldId ? { ...f, workspaceId: cloudWorkspaceId } : f
            ),
            issueLists: curr.issueLists.map((l) =>
              l.workspaceId === oldId ? { ...l, workspaceId: cloudWorkspaceId } : l
            ),
            timelineEvents: curr.timelineEvents.map((ev) =>
              ev.workspaceId === oldId ? { ...ev, workspaceId: cloudWorkspaceId } : ev
            ),
          }));

          const meta = readStandaloneMeta();
          if (meta && meta.primaryWorkspaceId === oldId) {
            writeStandaloneMeta({
              ...meta,
              primaryWorkspaceId: cloudWorkspaceId,
            });
          }
        }

        const updatedState = get();
        const wsProjects = updatedState.projects.filter((p) => p.workspaceId === cloudWorkspaceId);
        const wsIssues = updatedState.issues.filter((i) => i.workspaceId === cloudWorkspaceId);
        const wsHabits = updatedState.habits.filter((h) => h.workspaceId === cloudWorkspaceId);
        const wsTags = updatedState.tags.filter((t) => t.workspaceId === cloudWorkspaceId);
        const wsFolders = updatedState.projectFolders.filter(
          (f) => f.workspaceId === cloudWorkspaceId
        );
        const wsIssueLists = updatedState.issueLists.filter(
          (l) => l.workspaceId === cloudWorkspaceId
        );
        const wsPomodoros = (updatedState.pomodoro.sessions || []).filter(
          (s) => !s.workspaceId || s.workspaceId === oldId || s.workspaceId === cloudWorkspaceId
        ).map((s) => ({ ...s, workspaceId: cloudWorkspaceId }));

        const pushRes = await supabaseSync.pushAllToSupabase({
          workspaces: [cloudWorkspace],
          accounts: updatedState.accounts,
          projects: wsProjects,
          issues: wsIssues,
          habits: wsHabits,
          tags: wsTags,
          folders: wsFolders,
          issueLists: wsIssueLists,
          pomodoroSessions: wsPomodoros,
          workspaceId: cloudWorkspaceId,
        });

        if (!pushRes.success) {
          set({ supabaseStatus: "error" });
          return {
            success: false,
            error:
              pushRes.error ||
              trStatic(
                "Workspace entities synchronization failed.",
                "Sincronizzazione entità workspace non riuscita."
              ),
          };
        }

        saveCloudConfig({
          mode: "cloud",
          linkedEmail: session.user?.email || null,
          lastSyncedAt: new Date().toISOString(),
        });

        set({ supabaseStatus: "connected" });
        return { success: true, cloudWorkspaceId };
      },

      disconnectCloudAccount: async () => {
        try {
          await supabase.auth.signOut();
        } catch {
          // Proceed returning to local state cleanly even if offline
        }

        if (isDesktopApp()) {
          saveCloudConfig({
            mode: "local",
            offlineMode: true,
            linkedEmail: null,
          });
          set({ supabaseStatus: "local" });
          get().ensureLocalStandaloneWorkspace();
          get().addToast({
            title: trStatic("Local mode active", "Modalità locale attiva"),
            description: trStatic(
              "Online account disconnected. Local data on this device remains saved.",
              "Account online disconnesso. I dati locali su questo PC restano salvati."
            ),
            type: "info",
          });
        } else {
          saveCloudConfig({
            mode: "local",
            offlineMode: true,
            linkedEmail: null,
          });
          set({
            workspaces: [],
            workspace: emptyWorkspace,
            currentWorkspaceId: "",
            projects: [],
            issues: [],
            habits: [],
            tags: [],
            projectFolders: [],
            trash: [],
            supabaseStatus: "offline",
          });
        }
      },

      pushToSupabase: async () => {
        if (!isSupabaseConfigured() || isOfflineModeActive()) {
          set({ supabaseStatus: isDesktopApp() || getCloudConfig().mode === "local" ? "local" : "offline" });
          get().addToast({
            title: trStatic("Local mode active", "Modalità locale attiva"),
            description: trStatic(
              "Connect an online Chrono account to sync to a remote database.",
              "Collega un account Chrono online per sincronizzare su database remoto."
            ),
            type: "info",
          });
          return {
            success: false,
            error: trStatic("Local mode active", "Modalità locale attiva"),
          };
        }
        const state = get();
        if (state.workspaces.length === 0 || !state.currentWorkspaceId) {
          return { success: true };
        }
        if (state.currentWorkspaceId.startsWith("ws-local-")) {
          return get().syncLocalWorkspaceToCloud(state.currentWorkspaceId);
        }
        set({ supabaseStatus: "syncing" });
        const res = await supabaseSync.pushAllToSupabase({
          workspaces: state.workspaces.filter((w) => !w.id.startsWith("ws-local-")),
          accounts: state.accounts,
          projects: state.projects.filter((p) => !p.workspaceId?.startsWith("ws-local-")),
          issues: state.issues.filter((i) => !i.workspaceId?.startsWith("ws-local-")),
          habits: state.habits.filter((h) => !h.workspaceId?.startsWith("ws-local-")),
          tags: state.tags.filter((t) => !t.workspaceId?.startsWith("ws-local-")),
          folders: state.projectFolders.filter((f) => !f.workspaceId?.startsWith("ws-local-")),
          issueLists: state.issueLists.filter((l) => !l.workspaceId?.startsWith("ws-local-")),
          pomodoroSessions: (state.pomodoro.sessions || []).filter((s) => !s.workspaceId?.startsWith("ws-local-")),
          workspaceId: state.currentWorkspaceId,
        });

        if (res.success) {
          saveCloudConfig({ lastSyncedAt: new Date().toISOString() });
          set({ supabaseStatus: "connected" });
          get().addToast({
            title: trStatic("Cloud Sync Completed", "Cloud Sync Completato"),
            description: trStatic(
              "All local data has been synced to Supabase",
              "Tutti i dati locali sono stati sincronizzati su Supabase"
            ),
            type: "success",
          });
          return { success: true };
        } else {
          set({ supabaseStatus: "error" });
          get().addToast({
            title: trStatic("Cloud Sync Error", "Errore Cloud Sync"),
            description: res.error || trStatic("Error during push", "Errore durante il push"),
            type: "error",
          });
          return { success: false, error: res.error };
        }
      },

      pullFromSupabase: async (force = false) => {
        if (!isSupabaseConfigured() || isOfflineModeActive()) {
          set({ supabaseStatus: isDesktopApp() || getCloudConfig().mode === "local" ? "local" : "offline" });
          return false;
        }

        if (activePullPromise) {
          if (!force) {
            return activePullPromise;
          }
          try {
            await activePullPromise;
          } catch {
            // Proceed with forced pull for the latest active workspace
          }
        }

        if (!force && Date.now() - lastPullCompletedAt < PULL_COOLDOWN_MS) {
          return true;
        }

        const requestedWorkspaceId = get().currentWorkspaceId || undefined;

        activePullPromise = (async () => {
          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();
            if (!session?.user) {
              set({ supabaseStatus: isDesktopApp() ? "local" : "offline" });
              return false;
            }

            if (get().supabaseStatus !== "connected") {
              set({ supabaseStatus: "syncing" });
            }
            const data = await supabaseSync.pullAllFromSupabase(requestedWorkspaceId);
            if (!data) {
              set({
                supabaseStatus:
                  isDesktopApp() || isOfflineModeActive() ? "local" : "offline",
              });
              return false;
            }

            lastPullCompletedAt = Date.now();
            const existingAccounts = get().accounts;
            const incomingAccounts = data.accounts || [];
            const incomingAccountIds = new Set(incomingAccounts.map((a) => a.id));
            const accounts =
              incomingAccounts.length > 0
                ? [...incomingAccounts, ...existingAccounts.filter((a) => !incomingAccountIds.has(a.id))]
                : existingAccounts;
          const currentEmail = (session.user.email || get().currentUser.email || "").toLowerCase();
          const matchingAccount = currentEmail
            ? accounts.find((a) => a.email?.toLowerCase() === currentEmail)
            : null;

          const remoteWorkspaces = data.workspaces || [];

          // Preserve local standalone workspaces on desktop or any unpushed ws-local-* workspace
          const existingWorkspaces = get().workspaces;
          const localStandaloneWorkspaces = existingWorkspaces.filter(
            (w) => w.id.startsWith("ws-local-") && !remoteWorkspaces.some((rw) => rw.id === w.id)
          );

          if (remoteWorkspaces.length === 0) {
            if (isDesktopApp() && existingWorkspaces.length > 0) {
              saveCloudConfig({
                linkedEmail: session.user.email || null,
                lastSyncedAt: new Date().toISOString(),
              });
              set({
                supabaseStatus: "connected",
                ...(matchingAccount
                  ? {
                      accounts: [matchingAccount],
                      currentAccountId: matchingAccount.id,
                      currentUser: {
                        id: matchingAccount.id,
                        identifier: matchingAccount.identifier,
                        internalId: matchingAccount.internalId,
                        name: matchingAccount.name,
                        username: matchingAccount.username,
                        email: matchingAccount.email,
                        role: matchingAccount.role,
                        avatarUrl:
                          matchingAccount.avatarUrl ||
                          get().currentUser.avatarUrl ||
                          get().currentUser.avatar ||
                          undefined,
                      },
                    }
                  : {}),
              });
              return true;
            }

            set({
              supabaseStatus: "connected",
              workspaces: [],
              workspace: emptyWorkspace,
              currentWorkspaceId: "",
              projects: [],
              issues: [],
              habits: [],
              tags: [],
              projectFolders: [],
              trash: [],
              ...(matchingAccount
                ? {
                    accounts: [matchingAccount],
                    currentAccountId: matchingAccount.id,
                    currentUser: {
                      id: matchingAccount.id,
                      identifier: matchingAccount.identifier,
                      internalId: matchingAccount.internalId,
                      name: matchingAccount.name,
                      username: matchingAccount.username,
                      email: matchingAccount.email,
                      role: matchingAccount.role,
                      avatarUrl:
                        matchingAccount.avatarUrl ||
                        get().currentUser.avatarUrl ||
                        get().currentUser.avatar ||
                        undefined,
                    },
                  }
                : {}),
            });
            return true;
          }

          // User is verified member of one or more remote workspaces.
          // Retain unpushed local standalone workspaces side-by-side without overwriting them.
          const workspaces = [...remoteWorkspaces, ...localStandaloneWorkspaces];
          const allowedWsIds = new Set(remoteWorkspaces.map((w) => w.id));
          const pulledWsIds = new Set(
            data.scopedWorkspaceIds && data.scopedWorkspaceIds.length > 0
              ? data.scopedWorkspaceIds
              : remoteWorkspaces.map((w) => w.id)
          );
          const localWsIds = new Set(localStandaloneWorkspaces.map((w) => w.id));
          const allVisibleWsIds = new Set(workspaces.map((w) => w.id));

          const currentWorkspaceId = allVisibleWsIds.has(get().currentWorkspaceId)
            ? get().currentWorkspaceId
            : workspaces[0].id;
          const activeWorkspace = workspaces.find((w) => w.id === currentWorkspaceId) || workspaces[0];

          // Retain and reconcile local projects for pulled remote workspaces (Last-Write-Wins by updatedAt)
          const localProjectById = new Map(get().projects.map((p) => [p.id, p]));
          const newerLocalProjectsToPush: Project[] = [];
          const remoteProjects = (data.projects || [])
            .filter((p) => p.workspaceId && allowedWsIds.has(p.workspaceId))
            .map((rp) => {
              const lp = localProjectById.get(rp.id);
              if (lp && lp.updatedAt && rp.updatedAt && new Date(lp.updatedAt).getTime() > new Date(rp.updatedAt).getTime()) {
                newerLocalProjectsToPush.push(lp);
                return {
                  ...lp,
                  updates: (rp.updates && rp.updates.length > 0) ? rp.updates : lp.updates,
                  activities: (rp.activities && rp.activities.length > 0) ? rp.activities : lp.activities,
                };
              }
              return rp;
            });
          const remoteProjectIds = new Set(remoteProjects.map((p) => p.id));
          const remoteProjectSlugs = new Set(remoteProjects.map((p) => p.slug));

          const localStandaloneProjects = get().projects.filter(
            (p) => p.workspaceId && localWsIds.has(p.workspaceId)
          );
          const preservedOtherRemoteProjects = get().projects.filter(
            (p) => p.workspaceId && allowedWsIds.has(p.workspaceId) && !pulledWsIds.has(p.workspaceId)
          );

          const defaultRemoteWsId = remoteWorkspaces[0].id;
          const localOnlyProjects = get().projects.filter((p) => {
            if (p.workspaceId && localWsIds.has(p.workspaceId)) return false;
            if (p.workspaceId && allowedWsIds.has(p.workspaceId) && !pulledWsIds.has(p.workspaceId)) return false;
            const belongsToAllowed = !p.workspaceId || pulledWsIds.has(p.workspaceId);
            const existsInRemote = remoteProjectIds.has(p.id) || (p.slug && remoteProjectSlugs.has(p.slug));
            return belongsToAllowed && !existsInRemote;
          }).map((p) => ({
            ...p,
            workspaceId: p.workspaceId && allowedWsIds.has(p.workspaceId) ? p.workspaceId : defaultRemoteWsId,
          }));

          // Background sync local-only or newer local projects belonging to pulled remote workspaces
          [...localOnlyProjects, ...newerLocalProjectsToPush].forEach((p) => {
            void supabaseSync.syncProject(p);
          });

          const projects = [
            ...remoteProjects,
            ...preservedOtherRemoteProjects,
            ...localOnlyProjects,
            ...localStandaloneProjects,
          ];

          // Retain and reconcile local issues (Last-Write-Wins by updatedAt)
          const localIssueById = new Map(get().issues.map((i) => [i.id, i]));
          const newerLocalIssuesToPush: Issue[] = [];
          const remoteIssues = (data.issues || [])
            .filter((i) => i.workspaceId && allowedWsIds.has(i.workspaceId))
            .map((ri) => {
              const li = localIssueById.get(ri.id);
              if (li && li.updatedAt && ri.updatedAt && new Date(li.updatedAt).getTime() > new Date(ri.updatedAt).getTime()) {
                newerLocalIssuesToPush.push(li);
                return li;
              }
              return ri;
            });
          const remoteIssueIds = new Set(remoteIssues.map((i) => i.id));

          const localStandaloneIssues = get().issues.filter(
            (i) => i.workspaceId && localWsIds.has(i.workspaceId)
          );
          const preservedOtherRemoteIssues = get().issues.filter(
            (i) => i.workspaceId && allowedWsIds.has(i.workspaceId) && !pulledWsIds.has(i.workspaceId)
          );

          const localOnlyIssues = get().issues.filter((i) => {
            if (i.workspaceId && localWsIds.has(i.workspaceId)) return false;
            if (i.workspaceId && allowedWsIds.has(i.workspaceId) && !pulledWsIds.has(i.workspaceId)) return false;
            const belongsToAllowed = !i.workspaceId || pulledWsIds.has(i.workspaceId);
            return belongsToAllowed && !remoteIssueIds.has(i.id);
          }).map((i) => ({
            ...i,
            workspaceId: i.workspaceId && allowedWsIds.has(i.workspaceId) ? i.workspaceId : defaultRemoteWsId,
          }));

          [...localOnlyIssues, ...newerLocalIssuesToPush].forEach((iss) => {
            void supabaseSync.syncIssue(iss);
          });

          const issues = [
            ...remoteIssues,
            ...preservedOtherRemoteIssues,
            ...localOnlyIssues,
            ...localStandaloneIssues,
          ];
          const remoteComments = (data.issueComments || []).filter(
            (c) => !c.workspaceId || allowedWsIds.has(c.workspaceId)
          );
          const remoteCommentIds = new Set(remoteComments.map((c) => c.id));
          const preservedOtherRemoteComments = (get().issueComments || []).filter(
            (c) =>
              !remoteCommentIds.has(c.id) &&
              ((c.workspaceId && localWsIds.has(c.workspaceId)) ||
                (c.workspaceId && allowedWsIds.has(c.workspaceId) && !pulledWsIds.has(c.workspaceId)))
          );
          const issueComments = [...remoteComments, ...preservedOtherRemoteComments].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );

          const retainNonPulled = <T extends { workspaceId?: string }>(items: T[]) =>
            items.filter(
              (item) =>
                item.workspaceId &&
                (localWsIds.has(item.workspaceId) ||
                  (allowedWsIds.has(item.workspaceId) && !pulledWsIds.has(item.workspaceId)))
            );

          const habits = [
            ...(data.habits || []).filter((h) => !h.workspaceId || allowedWsIds.has(h.workspaceId)),
            ...retainNonPulled(get().habits),
          ];
          const tags = [
            ...(data.tags || []).filter((t) => !t.workspaceId || allowedWsIds.has(t.workspaceId)),
            ...retainNonPulled(get().tags),
          ];
          const projectFolders = [
            ...(data.folders || []).filter((f) => !f.workspaceId || allowedWsIds.has(f.workspaceId)),
            ...retainNonPulled(get().projectFolders),
          ];
          const issueLists = [
            ...(data.issueLists || []).filter((l) => !l.workspaceId || allowedWsIds.has(l.workspaceId)),
            ...retainNonPulled(get().issueLists),
          ];
          const remotePomodoroIds = new Set((data.pomodoroSessions || []).map((s) => s.id));
          const mergedPomodoroSessions = [
            ...(data.pomodoroSessions || []),
            ...(get().pomodoro.sessions || []).filter((s) => !remotePomodoroIds.has(s.id)),
          ];

          saveCloudConfig({
            linkedEmail: session.user.email || null,
            lastSyncedAt: new Date().toISOString(),
          });

          set({
            supabaseStatus: "connected",
            workspaces,
            currentWorkspaceId,
            workspace: activeWorkspace,
            accounts: accounts.map((a) => {
              const currentAv = get().currentUser.avatarUrl || get().currentUser.avatar;
              if (matchingAccount && a.id === matchingAccount.id && !a.avatarUrl && currentAv) {
                return { ...a, avatarUrl: currentAv };
              }
              return a;
            }),
            ...(matchingAccount
              ? {
                  currentAccountId: matchingAccount.id,
                  currentUser: {
                    id: matchingAccount.id,
                    identifier: matchingAccount.identifier,
                    internalId: matchingAccount.internalId,
                    name: matchingAccount.name,
                    username: matchingAccount.username,
                    email: matchingAccount.email,
                    role: activeWorkspace?.role || matchingAccount.role,
                    avatarUrl: matchingAccount.avatarUrl || get().currentUser.avatarUrl || get().currentUser.avatar || undefined,
                    coverUrl: matchingAccount.coverUrl ?? get().currentUser.coverUrl ?? null,
                    coverGradient: matchingAccount.coverGradient ?? get().currentUser.coverGradient ?? null,
                    department: matchingAccount.department ?? get().currentUser.department ?? null,
                    title: matchingAccount.title ?? get().currentUser.title ?? null,
                    bio: matchingAccount.bio ?? get().currentUser.bio ?? null,
                    location: matchingAccount.location ?? get().currentUser.location ?? null,
                    timezone: matchingAccount.timezone ?? get().currentUser.timezone ?? null,
                    phone: matchingAccount.phone ?? get().currentUser.phone ?? null,
                    github: matchingAccount.github ?? get().currentUser.github ?? null,
                    twitter: matchingAccount.twitter ?? get().currentUser.twitter ?? null,
                    website: matchingAccount.website ?? get().currentUser.website ?? null,
                    availabilityStatus: matchingAccount.availabilityStatus ?? get().currentUser.availabilityStatus ?? "online",
                    statusText: matchingAccount.statusText ?? get().currentUser.statusText ?? null,
                    lastSeenAt: matchingAccount.lastSeenAt ?? get().currentUser.lastSeenAt ?? null,
                  },
                }
              : {}),
            projects,
            issues,
            issueComments,
            habits,
            tags,
            projectFolders,
            issueLists,
            pomodoro: {
              ...get().pomodoro,
              sessions: mergedPomodoroSessions,
            },
          });

            return true;
          } finally {
            activePullPromise = null;
          }
        })();

        return activePullPromise;
      },

      restorePreviousUserData: async () => {
        // Disabled to prevent obsolete mock versions from corrupting production workspace state
        if (typeof window === "undefined") return;
        const keys = [
          "chrono_app_store_v6",
          "chrono_app_store_v5",
          "chrono_app_store_v4",
          "chrono_app_store_v3",
          "chrono_app_store_v2",
          "chrono_app_store_v1",
        ];
        for (const k of keys) {
          try {
            window.localStorage.removeItem(k);
          } catch (_) {}
        }
      },

      setActiveModal: (modal) => set({ activeModal: modal }),
      setSelectedIssueId: (id) => set({ selectedIssueId: id }),
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

      addToast: (toast) => {
        const id = "toast-" + Date.now() + Math.random().toString(36).substring(2, 5);
        const newToast: ToastMessage = { ...toast, id };
        set((state) => ({ toasts: [...state.toasts, newToast] }));
        setTimeout(() => {
          get().removeToast(id);
        }, 5000);
      },

      removeToast: (id) => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      },

      createProject: (projectData) => {
        const state = get();
        const id = "proj-" + Date.now();
        const slug = (projectData.name || "project")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).substring(2, 8);

        const projectIndex = state.projects.length + 1;
        const targetWorkspaceId = projectData.workspaceId || state.currentWorkspaceId || state.workspace?.id || "";

        const newProject: Project = {
          id,
          identifier: projectData.identifier || `PRJ-${projectIndex}`,
          internalId: projectData.internalId || `prj_${Math.random().toString(36).substring(2, 9)}`,
          workspaceId: targetWorkspaceId,
          name: projectData.name || "Untitled Project",
          slug: projectData.slug || slug,
          summary: projectData.summary || "",
          description: projectData.description || "",
          status: projectData.status || "Backlog",
          priority: projectData.priority || "none",
          icon: projectData.icon || "L",
          iconColor: projectData.iconColor || "#e53e3e",
          iconBg: projectData.iconBg || "#2a0808",
          coverUrl: projectData.coverUrl !== undefined ? projectData.coverUrl : null,
          coverGradient: projectData.coverGradient ?? null,
          teamId: state.team.id,
          leadId: projectData.leadId || state.currentUser.id,
          projectMembers: (projectData.leadId || state.currentUser.id)
            ? [{ accountId: projectData.leadId || state.currentUser.id, role: "lead" }]
            : [],
          lead: projectData.lead || state.currentUser,
          startDate: projectData.startDate || null,
          targetDate: projectData.targetDate || null,
          ...(projectData.repoUrl ? { repoUrl: projectData.repoUrl } : {}),
          ...(projectData.clientIds !== undefined || projectData.clientId !== undefined
            ? {
                clientId: projectData.clientIds?.[0] ?? projectData.clientId ?? null,
                clientIds:
                  projectData.clientIds ??
                  (projectData.clientId ? [projectData.clientId] : []),
              }
            : {}),
          links: projectData.links || [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          milestones: [],
          updates: [],
          activities: [
            {
              id: "act-" + Date.now(),
              action: "created the project",
              details: null,
              projectId: id,
              userId: state.currentUser.id,
              user: state.currentUser,
              createdAt: new Date().toISOString(),
            },
          ],
        };

        set((state) => ({
          projects: [newProject, ...state.projects],
        }));

        supabaseSync.syncProject(newProject);

        get().addTimelineEvent({
          action: "project_created",
          entityType: "project",
          entityId: newProject.id,
          entityIdentifier: newProject.identifier,
          entityTitle: newProject.name,
          entityHref: `/project/${newProject.slug}`,
          description: trStatic(
            'Created new project "{{name}}" with status {{status}} and priority {{priority}}',
            'Creato nuovo progetto "{{name}}" con stato {{status}} e priorità {{priority}}',
            { name: newProject.name, status: newProject.status, priority: newProject.priority }
          ),
          workspaceId: targetWorkspaceId,
        });

        get().addToast({
          title: trStatic("Project Created", "Progetto Creato"),
          description: trStatic(
            '"{{name}}" saved to the active workspace.',
            '"{{name}}" salvato nel workspace attivo.',
            { name: newProject.name }
          ),
          actionLabel: trStatic("Open Project", "Apri Progetto"),
          actionHref: `/project/${newProject.slug}`,
          type: "success",
        });

        return newProject;
      },

      importProjectFromMarkdown: (parsedData) => {
        const state = get();
        const projectId = "proj-" + Date.now();
        const targetWorkspaceId =
          state.currentWorkspaceId ||
          state.workspace?.id ||
          state.workspaces[0]?.id ||
          "";
        const slug = parsedData.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).substring(2, 8);

        const activeTeamId =
          state.team?.id && state.team.id !== "team-1"
            ? state.team.id
            : `team-${targetWorkspaceId}`;

        // 1. Build Milestones
        const milestones: Milestone[] = (parsedData.milestones || []).map((m, idx) => ({
          id: `ms-${Date.now()}-${idx}`,
          name: m.name,
          targetDate: m.targetDate || null,
          completed: m.completed || false,
          sortOrder: idx,
          projectId,
        }));

        // 2. Build Project
        const newProject: Project = {
          id: projectId,
          workspaceId: targetWorkspaceId,
          name: parsedData.name,
          slug,
          summary: parsedData.summary,
          description: parsedData.description,
          status: parsedData.status,
          priority: parsedData.priority,
          icon: parsedData.icon || "cube",
          iconColor: parsedData.iconColor || "#5e6ad2",
          iconBg: parsedData.iconBg || "#121419",
          coverUrl: parsedData.coverUrl || null,
          coverGradient: parsedData.coverGradient || null,
          teamId: activeTeamId,
          leadId: state.currentUser.id,
          lead: state.currentUser,
          startDate: new Date().toISOString().split("T")[0],
          targetDate: parsedData.targetDate || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          milestones: sortMilestones(milestones),
          updates: [
            {
              id: `upd-${Date.now()}`,
              body: trStatic(
                "Project successfully imported from Markdown specification with {{issues}} issues and {{milestones}} milestones.",
                "Progetto importato con successo da specifica Markdown contenente {{issues}} issue e {{milestones}} milestone.",
                { issues: parsedData.issues.length, milestones: milestones.length }
              ),
              status: "on_track",
              projectId,
              authorId: state.currentUser.id,
              author: state.currentUser,
              createdAt: new Date().toISOString(),
            },
          ],
          activities: [
            {
              id: `act-${Date.now()}`,
              action: "imported project from Markdown",
              details: `Generated ${parsedData.issues.length} issues and ${milestones.length} milestones.`,
              projectId,
              userId: state.currentUser.id,
              user: state.currentUser,
              createdAt: new Date().toISOString(),
            },
          ],
        };

        // 3. Build Issues
        const newIssues: Issue[] = (parsedData.issues || []).map((iss, idx) => {
          const issueId = `issue-${Date.now()}-${idx}`;
          const nextNum = state.issues.length + idx + 1;
          const identifier = `${state.team.key}-${nextNum}`;

          return {
            id: issueId,
            identifier,
            workspaceId: targetWorkspaceId,
            title: iss.title,
            description: iss.description || "",
            status: iss.status,
            priority: iss.priority,
            estimate: iss.estimate || null,
            sortOrder: state.issues.length + idx + 1,
            teamId: activeTeamId,
            projectId,
            project: newProject,
            assigneeId: state.currentUser.id,
            assignee: state.currentUser,
            creatorId: state.currentUser.id,
            creator: state.currentUser,
            labels: iss.labels || [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        });

        set((prevState) => ({
          projects: [newProject, ...prevState.projects],
          issues: [...newIssues, ...prevState.issues],
          ...((!prevState.currentWorkspaceId) ? { currentWorkspaceId: targetWorkspaceId } : {}),
        }));

        supabaseSync.syncProject(newProject);
        newIssues.forEach((iss) => supabaseSync.syncIssue(iss));

        get().addToast({
          title: trStatic("Project imported", "Progetto importato con successo"),
          description: trStatic(
            "{{name}} ({{count}} issues created)",
            "{{name}} ({{count}} issue create)",
            { name: newProject.name, count: newIssues.length }
          ),
          actionLabel: trStatic("Open Project", "Apri Progetto"),
          actionHref: `/project/${newProject.slug}`,
          type: "success",
        });

        return newProject;
      },

      importBulkProjectsFromMarkdown: (projectsData) => {
        const state = get();
        const createdProjects: Project[] = [];
        const allNewIssues: Issue[] = [];
        let issueCounter = state.issues.length;
        const targetWorkspaceId =
          state.currentWorkspaceId ||
          state.workspace?.id ||
          state.workspaces[0]?.id ||
          "";

        projectsData.forEach((parsedData, pIdx) => {
          const projectId = `proj-${Date.now()}-${pIdx}`;
          const nextPrjNum = state.projects.length + createdProjects.length + 1;
          const identifier = `PRJ-${nextPrjNum}`;
          const internalId = `prj_${Math.random().toString(36).substring(2, 9)}`;
          const slug = `${parsedData.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")}-${Math.random().toString(36).substring(2, 8)}`;

          const newMilestones: Milestone[] = (parsedData.milestones || []).map((ms, msIdx) => ({
            id: `ms-${Date.now()}-${pIdx}-${msIdx}`,
            name: ms.name,
            targetDate: ms.targetDate || null,
            completed: ms.completed,
            projectId,
          }));

          const colors = ["#5e6ad2", "#34d399", "#f59e0b", "#ec4899", "#8b5cf6", "#3b82f6"];
          const bgs = ["#13162b", "#062316", "#261a06", "#260a1a", "#1a0d2e", "#0a192f"];
          const colorIdx = (state.projects.length + pIdx) % colors.length;

          const activeTeamId =
            state.team?.id && state.team.id !== "team-1"
              ? state.team.id
              : `team-${targetWorkspaceId}`;

          const newProject: Project = {
            id: projectId,
            identifier,
            internalId,
            workspaceId: targetWorkspaceId,
            name: parsedData.name,
            slug,
            summary: parsedData.summary,
            description: parsedData.description,
            status: parsedData.status,
            priority: parsedData.priority,
            icon: parsedData.icon || parsedData.name.charAt(0).toUpperCase() || "P",
            iconColor: parsedData.iconColor || colors[colorIdx],
            iconBg: parsedData.iconBg || bgs[colorIdx],
            coverUrl: parsedData.coverUrl || null,
            coverGradient: parsedData.coverGradient || null,
            teamId: activeTeamId,
            leadId: state.currentUser.id,
            lead: state.currentUser,
            startDate: null,
            targetDate: parsedData.targetDate || null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            milestones: sortMilestones(newMilestones),
            updates: [],
            activities: [
              {
                id: `act-${Date.now()}-${pIdx}`,
                action: "imported project from bulk Markdown",
                details: `${newMilestones.length} milestones, ${(parsedData.issues || []).length} issues`,
                projectId,
                userId: state.currentUser.id,
                user: state.currentUser,
                createdAt: new Date().toISOString(),
              },
            ],
          };

          // Build project issues
          const projectIssues: Issue[] = (parsedData.issues || []).map((iss) => {
            issueCounter++;
            const issueId = `issue-${Date.now()}-${issueCounter}`;
            const issIdentifier = `${state.team.key}-${issueCounter}`;

            return {
              id: issueId,
              identifier: issIdentifier,
              workspaceId: targetWorkspaceId,
              title: iss.title,
              description: iss.description || "",
              status: iss.status,
              priority: iss.priority,
              estimate: iss.estimate || null,
              sortOrder: issueCounter,
              teamId: activeTeamId,
              projectId,
              project: newProject,
              assigneeId: state.currentUser.id,
              assignee: state.currentUser,
              creatorId: state.currentUser.id,
              creator: state.currentUser,
              labels: iss.labels || [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
          });

          createdProjects.push(newProject);
          allNewIssues.push(...projectIssues);
        });

        set((prevState) => ({
          projects: [...createdProjects, ...prevState.projects],
          issues: [...allNewIssues, ...prevState.issues],
          ...((!prevState.currentWorkspaceId) ? { currentWorkspaceId: targetWorkspaceId } : {}),
        }));

        createdProjects.forEach((p) => supabaseSync.syncProject(p));
        allNewIssues.forEach((iss) => supabaseSync.syncIssue(iss));

        get().addToast({
          title: trStatic("Multi-Project Import Completed", "Importazione Multi-Progetto Completata"),
          description: trStatic(
            "{{projects}} projects imported ({{issues}} tasks created)",
            "{{projects}} progetti importati ({{issues}} task create)",
            { projects: createdProjects.length, issues: allNewIssues.length }
          ),
          actionLabel: trStatic("View Projects", "Vedi Progetti"),
          actionHref: `/projects`,
          type: "success",
        });

        return createdProjects;
      },

      updateProject: (id, updates) => {
        const state = get();
        const prev = state.projects.find((p) => p.id === id || p.slug === id);
        const normalizedUpdates = { ...updates };
        if (updates.clientIds !== undefined && updates.clientId === undefined) {
          normalizedUpdates.clientId = updates.clientIds[0] || null;
        }
        if (prev && updates.projectMembers === undefined) {
          const projectMembers = new Map(
            (prev.projectMembers || []).map((member) => [member.accountId, member.role])
          );
          const nextLeadId = updates.leadId ?? prev.leadId;
          if (updates.members !== undefined) {
            const selectedIds = new Set([
              ...updates.members.map((member) => member.id),
              ...(nextLeadId ? [nextLeadId] : []),
            ]);
            for (const accountId of projectMembers.keys()) {
              if (!selectedIds.has(accountId)) projectMembers.delete(accountId);
            }
            for (const accountId of selectedIds) {
              projectMembers.set(
                accountId,
                accountId === nextLeadId ? "lead" : projectMembers.get(accountId) || "member"
              );
            }
          } else if (updates.leadId !== undefined) {
            if (prev.leadId && projectMembers.get(prev.leadId) === "lead") {
              projectMembers.set(prev.leadId, "member");
            }
            if (nextLeadId) projectMembers.set(nextLeadId, "lead");
          }
          if (updates.members !== undefined || updates.leadId !== undefined) {
            normalizedUpdates.projectMembers = [...projectMembers].map(
              ([accountId, role]) => ({ accountId, role })
            );
          }
        }

        set((s) => ({
          projects: s.projects.map((p) => {
            if (p.id === id || p.slug === id) {
              const updated = {
                ...p,
                ...normalizedUpdates,
                milestones: normalizedUpdates.milestones
                  ? sortMilestones(normalizedUpdates.milestones)
                  : p.milestones,
                updatedAt: new Date().toISOString(),
              };
              return updated;
            }
            return p;
          }),
        }));

        const updatedProj = get().projects.find((p) => p.id === id || p.slug === id);
        if (updatedProj) {
          supabaseSync.syncProject(updatedProj);
        }

        if (prev) {
          const diff: TimelineDiffItem[] = [];
          if (normalizedUpdates.status && normalizedUpdates.status !== prev.status) {
            diff.push({
              field: "status",
              label: trStatic("Status", "Stato"),
              oldValue: prev.status,
              newValue: normalizedUpdates.status,
            });
          }
          if (normalizedUpdates.priority && normalizedUpdates.priority !== prev.priority) {
            diff.push({
              field: "priority",
              label: trStatic("Priority", "Priorità"),
              oldValue: prev.priority,
              newValue: normalizedUpdates.priority,
            });
          }
          if (normalizedUpdates.name && normalizedUpdates.name !== prev.name) {
            diff.push({
              field: "name",
              label: trStatic("Title", "Titolo"),
              oldValue: prev.name,
              newValue: normalizedUpdates.name,
            });
          }

          const diffSummary =
            diff.length > 0 ? ` (${diff.map((d) => `${d.label}: ${d.newValue}`).join(", ")})` : "";
          get().addTimelineEvent({
            action: "project_updated",
            entityType: "project",
            entityId: prev.id,
            entityIdentifier: prev.identifier,
            entityTitle: normalizedUpdates.name || prev.name,
            entityHref: `/project/${prev.slug}`,
            description:
              trStatic(
                'Updated project "{{name}}"',
                'Aggiornato il progetto "{{name}}"',
                { name: normalizedUpdates.name || prev.name }
              ) + diffSummary,
            diff: diff.length > 0 ? diff : undefined,
            workspaceId: prev.workspaceId,
          });
        }
      },

      bulkUpdateProjects: (filter, updates, options) => {
        let count = 0;
        const normalizedUpdates = { ...updates };
        if (typeof normalizedUpdates.status === "string") {
          const s = normalizedUpdates.status.toLowerCase().replace(/[^a-z]/g, "");
          if (s.includes("done") || s.includes("complet")) normalizedUpdates.status = "Completed";
          else if (s.includes("todo") || s.includes("plan")) normalizedUpdates.status = "Planned";
          else if (s.includes("progress")) normalizedUpdates.status = "In Progress";
          else if (s.includes("backlog")) normalizedUpdates.status = "Backlog";
          else if (s.includes("pause")) normalizedUpdates.status = "Paused";
          else if (s.includes("cancel")) normalizedUpdates.status = "Canceled";
        }

        set((state) => ({
          projects: state.projects.map((p) => {
            // 1. Check if excluded
            if (options?.exclude) {
              const excl = Array.isArray(options.exclude) ? options.exclude : [options.exclude];
              const isExcluded = excl.some(
                (e) =>
                  e === p.id ||
                  e === p.slug ||
                  e === p.identifier ||
                  e === p.internalId ||
                  (p.name && e.toLowerCase() === p.name.toLowerCase()) ||
                  p.id.includes(e) ||
                  e.includes(p.id) ||
                  (p.slug && p.slug.includes(e))
              );
              if (isExcluded) return p;
            }

            // 2. Check if matches filter
            let isMatch = false;
            if (filter === "all" || !filter) {
              isMatch = true;
            } else if (Array.isArray(filter)) {
              isMatch = filter.some(
                (f) =>
                  f === p.id ||
                  f === p.slug ||
                  f === p.identifier ||
                  f === p.internalId ||
                  (p.name && f.toLowerCase() === p.name.toLowerCase())
              );
            } else if (typeof filter === "string") {
              const f = filter.trim();
              if (f === "all") isMatch = true;
              else if (
                f === p.id ||
                f === p.slug ||
                f === p.identifier ||
                f === p.internalId ||
                (p.name && f.toLowerCase() === p.name.toLowerCase()) ||
                p.id.includes(f) ||
                f.includes(p.id) ||
                (p.slug && p.slug.includes(f))
              ) {
                isMatch = true;
              }
            }

            if (isMatch) {
              count++;
              return {
                ...p,
                ...normalizedUpdates,
                updatedAt: new Date().toISOString(),
              };
            }
            return p;
          }),
        }));
        return count;
      },

      deleteProject: (id) => {
        const state = get();
        const project = state.projects.find((p) => p.id === id || p.slug === id);
        if (!project) return;

        const trashItem: TrashItem = {
          id: "trash-" + Date.now(),
          originalId: project.id,
          category: "project",
          title: project.name,
          description: project.summary || project.description?.slice(0, 100),
          workspaceId: state.currentWorkspaceId,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser.name,
          payload: project,
        };

        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id && p.slug !== id),
          trash: [trashItem, ...s.trash],
        }));

        supabaseSync.deleteProject(project.id);

        get().addTimelineEvent({
          action: "project_deleted",
          entityType: "project",
          entityId: project.id,
          entityIdentifier: project.identifier,
          entityTitle: project.name,
          description: trStatic(
            'Moved project "{{name}}" to Trash',
            'Spostato nel Cestino il progetto "{{name}}"',
            { name: project.name }
          ),
          workspaceId: project.workspaceId,
        });

        get().addToast({
          title: trStatic("Project Moved to Trash", "Progetto Spostato nel Cestino"),
          description: trStatic(
            '"{{name}}" is now in Trash.',
            '"{{name}}" è ora nel Cestino.',
            { name: project.name }
          ),
          actionLabel: trStatic("Open Trash", "Apri Cestino"),
          actionHref: "/trash",
          type: "info",
        });
      },

      createIssue: (issueData) => {
        const state = get();
        const id = "issue-" + Date.now();
        const teamKey = state.team.key || "CHR";
        const keyPattern = new RegExp(`^${teamKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`, "i");
        let maxNum = 0;
        for (const existing of state.issues) {
          const match = existing.identifier?.match(keyPattern);
          if (match) {
            const parsed = Number.parseInt(match[1], 10);
            if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
          }
        }
        for (const trashed of state.trash) {
          if (trashed.category !== "issue") continue;
          const payloadId = (trashed.payload as Partial<Issue> | undefined)?.identifier || trashed.title;
          const prefix = payloadId?.split(":")[0]?.trim();
          const match = prefix?.match(keyPattern);
          if (match) {
            const parsed = Number.parseInt(match[1], 10);
            if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
          }
        }
        const nextNum = maxNum + 1;
        const identifier = `${teamKey}-${nextNum}`;

        const targetWorkspaceId = issueData.workspaceId || state.currentWorkspaceId || state.workspace?.id || "";

        const newIssue: Issue = {
          id,
          identifier,
          internalId: issueData.internalId || `iss_${Math.random().toString(36).substring(2, 9)}`,
          workspaceId: targetWorkspaceId,
          parentIssueId: issueData.parentIssueId || null,
          title: issueData.title || "Untitled Issue",
          description: issueData.description || "",
          status: issueData.status || "backlog",
          priority: issueData.priority || "none",
          estimate: issueData.estimate || null,
          sortOrder: state.issues.length + 1,
          teamId: state.team.id,
          projectId: issueData.projectId || null,
          assigneeId: issueData.assigneeId || null,
          assignee: issueData.assignee || null,
          creatorId: state.currentUser.id,
          creator: state.currentUser,
          labels: issueData.labels || [],
          dueDate: issueData.dueDate || null,
          dueTime: issueData.dueTime || null,
          reminderDate: issueData.reminderDate || null,
          reminderTime: issueData.reminderTime || null,
          recurrence: issueData.recurrence || "none",
          recurrenceDays: issueData.recurrenceDays || [],
          eisenhowerQuadrant: issueData.eisenhowerQuadrant || null,
          blockedByIds: issueData.blockedByIds || [],
          attachments: issueData.attachments || [],
          prUrl: issueData.prUrl || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          issues: [newIssue, ...state.issues],
        }));

        supabaseSync.syncIssue(newIssue);

        get().addTimelineEvent({
          action: "issue_created",
          entityType: "issue",
          entityId: newIssue.id,
          entityIdentifier: newIssue.identifier,
          entityTitle: newIssue.title,
          entityHref: `/issues`,
          description: trStatic(
            'Created new issue "{{title}}" ({{identifier}}) with status {{status}} and priority {{priority}}',
            'Creata nuova issue "{{title}}" ({{identifier}}) con stato {{status}} e priorità {{priority}}',
            {
              title: newIssue.title,
              identifier: newIssue.identifier,
              status: newIssue.status.toUpperCase(),
              priority: newIssue.priority.toUpperCase(),
            }
          ),
          workspaceId: targetWorkspaceId,
          metadata: {
            projectId: newIssue.projectId,
            priority: newIssue.priority,
            status: newIssue.status,
          },
        });

        get().addToast({
          title: trStatic("Issue Created", "Issue Creata"),
          description: `${identifier} - ${newIssue.title}`,
          actionLabel: trStatic("View Issues", "Vedi Issue"),
          actionHref: `/issues`,
          type: "success",
        });

        return newIssue;
      },

      updateIssue: (id, updates) => {
        const state = get();
        const prev = state.issues.find((i) => i.id === id || i.identifier === id);

        set((s) => ({
          issues: s.issues.map((issue) => {
            if (issue.id === id || issue.identifier === id) {
              return {
                ...issue,
                ...updates,
                updatedAt: new Date().toISOString(),
              };
            }
            return issue;
          }),
        }));

        const updatedIssue = get().issues.find((i) => i.id === id || i.identifier === id);
        if (updatedIssue) {
          supabaseSync.syncIssue(updatedIssue);
        }

        if (prev) {
          const diff: TimelineDiffItem[] = [];
          let actionType: TimelineActionType = "issue_updated";

          if (updates.status && updates.status !== prev.status) {
            diff.push({
              field: "status",
              label: trStatic("Status", "Stato"),
              oldValue: prev.status,
              newValue: updates.status,
            });
            actionType = "issue_status_changed";
          }
          if (updates.priority && updates.priority !== prev.priority) {
            diff.push({
              field: "priority",
              label: trStatic("Priority", "Priorità"),
              oldValue: prev.priority,
              newValue: updates.priority,
            });
            if (actionType === "issue_updated") actionType = "issue_priority_changed";
          }

          const diffSummary =
            diff.length > 0 ? ` [${diff.map((d) => `${d.label}: ${d.newValue}`).join(", ")}]` : "";
          get().addTimelineEvent({
            action: actionType,
            entityType: "issue",
            entityId: prev.id,
            entityIdentifier: prev.identifier,
            entityTitle: updates.title || prev.title,
            entityHref: `/issues`,
            description:
              trStatic(
                'Updated issue "{{title}}" ({{identifier}})',
                'Modificata issue "{{title}}" ({{identifier}})',
                { title: updates.title || prev.title, identifier: prev.identifier }
              ) + diffSummary,
            diff: diff.length > 0 ? diff : undefined,
            workspaceId: prev.workspaceId || state.currentWorkspaceId,
            metadata: {
              projectId: prev.projectId,
            },
          });
        }
      },

      bulkUpdateIssues: (filter, updates, options) => {
        let count = 0;
        const normalizedUpdates = { ...updates };
        if (typeof normalizedUpdates.status === "string") {
          const s = normalizedUpdates.status.toLowerCase().replace(/[^a-z]/g, "");
          if (s.includes("done") || s.includes("complet")) normalizedUpdates.status = "done";
          else if (s.includes("progress")) normalizedUpdates.status = "in_progress";
          else if (s.includes("todo") || s.includes("plan")) normalizedUpdates.status = "todo";
          else if (s.includes("backlog")) normalizedUpdates.status = "backlog";
          else if (s.includes("cancel")) normalizedUpdates.status = "canceled";
        }

        const updatedRows: Issue[] = [];
        set((state) => ({
          issues: state.issues.map((issue) => {
            // 1. Check if excluded
            if (options?.exclude) {
              const excl = Array.isArray(options.exclude) ? options.exclude : [options.exclude];
              const isExcluded = excl.some(
                (e) =>
                  e === issue.id ||
                  e === issue.identifier ||
                  e === issue.internalId ||
                  e === issue.projectId ||
                  issue.id.includes(e) ||
                  e.includes(issue.id)
              );
              if (isExcluded) return issue;
            }

            // 2. Check if matches filter
            let isMatch = false;
            if (filter === "all" || !filter) {
              isMatch = true;
            } else if (Array.isArray(filter)) {
              isMatch = filter.some(
                (f) =>
                  f === issue.id ||
                  f === issue.identifier ||
                  f === issue.internalId ||
                  f === issue.projectId
              );
            } else if (typeof filter === "string") {
              const f = filter.trim();
              if (f === "all") isMatch = true;
              else if (
                f === issue.id ||
                f === issue.identifier ||
                f === issue.internalId ||
                f === issue.projectId ||
                issue.id.includes(f) ||
                f.includes(issue.id)
              ) {
                isMatch = true;
              }
            }

            if (isMatch) {
              count++;
              const nextIssue = {
                ...issue,
                ...normalizedUpdates,
                ...(normalizedUpdates.status === "done"
                  ? { completedAt: new Date().toISOString() }
                  : normalizedUpdates.status
                  ? { completedAt: null }
                  : {}),
                updatedAt: new Date().toISOString(),
              };
              updatedRows.push(nextIssue);
              return nextIssue;
            }
            return issue;
          }),
        }));
        updatedRows.forEach((iss) => {
          void supabaseSync.syncIssue(iss);
        });
        return count;
      },

      deleteIssue: (id) => {
        const state = get();
        const issue = state.issues.find((i) => i.id === id || i.identifier === id);
        if (!issue) return;

        const trashItem: TrashItem = {
          id: "trash-" + Date.now(),
          originalId: issue.id,
          category: "issue",
          title: `${issue.identifier}: ${issue.title}`,
          description: issue.description?.slice(0, 100),
          workspaceId: state.currentWorkspaceId,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser.name,
          payload: issue,
        };

        set((s) => ({
          issues: s.issues.filter((i) => i.id !== id && i.identifier !== id),
          trash: [trashItem, ...s.trash],
        }));

        supabaseSync.deleteIssue(issue.id);

        get().addTimelineEvent({
          action: "issue_deleted",
          entityType: "issue",
          entityId: issue.id,
          entityIdentifier: issue.identifier,
          entityTitle: issue.title,
          description: trStatic(
            'Moved issue "{{title}}" ({{identifier}}) to Trash',
            'Spostata nel Cestino l\'issue "{{title}}" ({{identifier}})',
            { title: issue.title, identifier: issue.identifier }
          ),
          workspaceId: issue.workspaceId || state.currentWorkspaceId,
          metadata: {
            projectId: issue.projectId,
          },
        });

        get().addToast({
          title: trStatic("Issue Moved to Trash", "Issue Spostata nel Cestino"),
          description: trStatic(
            "{{identifier}} has been removed.",
            "{{identifier}} è stata rimossa.",
            { identifier: issue.identifier }
          ),
          actionLabel: trStatic("Open Trash", "Apri Cestino"),
          actionHref: "/trash",
          type: "info",
        });
      },

      moveIssueToStatus: (id, status) => {
        const issue = get().issues.find((i) => i.id === id || i.identifier === id);
        if (!issue) return;
        get().updateIssue(issue.id, {
          status,
          completedAt: status === "done" ? new Date().toISOString() : null,
        });
        get().addToast({
          title: trStatic("Status Updated", "Stato Aggiornato"),
          description: `${issue.identifier} -> ${status.toUpperCase().replace("_", " ")}`,
          type: "info",
        });
      },

      moveIssueToQuadrant: (id, quadrant) => {
        const issue = get().issues.find((i) => i.id === id || i.identifier === id);
        if (!issue) return;
        get().updateIssue(issue.id, { eisenhowerQuadrant: quadrant });
        get().addToast({
          title: trStatic("Eisenhower Matrix", "Matrice Eisenhower"),
          description: trStatic(
            "{{identifier}} moved to quadrant {{quadrant}}",
            "{{identifier}} spostata nel quadrante {{quadrant}}",
            { identifier: issue.identifier, quadrant: quadrant.toUpperCase() }
          ),
          type: "info",
        });
      },

      bulkDeleteIssues: (ids) => {
        if (!ids || ids.length === 0) return;
        const idSet = new Set(ids);
        const state = get();
        const targets = state.issues.filter((i) => idSet.has(i.id));
        if (targets.length === 0) return;

        const now = new Date().toISOString();
        const newTrashItems: TrashItem[] = targets.map((issue, idx) => ({
          id: `trash-${Date.now()}-${idx}`,
          originalId: issue.id,
          category: "issue",
          title: `${issue.identifier}: ${issue.title}`,
          description: issue.description?.slice(0, 100),
          workspaceId: state.currentWorkspaceId,
          deletedAt: now,
          deletedBy: state.currentUser.name,
          payload: issue,
        }));

        set((s) => ({
          issues: s.issues.filter((i) => !idSet.has(i.id)),
          trash: [...newTrashItems, ...s.trash],
        }));

        targets.forEach((issue) => {
          void supabaseSync.deleteIssue(issue.id);
        });

        get().addToast({
          title: trStatic("Issues moved to Trash", "Issue spostate nel Cestino"),
          description: trStatic(
            "{{count}} issues removed.",
            "{{count}} issue rimosse.",
            { count: targets.length }
          ),
          actionLabel: trStatic("Open Trash", "Apri Cestino"),
          actionHref: "/trash",
          type: "info",
        });
      },

      addIssueComment: (issueId, body, attachments = []) => {
        const cleanBody = body.trim();
        if (!cleanBody && attachments.length === 0) return null;
        const state = get();
        const issue = state.issues.find((i) => i.id === issueId || i.identifier === issueId);
        if (!issue) return null;

        const now = new Date().toISOString();
        const newComment: IssueComment = {
          id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          issueId: issue.id,
          workspaceId: issue.workspaceId || state.currentWorkspaceId,
          authorId: state.currentUser.id || "user-1",
          authorName: state.currentUser.name || trStatic("User", "Utente"),
          body: cleanBody,
          attachments,
          source: "user",
          createdAt: now,
          updatedAt: now,
        };

        set((s) => ({
          issueComments: [...s.issueComments, newComment],
        }));

        void supabaseSync.syncIssueComment(newComment, newComment.workspaceId);

        get().addTimelineEvent({
          action: "issue_updated",
          entityType: "issue",
          entityId: issue.id,
          entityIdentifier: issue.identifier,
          entityTitle: issue.title,
          description: trStatic(
            'Comment added on {{identifier}}: "{{snippet}}"',
            'Commento aggiunto su {{identifier}}: "{{snippet}}"',
            { identifier: issue.identifier, snippet: cleanBody.slice(0, 90) }
          ),
          workspaceId: issue.workspaceId || state.currentWorkspaceId,
          metadata: { projectId: issue.projectId },
        });

        return newComment;
      },

      deleteIssueComment: (commentId) => {
        set((s) => ({
          issueComments: s.issueComments.filter((c) => c.id !== commentId),
        }));
        void supabaseSync.deleteIssueComment(commentId);
      },

      toggleIssueBlockedBy: (issueId, blockerId) => {
        const state = get();
        const target = state.issues.find((i) => i.id === issueId);
        const blocker = state.issues.find((i) => i.id === blockerId);
        if (!target || !blocker || target.id === blocker.id) return;

        const current = target.blockedByIds || [];
        const exists = current.includes(blocker.id);

        if (!exists && (blocker.blockedByIds || []).includes(target.id)) {
          state.addToast({
            title: trStatic("Circular dependency blocked", "Dipendenza circolare bloccata"),
            description: trStatic(
              "{{blocker}} already depends on {{target}}.",
              "{{blocker}} dipende già da {{target}}.",
              { blocker: blocker.identifier, target: target.identifier }
            ),
            type: "warning",
          });
          return;
        }

        const nextBlockedBy = exists
          ? current.filter((id) => id !== blocker.id)
          : [...current, blocker.id];

        state.updateIssue(target.id, { blockedByIds: nextBlockedBy });
      },

      // Habits Implementation
      addHabit: (habitData) => {
        const newHabit: Habit = {
          ...habitData,
          id: "habit-" + Date.now(),
          completedDates: [],
          streak: 0,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({ habits: [newHabit, ...state.habits] }));
        supabaseSync.syncHabit(newHabit, get().currentWorkspaceId, get().currentUser.id);
        get().addToast({
          title: trStatic("New Habit Created", "Nuova Abitudine Creata"),
          description: newHabit.title,
          type: "success",
        });
        return newHabit;
      },

      toggleHabitDate: (habitId, dateStr) => {
        set((state) => ({
          habits: state.habits.map((h) => {
            if (h.id !== habitId) return h;
            const exists = h.completedDates.includes(dateStr);
            const newDates = exists
              ? h.completedDates.filter((d) => d !== dateStr)
              : [...h.completedDates, dateStr];
            return {
              ...h,
              completedDates: newDates,
              streak: newDates.length,
            };
          }),
        }));
        const updatedHabit = get().habits.find((h) => h.id === habitId);
        if (updatedHabit) supabaseSync.syncHabit(updatedHabit, get().currentWorkspaceId, get().currentUser.id);
      },

      deleteHabit: (habitId) => {
        const state = get();
        const habit = state.habits.find((h) => h.id === habitId);
        if (!habit) return;

        const trashItem: TrashItem = {
          id: "trash-" + Date.now(),
          originalId: habit.id,
          category: "habit",
          title: habit.title,
          description: trStatic("Category: {{category}}", "Categoria: {{category}}", {
            category: habit.category,
          }),
          workspaceId: state.currentWorkspaceId,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser.name,
          payload: habit,
        };

        set((s) => ({
          habits: s.habits.filter((h) => h.id !== habitId),
          trash: [trashItem, ...s.trash],
        }));

        supabaseSync.deleteHabit(habitId);
        get().addToast({
          title: trStatic("Habit Moved to Trash", "Abitudine Spostata nel Cestino"),
          type: "info",
        });
      },

      // Tag Implementation
      addTag: (tagData) => {
        const newTag: Tag = {
          ...tagData,
          id: "tag-" + Date.now(),
        };
        set((state) => ({ tags: [...state.tags, newTag] }));
        supabaseSync.syncTag(newTag, get().currentWorkspaceId);
        get().addToast({
          title: trStatic("Tag Created", "Tag Creato"),
          description: `#${newTag.name}`,
          type: "success",
        });
        return newTag;
      },

      updateTag: (id, updates) => {
        set((state) => ({
          tags: state.tags.map((t) => (t.id === id ? { ...t, ...updates } : t)),
        }));
      },

      deleteTag: (id) => {
        const state = get();
        const tag = state.tags.find((t) => t.id === id);
        if (!tag) return;

        const trashItem: TrashItem = {
          id: "trash-" + Date.now(),
          originalId: tag.id,
          category: "tag",
          title: `#${tag.name}`,
          description: tag.description || "Tag",
          workspaceId: state.currentWorkspaceId,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser.name,
          payload: tag,
        };

        set((s) => ({
          tags: s.tags.filter((t) => t.id !== id),
          trash: [trashItem, ...s.trash],
        }));

        supabaseSync.deleteTag(id);
        get().addToast({
          title: trStatic("Tag Moved to Trash", "Tag Spostato nel Cestino"),
          type: "info",
        });
      },

      createIssueList: (listData) => {
        const state = get();
        const newList: IssueList = {
          ...listData,
          id: 'list-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
          workspaceId: listData.workspaceId || state.currentWorkspaceId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        set((s) => ({ issueLists: [...s.issueLists, newList] }));
        void supabaseSync.syncIssueList(newList, newList.workspaceId);
        return newList;
      },
      updateIssueList: (id, updates) => {
        set((s) => ({
          issueLists: s.issueLists.map((l) =>
            l.id === id ? { ...l, ...updates, updatedAt: new Date().toISOString() } : l
          ),
        }));
        const updated = get().issueLists.find((l) => l.id === id);
        if (updated) {
          void supabaseSync.syncIssueList(updated, updated.workspaceId);
        }
      },
      deleteIssueList: (id) => {
        set((s) => ({ issueLists: s.issueLists.filter((l) => l.id !== id) }));
        void supabaseSync.deleteIssueList(id);
      },

      // Project Folders Implementation
      addProjectFolder: (folderData) => {
        const newFolder: ProjectFolder = {
          ...folderData,
          id: "folder-" + Date.now(),
        };
        set((state) => ({ projectFolders: [...state.projectFolders, newFolder] }));
        supabaseSync.syncFolder(newFolder, get().currentWorkspaceId);
        get().addToast({
          title: trStatic("Folder Created", "Cartella Creata"),
          description: newFolder.name,
          type: "success",
        });
        return newFolder;
      },

      deleteProjectFolder: (id) => {
        const state = get();
        const folder = state.projectFolders.find((f) => f.id === id);
        if (!folder) return;

        const trashItem: TrashItem = {
          id: "trash-" + Date.now(),
          originalId: folder.id,
          category: "folder",
          title: folder.name,
          description: trStatic("Projects Folder", "Cartella Progetti"),
          workspaceId: state.currentWorkspaceId,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser.name,
          payload: folder,
        };

        set((s) => ({
          projectFolders: s.projectFolders.filter((f) => f.id !== id),
          trash: [trashItem, ...s.trash],
        }));

        supabaseSync.deleteFolder(id);
        get().addToast({
          title: trStatic("Folder Moved to Trash", "Cartella Spostata nel Cestino"),
          type: "info",
        });
      },

      // Pomodoro Implementation
      setPomodoroMode: (mode) => {
        const durations = { focus: 25 * 60, short_break: 5 * 60, long_break: 15 * 60 };
        set((state) => ({
          pomodoro: {
            ...state.pomodoro,
            mode,
            timeLeft: durations[mode],
            isRunning: false,
          },
        }));
      },

      setPomodoroRunning: (isRunning) => {
        set((state) => ({
          pomodoro: { ...state.pomodoro, isRunning },
        }));
      },

      setPomodoroActiveIssue: (activeIssueId) => {
        set((state) => ({
          pomodoro: { ...state.pomodoro, activeIssueId },
        }));
      },

      tickPomodoro: () => {
        const { pomodoro } = get();
        if (!pomodoro.isRunning) return;
        if (pomodoro.timeLeft > 1) {
          set((state) => ({
            pomodoro: { ...state.pomodoro, timeLeft: state.pomodoro.timeLeft - 1 },
          }));
        } else {
          const nextMode = pomodoro.mode === "focus" ? "short_break" : "focus";
          const nextDuration = nextMode === "focus" ? 25 * 60 : 5 * 60;
          const completedSessions =
            pomodoro.mode === "focus"
              ? pomodoro.completedSessions + 1
              : pomodoro.completedSessions;

          set((state) => ({
            pomodoro: {
              ...state.pomodoro,
              mode: nextMode,
              timeLeft: nextDuration,
              isRunning: false,
              completedSessions,
            },
          }));

          get().addToast({
            title:
              pomodoro.mode === "focus"
                ? trStatic("Pomodoro session completed", "Sessione Pomodoro completata")
                : trStatic("Break finished! Ready to continue?", "Pausa terminata! Pronto a ripartire?"),
            description:
              pomodoro.mode === "focus"
                ? trStatic("Great work! Take a 5-minute break.", "Ottimo lavoro! Fai una pausa di 5 minuti.")
                : trStatic("Start a new work block.", "Inizia un nuovo blocco di lavoro."),
            type: "success",
          });
        }
      },

      resetPomodoro: () => {
        const durations = { focus: 25 * 60, short_break: 5 * 60, long_break: 15 * 60 };
        set((state) => ({
          pomodoro: {
            ...state.pomodoro,
            timeLeft: durations[state.pomodoro.mode],
            isRunning: false,
          },
        }));
      },

      addMilestone: (projectId, milestone) => {
        const state = get();
        const id = "ms-" + Date.now();
        const newMilestone: Milestone = {
          ...milestone,
          id,
          projectId,
        };

        const targetProj = state.projects.find((p) => p.id === projectId || p.slug === projectId);

        set((s) => ({
          projects: s.projects.map((p) => {
            if (p.id === projectId || p.slug === projectId) {
              return {
                ...p,
                milestones: sortMilestones([...(p.milestones || []), newMilestone]),
              };
            }
            return p;
          }),
        }));

        supabaseSync.syncMilestone(newMilestone, targetProj?.id || projectId);

        get().addTimelineEvent({
          action: "milestone_created",
          entityType: "milestone",
          entityId: newMilestone.id,
          entityTitle: newMilestone.name,
          entityHref: `/project/${targetProj?.slug || projectId}`,
          description: trStatic(
            'Added new milestone "{{milestone}}" to {{project}}',
            'Aggiunta nuova milestone "{{milestone}}" a {{project}}',
            {
              milestone: newMilestone.name,
              project: targetProj?.name || trStatic("project", "progetto"),
            }
          ),
          workspaceId: targetProj?.workspaceId || state.currentWorkspaceId,
          metadata: { projectId: targetProj?.id },
        });
      },

      toggleMilestone: (projectId, milestoneId) => {
        const state = get();
        const targetProj = state.projects.find((p) => p.id === projectId || p.slug === projectId);
        const targetMs = targetProj?.milestones?.find((m) => m.id === milestoneId);
        const nextCompleted = !targetMs?.completed;

        set((s) => ({
          projects: s.projects.map((p) => {
            if (p.id === projectId || p.slug === projectId) {
              return {
                ...p,
                milestones: (p.milestones || []).map((m) =>
                  m.id === milestoneId ? { ...m, completed: nextCompleted } : m
                ),
              };
            }
            return p;
          }),
        }));

        if (targetMs && targetProj) {
          supabaseSync.syncMilestone({ ...targetMs, completed: nextCompleted }, targetProj.id);
          get().addTimelineEvent({
            action: nextCompleted ? "milestone_completed" : "milestone_created",
            entityType: "milestone",
            entityId: milestoneId,
            entityTitle: targetMs.name,
            entityHref: `/project/${targetProj.slug}`,
            description: nextCompleted
              ? trStatic(
                  'Milestone "{{milestone}}" completed at 100% for {{project}}',
                  'Milestone "{{milestone}}" completata con successo al 100% per {{project}}',
                  { milestone: targetMs.name, project: targetProj.name }
                )
              : trStatic(
                  'Milestone "{{milestone}}" reopened as incomplete',
                  'Milestone "{{milestone}}" riaperta come da completare',
                  { milestone: targetMs.name }
                ),
            workspaceId: targetProj.workspaceId || state.currentWorkspaceId,
            metadata: { projectId: targetProj.id },
          });
        }
      },

      deleteMilestone: (projectId, milestoneId) => {
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id === projectId || p.slug === projectId) {
              return {
                ...p,
                milestones: (p.milestones || []).filter((m) => m.id !== milestoneId),
              };
            }
            return p;
          }),
        }));
        supabaseSync.deleteMilestone(milestoneId);
      },

      addProjectUpdate: (projectId, body, status) => {
        const state = get();
        const id = "upd-" + Date.now();
        const targetProject = state.projects.find((p) => p.id === projectId || p.slug === projectId);
        const resolvedProjectId = targetProject?.id || projectId;
        const update: ProjectUpdate = {
          id,
          body,
          status,
          projectId: resolvedProjectId,
          authorId: state.currentUser.id,
          author: state.currentUser,
          source: "user",
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id === resolvedProjectId || p.slug === projectId) {
              return {
                ...p,
                updates: [update, ...(p.updates || [])],
              };
            }
            return p;
          }),
        }));

        void supabaseSync.syncProjectUpdate(update, targetProject?.workspaceId || state.currentWorkspaceId || undefined);
      },

      updatePreferences: (updates) => {
        const nextLang = updates.language ? normalizeLanguage(updates.language) : undefined;
        if (nextLang) {
          setRuntimeLanguage(nextLang);
        }
        set((state) => ({
          preferences: {
            ...state.preferences,
            ...updates,
            ...(nextLang ? { language: nextLang } : {}),
          },
        }));

        if (typeof document !== "undefined") {
          if (updates.theme !== undefined || updates.colorPalette !== undefined) {
            const nextTheme = normalizeChronoThemeMode(
              updates.theme ?? get().preferences?.theme ?? "dark"
            );
            const nextPalette = normalizeChronoPalette(
              updates.colorPalette ?? get().preferences?.colorPalette ?? "monochrome"
            );
            applyChronoAppearance(nextTheme, nextPalette);
            persistChronoAppearance(nextTheme, nextPalette);
          }
          const canPersistPref = hasConsent("preferences") || isDesktopApp();
          if (updates.defaultHomeView && canPersistPref) {
            document.cookie = `chrono_default_home=${updates.defaultHomeView}; path=/; max-age=31536000; SameSite=Lax`;
          }
          if (nextLang) {
            if (canPersistPref) {
              try {
                window.localStorage.setItem("chrono_language", nextLang);
              } catch (_) {}
              document.cookie = `chrono_language=${nextLang}; path=/; max-age=31536000; SameSite=Lax`;
            }
            document.documentElement.lang = nextLang;
          }
        }
      },

      getUserDisplayName: (user) => {
        const targetUser = user || get().currentUser;
        const pref = get().preferences?.displayNames || "full_name";
        return formatUserDisplayName(targetUser, pref);
      },

      // Chat Session Implementation
      createChatSession: (title) => {
        const id = "session-" + Date.now();
        const newSession: AgentChatSession = {
          id,
          title: title || trStatic("New Session", "Nuova Sessione"),
          messages: [
            {
              id: "msg-start-" + Date.now(),
              sender: "agent",
              text: trStatic(
                "How can I help you in this session?",
                "Come posso aiutarti in questa sessione?"
              ),
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            },
          ],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          chatSessions: [newSession, ...state.chatSessions],
          activeSessionId: id,
        }));

        return id;
      },

      switchChatSession: (id) => {
        set({ activeSessionId: id });
      },

      deleteChatSession: (id) => {
        set((state) => {
          const filtered = state.chatSessions.filter((s) => s.id !== id);
          const nextActive = filtered.length > 0 ? filtered[0].id : "";
          return {
            chatSessions: filtered,
            activeSessionId: nextActive,
          };
        });
      },

      renameChatSession: (id, title) => {
        set((state) => ({
          chatSessions: state.chatSessions.map((s) =>
            s.id === id ? { ...s, title, updatedAt: new Date().toISOString() } : s
          ),
        }));
      },

      addMessageToActiveSession: (msg) => {
        set((state) => {
          const session = state.chatSessions.find((s) => s.id === state.activeSessionId);
          if (!session) {
            const newId = "session-" + Date.now();
            const newSession: AgentChatSession = {
              id: newId,
              title: msg.text.substring(0, 30) || trStatic("New Session", "Nuova Sessione"),
              messages: [msg],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            return {
              chatSessions: [newSession, ...state.chatSessions],
              activeSessionId: newId,
            };
          }

          const updatedSessions = state.chatSessions.map((s) => {
            if (s.id === state.activeSessionId) {
              const updatedMessages = [...s.messages, msg];
              const isDefaultTitle = s.title === "Nuova Sessione" || s.title === "New Session";
              const newTitle =
                isDefaultTitle && msg.sender === "user"
                  ? msg.text.substring(0, 32)
                  : s.title;

              return {
                ...s,
                title: newTitle,
                messages: updatedMessages,
                updatedAt: new Date().toISOString(),
              };
            }
            return s;
          });

          return { chatSessions: updatedSessions };
        });
      },

      clearActiveSessionMessages: () => {
        set((state) => ({
          chatSessions: state.chatSessions.map((s) =>
            s.id === state.activeSessionId ? { ...s, messages: [] } : s
          ),
        }));
      },
    }),
    {
      name: "chrono_app_store_v8",
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        currentUser: state.currentUser,
        workspace: state.workspace,
        workspaces: state.workspaces,
        currentWorkspaceId: state.currentWorkspaceId,
        accounts: state.accounts,
        currentAccountId: state.currentAccountId,
        team: state.team,
        projects: state.projects,
        issues: state.issues,
        habits: state.habits,
        tags: state.tags,
        projectFolders: state.projectFolders,
        issueLists: state.issueLists,
        timelineEvents: (state.timelineEvents || []).slice(0, 50),
        trash: (state.trash || []).slice(0, 15),
        pomodoro: state.pomodoro,
        preferences: state.preferences,
        chatSessions: (state.chatSessions || []).slice(0, 5),
        activeSessionId: state.activeSessionId,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const normalizedLang = normalizeLanguage(state.preferences?.language);
          setRuntimeLanguage(normalizedLang);
          if (
            state.preferences?.defaultHomeView === "agent" ||
            state.preferences?.language !== normalizedLang
          ) {
            state.preferences = {
              ...state.preferences,
              defaultHomeView:
                state.preferences?.defaultHomeView === "agent"
                  ? "projects"
                  : state.preferences?.defaultHomeView || "projects",
              language: normalizedLang,
            };
          }
          state.setHasHydrated(true);
        }
        queueMicrotask(() => {
          try {
            const store = useLinearStore.getState();
            const normalizedLang = normalizeLanguage(store.preferences?.language);
            setRuntimeLanguage(normalizedLang);
            if (typeof document !== "undefined") {
              document.documentElement.lang = normalizedLang;
            }
            if (
              store.preferences?.defaultHomeView === "agent" ||
              store.preferences?.language !== normalizedLang
            ) {
              store.updatePreferences({
                defaultHomeView:
                  store.preferences?.defaultHomeView === "agent"
                    ? "projects"
                    : store.preferences?.defaultHomeView,
                language: normalizedLang,
              });
            }
            store.setHasHydrated(true);
          } catch {
            // Store initialization pending
          }
        });
      },
    }
  )
);

export const useChronoStore = useLinearStore;

