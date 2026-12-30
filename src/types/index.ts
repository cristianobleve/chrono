export type IssuePriority = "urgent" | "high" | "medium" | "low" | "none";
export type Priority = IssuePriority;
export type IssueStatus = "backlog" | "todo" | "in_progress" | "done" | "canceled";
export type ProjectStatus = "Planned" | "In Progress" | "Completed" | "Backlog" | "Paused" | "Canceled";

export type AccountRole = "owner" | "admin" | "member" | "guest";
export type UserAvailabilityStatus = "online" | "away" | "busy" | "offline";

export interface Account {
  id: string;
  identifier?: string; // e.g. "ACC-1"
  internalId?: string; // e.g. "acc_cristiano_01"
  name: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  role: AccountRole;
  availabilityStatus?: UserAvailabilityStatus | null;
  statusText?: string | null;
  lastSeenAt?: string | null;
  workspaces?: string[]; // IDs of workspaces accessible
  activeWorkspaceId?: string;
  createdAt: string;
  coverUrl?: string | null;
  coverGradient?: string | null;
  department?: string | null;
  title?: string | null;
  bio?: string | null;
  location?: string | null;
  timezone?: string | null;
  phone?: string | null;
  github?: string | null;
  twitter?: string | null;
  website?: string | null;
}

export interface Workspace {
  id: string;
  identifier?: string; // e.g. "WS-1"
  internalId?: string; // e.g. "wrk_chrono_01"
  name: string;
  slug: string;
  icon?: string;
  iconBg?: string;
  iconColor?: string;
  logoUrl?: string | null;
  fiscalYearStart?: string;
  region?: string;
  plan?: string;
  role?: AccountRole;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  accountId: string;
  account: Account;
  role: "owner" | "admin" | "member" | "guest";
  joinedAt: string;
}

export type SupabaseSyncStatus = "connected" | "local" | "offline" | "syncing" | "error";

export interface User {
  id: string;
  identifier?: string; // e.g. "USR-1"
  internalId?: string; // e.g. "usr_cristiano_01"
  name: string;
  email: string;
  avatarUrl?: string | null;
  username: string;
  role?: string;
  avatar?: string | null;
  availabilityStatus?: UserAvailabilityStatus | null;
  statusText?: string | null;
  lastSeenAt?: string | null;
  coverUrl?: string | null;
  coverGradient?: string | null;
  department?: string | null;
  title?: string | null;
  bio?: string | null;
  location?: string | null;
  timezone?: string | null;
  phone?: string | null;
  github?: string | null;
  twitter?: string | null;
  website?: string | null;
}

export interface Team {
  id: string;
  identifier?: string; // e.g. "TEM-1"
  internalId?: string; // e.g. "team_first_01"
  name: string;
  key: string;
  icon?: string;
  color?: string;
  workspaceId?: string;
  members: User[];
}

export interface ProjectPhase {
  id: string;
  identifier?: string; // e.g. "PHS-1"
  name: string;
  status: "Planned" | "In Progress" | "Completed";
  progress: number;
}

export interface ProjectLink {
  id: string;
  title: string;
  url: string;
  category?: "github" | "gitlab" | "figma" | "docs" | "web" | "discord" | "twitter" | "custom" | string;
}

export interface Milestone {
  id: string;
  name: string;
  targetDate?: string | null;
  completed: boolean;
  projectId?: string;
  sortOrder?: number;
  description?: string;
}

export interface ProjectUpdate {
  id: string;
  body: string;
  status: "on_track" | "at_risk" | "off_track";
  projectId: string;
  authorId: string;
  author?: User;
  source?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  action: string;
  entityType?: string;
  entityId?: string;
  projectId?: string;
  source?: string;
  user?: User;
  details?: string | null;
  createdAt: string;
}

export interface Project {
  id: string;
  identifier?: string; // e.g. "PRJ-1", "PRJ-2"
  internalId?: string; // e.g. "prj_casd_98f"
  name: string;
  slug: string;
  summary: string;
  description: string;
  status: "Planned" | "In Progress" | "Completed" | "Backlog" | "Paused" | "Canceled";
  priority: IssuePriority;
  lead?: User | null;
  leadId?: string;
  targetDate?: string | null;
  startDate?: string | null;
  phases?: ProjectPhase[];
  milestones?: Milestone[];
  updates?: ProjectUpdate[];
  activities?: ActivityLog[];
  icon?: string;
  iconBg?: string;
  iconColor?: string;
  iconSymbol?: string;
  iconCustomEmoji?: string;
  iconShape?: "squircle" | "circle" | "rounded";
  coverUrl?: string | null;
  coverGradient?: string | null;
  members?: User[];
  projectMembers?: ProjectMember[];
  teamId?: string;
  workspaceId?: string;
  links?: ProjectLink[];
  parentProjectId?: string | null;
  relatedProjectIds?: string[];
  folderId?: string | null;
  category?: string | null;
  externalRef?: string | null;
  repoUrl?: string | null;
  clientId?: string | null;
  clientIds?: string[];
  createdAt: string;
  updatedAt: string;
  issuesCount?: {
    total: number;
    done: number;
    inProgress: number;
    todo: number;
    backlog: number;
  };
}

export type ProjectMemberRole = "lead" | "member" | "viewer";

export interface ProjectMember {
  accountId: string;
  role: ProjectMemberRole;
}

export type IssueRecurrence = "none" | "daily" | "weekly" | "monthly" | "custom";
export type EisenhowerQuadrant = "q1" | "q2" | "q3" | "q4";

export interface Tag {
  id: string;
  name: string;
  color: string;
  description?: string;
  workspaceId?: string;
}

export interface Habit {
  id: string;
  title: string;
  category?: string;
  icon?: string;
  color?: string;
  frequency: "daily" | "weekly";
  targetDays?: number[]; // [1, 2, 3, 4, 5] for Mon-Fri
  completedDates: string[]; // ['2026-08-31', '2026-08-30']
  streak: number;
  createdAt: string;
  workspaceId?: string;
}

export interface ProjectFolder {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  projectIds?: string[];
  workspaceId?: string;
}

export interface PomodoroSession {
  id: string;
  issueId?: string | null;
  duration: number; // in seconds
  type: "focus" | "short_break" | "long_break";
  completedAt: string;
  workspaceId?: string;
}

export interface IssueAttachment {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
  size?: number;
  assetId?: string;
  storageProvider?: ProjectAssetStorageProvider;
  createdAt?: string;
}

export interface IssueComment {
  id: string;
  issueId: string;
  workspaceId?: string;
  authorId: string;
  authorName?: string;
  body: string;
  attachments?: IssueAttachment[];
  source?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Issue {
  id: string;
  identifier: string; // e.g. "CHR-1"
  internalId?: string; // e.g. "iss_casd_481"
  title: string;
  description?: string;
  priority: IssuePriority;
  status: IssueStatus;
  teamId: string;
  team?: Team;
  workspaceId?: string;
  parentIssueId?: string | null;
  projectId?: string | null;
  project?: Project | null;
  milestoneId?: string | null;
  milestone?: Milestone | null;
  assigneeId?: string | null;
  assignee?: User | null;
  creatorId?: string | null;
  creator?: User | null;
  dueDate?: string | null;
  dueTime?: string | null;
  reminderDate?: string | null;
  reminderTime?: string | null;
  recurrence?: IssueRecurrence | null;
  recurrenceDays?: number[] | null;
  recurrenceInterval?: number | null;
  cronExpression?: string | null;
  cronHumanReadable?: string | null;
  eisenhowerQuadrant?: EisenhowerQuadrant | null;
  labels?: string[];
  tags?: string[];
  estimate?: number | null;
  sortOrder?: number | null;
  blockedByIds?: string[];
  attachments?: IssueAttachment[];
  prUrl?: string | null;
  externalRef?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssueList {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  workspaceId: string;
  filters?: {
    status?: IssueStatus[];
    priority?: IssuePriority[];
    assigneeId?: string[];
    projectId?: string[];
    labels?: string[];
  };
  sortBy?: "priority" | "status" | "dueDate" | "createdAt";
  sortDir?: "asc" | "desc";
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "agent";
  text: string;
  timestamp: string;
  modelId?: string;
  actionResult?: {
    type: "issue_created" | "project_created" | "project_deleted" | "projects_updated" | "issues_updated" | "bulk_projects_imported" | "info" | (string & {});
    data?: any;
  };
}

export interface AgentChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface PromptTemplate {
  id: string;
  icon: string;
  label: string;
  category: "sprint" | "architecture" | "debug" | "tokens" | "refactor";
  prompt: string;
  description: string;
}

export interface AgentCustomConfig {
  modelId: string;
  customName?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  baseUrl?: string; // Custom Base URL / Docker container endpoint e.g. http://localhost:11434 / http://vllm:8000
  apiKey?: string;  // Dedicated API key override
  enabledSkills?: string[];
  reasoningEffort?: "low" | "medium" | "high";
  isCustom?: boolean;
}

export interface UserPreferences {
  defaultHomeView: "agent" | "inbox" | "my_issues" | "all_issues" | "active_issues" | "current_cycle" | "projects";
  displayNames: "username" | "full_name" | "first_name";
  firstDayOfWeek: "sunday" | "monday";
  convertEmoticons: boolean;
  sendCommentsOn: "ctrl_enter" | "enter";
  fontSize: "small" | "default" | "large";
  usePointerCursors: boolean;
  underlineLinks: boolean;
  theme: "dark" | "light" | "system";
  colorPalette?: "monochrome" | "slate" | "cobalt" | "emerald" | "stone";
  language?: "en" | "it";
  geminiApiKey?: string;
  aiModel?: string;
  // Multi-Provider API Keys
  apiKeys?: {
    gemini?: string;
    claude?: string;
    openai?: string;
    deepseek?: string;
    mistral?: string;
    llama?: string;
    grok?: string;
    perplexity?: string;
    ollama?: string;
    qwen?: string;
    openrouter?: string;
    custom?: string;
  };
  // Base URLs for Containerization (Docker / Ollama / LocalAI / Proxies)
  baseUrls?: {
    ollama?: string;
    vllm?: string;
    custom?: string;
    openrouter?: string;
  };
  // Per-Agent Custom Configurations
  agentConfigs?: Record<string, AgentCustomConfig>;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  type?: "success" | "info" | "warning" | "error";
}

export type TrashCategory = "project" | "issue" | "habit" | "tag" | "folder";

export interface TrashItem {
  id: string;
  originalId: string;
  category: TrashCategory;
  title: string;
  description?: string;
  workspaceId: string;
  deletedAt: string;
  deletedBy?: string;
  // Serialized original payload for perfect 1-click restore
  payload: any;
}

export type TimelineActionType =
  | "project_created"
  | "project_updated"
  | "project_deleted"
  | "project_restored"
  | "issue_created"
  | "issue_updated"
  | "issue_status_changed"
  | "issue_priority_changed"
  | "issue_deleted"
  | "issue_restored"
  | "milestone_created"
  | "milestone_completed"
  | "milestone_deleted"
  | "workspace_created"
  | "workspace_updated"
  | "member_joined"
  | "habit_completed";

export type TimelineEntityType = "project" | "issue" | "milestone" | "workspace" | "member" | "habit";

export interface TimelineDiffItem {
  field: string;
  label?: string;
  oldValue?: any;
  newValue?: any;
}

export interface TimelineEvent {
  id: string;
  timestamp: string; // ISO string
  workspaceId: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorAvatar?: string | null;
  authorRole?: string;
  action: TimelineActionType;
  entityType: TimelineEntityType;
  entityId: string;
  entityIdentifier?: string; // e.g. "PRJ-1", "CHR-12"
  entityTitle: string;
  entityHref?: string; // e.g. "/project/prj-1" or "/issues"
  description: string;
  diff?: TimelineDiffItem[];
  metadata?: Record<string, any>;
}

export type NodeProviderId =
  | "chrono"
  | "discord"
  | "gmail"
  | "smtp"
  | "telegram"
  | "slack"
  | "whatsapp"
  | "fatture_in_cloud"
  | "aruba_sdi"
  | "stripe"
  | "ddt_pdf"
  | "webhook"
  | "custom_tool"
  | "github"
  | "gitlab"
  | "linear"
  | "notion"
  | "vercel"
  | "supabase"
  | "cloudflare"
  | "google_drive"
  | "google_sheets"
  | "extpackets_pdf"
  | "extpackets_media"
  | "ai_parser";

export type GoogleOAuthServiceId = "google_drive" | "google_sheets" | "gmail";

export type OAuthProviderId =
  | "vercel"
  | "github"
  | "gitlab"
  | "linear"
  | "notion"
  | "supabase"
  | "fatture_in_cloud"
  | "slack"
  | "discord";

export type OAuthProviderFamily = "google" | OAuthProviderId;

export interface GoogleOAuthIdentitySummary {
  id: string;
  workspaceId: string;
  providerFamily?: string;
  email: string;
  displayName?: string | null;
  grantedScopes: string[];
  status: "active" | "needs_reconnect" | "revoked";
  lastError?: string | null;
  tokenExpiresAt?: string | null;
  metadata?: Record<string, string | null>;
  updatedAt: string;
}

export interface ProviderResourceOption {
  id: string;
  label: string;
  hint?: string | null;
  extra?: Record<string, string>;
}

export interface NodeConnection {
  id: string;
  workspaceId: string;
  provider: NodeProviderId;
  name: string;
  status: "active" | "paused" | "error";
  authType: "oauth2" | "api_key" | "bot_token" | "webhook" | "none";
  config: Record<string, string | number | boolean | null>;
  hasCredentials: boolean;
  credentialHint?: string | null;
  oauthIdentityId?: string | null;
  oauthEmail?: string | null;
  oauthStatus?: "active" | "needs_reconnect" | "revoked" | null;
  oauthScopes?: string[] | null;
  legacyStaticToken?: boolean;
  lastTestedAt?: string | null;
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NodeConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "exists"
  | "not_exists"
  | "gt"
  | "lt";

export interface NodeStepCondition {
  field: string;
  operator: NodeConditionOperator;
  value?: string | number | boolean | null;
}

export interface NodeStepConfig {
  id: string;
  provider: NodeProviderId;
  action: string;
  connectionId?: string | null;
  params: Record<string, string | number | boolean | null>;
  continueOnError?: boolean;
  retryCount?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  condition?: NodeStepCondition | null;
}

export interface NodeWorkflow {
  id: string;
  workspaceId: string;
  projectId?: string | null;
  name: string;
  description?: string | null;
  enabled: boolean;
  triggerProvider: NodeProviderId;
  triggerEvent: string;
  triggerConnectionId?: string | null;
  triggerConfig: Record<string, string | number | boolean | null>;
  hasInboundWebhook?: boolean;
  steps: NodeStepConfig[];
  lastRunAt?: string | null;
  runCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface NodeRun {
  id: string;
  workspaceId: string;
  nodeId: string;
  status: "pending" | "running" | "success" | "failed" | "skipped";
  triggerEvent: string;
  idempotencyKey?: string | null;
  inputPayload: Record<string, unknown>;
  outputPayload: Record<string, unknown>;
  errorMessage?: string | null;
  durationMs?: number | null;
  executedAt: string;
}

export type CostEntryType = "cost" | "material" | "labor" | "revenue";

export interface CostEntry {
  id: string;
  workspaceId: string;
  projectId: string;
  issueId?: string | null;
  clientId?: string | null;
  createdBy?: string | null;
  entryType: CostEntryType;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  vatRate: number;
  currency: string;
  counterpartyName?: string | null;
  counterpartyVat?: string | null;
  documentRef?: string | null;
  attachmentUrl?: string | null;
  externalDocProvider?: string | null;
  externalDocId?: string | null;
  externalDocUrl?: string | null;
  syncStatus: "draft" | "synced" | "error";
  metadata?: Record<string, unknown>;
  entryDate: string;
  createdAt: string;
  updatedAt: string;
}

export type ClientType = "company" | "individual";
export type ClientStatus = "active" | "prospect" | "archived";

export interface ClientContactPerson {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  email?: string;
  phone?: string;
  isPrimary?: boolean;
}

export interface ClientRecord {
  id: string;
  workspaceId: string;
  clientType: ClientType;
  status: ClientStatus;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  legalForm?: string | null;
  companyClientId?: string | null;
  companyRole?: string | null;
  vatNumber?: string | null;
  taxCode?: string | null;
  sdiCode?: string | null;
  pec?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  domain?: string | null;
  addressStreet?: string | null;
  addressZip?: string | null;
  addressCity?: string | null;
  addressProvince?: string | null;
  addressCountry: string;
  atecoCode?: string | null;
  logoUrl?: string | null;
  notes?: string | null;
  contacts: ClientContactPerson[];
  externalProvider?: string | null;
  externalId?: string | null;
  enrichmentMeta?: Record<string, unknown>;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProjectAssetCategory =
  | "contract"
  | "invoice_ddt"
  | "deliverable"
  | "design"
  | "media"
  | "general";

export type ProjectAssetVisibility = "workspace" | "project" | "restricted";

export type ProjectAssetSourceKind =
  | "upload"
  | "ddt_generated"
  | "pdf_signed"
  | "agent"
  | "external_link";

export type ProjectAssetStorageProvider =
  | "r2"
  | "s3"
  | "supabase"
  | "local"
  | "external";

export interface ProjectAsset {
  id: string;
  workspaceId: string;
  projectId: string;
  projectName?: string | null;
  projectIdentifier?: string | null;
  issueId?: string | null;
  issueIdentifier?: string | null;
  issueTitle?: string | null;
  costEntryId?: string | null;
  costDescription?: string | null;
  clientId?: string | null;
  clientName?: string | null;
  uploadedBy?: string | null;
  uploaderName?: string | null;
  uploaderAvatarUrl?: string | null;
  title: string;
  originalFilename: string;
  category: ProjectAssetCategory;
  visibility: ProjectAssetVisibility;
  sourceKind: ProjectAssetSourceKind;
  storageProvider: ProjectAssetStorageProvider;
  bucketId?: string | null;
  storagePath?: string | null;
  externalUrl?: string | null;
  mimeType: string;
  sizeBytes: number;
  sha256Checksum?: string | null;
  version: number;
  versionCount?: number;
  versionGroupId: string;
  isLatestVersion: boolean;
  tags: string[];
  metadata: Record<string, unknown>;
  status: "pending" | "ready" | "archived";
  origin?: "project_asset" | "issue_attachment" | "cost_attachment";
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
