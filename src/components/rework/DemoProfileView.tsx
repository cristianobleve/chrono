"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  Clock,
  Copy,
  Edit3,
  FolderKanban,
  Github,
  Globe,
  Link2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Twitter,
  UserX,
  Users,
  X,
} from "lucide-react";
import {
  ProjectCoverPicker,
  type SupabaseCoverAsset,
} from "@/components/projects/ProjectCoverPicker";
import { apiFetch, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import { uploadMediaFile } from "@/lib/storage";
import type {
  AccountRole,
  ProjectStatus,
  TimelineEvent,
  UserAvailabilityStatus,
} from "@/types";
import type { DemoIssue, DemoProject, DemoUser } from "./demoData";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import {
  CompactDropdown,
  CompletionRing,
  ConfirmDestructiveDialog,
  IssueStatusGlyph,
  PlaneSectionHeadingTabs,
  type PlaneTabItem,
  PriorityGlyph,
  RwNativeDialog,
  RwUserAvatar,
  TabPanelTransition,
  UserPresenceDot,
  useReworkMeta,
} from "./SaaSPrimitives";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

type ProfileTabId = "tasks" | "projects" | "activity" | "admin";

interface ProfileActivityItem {
  id: string;
  action: string;
  entityTitle: string;
  description: string;
  timestamp: string;
}

interface RemoteProfilePayload {
  found: boolean;
  isSelf: boolean;
  sharesWorkspace: boolean;
  viewerRole: AccountRole;
  viewerIsAdmin: boolean;
  canViewFull: boolean;
  canEdit: boolean;
  accessLevel: "admin" | "self" | "basic";
  account: {
    id: string;
    identifier?: string | null;
    internalId?: string | null;
    name: string;
    username: string;
    email?: string | null;
    avatarUrl?: string | null;
    coverUrl?: string | null;
    coverGradient?: string | null;
    role: AccountRole;
    department?: string | null;
    title?: string | null;
    bio?: string | null;
    location?: string | null;
    timezone?: string | null;
    phone?: string | null;
    github?: string | null;
    twitter?: string | null;
    website?: string | null;
    availabilityStatus?: UserAvailabilityStatus | null;
    statusText?: string | null;
    lastSeenAt?: string | null;
    createdAt?: string | null;
  };
  sharedProjects?: Array<{
    id: string;
    identifier?: string;
    slug?: string;
    name: string;
    status: string;
  }>;
  recentActivities?: Array<{
    id: string;
    action: string;
    entityTitle: string;
    description?: string;
    timestamp: string;
  }>;
}

export interface DemoProfileViewProps {
  targetHandle?: string | null;
  users: DemoUser[];
  activeOperator: DemoUser;
  viewerRoleInWorkspace: AccountRole;
  workspaceName: string;
  workspaceId?: string;
  isLiveBackend: boolean;
  projects: DemoProject[];
  issues: DemoIssue[];
  supabaseMedia?: SupabaseCoverAsset[];
  timelineEvents?: TimelineEvent[];
  onOpenProject: (projectId: string) => void;
  onOpenIssue: (issueId: string) => void;
  onOpenNewIssue: () => void;
  onNavigateProfile: (handle: string) => void;
  onBackToProjects: () => void;
  onSaveProfile: (
    accountId: string,
    patch: Partial<DemoUser>
  ) => Promise<boolean> | boolean;
  onRemoveMember?: (accountId: string) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

function getInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const DemoProfileView: React.FC<DemoProfileViewProps> = ({
  targetHandle,
  users,
  activeOperator,
  viewerRoleInWorkspace,
  workspaceName,
  workspaceId,
  isLiveBackend,
  projects,
  issues,
  supabaseMedia = [],
  timelineEvents = [],
  onOpenProject,
  onOpenIssue,
  onOpenNewIssue,
  onNavigateProfile,
  onBackToProjects,
  onSaveProfile,
  onRemoveMember,
  onNotify,
}) => {
  const { t, tr, tf, translateTerm, formatDate } = useTranslation();
  const { issueStatusMeta, projectStatusMeta, availabilityMeta } = useReworkMeta();
  const formId = useId();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const departmentOptions = useMemo(
    () => [
      { value: "Engineering", label: "Engineering" },
      { value: "Product", label: "Product" },
      { value: "Design", label: "Design" },
      { value: "Operations", label: "Operations" },
      { value: "Marketing", label: "Marketing" },
      { value: "Security", label: tr("Security & Compliance", "Security e Compliance") },
      { value: "Research", label: tr("Research & AI", "Research e AI") },
      { value: "Customer Support", label: tr("Customer Support", "Supporto Clienti") },
      { value: "Executive", label: tr("Executive", "Direzione") },
    ],
    [tr]
  );

  const roleLabels = useMemo<Record<AccountRole, string>>(
    () => ({
      owner: t.membersSettings.roleOwner,
      admin: t.membersSettings.roleAdmin,
      member: t.membersSettings.roleMember,
      guest: t.membersSettings.roleGuest,
    }),
    [t]
  );

  const formatLastSeen = useCallback(
    (iso?: string | null): string => {
      if (!iso) return "";
      const ms = Date.now() - new Date(iso).getTime();
      if (!Number.isFinite(ms) || ms < 60_000) return tr("active now", "attivo ora");
      const mins = Math.floor(ms / 60_000);
      if (mins < 60) return tf("{mins} min ago", "{mins} min fa", { mins });
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return tf("{hrs}h ago", "{hrs}h fa", { hrs });
      return formatDate(iso, { day: "2-digit", month: "short" });
    },
    [tr, tf, formatDate]
  );

  const rawDecoded = useMemo(
    () => (targetHandle ? decodeURIComponent(targetHandle).trim() : ""),
    [targetHandle]
  );
  const cleanHandle = rawDecoded.startsWith("@")
    ? rawDecoded.slice(1).trim().toLowerCase()
    : rawDecoded.toLowerCase();

  const isAliasForSelf =
    !cleanHandle ||
    cleanHandle === "me" ||
    cleanHandle === "user" ||
    cleanHandle === activeOperator.id.toLowerCase() ||
    (activeOperator.handle && cleanHandle === activeOperator.handle.toLowerCase()) ||
    (activeOperator.email && cleanHandle === activeOperator.email.toLowerCase());

  const localResolvedUser = useMemo<DemoUser | null>(() => {
    if (isAliasForSelf) {
      return (
        users.find((u) => u.id === activeOperator.id) || activeOperator
      );
    }
    return (
      users.find(
        (u) =>
          u.id.toLowerCase() === cleanHandle ||
          u.handle.toLowerCase() === cleanHandle ||
          (u.email && u.email.toLowerCase() === cleanHandle) ||
          u.name.toLowerCase() === cleanHandle
      ) || null
    );
  }, [isAliasForSelf, users, activeOperator, cleanHandle]);

  const [remoteProfile, setRemoteProfile] = useState<RemoteProfilePayload | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const loadRemoteProfile = useCallback(async () => {
    if (!isLiveBackend || !hasRemoteApiBackend()) {
      setRemoteProfile(null);
      setRemoteError(null);
      return;
    }

    const queryHandle = cleanHandle || activeOperator.handle || "me";
    setRemoteLoading(true);
    setRemoteError(null);
    try {
      const headers = await buildClientAuthHeaders();
      const wsParam = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : "";
      const res = await apiFetch(
        `/api/profiles/${encodeURIComponent(queryHandle)}${wsParam}`,
        { headers }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.found) {
        setRemoteProfile(null);
        setRemoteError(data?.error || null);
        return;
      }
      setRemoteProfile(data as RemoteProfilePayload);
    } catch {
      setRemoteError(null);
    } finally {
      setRemoteLoading(false);
    }
  }, [isLiveBackend, cleanHandle, activeOperator.handle, workspaceId]);

  useEffect(() => {
    void loadRemoteProfile();
  }, [loadRemoteProfile]);

  const resolvedProfile = useMemo(() => {
    if (remoteProfile?.found && remoteProfile.account) {
      const acc = remoteProfile.account;
      const localMatch = users.find((u) => u.id === acc.id) || localResolvedUser;
      return {
        id: acc.id,
        identifier: acc.identifier || null,
        internalId: acc.internalId || null,
        name: acc.name || localMatch?.name || tr("User", "Utente"),
        handle: acc.username || localMatch?.handle || tr("user", "utente"),
        initials: getInitials(acc.name || localMatch?.name),
        email: remoteProfile.canViewFull ? acc.email || localMatch?.email || "" : "",
        phone: remoteProfile.canViewFull ? acc.phone || localMatch?.phone || null : null,
        avatarUrl: acc.avatarUrl ?? localMatch?.avatarUrl ?? null,
        coverUrl: acc.coverUrl ?? localMatch?.coverUrl ?? null,
        coverGradient: acc.coverGradient ?? localMatch?.coverGradient ?? null,
        roleLevel: (acc.role || "member") as AccountRole,
        department: acc.department ?? localMatch?.department ?? null,
        title: acc.title ?? localMatch?.title ?? null,
        bio: acc.bio ?? localMatch?.bio ?? null,
        location: acc.location ?? localMatch?.location ?? null,
        timezone: acc.timezone ?? localMatch?.timezone ?? "Europe/Rome (UTC+1)",
        github: acc.github ?? localMatch?.github ?? null,
        twitter: acc.twitter ?? localMatch?.twitter ?? null,
        website: acc.website ?? localMatch?.website ?? null,
        availabilityStatus: (acc.availabilityStatus || "online") as UserAvailabilityStatus,
        statusText: acc.statusText ?? null,
        lastSeenAt: acc.lastSeenAt ?? null,
        createdAt: acc.createdAt ?? null,
        isSelf: remoteProfile.isSelf,
        viewerIsAdmin: remoteProfile.viewerIsAdmin,
        viewerRole: remoteProfile.viewerRole,
        canViewFull: remoteProfile.canViewFull,
        canEdit: remoteProfile.canEdit,
        sharedProjects: remoteProfile.sharedProjects || [],
        remoteActivities: remoteProfile.recentActivities || [],
      };
    }

    if (!localResolvedUser) return null;

    const isSelf =
      localResolvedUser.id === activeOperator.id ||
      (localResolvedUser.email &&
        activeOperator.email &&
        localResolvedUser.email.toLowerCase() === activeOperator.email.toLowerCase()) ||
      false;
    const viewerIsAdmin =
      viewerRoleInWorkspace === "owner" || viewerRoleInWorkspace === "admin";
    const canViewFull = isSelf || viewerIsAdmin;

    return {
      id: localResolvedUser.id,
      identifier: null,
      internalId: canViewFull ? `usr_${localResolvedUser.id}` : null,
      name: localResolvedUser.name,
      handle: localResolvedUser.handle,
      initials: localResolvedUser.initials || getInitials(localResolvedUser.name),
      email: canViewFull ? localResolvedUser.email || "" : "",
      phone: canViewFull ? localResolvedUser.phone || null : null,
      avatarUrl: localResolvedUser.avatarUrl || null,
      coverUrl: localResolvedUser.coverUrl || null,
      coverGradient: localResolvedUser.coverGradient || null,
      roleLevel: (localResolvedUser.roleLevel || "member") as AccountRole,
      department: localResolvedUser.department || "Engineering",
      title: localResolvedUser.title || localResolvedUser.role || tr("Member", "Collaboratore"),
      bio: localResolvedUser.bio || null,
      location: localResolvedUser.location || null,
      timezone: localResolvedUser.timezone || "Europe/Rome (UTC+1)",
      github: localResolvedUser.github || null,
      twitter: localResolvedUser.twitter || null,
      website: localResolvedUser.website || null,
      availabilityStatus: (localResolvedUser.availabilityStatus || "online") as UserAvailabilityStatus,
      statusText: localResolvedUser.statusText || null,
      lastSeenAt: localResolvedUser.lastSeenAt || null,
      createdAt: null,
      isSelf,
      viewerIsAdmin,
      viewerRole: viewerRoleInWorkspace,
      canViewFull,
      canEdit: canViewFull,
      sharedProjects: [],
      remoteActivities: [],
    };
  }, [remoteProfile, localResolvedUser, users, activeOperator, viewerRoleInWorkspace, tr]);

  const [activeTab, setActiveTab] = useState<ProfileTabId>("tasks");
  const [taskFilter, setTaskFilter] = useState<"all" | "in_progress" | "todo" | "done">("all");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [editingStatusNote, setEditingStatusNote] = useState(false);
  const [statusNoteDraft, setStatusNoteDraft] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [pendingMediaRemove, setPendingMediaRemove] = useState<"cover" | "avatar" | null>(null);
  const [removingMedia, setRemovingMedia] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Edit modal fields
  const [formName, setFormName] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDepartment, setFormDepartment] = useState("Engineering");
  const [formBio, setFormBio] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formTimezone, setFormTimezone] = useState("Europe/Rome (UTC+1)");
  const [formPhone, setFormPhone] = useState("");
  const [formGithub, setFormGithub] = useState("");
  const [formTwitter, setFormTwitter] = useState("");
  const [formWebsite, setFormWebsite] = useState("");
  const [formAvailability, setFormAvailability] = useState<UserAvailabilityStatus>("online");
  const [formStatusText, setFormStatusText] = useState("");

  useEffect(() => {
    if (!resolvedProfile) return;
    if (!resolvedProfile.canViewFull) {
      setActiveTab("projects");
    } else if (activeTab === "admin" && !resolvedProfile.viewerIsAdmin) {
      setActiveTab("tasks");
    }
  }, [resolvedProfile, activeTab]);

  // Assigned issues (available only when canViewFull)
  const assignedIssues = useMemo(() => {
    if (!resolvedProfile || !resolvedProfile.canViewFull) return [];
    return issues.filter((iss) => iss.assigneeId === resolvedProfile.id);
  }, [issues, resolvedProfile]);

  const filteredIssues = useMemo(() => {
    if (taskFilter === "all") return assignedIssues;
    if (taskFilter === "in_progress") {
      return assignedIssues.filter((i) => i.status === "in_progress");
    }
    if (taskFilter === "todo") {
      return assignedIssues.filter((i) => i.status === "todo" || i.status === "backlog");
    }
    return assignedIssues.filter((i) => i.status === "done");
  }, [assignedIssues, taskFilter]);

  // Associated projects (fixed: checks leadId, memberIds, and server sharedProjects)
  const associatedProjects = useMemo(() => {
    if (!resolvedProfile) return [];
    const targetId = resolvedProfile.id;
    const matched = projects.filter(
      (p) =>
        p.leadId === targetId ||
        (Array.isArray(p.memberIds) && p.memberIds.includes(targetId))
    );
    const seen = new Set(matched.map((p) => p.id));
    const extras: Array<{
      id: string;
      identifier: string;
      name: string;
      summary: string;
      status: string;
      roleLabel: string;
      progress: number;
      projectRef: DemoProject | null;
    }> = matched.map((p) => {
      const doneMs = p.milestones.filter((m) => m.completed).length;
      const totalMs = p.milestones.length;
      const pIssues = issues.filter((i) => i.projectId === p.id);
      const doneIss = pIssues.filter((i) => i.status === "done").length;
      const pct =
        totalMs > 0
          ? Math.round((doneMs / totalMs) * 100)
          : pIssues.length > 0
            ? Math.round((doneIss / pIssues.length) * 100)
            : p.status === "Completed"
              ? 100
              : 0;
      return {
        id: p.id,
        identifier: p.identifier,
        name: p.name,
        summary: p.summary,
        status: p.status,
        roleLabel: p.leadId === targetId ? tr("Lead", "Lead") : tr("Collaborator", "Collaboratore"),
        progress: pct,
        projectRef: p,
      };
    });

    for (const sp of resolvedProfile.sharedProjects || []) {
      if (seen.has(sp.id)) continue;
      extras.push({
        id: sp.id,
        identifier: sp.identifier || "PRJ",
        name: sp.name,
        summary: "",
        status: sp.status || "In Progress",
        roleLabel: tr("Lead", "Lead"),
        progress: sp.status === "Completed" ? 100 : 25,
        projectRef: null,
      });
    }
    return extras;
  }, [resolvedProfile, projects, issues, tr]);

  // Recent activities (canViewFull only)
  const recentActivities = useMemo(() => {
    if (!resolvedProfile || !resolvedProfile.canViewFull) return [];
    const localEvs: ProfileActivityItem[] = timelineEvents
      .filter(
        (ev) =>
          ev.authorId === resolvedProfile.id ||
          (ev.authorName &&
            ev.authorName.toLowerCase() === resolvedProfile.name.toLowerCase())
      )
      .map(
        (ev): ProfileActivityItem => ({
          id: ev.id,
          action: String(ev.action),
          entityTitle: ev.entityTitle,
          description: ev.description,
          timestamp: ev.timestamp,
        })
      );
    const seen = new Set(localEvs.map((e) => e.id));
    const merged: ProfileActivityItem[] = [...localEvs];
    for (const rev of resolvedProfile.remoteActivities || []) {
      if (!seen.has(rev.id)) {
        seen.add(rev.id);
        merged.push({
          id: rev.id,
          action: rev.action,
          entityTitle: rev.entityTitle,
          description: rev.description || "",
          timestamp: rev.timestamp,
        });
      }
    }
    return merged.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [resolvedProfile, timelineEvents]);

  const persistProfilePatch = async (patch: Partial<DemoUser> & { roleLevel?: AccountRole }) => {
    if (!resolvedProfile || !resolvedProfile.canEdit) return false;
    setSavingProfile(true);
    try {
      if (isLiveBackend && hasRemoteApiBackend()) {
        const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
        const handleKey = resolvedProfile.handle || resolvedProfile.id;
        const res = await apiFetch(`/api/profiles/${encodeURIComponent(handleKey)}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            workspaceId,
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            ...(patch.department !== undefined ? { department: patch.department } : {}),
            ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
            ...(patch.location !== undefined ? { location: patch.location } : {}),
            ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
            ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
            ...(patch.github !== undefined ? { github: patch.github } : {}),
            ...(patch.twitter !== undefined ? { twitter: patch.twitter } : {}),
            ...(patch.website !== undefined ? { website: patch.website } : {}),
            ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
            ...(patch.coverUrl !== undefined ? { coverUrl: patch.coverUrl } : {}),
            ...(patch.coverGradient !== undefined ? { coverGradient: patch.coverGradient } : {}),
            ...(patch.availabilityStatus !== undefined
              ? { availabilityStatus: patch.availabilityStatus }
              : {}),
            ...(patch.statusText !== undefined ? { statusText: patch.statusText } : {}),
            ...(patch.roleLevel !== undefined ? { role: patch.roleLevel } : {}),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          onNotify(data.error || tr("Failed to save profile.", "Salvataggio profilo non riuscito."));
          return false;
        }
        setRemoteProfile((prev) =>
          prev
            ? {
                ...prev,
                account: {
                  ...prev.account,
                  ...(patch.name !== undefined ? { name: patch.name } : {}),
                  ...(patch.title !== undefined ? { title: patch.title } : {}),
                  ...(patch.department !== undefined ? { department: patch.department } : {}),
                  ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
                  ...(patch.location !== undefined ? { location: patch.location } : {}),
                  ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
                  ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
                  ...(patch.github !== undefined ? { github: patch.github } : {}),
                  ...(patch.twitter !== undefined ? { twitter: patch.twitter } : {}),
                  ...(patch.website !== undefined ? { website: patch.website } : {}),
                  ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
                  ...(patch.coverUrl !== undefined ? { coverUrl: patch.coverUrl } : {}),
                  ...(patch.coverGradient !== undefined
                    ? { coverGradient: patch.coverGradient }
                    : {}),
                  ...(patch.availabilityStatus !== undefined
                    ? { availabilityStatus: patch.availabilityStatus }
                    : {}),
                  ...(patch.statusText !== undefined ? { statusText: patch.statusText } : {}),
                  ...(patch.roleLevel !== undefined ? { role: patch.roleLevel } : {}),
                },
              }
            : prev
        );
      }

      await onSaveProfile(resolvedProfile.id, patch);
      return true;
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !resolvedProfile) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify(tr("Image exceeds 3 MB.", "Immagine oltre 3 MB."));
      return;
    }
    try {
      if (isLiveBackend && hasRemoteApiBackend()) {
        const res = await uploadMediaFile(file, { kind: "avatar" });
        const ok = await persistProfilePatch({ avatarUrl: res.url });
        if (ok) onNotify(tr("Profile photo updated.", "Foto profilo aggiornata."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          void persistProfilePatch({ avatarUrl: reader.result }).then((ok) => {
            if (ok) onNotify(tr("Profile photo updated.", "Foto profilo aggiornata."));
          });
        }
      };
      reader.readAsDataURL(file);
    } catch {
      onNotify(tr("Photo upload failed.", "Caricamento foto non riuscito."));
    }
  };

  const openEditModal = () => {
    if (!resolvedProfile) return;
    setFormName(resolvedProfile.name);
    setFormTitle(resolvedProfile.title || "");
    setFormDepartment(resolvedProfile.department || "Engineering");
    setFormBio(resolvedProfile.bio || "");
    setFormLocation(resolvedProfile.location || "");
    setFormTimezone(resolvedProfile.timezone || "Europe/Rome (UTC+1)");
    setFormPhone(resolvedProfile.phone || "");
    setFormGithub(resolvedProfile.github || "");
    setFormTwitter(resolvedProfile.twitter || "");
    setFormWebsite(resolvedProfile.website || "");
    setFormAvailability(resolvedProfile.availabilityStatus || "online");
    setFormStatusText(resolvedProfile.statusText || "");
    setEditOpen(true);
  };

  const submitEditProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedProfile || !formName.trim()) return;
    const ok = await persistProfilePatch({
      name: formName.trim(),
      title: formTitle.trim() || null,
      department: formDepartment,
      bio: formBio.trim() || null,
      location: formLocation.trim() || null,
      timezone: formTimezone.trim() || "Europe/Rome (UTC+1)",
      phone: formPhone.trim() || null,
      github: formGithub.trim() || null,
      twitter: formTwitter.trim() || null,
      website: formWebsite.trim() || null,
      availabilityStatus: formAvailability,
      statusText: formStatusText.trim() || null,
    });
    if (ok) {
      setEditOpen(false);
      onNotify(tr("Profile updated.", "Profilo aggiornato."));
    }
  };

  if (remoteLoading && !resolvedProfile) {
    return (
      <div className="flex-1 h-full overflow-y-auto chrono-rework-scroll px-5 md:px-8 py-10">
        <div className="max-w-5xl mx-auto rw-squircle-card bg-[#14151a] p-6 text-[13px] text-[#9ea4b0]">
          {tf("Loading profile @{handle}...", "Caricamento profilo @{handle}...", {
            handle: cleanHandle || activeOperator.handle,
          })}
        </div>
      </div>
    );
  }

  if (!resolvedProfile) {
    return (
      <div className="flex-1 h-full overflow-y-auto chrono-rework-scroll px-5 md:px-8 py-10">
        <div className="max-w-2xl mx-auto rw-squircle-card bg-[#14151a] p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rw-squircle-badge-md bg-[#1a1c23] border border-[#2a2d38] flex items-center justify-center text-[#9ea4b0] shrink-0">
              <UserX className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="font-mono text-[11px] text-[#7c8290]">404</span>
              <h1 className="rw-font-display text-[20px] font-semibold text-[#f1f3f5]">
                {tr("Profile not found", "Profilo non trovato")}
              </h1>
              <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
                {remoteError ||
                  tf(
                    "No user associated with @{handle} in accessible workspaces.",
                    "Nessun utente associato a @{handle} nei workspace accessibili.",
                    { handle: cleanHandle || "user" }
                  )}
              </p>
            </div>
          </div>

          {users.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-[11.5px] text-[#8a909e] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>
                  {tf("Members in {workspace}", "Membri in {workspace}", {
                    workspace: workspaceName,
                  })}
                </span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {users.slice(0, 6).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onNavigateProfile(u.handle || u.id)}
                    className="p-2.5 rw-squircle-control bg-[#17191f] hover:bg-[#1e212a] border border-[#242731] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <RwUserAvatar
                        name={u.name}
                        avatarUrl={u.avatarUrl}
                        initials={u.initials}
                        size="sm"
                      />
                      <span className="flex flex-col min-w-0">
                        <span className="text-[12.5px] font-medium text-[#f1f3f5] truncate">
                          {u.name}
                        </span>
                        <span className="text-[11px] font-mono text-[#7c8290] truncate">
                          @{u.handle}
                        </span>
                      </span>
                    </span>
                    <UserPresenceDot status={u.availabilityStatus || "online"} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigateProfile(activeOperator.handle || "me")}
              className="h-[32px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
            >
              {tr("Open your profile", "Apri il tuo profilo")}
            </button>
            <button
              type="button"
              onClick={onBackToProjects}
              className="h-[32px] px-3.5 rw-squircle-control border border-[#2e323d] bg-[#17191f] hover:bg-[#1f222b] text-[12px] text-[#d4d8e0] cursor-pointer"
            >
              {tr("Back to projects", "Torna ai progetti")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const coverSrc = resolvedProfile.coverUrl
    ? resolveClientMediaUrl(resolvedProfile.coverUrl) || resolvedProfile.coverUrl
    : null;
  const hasCover = Boolean(coverSrc || resolvedProfile.coverGradient);
  const availMeta =
    availabilityMeta[resolvedProfile.availabilityStatus || "online"] ||
    availabilityMeta.online;

  const availableTabs: PlaneTabItem[] = resolvedProfile.canViewFull
    ? [
        { id: "tasks", label: t.profilePage.assignedTasks, count: assignedIssues.length },
        { id: "projects", label: t.profilePage.associatedProjects, count: associatedProjects.length },
        { id: "activity", label: t.profilePage.recentActivity, count: recentActivities.length },
        ...(resolvedProfile.viewerIsAdmin
          ? [{ id: "admin", label: tr("Admin details", "Dati amministrativi") }]
          : []),
      ]
    : [{ id: "projects", label: tr("Workspace projects", "Progetti nel workspace"), count: associatedProjects.length }];

  const effectiveActiveTab: ProfileTabId = !resolvedProfile.canViewFull
    ? "projects"
    : activeTab === "admin" && !resolvedProfile.viewerIsAdmin
      ? "tasks"
      : activeTab;

  const availabilityOptions = (Object.keys(availabilityMeta) as UserAvailabilityStatus[]).map(
    (st) => ({
      value: st,
      label: availabilityMeta[st].label,
      icon: <UserPresenceDot status={st} />,
    })
  );

  const memberSwitchOptions = users.map((u) => ({
    value: u.handle || u.id,
    label: u.name,
    hint: `@${u.handle}`,
    icon: <UserPresenceDot status={u.availabilityStatus || "online"} />,
  }));

  return (
    <div className="flex-1 h-full overflow-y-auto chrono-rework-scroll">
      {/* Optional Top Cover Banner */}
      {hasCover && (
        <div className="w-full h-36 sm:h-48 md:h-56 relative overflow-hidden group bg-[#0e1014]">
          {coverSrc ? (
            <img src={coverSrc} alt="" className="w-full h-full object-cover object-center" />
          ) : (
            <div
              className="w-full h-full"
              style={{ background: resolvedProfile.coverGradient || "#14161d" }}
            />
          )}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--rw-bg-canvas)] to-transparent pointer-events-none" />
          {resolvedProfile.canEdit && (
            <div className="absolute bottom-3 right-5 flex items-center gap-2 z-10 opacity-95 sm:opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => setCoverPickerOpen(true)}
                className="h-[28px] px-2.5 rw-squircle-control bg-black/75 hover:bg-black text-[11.5px] text-[#f1f3f5] border border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{t.profilePage.changeCover}</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingMediaRemove("cover")}
                aria-label={t.profilePage.removeCover}
                className="w-7 h-7 rw-squircle-control bg-black/75 hover:bg-black text-[#9ea4b0] hover:text-rose-300 border border-white/15 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className={cn(
          "max-w-5xl mx-auto px-5 md:px-8 pb-16 flex flex-col gap-6",
          hasCover ? "-mt-10 relative z-10" : "pt-5"
        )}
      >
        {/* Top Row: Member Switcher + Role Access Level Info */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {memberSwitchOptions.length > 1 ? (
            <div className="w-64">
              <CompactDropdown
                fullWidth
                options={memberSwitchOptions}
                value={resolvedProfile.handle}
                onChange={(val) => onNavigateProfile(val)}
              />
            </div>
          ) : (
            <span className="text-[12px] text-[#8a909e] font-mono">
              @{resolvedProfile.handle}
            </span>
          )}

          {!resolvedProfile.canViewFull && (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#8a909e]">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {tr(
                  "Basic member view (full details visible to Admins only)",
                  "Vista base membro (dettagli completi solo per Admin)"
                )}
              </span>
            </span>
          )}
        </div>

        {/* Identity Hero Deck (Asymmetric left-aligned, flowless) */}
        <div className="rw-squircle-card bg-[#14151a] p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="flex items-start gap-4 sm:gap-5 min-w-0">
              {/* Avatar with Static Live Presence Dot */}
              <div className="relative group shrink-0">
                <RwUserAvatar
                  name={resolvedProfile.name}
                  avatarUrl={resolvedProfile.avatarUrl}
                  initials={resolvedProfile.initials}
                  size="lg"
                  className="w-16 h-16 sm:w-20 sm:h-20 text-[18px] rw-squircle-card border border-[#2c303c] bg-[#1a1c23]"
                />
                <span
                  title={availMeta.label}
                  className={cn(
                    "absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#14151a]",
                    availMeta.dotClass
                  )}
                />
                {resolvedProfile.canEdit && (
                  <button
                    type="button"
                    aria-label={tr("Change profile photo", "Cambia foto profilo")}
                    onClick={() => avatarInputRef.current?.click()}
                    className="absolute inset-0 rw-squircle-card bg-black/70 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                )}
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>

              {/* Name, Username, Availability Status & Role */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="rw-font-display text-[24px] sm:text-[28px] font-semibold tracking-tight text-[#f1f3f5] leading-tight">
                    {resolvedProfile.name}
                  </h1>
                  <span className="px-2 py-0.5 rw-squircle-badge-sm bg-[#22252f] text-[11px] font-mono text-[#d4d8e0]">
                    {roleLabels[resolvedProfile.roleLevel] || resolvedProfile.roleLevel}
                  </span>
                  {resolvedProfile.isSelf && (
                    <span className="px-2 py-0.5 rw-squircle-badge-sm bg-white/10 text-[11px] font-medium text-[#f1f3f5]">
                      {tr("You", "Tu")}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#9ea4b0]">
                  <span className="font-mono text-[#c5cad4]">@{resolvedProfile.handle}</span>
                  {resolvedProfile.title && (
                    <span className="inline-flex items-center gap-1.5 text-[#d4d8e0]">
                      <Briefcase className="w-3.5 h-3.5 text-[#7c8290]" />
                      <span>{resolvedProfile.title}</span>
                    </span>
                  )}
                  {resolvedProfile.department && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#7c8290]" />
                      <span>{resolvedProfile.department}</span>
                    </span>
                  )}
                </div>

                {/* Live Presence Status & Custom Status Note */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {resolvedProfile.canEdit ? (
                    <div className="w-40">
                      <CompactDropdown
                        fullWidth
                        options={availabilityOptions}
                        value={resolvedProfile.availabilityStatus || "online"}
                        onChange={(val) =>
                          void persistProfilePatch({
                            availabilityStatus: val as UserAvailabilityStatus,
                          }).then((ok) => {
                            if (ok) {
                              onNotify(
                                tf("Status set to {status}.", "Stato impostato su {status}.", {
                                  status:
                                    availabilityMeta[val as UserAvailabilityStatus]?.label || val,
                                })
                              );
                            }
                          })
                        }
                      />
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-2.5 h-[28px] rw-squircle-control bg-[#1a1c23]">
                      <UserPresenceDot status={resolvedProfile.availabilityStatus} withLabel />
                      {resolvedProfile.lastSeenAt && (
                        <span className="text-[11px] text-[#7c8290]">
                          {formatLastSeen(resolvedProfile.lastSeenAt)}
                        </span>
                      )}
                    </div>
                  )}

                  {resolvedProfile.canEdit && editingStatusNote ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void persistProfilePatch({
                          statusText: statusNoteDraft.trim() || null,
                        }).then((ok) => {
                          if (ok) {
                            setEditingStatusNote(false);
                            onNotify(
                              tr("Status message updated.", "Messaggio di stato aggiornato.")
                            );
                          }
                        });
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={statusNoteDraft}
                        onChange={(e) => setStatusNoteDraft(e.target.value)}
                        maxLength={100}
                        placeholder={tr(
                          "Current status (e.g. On site until 5 PM)",
                          "Stato attuale (es. In cantiere fino alle 17)"
                        )}
                        className="h-[28px] w-60 px-2.5 rw-squircle-control bg-[#121317] border border-[#2c303c] text-[12px] text-[#f1f3f5] outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="h-[28px] px-2.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[11.5px] font-semibold cursor-pointer"
                      >
                        {t.common.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingStatusNote(false)}
                        className="h-[28px] px-2 rw-squircle-control text-[11.5px] text-[#9ea4b0] hover:text-white cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </form>
                  ) : resolvedProfile.statusText ? (
                    resolvedProfile.canEdit ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusNoteDraft(resolvedProfile.statusText || "");
                          setEditingStatusNote(true);
                        }}
                        className="h-[28px] px-2.5 rw-squircle-control bg-[#181a21] hover:bg-[#1f222b] text-[12px] text-[#d4d8e0] cursor-pointer text-left truncate max-w-[320px]"
                      >
                        {resolvedProfile.statusText}
                      </button>
                    ) : (
                      <span className="text-[12px] text-[#d4d8e0] truncate max-w-[320px]">
                        {resolvedProfile.statusText}
                      </span>
                    )
                  ) : (
                    resolvedProfile.canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusNoteDraft("");
                          setEditingStatusNote(true);
                        }}
                        className="h-[28px] px-2.5 rw-squircle-control text-[11.5px] text-[#7c8290] hover:text-[#d4d8e0] hover:bg-white/[0.04] cursor-pointer"
                      >
                        {tr("+ Set status message", "+ Imposta messaggio di stato")}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Action Cluster */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {resolvedProfile.canEdit && (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="h-[30px] px-3 rw-squircle-control bg-[#1b1d25] hover:bg-[#232632] border border-[#2c303c] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#9ea4b0]" />
                  <span>{t.profilePage.editProfile}</span>
                </button>
              )}
              {resolvedProfile.canEdit && !hasCover && (
                <button
                  type="button"
                  onClick={() => setCoverPickerOpen(true)}
                  className="h-[30px] px-3 rw-squircle-control bg-[#1b1d25] hover:bg-[#232632] border border-[#2c303c] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#9ea4b0]" />
                  <span>{tr("Cover", "Copertina")}</span>
                </button>
              )}
              {resolvedProfile.canViewFull && (
                <button
                  type="button"
                  onClick={onOpenNewIssue}
                  className="h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.profilePage.assignTask}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const origin = typeof window !== "undefined" ? window.location.origin : "";
                  const url = `${origin}/u/@${resolvedProfile.handle}`;
                  void navigator.clipboard.writeText(url);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1800);
                  onNotify(tr("Profile link copied.", "Link profilo copiato."));
                }}
                className="h-[30px] px-3 rw-squircle-control bg-[#1b1d25] hover:bg-[#232632] border border-[#2c303c] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 text-[#9ea4b0]" />
                )}
                <span>{copiedLink ? t.common.copied : t.profilePage.copyProfileLink}</span>
              </button>
            </div>
          </div>

          {/* Bio */}
          {resolvedProfile.bio && (
            <p className="text-[13px] text-[#c5cad4] leading-relaxed max-w-[65ch]">
              {resolvedProfile.bio}
            </p>
          )}

          {/* Metadata & Contact Info (Email/Phone only rendered when canViewFull) */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-[#9ea4b0]">
            {resolvedProfile.canViewFull && resolvedProfile.email && (
              <a
                href={`mailto:${resolvedProfile.email}`}
                className="inline-flex items-center gap-1.5 text-[#d4d8e0] hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#7c8290]" />
                <span className="font-mono text-[11.5px]">{resolvedProfile.email}</span>
              </a>
            )}
            {resolvedProfile.canViewFull && resolvedProfile.phone && (
              <a
                href={`tel:${resolvedProfile.phone}`}
                className="inline-flex items-center gap-1.5 text-[#d4d8e0] hover:text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#7c8290]" />
                <span className="font-mono text-[11.5px]">{resolvedProfile.phone}</span>
              </a>
            )}
            {resolvedProfile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#7c8290]" />
                <span>{resolvedProfile.location}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#7c8290]" />
              <span>{resolvedProfile.timezone || "Europe/Rome (UTC+1)"}</span>
            </span>
            {resolvedProfile.createdAt && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#7c8290]" />
                <span>
                  {tf("Member since {date}", "Nel team da {date}", {
                    date: formatDate(resolvedProfile.createdAt, {
                      month: "short",
                      year: "numeric",
                    }),
                  })}
                </span>
              </span>
            )}
            {resolvedProfile.github && (
              <a
                href={`https://github.com/${resolvedProfile.github.replace(/^@/, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Github className="w-3.5 h-3.5 text-[#7c8290]" />
                <span>GitHub</span>
              </a>
            )}
            {resolvedProfile.twitter && (
              <a
                href={`https://x.com/${resolvedProfile.twitter.replace(/^@/, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Twitter className="w-3.5 h-3.5 text-[#7c8290]" />
                <span>X</span>
              </a>
            )}
            {resolvedProfile.website && (
              <a
                href={
                  resolvedProfile.website.startsWith("http")
                    ? resolvedProfile.website
                    : `https://${resolvedProfile.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-[#7c8290]" />
                <span>{tr("Website", "Sito web")}</span>
              </a>
            )}
          </div>
        </div>

        {/* Plane Section Heading Tabs + Animated Panel Transition */}
        <PlaneSectionHeadingTabs
          title={tr("Overview", "Panoramica")}
          tabs={availableTabs}
          activeTab={effectiveActiveTab}
          onChangeTab={(nextId) => {
            if (
              nextId === "tasks" ||
              nextId === "projects" ||
              nextId === "activity" ||
              nextId === "admin"
            ) {
              if (!resolvedProfile.canViewFull && nextId !== "projects") return;
              if (nextId === "admin" && !resolvedProfile.viewerIsAdmin) return;
              setActiveTab(nextId);
            }
          }}
        />

        <TabPanelTransition tabKey={effectiveActiveTab}>
          {/* TAB 1: Assigned issues (Self or Admin only) */}
          {effectiveActiveTab === "tasks" && resolvedProfile.canViewFull && (
            <div
              role="tabpanel"
              aria-label={t.profilePage.assignedTasks}
              className="flex flex-col gap-3.5"
            >
              {assignedIssues.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 p-1 rw-squircle-tray w-fit">
                  {(
                    [
                      { id: "all", label: `${t.profilePage.allTasks} (${assignedIssues.length})` },
                      {
                        id: "in_progress",
                        label: `${t.profilePage.inProgress} (${assignedIssues.filter((i) => i.status === "in_progress").length})`,
                      },
                      {
                        id: "todo",
                        label: `${t.profilePage.todo} (${assignedIssues.filter((i) => i.status === "todo" || i.status === "backlog").length})`,
                      },
                      {
                        id: "done",
                        label: `${t.profilePage.completed} (${assignedIssues.filter((i) => i.status === "done").length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTaskFilter(f.id)}
                      className={cn(
                        "h-[26px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer whitespace-nowrap",
                        taskFilter === f.id
                          ? "bg-[#252833] text-[#f1f3f5] font-medium"
                          : "text-[#8a909e] hover:text-white"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {filteredIssues.length === 0 ? (
                <div className="rw-squircle-tray p-6 text-[12.5px] text-[#8a909e]">
                  {tr(
                    "No issues assigned with the selected filter.",
                    "Nessuna issue assegnata con il filtro selezionato."
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {filteredIssues.map((iss) => {
                    const proj = projects.find((p) => p.id === iss.projectId);
                    return (
                      <button
                        key={iss.id}
                        type="button"
                        onClick={() => onOpenIssue(iss.id)}
                        className="w-full px-4 py-2.5 rw-squircle-card bg-[#14151a] hover:bg-[#1a1c23] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <IssueStatusGlyph status={iss.status} />
                          <span className="font-mono text-[11.5px] text-[#7c8290] shrink-0">
                            {iss.identifier}
                          </span>
                          <span className="text-[13px] font-medium text-[#f1f3f5] truncate">
                            {iss.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {proj && (
                            <span className="hidden sm:inline px-2 py-0.5 rw-squircle-badge-sm bg-[#1d2029] text-[11px] text-[#b8bec9]">
                              {proj.name}
                            </span>
                          )}
                          <span className="hidden md:inline text-[11px] text-[#7c8290]">
                            {issueStatusMeta[iss.status]?.label}
                          </span>
                          <PriorityGlyph priority={iss.priority} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Associated projects (Shared workspace projects) */}
          {effectiveActiveTab === "projects" && (
            <div
              role="tabpanel"
              aria-label={t.profilePage.associatedProjects}
              className="flex flex-col gap-3"
            >
              {associatedProjects.length === 0 ? (
                <div className="rw-squircle-tray p-6 text-[12.5px] text-[#8a909e]">
                  {tr(
                    "No projects associated in this workspace.",
                    "Nessun progetto associato in questo workspace."
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {associatedProjects.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenProject(item.id)}
                      className="p-4 rw-squircle-card bg-[#14151a] hover:bg-[#1a1c23] flex flex-col justify-between gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProjectSquircleBadge
                            iconKey={item.projectRef?.iconKey || "chrono"}
                            icon={item.projectRef?.icon}
                            iconBg={item.projectRef?.iconBg}
                            iconColor={item.projectRef?.iconColor}
                            name={item.name}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="text-[13px] font-semibold text-[#f1f3f5] truncate">
                              {item.name}
                            </span>
                            <span className="text-[11px] font-mono text-[#7c8290]">
                              {item.identifier}
                            </span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rw-squircle-badge-sm bg-[#22252f] text-[10.5px] text-[#d4d8e0] shrink-0">
                          {item.roleLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#9ea4b0]">
                        <span>
                          {projectStatusMeta[item.status as ProjectStatus]?.label ||
                            translateTerm(item.status)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <CompletionRing percent={item.progress} size={14} strokeWidth={2.2} />
                          <span>{item.progress}%</span>
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Recent activity (Self or Admin only) */}
          {effectiveActiveTab === "activity" && resolvedProfile.canViewFull && (
            <div
              role="tabpanel"
              aria-label={t.profilePage.recentActivity}
              className="flex flex-col gap-2"
            >
              {recentActivities.length === 0 ? (
                <div className="rw-squircle-tray p-6 text-[12.5px] text-[#8a909e]">
                  {t.profilePage.noRecentActivity}
                </div>
              ) : (
                recentActivities.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-4 py-3 rw-squircle-card bg-[#14151a] flex items-start gap-3 text-[12.5px]"
                  >
                    <Clock className="w-4 h-4 text-[#7c8290] shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[#f1f3f5]">
                          {ev.action} ({ev.entityTitle})
                        </span>
                        <span className="text-[11px] font-mono text-[#7c8290]">
                          {formatDate(ev.timestamp, {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      {ev.description && (
                        <p className="text-[12px] text-[#9ea4b0] leading-relaxed">
                          {ev.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: Admin details (Admin / Owner only) */}
          {effectiveActiveTab === "admin" && resolvedProfile.viewerIsAdmin && (
            <div
              role="tabpanel"
              aria-label={tr("Admin details", "Dati amministrativi")}
              className="flex flex-col gap-4"
            >
              <div className="rw-squircle-card bg-[#14151a] p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f1f3f5]">
                  <ShieldCheck className="w-4 h-4 text-[#9ea4b0]" />
                  <span>
                    {tr(
                      "System identifiers and verified contacts",
                      "Identificativi di sistema e contatti verificati"
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
                  <div className="rw-squircle-tray p-3 flex items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-[11px] text-[#7c8290]">{t.profilePage.accountId}</span>
                      <span className="font-mono text-[#e4e6eb] truncate">{resolvedProfile.id}</span>
                    </div>
                    <button
                      type="button"
                      aria-label={tr("Copy Account ID", "Copia Account ID")}
                      onClick={() => {
                        void navigator.clipboard.writeText(resolvedProfile.id);
                        setCopiedId(true);
                        setTimeout(() => setCopiedId(false), 1600);
                        onNotify(tr("Account ID copied.", "Account ID copiato."));
                      }}
                      className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="rw-squircle-tray p-3 flex flex-col min-w-0">
                    <span className="text-[11px] text-[#7c8290]">{t.profilePage.internalId}</span>
                    <span className="font-mono text-[#e4e6eb] truncate">
                      {resolvedProfile.internalId || `usr_${resolvedProfile.id}`}
                    </span>
                  </div>

                  <div className="rw-squircle-tray p-3 flex flex-col min-w-0">
                    <span className="text-[11px] text-[#7c8290]">{t.profilePage.verifiedEmail}</span>
                    <span className="font-mono text-[#e4e6eb] truncate">
                      {resolvedProfile.email || tr("Not set", "Non impostata")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rw-squircle-card bg-[#14151a] p-5 flex flex-col gap-4">
                <span className="text-[13px] font-semibold text-[#f1f3f5]">
                  {tf(
                    "Privileges and department in workspace {workspace}",
                    "Privilegi e dipartimento nel workspace {workspace}",
                    { workspace: workspaceName }
                  )}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5 text-[12px]">
                    <span className="text-[#9ea4b0]">
                      {tr("Workspace role", "Ruolo nel workspace")}
                    </span>
                    <CompactDropdown
                      fullWidth
                      options={[
                        ...(resolvedProfile.viewerRole === "owner"
                          ? [
                              { value: "owner", label: tr("Owner", "Owner (Proprietario)") },
                              {
                                value: "admin",
                                label: tr("Admin (Administrator)", "Admin (Amministratore)"),
                              },
                            ]
                          : []),
                        { value: "member", label: t.membersSettings.roleMember },
                        { value: "guest", label: tr("Guest (Read-only)", "Ospite (Sola lettura)") },
                      ]}
                      value={resolvedProfile.roleLevel}
                      onChange={(nextRole) => {
                        void persistProfilePatch({ roleLevel: nextRole as AccountRole }).then(
                          (ok) => {
                            if (ok) {
                              onNotify(
                                tf("Role updated to {role}.", "Ruolo aggiornato a {role}.", {
                                  role: roleLabels[nextRole as AccountRole] || nextRole,
                                })
                              );
                            }
                          }
                        );
                      }}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 text-[12px]">
                    <span className="text-[#9ea4b0]">{t.profilePage.department}</span>
                    <CompactDropdown
                      fullWidth
                      options={departmentOptions}
                      value={resolvedProfile.department || "Engineering"}
                      onChange={(nextDept) => {
                        void persistProfilePatch({ department: nextDept }).then((ok) => {
                          if (ok) {
                            const deptLabel =
                              departmentOptions.find((d) => d.value === nextDept)?.label || nextDept;
                            onNotify(
                              tf("Department updated to {dept}.", "Dipartimento aggiornato a {dept}.", {
                                dept: deptLabel,
                              })
                            );
                          }
                        });
                      }}
                    />
                  </div>
                </div>

                {!resolvedProfile.isSelf && resolvedProfile.roleLevel !== "owner" && onRemoveMember && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="text-[12.5px] font-medium text-rose-300">
                        {tr("Revoke workspace access", "Revoca accesso al workspace")}
                      </span>
                      <span className="text-[11.5px] text-[#7c8290]">
                        {tf(
                          "Removes the member from {workspace}. Assigned issues remain in history.",
                          "Rimuove il membro da {workspace}. Le issue assegnate restano nello storico.",
                          { workspace: workspaceName }
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRemoveDialogOpen(true)}
                      className="h-[30px] px-3 rw-squircle-control border border-rose-500/30 hover:bg-rose-500/15 text-[12px] text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.membersSettings.removeMember}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </TabPanelTransition>
      </div>

      {/* Cover Picker */}
      <ProjectCoverPicker
        isOpen={coverPickerOpen}
        onClose={() => setCoverPickerOpen(false)}
        currentCoverUrl={resolvedProfile.coverUrl}
        currentCoverGradient={resolvedProfile.coverGradient}
        supabaseAssets={supabaseMedia}
        onSave={({ coverUrl, coverGradient }) => {
          void persistProfilePatch({ coverUrl, coverGradient }).then((ok) => {
            if (ok) onNotify(tr("Cover updated.", "Copertina aggiornata."));
          });
          setCoverPickerOpen(false);
        }}
      />

      {/* Edit Profile Native Dialog */}
      <RwNativeDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        ariaLabel={t.profilePage.editProfile}
        maxWidth="36rem"
        className="p-5 sm:p-6 max-h-[90dvh] flex flex-col bg-[#14161c]"
      >
        <div className="flex items-center justify-between gap-3 pb-3 shrink-0">
          <h2 className="rw-font-display text-[17px] font-semibold text-[#f1f3f5]">
            {t.profilePage.editProfile}
          </h2>
          <button
            type="button"
            onClick={() => setEditOpen(false)}
            aria-label={tr("Close edit profile", "Chiudi modifica profilo")}
            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submitEditProfile} className="flex-1 min-h-0 flex flex-col gap-4">
          <div className="flex-1 min-h-0 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col gap-3.5">
            <div className="rw-squircle-tray p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <RwUserAvatar
                  name={formName || resolvedProfile.name}
                  avatarUrl={resolvedProfile.avatarUrl}
                  initials={resolvedProfile.initials}
                  size="lg"
                />
                <div className="flex flex-col">
                  <span className="text-[12.5px] font-medium text-[#f1f3f5]">
                    {tr("Profile photo", "Foto profilo")}
                  </span>
                  <span className="text-[11px] text-[#7c8290]">
                    {tr("PNG, JPG, or WebP up to 3 MB", "PNG, JPG o WebP fino a 3 MB")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="h-[28px] px-3 rw-squircle-control bg-[#232632] hover:bg-[#2c3040] text-[12px] text-[#f1f3f5] cursor-pointer"
                >
                  {tr("Upload photo", "Carica foto")}
                </button>
                {resolvedProfile.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setPendingMediaRemove("avatar")}
                    className="h-[28px] px-2.5 rw-squircle-control text-[12px] text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                  >
                    {tr("Remove", "Rimuovi")}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-name`} className="text-[#9ea4b0]">
                  {tr("Full name *", "Nome completo *")}
                </label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-title`} className="text-[#9ea4b0]">
                  {tr("Title / Job role", "Titolo / Mansione")}
                </label>
                <input
                  id={`${formId}-title`}
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={tr("e.g. System Architect", "Es. System Architect")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="flex flex-col gap-1">
                <span className="text-[#9ea4b0]">
                  {tr("Presence status", "Stato di presenza")}
                </span>
                <CompactDropdown
                  fullWidth
                  options={availabilityOptions}
                  value={formAvailability}
                  onChange={(val) => setFormAvailability(val as UserAvailabilityStatus)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-status-text`} className="text-[#9ea4b0]">
                  {tr("Status note", "Nota di stato")}
                </label>
                <input
                  id={`${formId}-status-text`}
                  type="text"
                  maxLength={100}
                  value={formStatusText}
                  onChange={(e) => setFormStatusText(e.target.value)}
                  placeholder={tr(
                    "e.g. Available until 6 PM",
                    "Es. Disponibile fino alle 18"
                  )}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="flex flex-col gap-1">
                <span className="text-[#9ea4b0]">{t.profilePage.department}</span>
                <CompactDropdown
                  fullWidth
                  options={departmentOptions}
                  value={formDepartment}
                  onChange={setFormDepartment}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-location`} className="text-[#9ea4b0]">
                  {tr("Location / City", "Sede / Città")}
                </label>
                <input
                  id={`${formId}-location`}
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder={tr("Milan, Italy", "Milano, Italia")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-phone`} className="text-[#9ea4b0]">
                  {tr("Phone", "Telefono")}
                </label>
                <input
                  id={`${formId}-phone`}
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder={tr("+1 555 123 4567", "+39 02 1234567")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-tz`} className="text-[#9ea4b0]">
                  {t.profilePage.timezone}
                </label>
                <input
                  id={`${formId}-tz`}
                  type="text"
                  value={formTimezone}
                  onChange={(e) => setFormTimezone(e.target.value)}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1 text-[12px]">
              <label htmlFor={`${formId}-bio`} className="text-[#9ea4b0]">
                {tr("Bio and responsibilities", "Biografia e responsabilità")}
              </label>
              <textarea
                id={`${formId}-bio`}
                rows={3}
                value={formBio}
                onChange={(e) => setFormBio(e.target.value)}
                placeholder={tr(
                  "Brief description of operational role...",
                  "Breve descrizione del ruolo operativo..."
                )}
                className="p-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none resize-none leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-github`} className="text-[#9ea4b0]">
                  GitHub
                </label>
                <input
                  id={`${formId}-github`}
                  type="text"
                  value={formGithub}
                  onChange={(e) => setFormGithub(e.target.value)}
                  placeholder="username"
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-twitter`} className="text-[#9ea4b0]">
                  X / Twitter
                </label>
                <input
                  id={`${formId}-twitter`}
                  type="text"
                  value={formTwitter}
                  onChange={(e) => setFormTwitter(e.target.value)}
                  placeholder="username"
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${formId}-website`} className="text-[#9ea4b0]">
                  {tr("Website", "Sito web")}
                </label>
                <input
                  id={`${formId}-website`}
                  type="text"
                  value={formWebsite}
                  onChange={(e) => setFormWebsite(e.target.value)}
                  placeholder="https://..."
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[#f1f3f5] outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="h-[32px] px-3.5 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingProfile || !formName.trim()}
              className="h-[32px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
            >
              {savingProfile ? tr("Saving...", "Salvataggio...") : t.profilePage.saveChanges}
            </button>
          </div>
        </form>
      </RwNativeDialog>

      {/* Confirm Member Removal Native Dialog */}
      <RwNativeDialog
        open={removeDialogOpen}
        onClose={() => setRemoveDialogOpen(false)}
        ariaLabel={tr("Confirm member removal", "Conferma rimozione membro")}
        maxWidth="26rem"
        className="p-5 flex flex-col gap-4 bg-[#14161c]"
      >
        <div className="flex flex-col gap-1.5">
          <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
            {tf("Remove {name} from workspace", "Rimuovi {name} dal workspace", {
              name: resolvedProfile.name,
            })}
          </h2>
          <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
            {tf(
              "Access to {workspace} will be revoked immediately. Assigned issues will remain in project history.",
              "L'accesso a {workspace} verrà revocato subito. Le issue assegnate resteranno nello storico progetti.",
              { workspace: workspaceName }
            )}
          </p>
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setRemoveDialogOpen(false)}
            className="h-[30px] px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              const targetId = resolvedProfile.id;
              const targetKey = resolvedProfile.handle || targetId;
              setRemoveDialogOpen(false);
              void (async () => {
                if (isLiveBackend && hasRemoteApiBackend()) {
                  const headers = await buildClientAuthHeaders();
                  const wsParam = workspaceId
                    ? `?workspaceId=${encodeURIComponent(workspaceId)}`
                    : "";
                  const res = await apiFetch(
                    `/api/profiles/${encodeURIComponent(targetKey)}${wsParam}`,
                    { method: "DELETE", headers }
                  );
                  if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    onNotify(
                      data.error || tr("Failed to remove member.", "Rimozione membro non riuscita.")
                    );
                    return;
                  }
                }
                await onRemoveMember?.(targetId);
              })();
            }}
            className="h-[30px] px-3.5 rw-squircle-control bg-rose-500 hover:bg-rose-400 text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
          >
            {tr("Confirm removal", "Conferma rimozione")}
          </button>
        </div>
      </RwNativeDialog>

      <ConfirmDestructiveDialog
        open={Boolean(pendingMediaRemove)}
        title={
          pendingMediaRemove === "cover"
            ? tr("Remove profile cover?", "Rimuovere la copertina del profilo?")
            : tr("Remove profile photo?", "Rimuovere la foto profilo?")
        }
        description={
          pendingMediaRemove === "cover"
            ? tr(
                "Your profile banner image will be cleared.",
                "L'immagine di copertina del profilo verrà rimossa."
              )
            : tr(
                "Your profile avatar will revert to your initials.",
                "La foto profilo verrà rimossa e sostituita dalle iniziali."
              )
        }
        confirmLabel={tr("Remove", "Rimuovi")}
        busy={removingMedia}
        onCancel={() => {
          if (!removingMedia) setPendingMediaRemove(null);
        }}
        onConfirm={async () => {
          if (!pendingMediaRemove || removingMedia) return;
          setRemovingMedia(true);
          try {
            if (pendingMediaRemove === "cover") {
              await persistProfilePatch({ coverUrl: null, coverGradient: null });
            } else {
              await persistProfilePatch({ avatarUrl: null });
            }
            setPendingMediaRemove(null);
          } finally {
            setRemovingMedia(false);
          }
        }}
      />
    </div>
  );
};
