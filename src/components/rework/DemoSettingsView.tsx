"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Palette,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Volume2,
} from "lucide-react";
import { CookieSettingsTrigger } from "@/components/privacy/CookieSettingsTrigger";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation, getTranslation, type SupportedLanguage } from "@/i18n";
import {
  CHRONO_COLOR_PALETTES,
  resolveEffectiveTheme,
  type ChronoColorPaletteId,
  type ChronoThemeMode,
} from "@/lib/theme";
import { AVAILABLE_AI_MODELS } from "@/lib/aiModels";
import {
  apiFetch,
  getCloudConfig,
  hasNetworkConnection,
  hasRemoteApiBackend,
  isOfflineModeActive,
  saveCloudConfig,
} from "@/lib/cloudConfig";
import { supabase } from "@/lib/supabase";
import { supabaseSync } from "@/lib/supabaseSync";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import { performClientSignOut } from "@/lib/authClient";
import { uploadMediaFile } from "@/lib/storage";
import {
  buildChronoArchive,
  computeImportedState,
  parseAndPreviewChronoArchive,
  restoreArchiveMedia,
  type ArchiveImportMode,
  type ChronoArchivePreview,
} from "@/lib/chronoArchive";
import { exportBulkProjectsToMarkdown } from "@/lib/markdownProjectParser";
import {
  getNotificationPermissionStatus,
  playNotificationChime,
  requestNotificationPermission,
  sendDesktopNotification,
  type NotificationPermissionState,
} from "@/lib/notificationService";
import { startChronoTour } from "@/lib/onboarding/chronoTour";
import { isDesktopApp } from "@/lib/desktop";
import { DesktopSettingsSection } from "@/components/settings/DesktopSettingsSection";
import { cn } from "@/lib/utils";
import { WorkspaceIcon } from "@/components/workspaces/WorkspaceIcon";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import type { SupabaseCoverAsset } from "@/components/projects/ProjectCoverPicker";
import type {
  PreloadedApiKeyRow,
  PreloadedMembersState,
  PreloadedSmtpState,
} from "./useLiveWorkspaceData";
import {
  CompactDropdown,
  ConfirmDestructiveDialog,
  PlaneSectionHeadingTabs,
  RwUserAvatar,
  TabPanelTransition,
  type CompactOption,
} from "./SaaSPrimitives";

export type SettingsSectionId =
  | "general"
  | "preferences"
  | "workspace"
  | "members"
  | "ai"
  | "database";

export interface DemoSettingsViewProps {
  activeSection: SettingsSectionId;
  onChangeSection: (section: SettingsSectionId) => void;
  onNotify: (msg: string) => void;
  isLiveBackend: boolean;
  supabaseMedia?: SupabaseCoverAsset[];
  preloadedSmtp?: PreloadedSmtpState | null;
  preloadedMembers?: PreloadedMembersState | null;
  preloadedApiKeys?: PreloadedApiKeyRow[] | null;
  preloadedDbLatencyMs?: number | null;
  preloadedEnrichmentHints?: Record<string, string> | null;
  onSwitchToLocalMode?: () => void;
  onSwitchToCloudMode?: () => void;
  onOpenDesktopWizard?: () => void;
}

interface WorkspaceInvitationRow {
  id: string;
  email: string;
  role: "admin" | "member" | "guest";
  status: "pending" | "accepted" | "revoked" | "expired";
  created_at: string;
}

interface WorkspaceMemberRow {
  id: string;
  account_id: string;
  role: "owner" | "admin" | "member" | "guest";
  account: {
    id: string;
    name: string;
    email: string;
    username?: string;
    avatar_url?: string | null;
  } | null;
}

interface ApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

const SECTION_ICONS: Record<
  SettingsSectionId,
  React.ComponentType<{ className?: string }>
> = {
  general: KeyRound,
  preferences: Sliders,
  workspace: Building2,
  members: Users,
  ai: Sparkles,
  database: Database,
};

const WORKSPACE_ACCENT_SWATCHES = [
  "#5e6ad2",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#71717a",
];

export const DemoSettingsView: React.FC<DemoSettingsViewProps> = ({
  activeSection,
  onChangeSection,
  onNotify,
  isLiveBackend,
  supabaseMedia = [],
  preloadedSmtp = null,
  preloadedMembers = null,
  preloadedApiKeys = null,
  preloadedDbLatencyMs = null,
  preloadedEnrichmentHints = null,
  onSwitchToLocalMode,
  onSwitchToCloudMode,
  onOpenDesktopWizard,
}) => {
  const {
    workspace,
    workspaces,
    currentWorkspaceId,
    currentUser,
    preferences,
    projects,
    issues,
    habits,
    tags,
    projectFolders,
    supabaseStatus,
    updateCurrentUser,
    updatePreferences,
    updateWorkspace,
    createWorkspace,
    switchWorkspace,
    deleteWorkspace,
    pullFromSupabase,
    pushToSupabase,
  } = useLinearStore();

  const { t, lang, setLanguage, languages, tr, tf, translateTerm, formatDate } =
    useTranslation();

  const sectionItems = useMemo(
    () => [
      { id: "general" as const, label: tr("Profile", "Profilo"), icon: SECTION_ICONS.general },
      { id: "preferences" as const, label: t.preferences.title, icon: SECTION_ICONS.preferences },
      { id: "workspace" as const, label: tr("Workspace", "Workspace"), icon: SECTION_ICONS.workspace },
      { id: "members" as const, label: tr("Members", "Membri"), icon: SECTION_ICONS.members },
      { id: "ai" as const, label: tr("Agents & API", "Agenti e API"), icon: SECTION_ICONS.ai },
      { id: "database" as const, label: tr("Data & Backup", "Dati e Backup"), icon: SECTION_ICONS.database },
    ],
    [t.preferences.title, tr]
  );

  const llmProviderFields = useMemo(
    () => [
      { key: "gemini", label: "Google Gemini API Key", placeholder: "AIzaSy...", isSecret: true },
      { key: "claude", label: "Anthropic Claude API Key", placeholder: "sk-ant-...", isSecret: true },
      { key: "openai", label: "OpenAI API Key", placeholder: "sk-proj-...", isSecret: true },
      { key: "deepseek", label: "DeepSeek API Key", placeholder: "sk-...", isSecret: true },
      { key: "openrouter", label: "OpenRouter API Key", placeholder: "sk-or-v1-...", isSecret: true },
      {
        key: "ollama",
        label: tr("Ollama Local Host", "Ollama Host Locale"),
        placeholder: "http://localhost:11434",
        isSecret: false,
      },
    ],
    [tr]
  );

  // Profile form
  const [name, setName] = useState(currentUser.name || "");
  const [username, setUsername] = useState(currentUser.username || "");
  const [title, setTitle] = useState(currentUser.title || "");
  const [location, setLocation] = useState(currentUser.location || "");
  const [bio, setBio] = useState(currentUser.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl || currentUser.avatar || "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Preferences notifications
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>("default");

  // Workspace form
  const [wsName, setWsName] = useState(workspace?.name || "");
  const [wsSlug, setWsSlug] = useState(workspace?.slug || "");
  const [wsIconColor, setWsIconColor] = useState(workspace?.iconColor || "#5e6ad2");
  const [wsLogoUrl, setWsLogoUrl] = useState<string | null>(workspace?.logoUrl || null);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [confirmAction, setConfirmAction] = useState<
    | { kind: "workspace"; workspaceId: string; name: string }
    | { kind: "smtp" }
    | { kind: "invite"; id: string; email: string }
    | { kind: "api_key"; id: string; name: string }
    | null
  >(null);
  const [confirmActionBusy, setConfirmActionBusy] = useState(false);
  const [uploadingWsLogo, setUploadingWsLogo] = useState(false);
  const wsLogoInputRef = useRef<HTMLInputElement>(null);

  // Custom SMTP Workspace config state (secrets stored encrypted strictly server-side)
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpEncryption, setSmtpEncryption] = useState<"starttls" | "tls" | "none">("starttls");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpShowPass, setSmtpShowPass] = useState(false);
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpFromName, setSmtpFromName] = useState("");
  const [smtpRejectUnauthorized, setSmtpRejectUnauthorized] = useState(true);
  const [smtpHasCredentials, setSmtpHasCredentials] = useState(false);
  const [smtpCredHint, setSmtpCredHint] = useState<string | null>(null);
  const [smtpEncryptionKeyReady, setSmtpEncryptionKeyReady] = useState<boolean | null>(null);
  const [smtpEnvFallbackReady, setSmtpEnvFallbackReady] = useState<boolean>(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [smtpTestRecipient, setSmtpTestRecipient] = useState(currentUser.email || "");
  const [smtpStatusMsg, setSmtpStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [enrichmentHints, setEnrichmentHints] = useState<Record<string, string>>({});
  const [openapiApiKeyInput, setOpenapiApiKeyInput] = useState("");
  const [brandfetchClientIdInput, setBrandfetchClientIdInput] = useState("");
  const [logoDevPublicKeyInput, setLogoDevPublicKeyInput] = useState("");
  const [enrichmentSaving, setEnrichmentSaving] = useState(false);

  // Members state
  const [members, setMembers] = useState<WorkspaceMemberRow[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitationRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member" | "guest">("member");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);

  // AI & API Keys state
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([]);
  const [keysLoading, setKeysLoading] = useState(false);
  const [newKeyName, setNewKeyName] = useState("Antigravity Agent");
  const [creatingKey, setCreatingKey] = useState(false);
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState(
    preferences.aiModel || "gemini-flash-lite-latest"
  );
  const existingKeys = preferences.apiKeys || {};
  const [llmKeys, setLlmKeys] = useState<Record<string, string>>({
    gemini: existingKeys.gemini || preferences.geminiApiKey || "",
    claude: existingKeys.claude || "",
    openai: existingKeys.openai || "",
    deepseek: existingKeys.deepseek || "",
    openrouter: existingKeys.openrouter || "",
    ollama: existingKeys.ollama || "http://localhost:11434",
  });
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // Database & backup state
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [syncingDb, setSyncingDb] = useState(false);
  const [importPreview, setImportPreview] = useState<ChronoArchivePreview | null>(null);
  const [importMode, setImportMode] = useState<ArchiveImportMode>("new_workspace");
  const [importBusy, setImportBusy] = useState(false);
  const archiveInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(currentUser.name || "");
    setUsername(currentUser.username || "");
    setTitle(currentUser.title || "");
    setLocation(currentUser.location || "");
    setBio(currentUser.bio || "");
    setAvatarUrl(currentUser.avatarUrl || currentUser.avatar || "");
  }, [currentUser]);

  useEffect(() => {
    setWsName(workspace?.name || "");
    setWsSlug(workspace?.slug || "");
    setWsIconColor(workspace?.iconColor || "#5e6ad2");
    setWsLogoUrl(workspace?.logoUrl || null);
    setConfirmAction(null);
  }, [workspace]);

  useEffect(() => {
    setNotifPermission(getNotificationPermissionStatus());
  }, []);

  const loadMembers = useCallback(async () => {
    if (!isLiveBackend || !currentWorkspaceId || !hasRemoteApiBackend()) return;
    setMembersLoading(true);
    setMembersError(null);
    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/workspace/invites?workspace_id=${encodeURIComponent(currentWorkspaceId)}`,
        { headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMembersError(
          data.error ||
            tr(
              "Insufficient permissions to manage members.",
              "Permessi insufficienti per gestire i membri."
            )
        );
        return;
      }
      setMembers(data.members || []);
      setInvitations(data.invitations || []);
    } catch {
      setMembersError(
        tr(
          "Unable to reach /api/workspace/invites.",
          "Impossibile contattare /api/workspace/invites."
        )
      );
    } finally {
      setMembersLoading(false);
    }
  }, [currentWorkspaceId, isLiveBackend, tr]);

  const loadApiKeys = useCallback(async () => {
    if (!isLiveBackend || !currentWorkspaceId || !hasRemoteApiBackend()) return;
    setKeysLoading(true);
    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(`/api/keys?workspaceId=${encodeURIComponent(currentWorkspaceId)}`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setApiKeys(data.keys || []);
      }
    } finally {
      setKeysLoading(false);
    }
  }, [currentWorkspaceId, isLiveBackend]);

  const probeDatabase = useCallback(async () => {
    if (!isLiveBackend || getCloudConfig().mode !== "cloud") return;
    setDbError(null);
    const res = await supabaseSync.checkConnection();
    setLatencyMs(res.connected ? res.latencyMs : null);
    if (!res.connected) {
      setDbError(res.error || tr("Supabase connection is not active.", "Connessione Supabase non attiva."));
    }
  }, [isLiveBackend, tr]);

  const loadWorkspaceSmtp = useCallback(async () => {
    if (!isLiveBackend || !currentWorkspaceId || !hasRemoteApiBackend()) return;
    setSmtpLoading(true);
    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/workspace/smtp?workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
        { headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return;

      setSmtpEncryptionKeyReady(
        typeof data.encryptionKeyConfigured === "boolean" ? data.encryptionKeyConfigured : null
      );
      setSmtpEnvFallbackReady(Boolean(data.envFallbackConfigured));

      const smtp = data.smtp;
      if (smtp) {
        setSmtpConfigured(Boolean(smtp.configured));
        setSmtpHasCredentials(Boolean(smtp.hasCredentials));
        setSmtpCredHint(smtp.credentialHint || null);
        setSmtpHost(smtp.config?.smtpHost || "");
        setSmtpPort(String(smtp.config?.smtpPort || 587));
        setSmtpEncryption(smtp.config?.encryption || "starttls");
        setSmtpFromEmail(smtp.config?.fromEmail || "");
        setSmtpFromName(smtp.config?.fromName || "");
        setSmtpRejectUnauthorized(smtp.config?.rejectUnauthorized !== false);
        setSmtpUser("");
        setSmtpPass("");
        if (smtp.lastError) {
          setSmtpStatusMsg({ ok: false, text: smtp.lastError });
        } else if (smtp.lastTestedAt && smtp.configured) {
          setSmtpStatusMsg({
            ok: true,
            text: tf("Last verification succeeded on {date}", "Ultima verifica riuscita il {date}", {
              date: formatDate(smtp.lastTestedAt),
            }),
          });
        } else {
          setSmtpStatusMsg(null);
        }
      }
    } finally {
      setSmtpLoading(false);
    }
  }, [currentWorkspaceId, isLiveBackend, tf, formatDate]);

  // Cold-start hydration from prefetched workspace data (eliminates lazy loading shifts)
  useEffect(() => {
    if (!preloadedSmtp) return;
    setSmtpEncryptionKeyReady(preloadedSmtp.encryptionKeyConfigured);
    setSmtpEnvFallbackReady(preloadedSmtp.envFallbackConfigured);
    const smtp = preloadedSmtp.smtp;
    if (smtp) {
      setSmtpConfigured(Boolean(smtp.configured));
      setSmtpHasCredentials(Boolean(smtp.hasCredentials));
      setSmtpCredHint(smtp.credentialHint || null);
      setSmtpHost(smtp.config?.smtpHost || "");
      setSmtpPort(String(smtp.config?.smtpPort || 587));
      setSmtpEncryption(smtp.config?.encryption || "starttls");
      setSmtpFromEmail(smtp.config?.fromEmail || "");
      setSmtpFromName(smtp.config?.fromName || "");
      setSmtpRejectUnauthorized(smtp.config?.rejectUnauthorized !== false);
      if (smtp.lastError) {
        setSmtpStatusMsg({ ok: false, text: smtp.lastError });
      } else if (smtp.lastTestedAt && smtp.configured) {
        setSmtpStatusMsg({
          ok: true,
          text: tf("Last verification succeeded on {date}", "Ultima verifica riuscita il {date}", {
            date: formatDate(smtp.lastTestedAt),
          }),
        });
      }
    }
  }, [preloadedSmtp, tf, formatDate]);

  useEffect(() => {
    if (!preloadedMembers) return;
    setMembers(preloadedMembers.members);
    setInvitations(preloadedMembers.invitations);
    setMembersError(preloadedMembers.error);
  }, [preloadedMembers]);

  useEffect(() => {
    if (!preloadedApiKeys) return;
    setApiKeys(preloadedApiKeys);
  }, [preloadedApiKeys]);

  useEffect(() => {
    if (typeof preloadedDbLatencyMs === "number") {
      setLatencyMs(preloadedDbLatencyMs);
    }
  }, [preloadedDbLatencyMs]);

  useEffect(() => {
    if (!preloadedEnrichmentHints) return;
    setEnrichmentHints(preloadedEnrichmentHints);
  }, [preloadedEnrichmentHints]);

  useEffect(() => {
    if (activeSection === "workspace" && !preloadedSmtp) void loadWorkspaceSmtp();
    if (activeSection === "members" && !preloadedMembers) void loadMembers();
    if (activeSection === "ai" && !preloadedApiKeys) void loadApiKeys();
    if (activeSection === "database" && preloadedDbLatencyMs === null) void probeDatabase();
  }, [
    activeSection,
    preloadedSmtp,
    preloadedMembers,
    preloadedApiKeys,
    preloadedDbLatencyMs,
    loadWorkspaceSmtp,
    loadMembers,
    loadApiKeys,
    probeDatabase,
  ]);

  const copyText = async (keyId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(keyId);
      setTimeout(() => setCopiedId((prev) => (prev === keyId ? null : prev)), 1800);
      onNotify(tr("Copied to clipboard.", "Copiato negli appunti."));
    } catch {
      onNotify(tr("Copy failed.", "Copia non riuscita."));
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateCurrentUser({
      name: name.trim(),
      username: username.trim(),
      title: title.trim() || null,
      location: location.trim() || null,
      bio: bio.trim() || null,
      avatarUrl: avatarUrl || null,
    });
    onNotify(tr("Profile updated.", "Profilo aggiornato."));
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify(tr("Image exceeds the 5 MB limit.", "L'immagine supera il limite di 5 MB."));
      return;
    }
    if (!hasRemoteApiBackend() || !isLiveBackend) {
      onNotify(
        tr(
          "Connect a Supabase backend to upload images.",
          "Collega un backend Supabase per caricare immagini."
        )
      );
      return;
    }
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadMediaFile(file, { kind: "avatar" });
      setAvatarUrl(uploaded.url);
      updateCurrentUser({ avatarUrl: uploaded.url });
      onNotify(tr("Avatar uploaded and saved.", "Avatar caricato e salvato."));
    } catch {
      onNotify(tr("Avatar upload failed.", "Upload avatar non riuscito."));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      onNotify(
        tr("Password must be at least 8 characters.", "La password deve avere almeno 8 caratteri.")
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify(tr("Passwords do not match.", "Le password non coincidono."));
      return;
    }
    setUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        onNotify(error.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      onNotify(tr("Password updated.", "Password aggiornata."));
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSaveWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace?.id || !wsName.trim()) return;
    updateWorkspace(workspace.id, {
      name: wsName.trim(),
      slug: wsSlug.trim() || wsName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      iconColor: wsIconColor,
      logoUrl: wsLogoUrl,
      ...(wsLogoUrl ? { icon: wsLogoUrl } : {}),
    });
    onNotify(tr("Workspace settings saved.", "Impostazioni workspace salvate."));
  };

  const handleUploadWsLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !workspace?.id) return;
    if (!hasRemoteApiBackend() || !isLiveBackend) {
      onNotify(
        tr(
          "Logo upload is only available with an active Supabase session.",
          "Upload logo disponibile solo con sessione Supabase attiva."
        )
      );
      return;
    }
    setUploadingWsLogo(true);
    try {
      const uploaded = await uploadMediaFile(file, { kind: "icon" });
      setWsLogoUrl(uploaded.url);
      updateWorkspace(workspace.id, { logoUrl: uploaded.url, icon: uploaded.url });
      onNotify(tr("Workspace logo updated on Supabase.", "Logo workspace aggiornato su Supabase."));
    } catch {
      onNotify(tr("Logo upload failed.", "Upload logo non riuscito."));
    } finally {
      setUploadingWsLogo(false);
    }
  };

  const handleSaveWorkspaceSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspaceId || !isLiveBackend) return;
    setSmtpSaving(true);
    setSmtpStatusMsg(null);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/workspace/smtp", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          config: {
            smtpHost: smtpHost.trim(),
            smtpPort: Number(smtpPort) || 587,
            encryption: smtpEncryption,
            fromEmail: smtpFromEmail.trim(),
            fromName: smtpFromName.trim(),
            rejectUnauthorized: smtpRejectUnauthorized,
          },
          credentials: {
            ...(smtpUser.trim() ? { smtpUser: smtpUser.trim() } : {}),
            ...(smtpPass ? { smtpPass } : {}),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSmtpStatusMsg({
          ok: false,
          text: data.error || tr("Failed to save SMTP settings.", "Salvataggio SMTP non riuscito."),
        });
        return;
      }
      setSmtpConfigured(true);
      setSmtpHasCredentials(Boolean(data.smtp?.hasCredentials ?? true));
      setSmtpCredHint(data.smtp?.credentialHint || smtpCredHint);
      setSmtpUser("");
      setSmtpPass("");
      setSmtpStatusMsg({
        ok: true,
        text: tr(
          "SMTP configuration encrypted server-side (AES-256-GCM) and saved.",
          "Configurazione SMTP cifrata lato server (AES-256-GCM) e salvata."
        ),
      });
      onNotify(tr("Custom SMTP server saved.", "Server SMTP personalizzato salvato."));
    } finally {
      setSmtpSaving(false);
    }
  };

  const handleTestWorkspaceSmtp = async (action: "test" | "send_test") => {
    if (!currentWorkspaceId || !isLiveBackend) return;
    setSmtpTesting(true);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/workspace/smtp", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          action,
          testRecipient: smtpTestRecipient.trim() || currentUser.email || "",
          config: {
            smtpHost: smtpHost.trim(),
            smtpPort: Number(smtpPort) || 587,
            encryption: smtpEncryption,
            fromEmail: smtpFromEmail.trim(),
            fromName: smtpFromName.trim(),
            rejectUnauthorized: smtpRejectUnauthorized,
          },
          credentials: {
            ...(smtpUser.trim() ? { smtpUser: smtpUser.trim() } : {}),
            ...(smtpPass ? { smtpPass } : {}),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      setSmtpStatusMsg({
        ok: Boolean(data.ok),
        text:
          data.message ||
          (data.ok
            ? tr("SMTP verification completed.", "Verifica SMTP completata.")
            : tr("SMTP verification failed.", "Verifica SMTP fallita.")),
      });
    } finally {
      setSmtpTesting(false);
    }
  };

  const handleDeleteWorkspaceSmtp = async () => {
    if (!currentWorkspaceId || !isLiveBackend) return;
    const headers = await buildClientAuthHeaders();
    const res = await apiFetch(
      `/api/workspace/smtp?workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
      { method: "DELETE", headers }
    );
    if (res.ok) {
      setSmtpConfigured(false);
      setSmtpHasCredentials(false);
      setSmtpCredHint(null);
      setSmtpHost("");
      setSmtpPort("587");
      setSmtpEncryption("starttls");
      setSmtpFromEmail("");
      setSmtpFromName("");
      setSmtpUser("");
      setSmtpPass("");
      setSmtpStatusMsg({
        ok: true,
        text: tr("Custom SMTP configuration removed.", "Configurazione custom SMTP rimossa."),
      });
      onNotify(tr("Custom SMTP server removed.", "Server SMTP personalizzato rimosso."));
    }
  };

  const handleSaveEnrichmentKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspaceId || !isLiveBackend) return;
    setEnrichmentSaving(true);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const payload: Record<string, string> = { workspaceId: currentWorkspaceId };
      if (openapiApiKeyInput.trim()) payload.openapiApiKey = openapiApiKeyInput.trim();
      if (brandfetchClientIdInput.trim()) payload.brandfetchClientId = brandfetchClientIdInput.trim();
      if (logoDevPublicKeyInput.trim()) payload.logoDevPublicKey = logoDevPublicKeyInput.trim();

      const res = await apiFetch("/api/clients/settings", {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(
          data.error ||
            tr("Failed to save enrichment keys.", "Salvataggio chiavi enrichment non riuscito.")
        );
        return;
      }
      if (data.hints) {
        setEnrichmentHints(data.hints);
      }
      setOpenapiApiKeyInput("");
      setBrandfetchClientIdInput("");
      setLogoDevPublicKeyInput("");
      onNotify(
        tr(
          "Registry and logo keys saved and encrypted.",
          "Chiavi banche dati e loghi salvate e cifrate."
        )
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : tr("Failed to save keys.", "Errore salvataggio chiavi."));
    } finally {
      setEnrichmentSaving(false);
    }
  };

  const handleCreateWorkspaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    try {
      await createWorkspace({ name: newWsName.trim() }, false);
      setNewWsName("");
      setCreatingWorkspace(false);
      onNotify(tr("New workspace created and activated.", "Nuovo workspace creato e attivato."));
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : tr("Failed to create workspace.", "Errore creazione workspace.")
      );
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !currentWorkspaceId) return;
    setSendingInvite(true);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/workspace/invites", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspace_id: currentWorkspaceId,
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || tr("Failed to send invitation.", "Invito non riuscito."));
        return;
      }
      setInviteEmail("");
      if (data.inviteUrl) setLastInviteLink(data.inviteUrl);
      onNotify(tr("Invitation created and saved.", "Invito creato e salvato."));
      await loadMembers();
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!currentWorkspaceId) return;
    const headers = await buildClientAuthHeaders();
    const res = await apiFetch(
      `/api/workspace/invites?invitation_id=${encodeURIComponent(inviteId)}&workspace_id=${encodeURIComponent(currentWorkspaceId)}`,
      { method: "DELETE", headers }
    );
    if (res.ok) {
      setInvitations((prev) => prev.filter((i) => i.id !== inviteId));
      onNotify(tr("Invitation revoked.", "Invito revocato."));
    }
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || !currentWorkspaceId) return;
    setCreatingKey(true);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/keys", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          name: newKeyName.trim(),
          scopes: ["read", "write", "upload"],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || tr("Failed to create API key.", "Creazione API key non riuscita."));
        return;
      }
      setCreatedRawKey(data.rawKey || null);
      if (data.key) setApiKeys((prev) => [data.key, ...prev]);
      onNotify(tr("API key generated.", "Chiave API generata."));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!currentWorkspaceId) return;
    const headers = await buildClientAuthHeaders();
    const res = await apiFetch(
      `/api/keys?id=${encodeURIComponent(keyId)}&workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
      { method: "DELETE", headers }
    );
    if (res.ok) {
      setApiKeys((prev) =>
        prev.map((k) => (k.id === keyId ? { ...k, revoked_at: new Date().toISOString() } : k))
      );
      onNotify(tr("Key revoked.", "Chiave revocata."));
    }
  };

  const handleExportJsonArchive = async () => {
    const state = useLinearStore.getState();
    const archive = await buildChronoArchive({
      scope: "workspace",
      workspaceId: currentWorkspaceId,
      includeSecrets: false,
      state,
    });
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chrono-backup-${workspace?.slug || "workspace"}-${new Date().toISOString().slice(0, 10)}.chrono.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(tr("JSON archive exported.", "Archivio JSON esportato."));
  };

  const handleExportMarkdown = () => {
    const wsProjects = projects.filter((p) => p.workspaceId === currentWorkspaceId);
    const wsIssues = issues.filter((i) => i.workspaceId === currentWorkspaceId);
    const md = exportBulkProjectsToMarkdown(wsProjects, wsIssues);
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chrono-projects-${workspace?.slug || "workspace"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(tr("Markdown export completed.", "Esportazione Markdown completata."));
  };

  const handleSelectArchiveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const preview = parseAndPreviewChronoArchive(text, {
        workspaces,
        projects,
        issues,
      });
      setImportPreview(preview);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : tr("Invalid archive file.", "File archivio non valido."));
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    setImportBusy(true);
    try {
      await restoreArchiveMedia(importPreview.archive.media);
      const next = computeImportedState(
        importPreview.archive,
        importMode,
        useLinearStore.getState()
      );
      useLinearStore.setState(next);
      setImportPreview(null);
      onNotify(tr("Archive imported into workspace state.", "Archivio importato nello stato del workspace."));
    } catch {
      onNotify(tr("Import failed.", "Importazione non riuscita."));
    } finally {
      setImportBusy(false);
    }
  };

  const apiEndpointUrl =
    typeof window !== "undefined" ? `${window.location.origin}/api/v1` : "/api/v1";

  const languageOptions: CompactOption[] = useMemo(
    () =>
      languages
        .filter((l) => l.code === "en" || l.code === "it")
        .map((l) => ({ value: l.code, label: l.nativeName })),
    [languages]
  );

  const homeViewOptions: CompactOption[] = useMemo(
    () => [
      { value: "projects", label: t.nav.projects },
      { value: "my_issues", label: t.nav.myIssues },
      { value: "all_issues", label: tr("All Issues", "Tutte le Issue") },
      { value: "inbox", label: t.nav.inbox },
    ],
    [t.nav.projects, t.nav.myIssues, t.nav.inbox, tr]
  );

  const firstDayOptions: CompactOption[] = useMemo(
    () => [
      { value: "monday", label: t.preferences.options.monday },
      { value: "sunday", label: t.preferences.options.sunday },
    ],
    [t.preferences.options.monday, t.preferences.options.sunday]
  );

  const fontSizeOptions: CompactOption[] = useMemo(
    () => [
      { value: "default", label: tr("Default", "Predefinito") },
      { value: "small", label: tr("Compact", "Compatto") },
      { value: "large", label: tr("Large", "Grande") },
    ],
    [tr]
  );

  const roleOptions: CompactOption[] = useMemo(
    () => [
      { value: "member", label: t.membersSettings.roleMember },
      { value: "admin", label: t.membersSettings.roleAdmin },
      { value: "guest", label: t.membersSettings.roleGuest },
    ],
    [t.membersSettings.roleMember, t.membersSettings.roleAdmin, t.membersSettings.roleGuest]
  );

  const modelOptions: CompactOption[] = useMemo(
    () => AVAILABLE_AI_MODELS.map((m) => ({ value: m.id, label: `${m.name} (${m.provider})` })),
    []
  );

  const importModeOptions: CompactOption[] = useMemo(
    () => [
      { value: "new_workspace", label: tr("Create as new workspace", "Crea come nuovo workspace") },
      { value: "merge", label: tr("Merge with existing data", "Unisci ai dati esistenti") },
      { value: "replace", label: tr("Replace local state", "Sostituisci stato locale") },
    ],
    [tr]
  );

  const notifPermissionLabel =
    notifPermission === "granted"
      ? tr("granted", "consentito")
      : notifPermission === "denied"
        ? tr("denied", "negato")
        : notifPermission === "unsupported"
          ? tr("unsupported", "non supportato")
          : tr("default", "predefinito");

  const getRoleLabel = (role: WorkspaceMemberRow["role"]) => {
    if (role === "owner") return t.membersSettings.roleOwner;
    if (role === "admin") return t.membersSettings.roleAdmin;
    if (role === "guest") return t.membersSettings.roleGuest;
    return t.membersSettings.roleMember;
  };

  const getInviteStatusLabel = (status: WorkspaceInvitationRow["status"]) => {
    if (status === "accepted") return tr("accepted", "accettato");
    if (status === "revoked") return tr("revoked", "revocato");
    if (status === "expired") return tr("expired", "scaduto");
    return tr("pending", "in attesa");
  };

  return (
    <div className="h-full w-full overflow-y-auto chrono-rework-scroll px-5 md:px-7 pt-2 pb-16">
      <div className="w-full max-w-[1040px] mx-auto flex flex-col gap-6">
        <h1 className="sr-only">{t.nav.settings}</h1>
        <PlaneSectionHeadingTabs
          icon={<Settings className="w-4 h-4" />}
          title={t.nav.settings}
          tabs={sectionItems.map((item) => {
            const IconComp = item.icon;
            return {
              id: item.id,
              label: item.label,
              indicator: <IconComp className="w-3.5 h-3.5" />,
            };
          })}
          activeTab={activeSection}
          onChangeTab={(nextSection) => onChangeSection(nextSection as SettingsSectionId)}
        />

        <TabPanelTransition tabKey={activeSection}>
        {/* SECTION: PROFILE */}
        {activeSection === "general" && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
            <form onSubmit={handleSaveProfile} className="rw-squircle-card p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <RwUserAvatar
                    name={name || currentUser.name}
                    avatarUrl={avatarUrl}
                    size="lg"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13.5px] font-semibold text-[#f1f3f5] truncate">
                      {currentUser.name || tr("User profile", "Profilo utente")}
                    </span>
                    <span className="text-[12px] font-mono text-[#6c727f] truncate">
                      {currentUser.email || tr("No email associated", "Nessuna email associata")}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadAvatar}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] hover:border-[#4b5163] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingAvatar
                        ? tr("Uploading...", "Caricamento...")
                        : t.generalSettings.uploadPhoto}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <label className="flex flex-col gap-1.5 text-[12px]">
                  <span className="text-[#9ea4b0]">{t.generalSettings.fullNameLabel}</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] focus:border-[#4b5163] text-[12.5px] text-[#f1f3f5] outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[12px]">
                  <span className="text-[#9ea4b0]">{t.generalSettings.usernameLabel}</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] focus:border-[#4b5163] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[12px]">
                  <span className="text-[#9ea4b0]">{tr("Role / Title", "Ruolo / Qualifica")}</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={tr("e.g. Software Engineer", "es. Software Engineer")}
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] focus:border-[#4b5163] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[12px]">
                  <span className="text-[#9ea4b0]">{tr("Location", "Località")}</span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={tr("e.g. Milan, Italy", "es. Milano, Italia")}
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] focus:border-[#4b5163] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-[12px]">
                <span className="text-[#9ea4b0]">{tr("Bio", "Bio")}</span>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={tr(
                    "Notes or technical specialization in this workspace...",
                    "Note o specializzazione tecnica nel workspace..."
                  )}
                  className="p-3 rw-squircle-control bg-[#14151a] border border-[#262932] focus:border-[#4b5163] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none resize-none"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="submit"
                  className="h-[30px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{tr("Save profile", "Salva profilo")}</span>
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-4">
              <form
                onSubmit={handleChangePassword}
                className="rw-squircle-tray p-4 flex flex-col gap-3"
              >
                <div className="text-[12.5px] font-semibold text-[#f1f3f5]">
                  {tr("Security & password", "Sicurezza e password")}
                </div>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={tr(
                    "New password (min. 8 characters)",
                    "Nuova password (min. 8 caratteri)"
                  )}
                  className="h-[32px] px-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={tr("Confirm password", "Conferma password")}
                  className="h-[32px] px-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                />
                <button
                  type="submit"
                  disabled={updatingPassword || !isLiveBackend}
                  className="h-[30px] px-3 rw-squircle-control bg-[#242730] hover:bg-[#2c303b] disabled:opacity-45 text-[12px] text-[#f1f3f5] font-medium cursor-pointer self-start"
                >
                  {updatingPassword
                    ? tr("Updating...", "Aggiornamento...")
                    : tr("Update password", "Aggiorna password")}
                </button>
              </form>

              <div className="rw-squircle-tray p-4 flex items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[12.5px] font-semibold text-[#f1f3f5]">
                    {tr("Session", "Sessione")}
                  </span>
                  <span className="text-[11.5px] text-[#6c727f]">
                    {isOfflineModeActive()
                      ? isDesktopApp()
                        ? tr("Local Mode (SQLite)", "Modalità Locale (SQLite)")
                        : tr("Local Mode (Offline)", "Modalità Locale (Offline)")
                      : isLiveBackend
                        ? tr("Connected to Supabase", "Connessa a Supabase")
                        : tr("Local preview", "Anteprima locale")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void performClientSignOut("/login")}
                  className="h-[30px] px-3 rw-squircle-control border border-[#323642] hover:border-rose-500/40 text-[12px] text-[#d4d8e0] hover:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.nav.signOut}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: PREFERENCES */}
        {activeSection === "preferences" && (
          <div className="flex flex-col gap-5">
            {/* Appearance: Theme & Color Palette */}
            <div className="rw-squircle-card p-5 flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f1f3f5]">
                  <Palette className="w-4 h-4 text-[#9ea4b0]" />
                  <span>{tr("Theme & Color Palette", "Tema e Palette Colori")}</span>
                </div>
                <p className="text-[12px] text-[#6c727f]">
                  {tr(
                    "Switch between system, dark, or light appearance and select your workspace surface palette.",
                    "Scegli tra tema di sistema, scuro o chiaro e seleziona la palette del workspace."
                  )}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-medium text-[#d4d8e0]">
                  {tr("Color scheme", "Modalità tema")}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label={tr("Color scheme", "Modalità tema")}>
                  {(
                    [
                      {
                        id: "system" as ChronoThemeMode,
                        label: tr("System", "Sistema"),
                        sub:
                          resolveEffectiveTheme("system") === "dark"
                            ? tr("Currently dark", "Attualmente scuro")
                            : tr("Currently light", "Attualmente chiaro"),
                        icon: Monitor,
                      },
                      {
                        id: "dark" as ChronoThemeMode,
                        label: tr("Dark", "Scuro"),
                        sub: tr("Obsidian surface", "Superficie scura"),
                        icon: Moon,
                      },
                      {
                        id: "light" as ChronoThemeMode,
                        label: tr("Light", "Chiaro"),
                        sub: tr("High-contrast daylight", "Superficie chiara"),
                        icon: Sun,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = (preferences.theme || "dark") === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          updatePreferences({ theme: item.id });
                          onNotify(
                            tf("Theme updated: {theme}", "Tema aggiornato: {theme}", {
                              theme: item.label,
                            })
                          );
                        }}
                        className={cn(
                          "min-h-[54px] px-3.5 py-2.5 rw-squircle-control border text-left flex items-center gap-3 cursor-pointer transition-colors",
                          active
                            ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10]"
                            : "bg-[#14151a] border-[#262932] hover:border-[#323642] text-[#f1f3f5]"
                        )}
                      >
                        <Icon
                          className={cn(
                            "w-4 h-4 shrink-0",
                            active ? "text-[#0c0d10]" : "text-[#9ea4b0]"
                          )}
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[12.5px] font-semibold leading-tight">
                            {item.label}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] leading-tight mt-0.5 truncate",
                              active ? "opacity-80 text-[#0c0d10]" : "text-[#6c727f]"
                            )}
                          >
                            {item.sub}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-medium text-[#d4d8e0]">
                  {tr("Workspace color palette", "Palette colori workspace")}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5" role="radiogroup" aria-label={tr("Workspace color palette", "Palette colori workspace")}>
                  {CHRONO_COLOR_PALETTES.map((pal) => {
                    const active = (preferences.colorPalette || "monochrome") === pal.id;
                    const resolvedMode = resolveEffectiveTheme(preferences.theme || "dark");
                    const bgSwatch = resolvedMode === "light" ? pal.swatches.lightBg : pal.swatches.darkBg;
                    const surfSwatch =
                      resolvedMode === "light" ? pal.swatches.lightSurface : pal.swatches.darkSurface;
                    const accSwatch =
                      resolvedMode === "light" ? pal.swatches.lightAccent : pal.swatches.darkAccent;

                    return (
                      <button
                        key={pal.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          updatePreferences({ colorPalette: pal.id as ChronoColorPaletteId });
                          onNotify(
                            tf("Palette applied: {name}", "Palette applicata: {name}", {
                              name: lang === "it" ? pal.nameIt : pal.nameEn,
                            })
                          );
                        }}
                        className={cn(
                          "p-3 rw-squircle-control border text-left flex flex-col gap-2.5 cursor-pointer transition-colors min-w-0",
                          active
                            ? "bg-[#1c1e25] border-[#f1f3f5]"
                            : "bg-[#14151a] border-[#262932] hover:border-[#323642]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: bgSwatch }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: surfSwatch }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: accSwatch }}
                            />
                          </div>
                          {active && <Check className="w-3.5 h-3.5 text-[#f1f3f5] shrink-0" />}
                        </div>
                        <span className="text-[12px] font-semibold text-[#f1f3f5] truncate">
                          {lang === "it" ? pal.nameIt : pal.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rw-squircle-card p-5 flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                      {t.preferences.languageLabel}
                    </div>
                    <div className="text-[11.5px] text-[#6c727f]">
                      {tr("Interface language and dates", "Lingua interfaccia e date")}
                    </div>
                  </div>
                  <CompactDropdown
                    options={languageOptions}
                    value={lang}
                    onChange={(val) => {
                      const nextLang = val as SupportedLanguage;
                      setLanguage(nextLang);
                      onNotify(getTranslation(nextLang).preferences.languageUpdatedToast);
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                      {t.preferences.defaultHomeView}
                    </div>
                    <div className="text-[11.5px] text-[#6c727f]">
                      {tr("Initial screen on startup", "Schermata iniziale all'apertura")}
                    </div>
                  </div>
                  <CompactDropdown
                    options={homeViewOptions}
                    value={preferences.defaultHomeView || "projects"}
                    onChange={(val) => {
                      updatePreferences({
                        defaultHomeView: val as typeof preferences.defaultHomeView,
                      });
                      onNotify(tr("Default view saved.", "Vista iniziale salvata."));
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                      {t.preferences.firstDayOfWeek}
                    </div>
                    <div className="text-[11.5px] text-[#6c727f]">
                      {tr("Calendar and milestones", "Calendario e milestone")}
                    </div>
                  </div>
                  <CompactDropdown
                    options={firstDayOptions}
                    value={preferences.firstDayOfWeek || "monday"}
                    onChange={(val) => {
                      updatePreferences({ firstDayOfWeek: val as "monday" | "sunday" });
                      onNotify(tr("Calendar updated.", "Calendario aggiornato."));
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                      {t.preferences.fontSize}
                    </div>
                    <div className="text-[11.5px] text-[#6c727f]">
                      {tr("View reading density", "Densità lettura viste")}
                    </div>
                  </div>
                  <CompactDropdown
                    options={fontSizeOptions}
                    value={preferences.fontSize || "default"}
                    onChange={(val) => {
                      updatePreferences({ fontSize: val as "default" | "small" | "large" });
                      onNotify(tr("Font scale saved.", "Scala caratteri salvata."));
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rw-squircle-tray p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                    {t.preferences.usePointerCursors}
                  </div>
                  <div className="text-[11.5px] text-[#6c727f]">
                    {t.preferences.usePointerCursorsDesc}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.usePointerCursors}
                  onClick={() => {
                    updatePreferences({ usePointerCursors: !preferences.usePointerCursors });
                    onNotify(tr("Cursor preference saved.", "Preferenza cursore salvata."));
                  }}
                  className={cn(
                    "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                    preferences.usePointerCursors ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                  )}
                >
                  <span
                    className={cn(
                      "w-4 h-4 rounded-full transition-transform",
                      preferences.usePointerCursors
                        ? "translate-x-4 bg-[#0c0d10]"
                        : "translate-x-0 bg-[#9ea4b0]"
                    )}
                  />
                </button>
              </div>

              <div className="rw-squircle-tray p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                    {tr("Notifications & sound alerts", "Notifiche e segnali acustici")}
                  </div>
                  <div className="text-[11.5px] text-[#6c727f]">
                    {tf("Browser permission status: {status}", "Stato permesso browser: {status}", {
                      status: notifPermissionLabel,
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await requestNotificationPermission();
                      setNotifPermission(next);
                      const nextLabel =
                        next === "granted"
                          ? tr("granted", "consentito")
                          : next === "denied"
                            ? tr("denied", "negato")
                            : next === "unsupported"
                              ? tr("unsupported", "non supportato")
                              : tr("default", "predefinito");
                      onNotify(
                        tf("Notification permission: {status}", "Permesso notifiche: {status}", {
                          status: nextLabel,
                        })
                      );
                    }}
                    className="h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>{tr("Enable", "Abilita")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playNotificationChime();
                      void sendDesktopNotification(tr("Chrono Test", "Test Chrono"), {
                        body: tr(
                          "Local notifications are active.",
                          "Le notifiche locali sono attive."
                        ),
                      });
                      onNotify(tr("Test notification sent.", "Notifica di test inviata."));
                    }}
                    className="h-[28px] px-2.5 rw-squircle-control bg-[#242730] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{tr("Test", "Testa")}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="rw-squircle-tray p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                  {tr("Chrono Interactive Guide", "Guida interattiva Chrono")}
                </div>
                <div className="text-[11.5px] text-[#6c727f]">
                  {tr(
                    "Restart the quick walkthrough on the main workspace controls.",
                    "Riavvia il percorso rapido sui controlli principali del workspace."
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.removeItem("chrono_tour_completed_v1");
                  } catch {}
                  startChronoTour();
                }}
                className="h-[28px] px-3 rw-squircle-control bg-[#242730] hover:bg-[#2d313d] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{tr("Restart tour", "Riavvia tour")}</span>
              </button>
            </div>

            <div className="rw-squircle-tray p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                  {tr("Privacy & cookie preferences", "Preferenze privacy e cookie")}
                </div>
                <div className="text-[11.5px] text-[#6c727f]">
                  {tr(
                    "Update or withdraw consent for functional cookies, diagnostics, and external media.",
                    "Modifica o revoca il consenso per cookie funzionali, diagnostica e media esterni."
                  )}
                </div>
              </div>
              <CookieSettingsTrigger
                variant="button"
                showStatus
                className="shrink-0 bg-[#242730] hover:bg-[#2d313d] border-[#323642] text-[#f1f3f5]"
              />
            </div>
          </div>
        )}

        {/* SECTION: WORKSPACE */}
        {activeSection === "workspace" && (
          <div className="w-full flex flex-col gap-5">
            <div className="rw-squircle-tray p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {workspaces.map((ws) => {
                  const active = ws.id === currentWorkspaceId;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => void switchWorkspace(ws.id)}
                      className={cn(
                        "h-[32px] px-3 rw-squircle-control text-[12px] inline-flex items-center gap-2 border cursor-pointer transition-colors",
                        active
                          ? "bg-[#262933] border-[#3a3f4d] text-[#f1f3f5] font-medium"
                          : "bg-[#14151a] border-[#262932] text-[#9ea4b0] hover:text-[#f1f3f5]"
                      )}
                    >
                      <WorkspaceIcon
                        icon={ws.icon}
                        iconBg={ws.iconBg}
                        iconColor={ws.iconColor}
                        logoUrl={ws.logoUrl}
                        name={ws.name}
                        size="xs"
                      />
                      <span>{ws.name}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCreatingWorkspace((v) => !v)}
                className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr("New workspace", "Nuovo workspace")}</span>
              </button>
            </div>

            {creatingWorkspace && (
              <form
                onSubmit={handleCreateWorkspaceSubmit}
                className="rw-squircle-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <input
                  type="text"
                  autoFocus
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder={tr(
                    "New workspace name (e.g. Engineering Studio)",
                    "Nome nuovo workspace (es. Studio Ingegneria)"
                  )}
                  className="flex-1 h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                />
                <button
                  type="submit"
                  className="h-[34px] px-4 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
                >
                  {tr("Create workspace", "Crea workspace")}
                </button>
              </form>
            )}

            <form onSubmit={handleSaveWorkspace} className="rw-squircle-card p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <WorkspaceIcon
                    icon={wsLogoUrl || workspace?.icon}
                    iconBg={workspace?.iconBg}
                    iconColor={wsIconColor}
                    logoUrl={wsLogoUrl}
                    name={wsName}
                    size="lg"
                  />
                  <div className="flex flex-col">
                    <span className="text-[13.5px] font-semibold text-[#f1f3f5]">
                      {workspace?.name || tr("Active workspace", "Workspace attivo")}
                    </span>
                    {workspace?.slug && (
                      <span className="text-[11.5px] font-mono text-[#6c727f]">
                        /{workspace.slug}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={wsLogoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadWsLogo}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingWsLogo}
                    onClick={() => wsLogoInputRef.current?.click()}
                    className="h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingWsLogo
                        ? tr("Uploading...", "Caricamento...")
                        : tr("Upload logo", "Carica logo")}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="flex flex-col gap-1.5 text-[12px]">
                  <span className="text-[#9ea4b0]">{t.workspaceSettings.nameLabel}</span>
                  <input
                    type="text"
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[12px]">
                  <span className="text-[#9ea4b0]">{tr("URL Slug", "Slug URL")}</span>
                  <input
                    type="text"
                    value={wsSlug}
                    onChange={(e) => setWsSlug(e.target.value)}
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-[#9ea4b0]">
                    {tr("Accent color", "Colore identificativo")}
                  </span>
                  {WORKSPACE_ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setWsIconColor(swatch)}
                      aria-label={tf("Select color {swatch}", "Seleziona colore {swatch}", {
                        swatch,
                      })}
                      className={cn(
                        "w-5 h-5 rounded-full border cursor-pointer",
                        wsIconColor === swatch ? "border-white scale-110" : "border-white/15"
                      )}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {workspaces.length > 1 && workspace?.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          kind: "workspace",
                          workspaceId: workspace.id,
                          name: workspace.name,
                        })
                      }
                      className="h-[30px] px-3 rw-squircle-control border border-rose-500/35 text-[12px] text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.common.delete}</span>
                    </button>
                  )}

                  <button
                    type="submit"
                    className="h-[30px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{tr("Save workspace", "Salva workspace")}</span>
                  </button>
                </div>
              </div>

              {supabaseMedia.filter((a) => a.kind === "icon" || a.kind === "other").length > 0 && (
                <div className="flex flex-col gap-2 pt-1">
                  <span className="text-[12px] text-[#9ea4b0]">
                    {tr(
                      "Logo assets on Supabase Storage (chrono-media)",
                      "Asset loghi su Supabase Storage (chrono-media)"
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {supabaseMedia
                      .filter((a) => a.kind === "icon" || a.kind === "other")
                      .map((asset) => {
                        const selected = wsLogoUrl === asset.url || workspace?.icon === asset.url;
                        const resolved = resolveClientMediaUrl(asset.url) || asset.url;
                        return (
                          <button
                            key={asset.path}
                            type="button"
                            onClick={() => {
                              setWsLogoUrl(asset.url);
                              if (workspace?.id) {
                                updateWorkspace(workspace.id, {
                                  logoUrl: asset.url,
                                  icon: asset.url,
                                });
                              }
                              onNotify(
                                tf("Logo set: {name}", "Logo impostato: {name}", {
                                  name: asset.name,
                                })
                              );
                            }}
                            title={asset.name}
                            className={cn(
                              "h-9 px-2 rw-squircle-control border bg-[#14151a] inline-flex items-center gap-2 text-[11.5px] cursor-pointer transition-colors",
                              selected
                                ? "border-[#f1f3f5] text-white"
                                : "border-[#262932] text-[#9ea4b0] hover:text-white hover:border-[#323642]"
                            )}
                          >
                            <img
                              src={resolved}
                              alt={asset.name}
                              className="w-5 h-5 object-contain rounded"
                            />
                            <span className="truncate max-w-[120px]">{asset.name}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </form>

            {/* Custom SMTP Server (Encrypted server-side with NODES_ENCRYPTION_KEY) */}
            <form onSubmit={handleSaveWorkspaceSmtp} className="rw-squircle-card p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rw-squircle-badge bg-[#151a22] border border-[#2c3847] flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h2 className="rw-font-display text-[14.5px] font-semibold text-[#f1f3f5]">
                      {tr("Custom SMTP Server", "Server SMTP Personalizzato")}
                    </h2>
                  </div>
                </div>

                <span
                  className={cn(
                    "text-[11.5px] font-mono inline-flex items-center gap-1.5",
                    smtpConfigured ? "text-emerald-300" : "text-[#9ea4b0]"
                  )}
                >
                  {smtpEncryptionKeyReady === true && <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>
                    {smtpConfigured
                      ? tr("Configured", "Configurato")
                      : smtpEnvFallbackReady
                        ? tr("Default active", "Predefinito attivo")
                        : tr("Not configured", "Non configurato")}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 w-full">
                {smtpLoading && (
                  <span className="sm:col-span-2 lg:col-span-3 text-[11px] font-mono text-[#6c727f]">
                    {tr("Updating SMTP parameters...", "Aggiornamento parametri SMTP...")}
                  </span>
                )}
                    <div className="flex flex-col gap-1.5 text-[12px] sm:col-span-2 lg:col-span-1">
                      <label htmlFor="rw-smtp-host" className="text-[#9ea4b0]">
                        {tr("SMTP Host *", "Host SMTP *")}
                      </label>
                      <input
                        id="rw-smtp-host"
                        name="smtpHost"
                        type="text"
                        required
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={smtpHost}
                        onChange={(e) => setSmtpHost(e.target.value)}
                        placeholder={tr("smtp.yourdomain.com", "smtp.tuodominio.it")}
                        className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <label htmlFor="rw-smtp-port" className="text-[#9ea4b0]">
                        {tr("Port *", "Porta *")}
                      </label>
                      <input
                        id="rw-smtp-port"
                        name="smtpPort"
                        type="number"
                        required
                        min={1}
                        max={65535}
                        inputMode="numeric"
                        value={smtpPort}
                        onChange={(e) => setSmtpPort(e.target.value)}
                        placeholder="587"
                        className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <span className="text-[#9ea4b0]">{tr("Encryption", "Crittografia")}</span>
                      <CompactDropdown
                        fullWidth
                        options={[
                          { value: "starttls", label: tr("STARTTLS (port 587)", "STARTTLS (porta 587)") },
                          {
                            value: "tls",
                            label: tr("Implicit TLS / SSL (port 465)", "TLS / SSL implicito (porta 465)"),
                          },
                          {
                            value: "none",
                            label: tr("None / opportunistic (25)", "Nessuna / opportunistica (25)"),
                          },
                        ]}
                        value={smtpEncryption}
                        onChange={(val) => {
                          const mode = val as "starttls" | "tls" | "none";
                          setSmtpEncryption(mode);
                          if (smtpPort === "465" || smtpPort === "587" || smtpPort === "25" || !smtpPort) {
                            setSmtpPort(mode === "tls" ? "465" : mode === "none" ? "25" : "587");
                          }
                        }}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <label htmlFor="rw-smtp-user" className="text-[#9ea4b0]">
                        {tr("SMTP Username", "Username SMTP")}
                      </label>
                      <input
                        id="rw-smtp-user"
                        name="smtpUser"
                        type="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={smtpUser}
                        onChange={(e) => setSmtpUser(e.target.value)}
                        placeholder={
                          smtpHasCredentials
                            ? tf("Saved ({hint})", "Salvato ({hint})", {
                                hint: smtpCredHint || tr("encrypted", "cifrato"),
                              })
                            : tr("user@yourdomain.com", "utente@tuodominio.it")
                        }
                        className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <label htmlFor="rw-smtp-pass" className="text-[#9ea4b0]">
                        {tr("SMTP Password", "Password SMTP")} {smtpHasCredentials ? "" : "*"}
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="rw-smtp-pass"
                          name="smtpPass"
                          type={smtpShowPass ? "text" : "password"}
                          required={!smtpHasCredentials}
                          autoComplete="new-password"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder={
                            smtpHasCredentials
                              ? tr(
                                  "Leave blank to keep encrypted password",
                                  "Lascia vuoto per mantenere quella cifrata"
                                )
                              : tr("Password or App Password", "Password o App Password")
                          }
                          className="rw-validated-input w-full h-[34px] px-3 pr-9 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            smtpShowPass
                              ? tr("Hide SMTP password", "Nascondi password SMTP")
                              : tr("Show SMTP password", "Mostra password SMTP")
                          }
                          aria-pressed={smtpShowPass}
                          onClick={() => setSmtpShowPass((v) => !v)}
                          className="absolute right-2 w-6 h-6 rw-squircle-control text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          {smtpShowPass ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <label htmlFor="rw-smtp-from-email" className="text-[#9ea4b0]">
                        {tr("Sender address *", "Indirizzo mittente *")}
                      </label>
                      <input
                        id="rw-smtp-from-email"
                        name="fromEmail"
                        type="email"
                        required
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={smtpFromEmail}
                        onChange={(e) => setSmtpFromEmail(e.target.value)}
                        placeholder={tr("noreply@yourdomain.com", "noreply@tuodominio.it")}
                        className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <label htmlFor="rw-smtp-from-name" className="text-[#9ea4b0]">
                        {tr("Sender name", "Nome mittente")}
                      </label>
                      <input
                        id="rw-smtp-from-name"
                        name="fromName"
                        type="text"
                        value={smtpFromName}
                        onChange={(e) => setSmtpFromName(e.target.value)}
                        placeholder="Chrono Workspace"
                        className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-between gap-3 px-3.5 py-2 rw-squircle-control bg-[#14151a] border border-[#262932]">
                      <label htmlFor="rw-smtp-cert" className="text-[12px] text-[#d4d8e0] cursor-pointer">
                        {tr(
                          "Strict TLS certificate verification for SMTP server",
                          "Verifica rigorosa certificato TLS del server SMTP"
                        )}
                      </label>
                      <button
                        id="rw-smtp-cert"
                        type="button"
                        role="switch"
                        aria-checked={smtpRejectUnauthorized}
                        onClick={() => setSmtpRejectUnauthorized((v) => !v)}
                        className={cn(
                          "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                          smtpRejectUnauthorized ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                        )}
                      >
                        <span
                          className={cn(
                            "w-4 h-4 rounded-full transition-transform",
                            smtpRejectUnauthorized
                              ? "translate-x-4 bg-[#0c0d10]"
                              : "translate-x-0 bg-[#9ea4b0]"
                          )}
                        />
                      </button>
                    </div>
                  </div>

                  {smtpStatusMsg && (
                    <div
                      role="status"
                      aria-live="polite"
                      className={cn(
                        "px-3 py-2 rw-squircle-control border text-[12px] flex items-center gap-2",
                        smtpStatusMsg.ok
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                          : "border-rose-500/35 bg-rose-500/10 text-rose-300"
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{smtpStatusMsg.text}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={smtpTesting || !smtpHost.trim() || !isLiveBackend}
                        onClick={() => void handleTestWorkspaceSmtp("test")}
                        className="min-h-[1.875rem] px-3 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] disabled:opacity-45 text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plug className="w-3.5 h-3.5" />
                        <span>
                          {smtpTesting
                            ? tr("Testing...", "Verifica...")
                            : tr("Verify connection", "Verifica connessione")}
                        </span>
                      </button>

                      <div className="inline-flex items-center gap-1.5">
                        <label htmlFor="rw-smtp-test-to" className="sr-only">
                          {tr("Test email recipient", "Destinatario email di test")}
                        </label>
                        <input
                          id="rw-smtp-test-to"
                          type="email"
                          value={smtpTestRecipient}
                          onChange={(e) => setSmtpTestRecipient(e.target.value)}
                          placeholder={tr("recipient@company.com", "destinatario@azienda.it")}
                          className="h-[30px] w-44 px-2.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                        />
                        <button
                          type="button"
                          disabled={smtpTesting || !smtpHost.trim() || !isLiveBackend}
                          onClick={() => void handleTestWorkspaceSmtp("send_test")}
                          className="min-h-[1.875rem] px-3 rw-squircle-control border border-[#323642] bg-[#17191f] hover:bg-[#242730] disabled:opacity-45 text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>{tr("Send test", "Invia test")}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {smtpConfigured && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ kind: "smtp" })}
                          className="min-h-[1.875rem] px-3 rw-squircle-control border border-rose-500/35 text-[12px] text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                        >
                          {tr("Remove SMTP", "Rimuovi SMTP")}
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={smtpSaving || !smtpHost.trim() || !smtpFromEmail.trim() || !isLiveBackend}
                        className="min-h-[1.875rem] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {smtpSaving ? tr("Encrypting...", "Cifratura...") : tr("Save SMTP", "Salva SMTP")}
                        </span>
                      </button>
                    </div>
                  </div>
            </form>

            {/* Optional Client & Logo Registry Keys */}
            <form
              onSubmit={handleSaveEnrichmentKeys}
              className="rw-squircle-card p-5 flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold text-[#f1f3f5]">
                  {tr("Company & logo registries (Optional)", "Banche dati aziende e loghi (Opzionale)")}
                </span>
                <p className="text-[11.5px] text-[#8a909e] leading-relaxed max-w-[65ch]">
                  {tr(
                    "EU VIES, GLEIF, and Wikidata are always active without a key. Add these encrypted keys to also enrich ATECO codes, PEC addresses, and HD logos from Openapi.com, Brandfetch, or Logo.dev.",
                    "VIES UE, GLEIF e Wikidata sono sempre attivi senza chiave. Aggiungi queste chiavi cifrate per arricchire anche ATECO, PEC e loghi ad alta definizione da Openapi.com, Brandfetch o Logo.dev."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] text-[#9ea4b0]">
                    Openapi.com IT API Key
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={openapiApiKeyInput}
                    onChange={(e) => setOpenapiApiKeyInput(e.target.value)}
                    placeholder={
                      enrichmentHints.openapiApiKey
                        ? tf("Active ({hint})", "Attiva ({hint})", {
                            hint: enrichmentHints.openapiApiKey,
                          })
                        : "Bearer token..."
                    }
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#6e7482] outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] text-[#9ea4b0]">
                    Brandfetch Client ID
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={brandfetchClientIdInput}
                    onChange={(e) => setBrandfetchClientIdInput(e.target.value)}
                    placeholder={
                      enrichmentHints.brandfetchClientId
                        ? tf("Active ({hint})", "Attiva ({hint})", {
                            hint: enrichmentHints.brandfetchClientId,
                          })
                        : "Client ID..."
                    }
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#6e7482] outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] text-[#9ea4b0]">
                    Logo.dev Publishable Key
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={logoDevPublicKeyInput}
                    onChange={(e) => setLogoDevPublicKeyInput(e.target.value)}
                    placeholder={
                      enrichmentHints.logoDevPublicKey
                        ? tf("Active ({hint})", "Attiva ({hint})", {
                            hint: enrichmentHints.logoDevPublicKey,
                          })
                        : "pk_..."
                    }
                    className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#6e7482] outline-none"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={
                    enrichmentSaving ||
                    !isLiveBackend ||
                    (!openapiApiKeyInput.trim() &&
                      !brandfetchClientIdInput.trim() &&
                      !logoDevPublicKeyInput.trim())
                  }
                  className="min-h-[1.875rem] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {enrichmentSaving
                      ? tr("Encrypting...", "Cifratura...")
                      : tr("Save keys", "Salva chiavi")}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SECTION: MEMBERS */}
        {activeSection === "members" && (
          <div className="flex flex-col gap-5">
            <form
              onSubmit={handleSendInvite}
              className="rw-squircle-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder={tr("colleague@company.com", "collega@azienda.it")}
                className="flex-1 h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
              />
              <CompactDropdown
                options={roleOptions}
                value={inviteRole}
                onChange={(val) => setInviteRole(val as "admin" | "member" | "guest")}
              />
              <button
                type="submit"
                disabled={sendingInvite || !isLiveBackend}
                className="h-[34px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{sendingInvite ? tr("Sending...", "Invio...") : tr("Invite", "Invita")}</span>
              </button>
            </form>

            {lastInviteLink && (
              <div className="rw-squircle-tray p-3.5 flex items-center justify-between gap-3">
                <code className="text-[11.5px] font-mono text-[#d4d8e0] truncate">
                  {lastInviteLink}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText("invite", lastInviteLink)}
                  className="h-[26px] px-2.5 rw-squircle-control bg-[#242730] text-[11px] text-[#f1f3f5] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  <span>{tr("Copy link", "Copia link")}</span>
                </button>
              </div>
            )}

            {membersError && (
              <div className="rw-squircle-tray p-3.5 text-[12px] text-amber-300">{membersError}</div>
            )}

            <div className="rw-squircle-card p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between pb-1">
                <span className="text-[12.5px] font-semibold text-[#f1f3f5]">
                  {tf("Active members ({count})", "Membri attivi ({count})", {
                    count: members.length,
                  })}
                </span>
                {membersLoading && (
                  <span className="text-[11px] text-[#6c727f]">{t.common.loading}</span>
                )}
              </div>

              {members.length === 0 ? (
                <div className="py-4 text-[12.5px] text-[#6c727f]">
                  {tr(
                    "No members returned by the current workspace.",
                    "Nessun membro restituito dal workspace corrente."
                  )}
                </div>
              ) : (
                members.map((m) => (
                  <div
                    key={m.id}
                    className="px-3 py-2 rw-squircle-control hover:bg-white/[0.03] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RwUserAvatar
                        name={m.account?.name}
                        avatarUrl={m.account?.avatar_url}
                        size="md"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[12.5px] font-medium text-[#f1f3f5] truncate">
                          {m.account?.name || tr("User", "Utente")}
                        </span>
                        <span className="text-[11px] font-mono text-[#6c727f] truncate">
                          {m.account?.email || ""}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rw-squircle-badge-sm bg-[#242730] text-[11px] font-mono text-[#d4d8e0]">
                      {getRoleLabel(m.role)}
                    </span>
                  </div>
                ))
              )}

              {invitations.length > 0 && (
                <div className="pt-3 flex flex-col gap-1.5">
                  <span className="text-[11.5px] font-medium text-[#6c727f]">
                    {tf("Recorded invitations ({count})", "Inviti registrati ({count})", {
                      count: invitations.length,
                    })}
                  </span>
                  {invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="px-3 py-2 rw-squircle-control bg-[#14151a] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[12px] text-[#d4d8e0] truncate">{inv.email}</span>
                        <span className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#1c1e25] text-[10.5px] font-mono text-[#9ea4b0]">
                          {getRoleLabel(inv.role)} ({getInviteStatusLabel(inv.status)})
                        </span>
                      </div>
                      {inv.status === "pending" && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({ kind: "invite", id: inv.id, email: inv.email })
                          }
                          className="text-[11.5px] text-[#9ea4b0] hover:text-rose-300 cursor-pointer"
                        >
                          {tr("Revoke", "Revoca")}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION: AGENTS & API */}
        {activeSection === "ai" && (
          <div className="flex flex-col gap-5">
            <div className="rw-squircle-tray p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Terminal className="w-4 h-4 text-[#9ea4b0] shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[12.5px] font-medium text-[#f1f3f5]">
                    {tr("REST API v1 Endpoint", "Endpoint API REST v1")}
                  </span>
                  <code className="text-[11.5px] font-mono text-[#9ea4b0] truncate">
                    {apiEndpointUrl}
                  </code>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyText("endpoint", apiEndpointUrl)}
                className="h-[28px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedId === "endpoint" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === "endpoint" ? t.common.copied : tr("Copy URL", "Copia URL")}</span>
              </button>
            </div>

            <div className="rw-squircle-tray p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Plug className="w-4 h-4 text-[#9ea4b0] shrink-0" />
                <div className="flex flex-col min-w-0 gap-0.5">
                  <span className="text-[12.5px] font-medium text-[#f1f3f5]">
                    {tr("Chrono Connector (AI Agents CLI & Daemon)", "Chrono Connector (Daemon e CLI per AI Agents)")}
                  </span>
                  <span className="text-[11.5px] text-[#9ea4b0]">
                    {tr(
                      "Standalone local Rust daemon on 127.0.0.1:4789 for AI agents, independent from Chrono Desktop.",
                      "Demone locale Rust indipendente su 127.0.0.1:4789 dedicato agli AI Agent, separato da Chrono Desktop."
                    )}
                  </span>
                </div>
              </div>
              <code className="text-[11px] font-mono text-[#d4d8e0] bg-[#14151a] border border-[#262932] px-2.5 py-1.5 rw-squircle-control shrink-0">
                http://127.0.0.1:4789/ui
              </code>
            </div>

            <div className="rw-squircle-card p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-semibold text-[#f1f3f5]">
                  {tf("Workspace API Keys ({count})", "Chiavi API Workspace ({count})", {
                    count: apiKeys.filter((k) => !k.revoked_at).length,
                  })}
                </span>
                {keysLoading && (
                  <span className="text-[11px] text-[#6c727f]">{t.common.loading}</span>
                )}
              </div>

              <form onSubmit={handleCreateApiKey} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder={tr(
                    "Integration name (e.g. Antigravity Agent)",
                    "Nome integrazione (es. Antigravity Agent)"
                  )}
                  className="flex-1 h-[32px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                />
                <button
                  type="submit"
                  disabled={creatingKey || !isLiveBackend}
                  className="h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {creatingKey ? tr("Generating...", "Generazione...") : tr("New key", "Nuova chiave")}
                  </span>
                </button>
              </form>

              {createdRawKey && (
                <div className="rw-squircle-tray p-3 border border-emerald-500/30 bg-emerald-500/[0.06] flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] text-emerald-300 font-medium">
                      {tr(
                        "Copy this key now (it will not be shown again)",
                        "Copia questa chiave adesso (non verrà mostrata di nuovo)"
                      )}
                    </span>
                    <code className="text-[12px] font-mono text-[#f1f3f5] truncate">
                      {createdRawKey}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText("rawKey", createdRawKey)}
                    className="h-[26px] px-2.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {tr("Copy token", "Copia token")}
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-1">
                {apiKeys.map((k) => (
                  <div
                    key={k.id}
                    className="px-3 py-2 rw-squircle-control bg-[#14151a] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <KeyRound className="w-3.5 h-3.5 text-[#6c727f] shrink-0" />
                      <div className="flex flex-col min-w-0">
                        <span
                          className={cn(
                            "text-[12.5px] font-medium truncate",
                            k.revoked_at ? "line-through text-[#6c727f]" : "text-[#f1f3f5]"
                          )}
                        >
                          {k.name}
                        </span>
                        <span className="text-[11px] font-mono text-[#6c727f]">
                          {k.key_prefix}...
                        </span>
                      </div>
                    </div>
                    {!k.revoked_at ? (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({ kind: "api_key", id: k.id, name: k.name })
                        }
                        className="text-[11.5px] text-[#9ea4b0] hover:text-rose-300 cursor-pointer"
                      >
                        {tr("Revoke", "Revoca")}
                      </button>
                    ) : (
                      <span className="text-[11px] font-mono text-[#6c727f]">
                        {tr("Revoked", "Revocata")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rw-squircle-card p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[13px] font-semibold text-[#f1f3f5]">
                  {tr("Chrono Agent Model & LLM Providers", "Modello Chrono Agent e Provider LLM")}
                </span>
                <CompactDropdown
                  options={modelOptions}
                  value={selectedModel}
                  onChange={(val) => setSelectedModel(val)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {llmProviderFields.map((field) => {
                  const shown = Boolean(showSecrets[field.key]);
                  return (
                    <label key={field.key} className="flex flex-col gap-1 text-[11.5px]">
                      <span className="text-[#9ea4b0]">{field.label}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type={field.isSecret && !shown ? "password" : "text"}
                          value={llmKeys[field.key] || ""}
                          onChange={(e) =>
                            setLlmKeys((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholder}
                          className="flex-1 h-[32px] px-2.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                        />
                        {field.isSecret && (
                          <button
                            type="button"
                            onClick={() =>
                              setShowSecrets((prev) => ({ ...prev, [field.key]: !prev[field.key] }))
                            }
                            aria-label={tf("Show {label}", "Mostra {label}", { label: field.label })}
                            className="w-8 h-[32px] rw-squircle-control bg-[#1c1e25] border border-[#262932] flex items-center justify-center text-[#9ea4b0] hover:text-white cursor-pointer"
                          >
                            {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    updatePreferences({
                      aiModel: selectedModel,
                      geminiApiKey: (llmKeys.gemini || "").trim(),
                      apiKeys: { ...(preferences.apiKeys || {}), ...llmKeys },
                    });
                    onNotify(
                      tr("Model and provider keys saved.", "Modello e chiavi provider salvate.")
                    );
                  }}
                  className="h-[30px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{tr("Save AI configuration", "Salva configurazione AI")}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: DATA & BACKUP */}
        {activeSection === "database" && (
          <div className="flex flex-col gap-5">
            {/* Connection & Mode */}
            <div className="rw-squircle-card p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1.5 w-2.5 h-2.5 rounded-full shrink-0",
                    !hasNetworkConnection()
                      ? "bg-amber-400"
                      : isOfflineModeActive()
                        ? "bg-[#9ea4b0]"
                        : "bg-emerald-400"
                  )}
                />
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[13.5px] font-semibold text-[#f1f3f5]">
                    {tr("Connection & Mode", "Connessione e Modalità")}
                  </span>
                  <span className="text-[12px] text-[#9ea4b0]">
                    {!hasNetworkConnection()
                      ? tr(
                          "Offline (No network - Local fallback)",
                          "Offline (Rete assente - Fallback Locale)"
                        )
                      : isOfflineModeActive()
                        ? isDesktopApp()
                          ? tr(
                              "Local Mode (Offline - SQLite)",
                              "Modalità Locale (Offline - SQLite)"
                            )
                          : tr("Local Mode (Offline)", "Modalità Locale (Offline)")
                        : tr("Cloud Connected (Supabase)", "Cloud Connesso (Supabase)")}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!isDesktopApp() && (
                  <Link
                    href="/setup"
                    className="min-h-10 md:min-h-[32px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[12px] text-[#f1f3f5] font-medium inline-flex items-center"
                  >
                    {tr("Web instance & R2 setup (/setup)", "Setup istanza & R2 (/setup)")}
                  </Link>
                )}

                {isDesktopApp() && onOpenDesktopWizard && (
                  <button
                    type="button"
                    onClick={onOpenDesktopWizard}
                    className="min-h-10 md:min-h-[32px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[12px] text-[#f1f3f5] font-medium cursor-pointer"
                  >
                    {tr("Configure database & storage", "Configura database e storage")}
                  </button>
                )}

                {isOfflineModeActive() ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onSwitchToCloudMode) {
                        onSwitchToCloudMode();
                      } else {
                        saveCloudConfig({ mode: "cloud", offlineMode: false });
                        onNotify(tr("Cloud Mode activated.", "Modalità Cloud attivata."));
                      }
                    }}
                    className="min-h-10 md:min-h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
                  >
                    {tr("Switch to Cloud Mode", "Passa a Modalità Cloud")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (onSwitchToLocalMode) {
                        onSwitchToLocalMode();
                      } else {
                        saveCloudConfig({ mode: "local", offlineMode: true });
                        onNotify(
                          tr("Local Mode (Offline) active.", "Modalità Locale (Offline) attiva.")
                        );
                      }
                    }}
                    className="min-h-10 md:min-h-[32px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[12px] text-[#f1f3f5] font-medium cursor-pointer"
                  >
                    {tr("Switch to Local Mode (Offline)", "Passa a Modalità Locale (Offline)")}
                  </button>
                )}
              </div>
            </div>

            <div className="rw-squircle-card p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <HardDrive className="w-5 h-5 text-[#9ea4b0] shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-semibold text-[#f1f3f5]">
                    {tr("PostgreSQL & Sync Status", "Stato PostgreSQL e Sincronizzazione")}
                  </span>
                  <span className="text-[12px] text-[#9ea4b0] font-mono">
                    {tr("Status", "Stato")}: {translateTerm(supabaseStatus)}
                    {latencyMs !== null ? ` (${latencyMs} ms)` : ""}
                    {isDesktopApp() ? " (Desktop)" : " (Web)"}
                  </span>
                  {dbError && <span className="text-[11.5px] text-amber-300 mt-1">{dbError}</span>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={syncingDb || !isLiveBackend || isOfflineModeActive()}
                  onClick={async () => {
                    setSyncingDb(true);
                    try {
                      await pullFromSupabase();
                      await probeDatabase();
                      onNotify(
                        tr("Data updated from Supabase.", "Dati aggiornati da Supabase.")
                      );
                    } finally {
                      setSyncingDb(false);
                    }
                  }}
                  className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#323642] hover:bg-[#242730] disabled:opacity-45 text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tr("Pull from Cloud", "Pull da Cloud")}</span>
                </button>

                <button
                  type="button"
                  disabled={syncingDb || !isLiveBackend || isOfflineModeActive()}
                  onClick={async () => {
                    setSyncingDb(true);
                    try {
                      await pushToSupabase();
                      onNotify(
                        tr("Local state pushed to Supabase.", "Stato locale inviato su Supabase.")
                      );
                    } finally {
                      setSyncingDb(false);
                    }
                  }}
                  className="min-h-10 md:min-h-[30px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{tr("Push to Cloud", "Push su Cloud")}</span>
                </button>
              </div>
            </div>

            {isDesktopApp() && (
              <DesktopSettingsSection
                onNotify={onNotify}
                onOpenInstanceWizard={onOpenDesktopWizard}
              />
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rw-squircle-tray p-4 flex flex-col gap-3">
                <div className="text-[12.5px] font-semibold text-[#f1f3f5]">
                  {tr("Export", "Esportazione")}
                </div>
                <p className="text-[12px] text-[#9ea4b0]">
                  {tf(
                    "Download a complete JSON archive or a Markdown bundle of projects ({projects}) and issues ({issues}).",
                    "Scarica un archivio JSON completo oppure un bundle Markdown di progetti ({projects}) e issue ({issues}).",
                    { projects: projects.length, issues: issues.length }
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleExportJsonArchive}
                    className="h-[30px] px-3 rw-squircle-control bg-[#242730] hover:bg-[#2d313d] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{tr("Export .chrono.json", "Esporta .chrono.json")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="h-[30px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{tr("Export Markdown", "Esporta Markdown")}</span>
                  </button>
                </div>
              </div>

              <div className="rw-squircle-tray p-4 flex flex-col gap-3">
                <div className="text-[12.5px] font-semibold text-[#f1f3f5]">
                  {tr("Import archive", "Importa archivio")}
                </div>
                <input
                  ref={archiveInputRef}
                  type="file"
                  accept=".json,.chrono.json"
                  onChange={handleSelectArchiveFile}
                  className="hidden"
                />
                {!importPreview ? (
                  <button
                    type="button"
                    onClick={() => archiveInputRef.current?.click()}
                    className="h-[34px] px-3 rw-squircle-control border border-dashed border-[#323642] hover:border-[#4b5163] text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{tr("Select .chrono.json file", "Seleziona file .chrono.json")}</span>
                  </button>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <div className="text-[12px] text-[#d4d8e0]">
                      {tf(
                        "Preview: {projects} projects, {issues} issues, {habits} habits",
                        "Anteprima: {projects} progetti, {issues} issue, {habits} habit",
                        {
                          projects: importPreview.counts.projects,
                          issues: importPreview.counts.issues,
                          habits: importPreview.counts.habits,
                        }
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CompactDropdown
                        options={importModeOptions}
                        value={importMode}
                        onChange={(val) => setImportMode(val as ArchiveImportMode)}
                      />
                      <button
                        type="button"
                        disabled={importBusy}
                        onClick={handleConfirmImport}
                        className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
                      >
                        {importBusy ? tr("Importing...", "Importazione...") : t.common.confirm}
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportPreview(null)}
                        className="text-[11.5px] text-[#9ea4b0] hover:text-white cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </TabPanelTransition>
      </div>

      <ConfirmDestructiveDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === "workspace"
            ? tr("Delete this workspace?", "Eliminare questo workspace?")
            : confirmAction?.kind === "smtp"
              ? tr("Remove custom SMTP server?", "Rimuovere il server SMTP personalizzato?")
              : confirmAction?.kind === "invite"
                ? tr("Revoke workspace invitation?", "Revocare l'invito al workspace?")
                : tr("Revoke workspace API key?", "Revocare questa chiave API?")
        }
        itemName={
          confirmAction?.kind === "workspace"
            ? confirmAction.name
            : confirmAction?.kind === "invite"
              ? confirmAction.email
              : confirmAction?.kind === "api_key"
                ? confirmAction.name
                : smtpHost || undefined
        }
        description={
          confirmAction?.kind === "workspace"
            ? tr(
                "All workspace projects, issues, and local settings will be deleted. This action cannot be undone.",
                "Tutti i progetti, le issue e le impostazioni del workspace verranno eliminati. L'operazione non può essere annullata."
              )
            : confirmAction?.kind === "smtp"
              ? tr(
                  "Encrypted SMTP credentials will be deleted and workspace emails will fall back to default settings.",
                  "Le credenziali SMTP cifrate verranno rimosse e il workspace tornerà alle impostazioni predefinite."
                )
              : confirmAction?.kind === "invite"
                ? tr(
                    "The pending invite link will stop working immediately.",
                    "Il link di invito in sospeso smetterà immediatamente di funzionare."
                  )
                : tr(
                    "Any agent, script, or connector using this API key will immediately lose access.",
                    "Qualsiasi agente, script o connettore che usa questa chiave API perderà subito l'accesso."
                  )
        }
        confirmLabel={
          confirmAction?.kind === "workspace"
            ? tr("Delete workspace", "Elimina workspace")
            : confirmAction?.kind === "smtp"
              ? tr("Remove SMTP", "Rimuovi SMTP")
              : tr("Revoke", "Revoca")
        }
        busy={confirmActionBusy}
        onCancel={() => {
          if (!confirmActionBusy) setConfirmAction(null);
        }}
        onConfirm={async () => {
          if (!confirmAction || confirmActionBusy) return;
          setConfirmActionBusy(true);
          try {
            if (confirmAction.kind === "workspace") {
              deleteWorkspace(confirmAction.workspaceId);
            } else if (confirmAction.kind === "smtp") {
              await handleDeleteWorkspaceSmtp();
            } else if (confirmAction.kind === "invite") {
              await handleRevokeInvite(confirmAction.id);
            } else if (confirmAction.kind === "api_key") {
              await handleRevokeKey(confirmAction.id);
            }
            setConfirmAction(null);
          } finally {
            setConfirmActionBusy(false);
          }
        }}
      />
    </div>
  );
};
