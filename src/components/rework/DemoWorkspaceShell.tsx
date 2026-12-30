"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import "./tokens.css";
import { Download, LogIn, Menu, PenSquare, RefreshCw } from "lucide-react";
import type {
  ClientRecord,
  IssueStatus,
  NodeConnection,
  NodeProviderId,
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetVisibility,
  ToastMessage,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { signInWithChronoOAuth } from "@/lib/oauth";
import { useLinearStore } from "@/store/useLinearStore";
import {
  getCloudConfig,
  hasNetworkConnection,
  isSupabaseConfigured,
  saveCloudConfig,
} from "@/lib/cloudConfig";
import {
  checkDesktopUpdateOnceOnStartup,
  isDesktopApp,
  type DesktopUpdateInfo,
} from "@/lib/desktop";
import {
  DEMO_USERS,
  INITIAL_DEMO_CLIENTS,
  INITIAL_DEMO_CONNECTIONS,
  INITIAL_DEMO_COSTS,
  INITIAL_DEMO_ISSUES,
  INITIAL_DEMO_NODES,
  INITIAL_DEMO_PLUGINS,
  INITIAL_DEMO_PROJECTS,
  INITIAL_DEMO_RUNS,
  type DemoCostRow,
  type DemoIssue,
  type DemoNodeItem,
  type DemoProject,
} from "./demoData";
import {
  DemoSidebar,
  type DemoRouteId,
  type ProjectDetailTab,
  type SidebarToolLink,
} from "./DemoSidebar";
import { DemoProjectsView } from "./DemoProjectsView";
import { DemoIssuesView } from "./DemoIssuesView";
import { DemoProjectDetailView } from "./DemoProjectDetailView";
import { DemoNodesView } from "./DemoNodesView";
import { DemoCostsView } from "./DemoCostsView";
import { DemoFilesHubView } from "./DemoFilesHubView";
import { DemoClientsView } from "./DemoClientsView";
import { DemoClientDetailView } from "./DemoClientDetailView";
import { DemoInboxView } from "./DemoInboxView";
import { DemoSettingsView, type SettingsSectionId } from "./DemoSettingsView";
import { DesktopOnboardingWizard } from "./DesktopOnboardingWizard";
import { DemoProfileView } from "./DemoProfileView";
import type { DemoUser } from "./demoData";
import type { AccountRole } from "@/types";
import {
  DemoCommandMenu,
  DemoNewIssueModal,
  DemoPluginConnectionModal,
} from "./DemoModals";
import {
  CompactDropdown,
  KbdHint,
  SkeletonCardGrid,
  getInitials,
} from "./SaaSPrimitives";

const DemoWorkflowBuilderView = dynamic(
  () => import("./DemoWorkflowBuilderView").then((m) => m.DemoWorkflowBuilderView),
  {
    ssr: false,
    loading: () => (
      <div className="h-full overflow-y-auto chrono-rework-scroll px-5 md:px-7 pt-4 pb-10">
        <div className="w-full max-w-[1160px]">
          <SkeletonCardGrid count={3} />
        </div>
      </div>
    ),
  }
);

const DemoClientModal = dynamic(
  () => import("./DemoClientModal").then((m) => m.DemoClientModal),
  { ssr: false }
);

const DemoIssueDrawer = dynamic(
  () => import("./DemoIssueDrawer").then((m) => m.DemoIssueDrawer),
  { ssr: false }
);
import { WorkspaceIcon } from "@/components/workspaces/WorkspaceIcon";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { useLiveWorkspaceData, type LiveInboxItem } from "./useLiveWorkspaceData";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

export interface DemoWorkspaceShellProps {
  mode?: "standalone" | "app";
  initialRoute?: DemoRouteId;
  initialProjectSlug?: string;
  initialIssuesScope?: "mine" | "all";
  initialSettingsSection?: SettingsSectionId;
  initialProfileHandle?: string;
  initialClientId?: string;
  initialNodeBuilderId?: string;
  externalToolChildren?: React.ReactNode;
  externalToolTitle?: string;
  externalToolHref?: string;
}

export const DemoWorkspaceShell: React.FC<DemoWorkspaceShellProps> = ({
  mode = "standalone",
  initialRoute = "projects",
  initialProjectSlug,
  initialIssuesScope = "all",
  initialSettingsSection = "general",
  initialProfileHandle,
  initialClientId,
  initialNodeBuilderId,
  externalToolChildren,
  externalToolTitle,
  externalToolHref,
}) => {
  const { tr, tf } = useTranslation();
  const router = useRouter();
  const isAppMode = mode === "app";
  const addToast = useLinearStore((state) => state.addToast);

  const live = useLiveWorkspaceData(true);
  const [offlinePreview, setOfflinePreview] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const oauthStatus = params.get("oauth_status");
    const oauthError = params.get("oauth_error");
    if (!oauthStatus && !oauthError) return;

    const oauthEmail = params.get("oauth_email");
    if (oauthError) {
      addToast({
        title: tr("Google OAuth connection error", "Errore collegamento Google OAuth"),
        description: oauthError,
        type: "error",
      });
    } else if (oauthStatus === "connected") {
      addToast({
        title: tr("Google account connected", "Account Google collegato"),
        description: oauthEmail
          ? tf("Connected as {email}.", "Connesso come {email}.", { email: oauthEmail })
          : tr("Google authorization completed.", "Autorizzazione Google completata."),
        type: "success",
      });
      if (isAppMode || live.isAuthenticated) {
        void live.reloadConnections();
      }
    }

    params.delete("oauth_status");
    params.delete("oauth_provider");
    params.delete("oauth_email");
    params.delete("oauth_error");
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", cleanUrl);
  }, [addToast, isAppMode, live.isAuthenticated, live.reloadConnections, tr, tf]);

  // Offline demo fallback states (only active if user explicitly chooses offline preview when logged out)
  const [demoProjects, setDemoProjects] = useState<DemoProject[]>(INITIAL_DEMO_PROJECTS);
  const [demoClients, setDemoClients] = useState<ClientRecord[]>(INITIAL_DEMO_CLIENTS);
  const [demoIssues, setDemoIssues] = useState<DemoIssue[]>(INITIAL_DEMO_ISSUES);
  const [demoCosts, setDemoCosts] = useState<DemoCostRow[]>(INITIAL_DEMO_COSTS);
  const [demoAssets, setDemoAssets] = useState<ProjectAsset[]>([]);
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false);
  const [demoNodes, setDemoNodes] = useState<DemoNodeItem[]>(INITIAL_DEMO_NODES);
  const [demoConnections, setDemoConnections] =
    useState<NodeConnection[]>(INITIAL_DEMO_CONNECTIONS);
  const [demoPlugins] = useState(INITIAL_DEMO_PLUGINS);
  const [demoRuns, setDemoRuns] = useState(INITIAL_DEMO_RUNS);
  const [demoRunningNodeIds, setDemoRunningNodeIds] = useState<string[]>([]);
  const [demoInboxReadMap, setDemoInboxReadMap] = useState<Record<string, boolean>>({});
  const demoInbox = useMemo<LiveInboxItem[]>(
    () => [
      {
        id: "in-1",
        actor: "Alex Rivera",
        verb: tr("completed", "ha completato"),
        object: tr(
          "CHR-28 and enabled Discord Node #releases",
          "CHR-28 e attivato il Node Discord #rilasci"
        ),
        timeLabel: "14m",
        read: demoInboxReadMap["in-1"] ?? false,
        provider: "discord",
        targetRoute: "issues",
      },
      {
        id: "in-2",
        actor: tr("Supplier Gmail", "Gmail Fornitore"),
        verb: tr("generated", "ha generato"),
        object: tr(
          "2 cost lines on Impianto Sede Nord ready for DDT draft",
          "2 righe costi su Impianto Sede Nord pronte per bozza DDT"
        ),
        timeLabel: "3h",
        read: demoInboxReadMap["in-2"] ?? false,
        provider: "gmail",
        targetRoute: "costs",
      },
      {
        id: "in-3",
        actor: "Chrono Core",
        verb: tr("reports", "segnala"),
        object: tr(
          "dedicated key NODES_ENCRYPTION_KEY v2 active",
          "chiave dedicata NODES_ENCRYPTION_KEY v2 attiva"
        ),
        timeLabel: tr("Today", "Oggi"),
        read: demoInboxReadMap["in-3"] ?? true,
        provider: "chrono",
        targetRoute: "nodes",
      },
    ],
    [demoInboxReadMap, tr]
  );

  const appToolLinks = useMemo<SidebarToolLink[]>(
    () => [
      { label: tr("Timeline", "Timeline"), href: "/timeline", iconKey: "timeline" },
      { label: tr("Calendar", "Calendario"), href: "/calendar", iconKey: "calendar" },
      { label: tr("Eisenhower Matrix", "Matrice Eisenhower"), href: "/eisenhower", iconKey: "eisenhower" },
      { label: tr("Habit Tracker", "Habit Tracker"), href: "/habits", iconKey: "habits" },
      { label: tr("Pomodoro", "Pomodoro"), href: "/pomodoro", iconKey: "pomodoro" },
      { label: tr("Trash", "Cestino"), href: "/trash", iconKey: "trash" },
    ],
    [tr]
  );
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>(DEMO_USERS);
  const [profileHandle, setProfileHandle] = useState<string>(initialProfileHandle || "me");

  useEffect(() => {
    if (initialProfileHandle) setProfileHandle(initialProfileHandle);
  }, [initialProfileHandle]);

  // Navigation state
  const [route, setRoute] = useState<DemoRouteId>(initialRoute);
  const [activeProjectId, setActiveProjectId] = useState<string>(initialProjectSlug || "");
  const [activeDetailTab, setActiveDetailTab] = useState<ProjectDetailTab>("overview");
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>(initialSettingsSection);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(initialClientId || null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prevWorkspaceIdRef = useRef<string>(live.activeWorkspaceId);

  // Modal / Drawer states
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [newIssueOpen, setNewIssueOpen] = useState(false);
  const [editingBuilderNodeId, setEditingBuilderNodeId] = useState<string | null>(
    initialNodeBuilderId || null
  );
  const [cmdOpen, setCmdOpen] = useState(false);
  const [connectionModalState, setConnectionModalState] = useState<{
    provider: NodeProviderId;
    connection?: NodeConnection | null;
    cloneFrom?: NodeConnection | null;
  } | null>(null);

  // Inline Login State for unauthenticated /demo access
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const usingLiveBackend = isAppMode || (live.isAuthenticated && !offlinePreview);
  const isOfflineLocal = usingLiveBackend && live.isOfflineOrLocal;

  const connectionBanner = useMemo(() => {
    if (!usingLiveBackend) {
      return {
        label: tr("Local preview", "Anteprima locale"),
        tone: "local" as const,
      };
    }
    const desktop = isDesktopApp();
    let label = tr("Cloud Connected (Supabase)", "Cloud Connesso (Supabase)");
    let tone: "cloud" | "local" | "offline" = "cloud";
    if (!live.connectionState.networkOnline && live.connectionState.mode === "cloud") {
      label = tr(
        "Offline (No network - Local fallback)",
        "Offline (Rete assente - Fallback Locale)"
      );
      tone = "offline";
    } else if (live.isOfflineOrLocal) {
      label = desktop
        ? tr("Local Mode (Offline - SQLite)", "Modalita Locale (Offline - SQLite)")
        : tr("Local Mode (Offline)", "Modalita Locale (Offline)");
      tone = "local";
    }

    return { label, tone };
  }, [
    usingLiveBackend,
    live.connectionState.networkOnline,
    live.connectionState.mode,
    live.isOfflineOrLocal,
    tr,
  ]);

  useEffect(() => {
    setRoute(initialRoute);
  }, [initialRoute]);

  useEffect(() => {
    setSettingsSection(initialSettingsSection);
  }, [initialSettingsSection]);

  useEffect(() => {
    setSelectedClientId(initialClientId || null);
  }, [initialClientId]);

  useEffect(() => {
    setEditingBuilderNodeId(initialNodeBuilderId || null);
  }, [initialNodeBuilderId]);

  const [desktopUpdateNotice, setDesktopUpdateNotice] = useState<DesktopUpdateInfo | null>(null);
  const desktopStorageReady = useLinearStore((state) => state._desktopStorageReady);
  const [desktopWizardOpen, setDesktopWizardOpen] = useState(false);
  const [setupCompleted, setSetupCompleted] = useState(true);

  useEffect(() => {
    if (!isAppMode || !isDesktopApp() || !desktopStorageReady) return;
    setSetupCompleted(getCloudConfig().setupCompleted);
  }, [isAppMode, desktopStorageReady]);

  const showDesktopWizard =
    isAppMode &&
    isDesktopApp() &&
    desktopStorageReady &&
    (desktopWizardOpen || !setupCompleted);

  useEffect(() => {
    if (!isDesktopApp()) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkDesktopUpdateOnceOnStartup().then((info) => {
        if (!cancelled && info.available) {
          setDesktopUpdateNotice(info);
        }
      });
    }, 2400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const effectiveConnections = usingLiveBackend ? live.rawConnections : demoConnections;

  const computedDemoPlugins = useMemo(() => {
    const byProvider = new Map<NodeProviderId, NodeConnection[]>();
    for (const conn of demoConnections) {
      const arr = byProvider.get(conn.provider) || [];
      arr.push(conn);
      byProvider.set(conn.provider, arr);
    }
    return demoPlugins.map((pl) => {
      const instances = byProvider.get(pl.provider) || [];
      const primary = instances.find((c) => c.status === "active") || instances[0];
      return {
        ...pl,
        connectionId: primary?.id,
        connected: pl.native || Boolean(primary && primary.status === "active"),
        hint:
          instances.length > 1
            ? tf("{count} configurations", "{count} configurazioni", { count: instances.length })
            : primary?.credentialHint || (primary ? primary.name : undefined),
        status: primary?.status,
        customLogoUrl:
          typeof primary?.config?.customLogoUrl === "string" &&
          primary.config.customLogoUrl.trim()
            ? primary.config.customLogoUrl.trim()
            : pl.customLogoUrl || null,
        instances,
        connectionsCount: instances.length,
      };
    });
  }, [demoPlugins, demoConnections, tf]);

  const computedDemoNodes = useMemo(() => {
    const connMap = new Map(demoConnections.map((c) => [c.id, c]));
    return demoNodes.map((n) => {
      const trigConn = n.triggerConnectionId ? connMap.get(n.triggerConnectionId) : undefined;
      const trigLogo =
        typeof trigConn?.config?.customLogoUrl === "string" &&
        trigConn.config.customLogoUrl.trim()
          ? trigConn.config.customLogoUrl.trim()
          : n.triggerCustomLogoUrl || null;
      return {
        ...n,
        triggerConnectionName: trigConn?.name || n.triggerConnectionName || null,
        triggerCustomLogoUrl: trigLogo,
        steps: n.steps.map((st) => {
          const stConn = st.connectionId ? connMap.get(st.connectionId) : undefined;
          const stLogo =
            typeof stConn?.config?.customLogoUrl === "string" &&
            stConn.config.customLogoUrl.trim()
              ? stConn.config.customLogoUrl.trim()
              : st.customLogoUrl || null;
          return {
            ...st,
            connectionName: stConn?.name || st.connectionName || null,
            customLogoUrl: stLogo,
          };
        }),
      };
    });
  }, [demoNodes, demoConnections]);

  const effectiveRunningNodeIds = usingLiveBackend
    ? live.runningNodeIds
    : demoRunningNodeIds;

  const projects = usingLiveBackend ? live.projects : demoProjects;
  const effectiveClients = usingLiveBackend ? live.clients : demoClients;
  const issues = usingLiveBackend ? live.issues : demoIssues;
  const costs = usingLiveBackend ? live.costs : demoCosts;
  const effectiveAssets = useMemo<ProjectAsset[]>(() => {
    if (usingLiveBackend) return live.assets;
    const versionCounts = new Map<string, number>();
    for (const d of demoAssets) {
      const gid = d.versionGroupId || d.id;
      versionCounts.set(gid, (versionCounts.get(gid) || 0) + 1);
    }
    const latestDemoAssets = demoAssets
      .filter((d) => d.isLatestVersion !== false)
      .map((d) => ({
        ...d,
        versionCount: versionCounts.get(d.versionGroupId || d.id) ?? 1,
      }));
    const linkedDemoAssetIds = new Set(demoAssets.map((d) => d.id));
    const issueAtts: ProjectAsset[] = [];
    for (const iss of demoIssues) {
      if (!iss.projectId || !iss.attachments?.length) continue;
      const proj = demoProjects.find((p) => p.id === iss.projectId);
      for (const att of iss.attachments) {
        if (att.assetId && linkedDemoAssetIds.has(att.assetId)) continue;
        issueAtts.push({
          id: `demo-iss:${iss.id}:${att.id}`,
          workspaceId: "ws-demo",
          projectId: iss.projectId,
          projectName: proj?.name || null,
          projectIdentifier: proj?.identifier || null,
          issueId: iss.id,
          issueIdentifier: iss.identifier,
          issueTitle: iss.title,
          title: att.name,
          originalFilename: att.name,
          category: "general",
          visibility: "project",
          sourceKind: "upload",
          storageProvider: "local",
          externalUrl: att.url,
          mimeType: att.mimeType || "application/octet-stream",
          sizeBytes: att.size || 0,
          version: 1,
          versionGroupId: `demo-iss:${iss.id}:${att.id}`,
          isLatestVersion: true,
          tags: [],
          metadata: {},
          status: "ready",
          origin: "issue_attachment",
          createdAt: att.createdAt || new Date().toISOString(),
          updatedAt: att.createdAt || new Date().toISOString(),
        });
      }
    }
    return [...latestDemoAssets, ...issueAtts];
  }, [usingLiveBackend, live.assets, demoAssets, demoIssues, demoProjects]);

  const storageProviderLabel = usingLiveBackend
    ? live.assetsStorageStatus?.r2Configured
      ? live.assetsStorageStatus.jurisdiction === "eu"
        ? `Cloudflare R2 EU (${live.assetsStorageStatus.bucket})`
        : `Cloudflare R2 (${live.assetsStorageStatus.bucket})`
      : `Supabase (${live.assetsStorageStatus?.bucket || "chrono-assets"})`
    : tr("Local preview", "Anteprima locale");

  const handleUploadProjectAsset = async (input: {
    projectId: string;
    file: File | Blob;
    filename: string;
    mimeType?: string;
    title?: string;
    category?: ProjectAssetCategory;
    visibility?: ProjectAssetVisibility;
    sourceKind?: ProjectAssetSourceKind;
    issueId?: string | null;
    costEntryId?: string | null;
    clientId?: string | null;
    versionGroupId?: string | null;
  }): Promise<ProjectAsset> => {
    if (usingLiveBackend) {
      return live.assetActions.uploadAsset(input);
    }
    const now = new Date().toISOString();
    const proj = demoProjects.find((p) => p.id === input.projectId);
    const id = `demo-ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const groupId = input.versionGroupId || id;
    const prevVersion = input.versionGroupId
      ? demoAssets.reduce(
          (max, item) =>
            (item.versionGroupId || item.id) === groupId ? Math.max(max, item.version) : max,
          0
        )
      : 0;
    const nextGroupCount =
      demoAssets.filter((item) => (item.versionGroupId || item.id) === groupId).length + 1;
    const created: ProjectAsset = {
      id,
      workspaceId: "ws-demo",
      projectId: input.projectId,
      projectName: proj?.name || null,
      projectIdentifier: proj?.identifier || null,
      issueId: input.issueId || null,
      costEntryId: input.costEntryId || null,
      clientId: input.clientId || null,
      title: input.title?.trim() || input.filename,
      originalFilename: input.filename,
      category: input.category || "general",
      visibility: input.visibility || "project",
      sourceKind: input.sourceKind || "upload",
      storageProvider: "local",
      externalUrl: URL.createObjectURL(input.file),
      mimeType: input.mimeType || "application/octet-stream",
      sizeBytes: input.file.size,
      version: prevVersion + 1,
      versionCount: nextGroupCount,
      versionGroupId: groupId,
      isLatestVersion: true,
      tags: [],
      metadata: {},
      status: "ready",
      origin: "project_asset",
      createdAt: now,
      updatedAt: now,
    };
    setDemoAssets((prev) => [
      created,
      ...prev.map((item) =>
        (item.versionGroupId || item.id) === groupId
          ? { ...item, isLatestVersion: false, versionCount: nextGroupCount, updatedAt: now }
          : item
      ),
    ]);
    return created;
  };

  const handleGetProjectAssetUrl = async (
    asset: ProjectAsset,
    download = false
  ): Promise<string> => {
    if (usingLiveBackend) {
      return live.assetActions.getAssetUrl(asset, download);
    }
    if (!asset.externalUrl) {
      throw new Error(tr("Preview not available in demo mode.", "Anteprima non disponibile in modalità demo."));
    }
    return asset.externalUrl;
  };

  const handleUpdateProjectAsset = async (
    asset: ProjectAsset,
    patch: {
      title?: string;
      category?: ProjectAssetCategory;
      visibility?: ProjectAssetVisibility;
      issueId?: string | null;
      clientId?: string | null;
    }
  ): Promise<ProjectAsset> => {
    if (usingLiveBackend) {
      return live.assetActions.updateAsset(asset, patch);
    }
    const updated: ProjectAsset = {
      ...asset,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setDemoAssets((prev) => prev.map((item) => (item.id === asset.id ? updated : item)));
    return updated;
  };

  const handleDeleteProjectAsset = async (
    asset: ProjectAsset,
    permanent = true
  ): Promise<void> => {
    if (usingLiveBackend) {
      await live.assetActions.deleteAsset(asset, permanent);
      return;
    }
    const groupId = asset.versionGroupId || asset.id;
    setDemoAssets((prev) => {
      const remaining = prev.filter((item) => item.id !== asset.id);
      if (asset.isLatestVersion !== false) {
        const siblings = remaining
          .filter((item) => (item.versionGroupId || item.id) === groupId)
          .sort((a, b) => (b.version || 1) - (a.version || 1));
        const promoteId = siblings[0]?.id;
        if (promoteId) {
          return remaining.map((item) =>
            item.id === promoteId ? { ...item, isLatestVersion: true } : item
          );
        }
      }
      return remaining;
    });
    setDemoIssues((prev) =>
      prev.map((iss) => {
        if (!iss.attachments?.length) return iss;
        const syntheticPrefix = asset.id.startsWith("demo-iss:")
          ? asset.id.slice("demo-iss:".length)
          : asset.id.startsWith("iss-att:")
            ? asset.id.slice("iss-att:".length)
            : null;
        const splitIdx = syntheticPrefix ? syntheticPrefix.indexOf(":") : -1;
        const targetIssueId = splitIdx > 0 ? syntheticPrefix!.slice(0, splitIdx) : asset.issueId;
        const targetAttId = splitIdx > 0 ? syntheticPrefix!.slice(splitIdx + 1) : null;
        if (targetIssueId && iss.id !== targetIssueId) return iss;
        const nextAtts = iss.attachments.filter(
          (att) =>
            att.assetId !== asset.id &&
            att.url !== `asset:${asset.id}` &&
            (!targetAttId || att.id !== targetAttId)
        );
        return nextAtts.length === iss.attachments.length
          ? iss
          : { ...iss, attachments: nextAtts };
      })
    );
  };

  const handleGetProjectAssetVersions = async (
    asset: ProjectAsset
  ): Promise<{ current: ProjectAsset; versions: ProjectAsset[] }> => {
    if (usingLiveBackend) {
      return live.assetActions.getAssetVersions(asset);
    }
    const groupId = asset.versionGroupId || asset.id;
    const versions = demoAssets
      .filter((item) => (item.versionGroupId || item.id) === groupId)
      .sort((a, b) => (b.version || 1) - (a.version || 1));
    const list = versions.length > 0 ? versions : [asset];
    const current = list.find((v) => v.isLatestVersion) || list[0];
    return { current, versions: list };
  };

  const handleRestoreProjectAssetVersion = async (
    asset: ProjectAsset
  ): Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }> => {
    if (usingLiveBackend) {
      return live.assetActions.restoreAssetVersion(asset);
    }
    const groupId = asset.versionGroupId || asset.id;
    const now = new Date().toISOString();
    const updatedAll = demoAssets.map((item) => {
      if ((item.versionGroupId || item.id) !== groupId) return item;
      return {
        ...item,
        isLatestVersion: item.id === asset.id,
        updatedAt: now,
      };
    });
    setDemoAssets(updatedAll);
    const versions = updatedAll
      .filter((item) => (item.versionGroupId || item.id) === groupId)
      .sort((a, b) => (b.version || 1) - (a.version || 1));
    const promoted = versions.find((v) => v.id === asset.id) || {
      ...asset,
      isLatestVersion: true,
    };
    return { asset: promoted, versions };
  };
  const nodes = usingLiveBackend ? live.nodes : computedDemoNodes;
  const plugins = usingLiveBackend ? live.plugins : computedDemoPlugins;
  const runs = usingLiveBackend ? live.runs : demoRuns;
  const users = usingLiveBackend ? live.users : demoUsers;
  const inboxItems = usingLiveBackend ? live.inboxItems : demoInbox;

  const handleSaveClient = async (
    payload: Omit<ClientRecord, "id" | "workspaceId" | "createdAt" | "updatedAt"> & {
      id?: string;
    }
  ): Promise<boolean> => {
    if (usingLiveBackend) {
      await live.clientActions.saveClient(payload);
      notify(
        payload.id
          ? tf('Record "{name}" updated.', 'Scheda "{name}" aggiornata.', { name: payload.name })
          : tf('Client "{name}" created.', 'Cliente "{name}" creato.', { name: payload.name })
      );
      return true;
    }
    const now = new Date().toISOString();
    if (payload.id) {
      const targetId = payload.id;
      setDemoClients((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                ...payload,
                id: targetId,
                updatedAt: now,
              }
            : c
        )
      );
      setDemoCosts((prev) =>
        prev.map((row) =>
          row.clientId === targetId
            ? {
                ...row,
                counterparty: payload.name,
                counterpartyVat: payload.vatNumber || payload.taxCode || row.counterpartyVat,
              }
            : row
        )
      );
      notify(tf('Record "{name}" updated.', 'Scheda "{name}" aggiornata.', { name: payload.name }));
      return true;
    }
    const created: ClientRecord = {
      ...payload,
      id: `cli-${Date.now()}`,
      workspaceId: "ws-demo",
      createdAt: now,
      updatedAt: now,
    };
    setDemoClients((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    notify(tf('Client "{name}" created.', 'Cliente "{name}" creato.', { name: created.name }));
    return true;
  };

  const handleDeleteClient = async (clientId: string) => {
    if (usingLiveBackend) {
      notify(tr("Client removed.", "Cliente rimosso."));
      try {
        await live.clientActions.deleteClient(clientId);
      } catch (err: unknown) {
        notify(
          err instanceof Error ? err.message : tr("Error deleting client.", "Errore eliminazione cliente."),
          "error"
        );
      }
      return;
    }
    setDemoClients((prev) =>
      prev
        .filter((c) => c.id !== clientId)
        .map((c) => (c.companyClientId === clientId ? { ...c, companyClientId: null } : c))
    );
    setDemoProjects((prev) =>
      prev.map((p) => ({
        ...p,
        clientIds: (p.clientIds || (p.clientId ? [p.clientId] : [])).filter(
          (id) => id !== clientId
        ),
        clientId:
          p.clientId === clientId
            ? (p.clientIds || []).find((id) => id !== clientId) || null
            : p.clientId,
      }))
    );
    setDemoCosts((prev) =>
      prev.map((c) => (c.clientId === clientId ? { ...c, clientId: null } : c))
    );
    notify(tr("Client removed.", "Cliente rimosso."));
  };

  const handleImportFicClients = async () => {
    if (usingLiveBackend) {
      try {
        const res = await live.clientActions.importFattureInCloud();
        notify(
          tf(
            "Imported {imported} new clients and updated {updated}.",
            "Importati {imported} nuovi clienti e aggiornati {updated}.",
            { imported: res.importedCount, updated: res.updatedCount }
          )
        );
      } catch (err: unknown) {
        notify(
          err instanceof Error
            ? err.message
            : tr("Fatture in Cloud import error.", "Errore importazione Fatture in Cloud."),
          "error"
        );
      }
      return;
    }
    notify(
      tr(
        "Fatture in Cloud import is available when Supabase backend is active.",
        "Importazione Fatture in Cloud disponibile con backend Supabase attivo."
      )
    );
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (!isAppMode && params.get("offline") === "1") {
      setOfflinePreview(true);
    }
    const projectParam = params.get("project");
    if (projectParam && initialRoute === "project_detail") {
      const matched = projects.find(
        (p) =>
          p.slug === projectParam ||
          p.id === projectParam ||
          p.identifier.toLowerCase() === projectParam.toLowerCase()
      );
      if (matched) {
        setActiveProjectId(matched.id);
      }
    }
    const tabParam = params.get("tab");
    if (
      tabParam === "overview" ||
      tabParam === "issues" ||
      tabParam === "milestones" ||
      tabParam === "costs" ||
      tabParam === "files" ||
      tabParam === "nodes"
    ) {
      setActiveDetailTab(tabParam);
    } else if (initialRoute === "project_detail") {
      setActiveDetailTab("overview");
    }
  }, [initialRoute, initialProjectSlug, isAppMode, projects]);

  // Match slug/id for /project/[id] or ensure valid activeProjectId
  useEffect(() => {
    if (initialProjectSlug && projects.length > 0) {
      const found = projects.find(
        (p) =>
          p.slug === initialProjectSlug ||
          p.id === initialProjectSlug ||
          p.identifier.toLowerCase() === initialProjectSlug.toLowerCase()
      );
      if (found) {
        setActiveProjectId(found.id);
        return;
      }
    }
    if (!activeProjectId || !projects.some((p) => p.id === activeProjectId)) {
      if (projects[0]?.id) setActiveProjectId(projects[0].id);
    }
  }, [initialProjectSlug, projects, activeProjectId]);

  useEffect(() => {
    if (!usingLiveBackend) return;
    if (prevWorkspaceIdRef.current && prevWorkspaceIdRef.current !== live.activeWorkspaceId) {
      setSelectedIssueId(null);
      if (route === "project_detail" && !isAppMode) {
        setRoute("projects");
      }
    }
    prevWorkspaceIdRef.current = live.activeWorkspaceId;
  }, [usingLiveBackend, live.activeWorkspaceId, route, isAppMode]);

  const notify = (
    msg: string,
    type: NonNullable<ToastMessage["type"]> = "success"
  ) => addToast({ title: msg, type });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
        return;
      }

      if (e.key === "Escape") {
        setCmdOpen(false);
        setNewIssueOpen(false);
        setSelectedIssueId(null);
        setConnectionModalState(null);
        setMobileMenuOpen(false);
        return;
      }

      if (inInput) return;

      if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setNewIssueOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) || null,
    [issues, selectedIssueId]
  );

  const openIssuesCount = issues.filter(
    (i) => i.status !== "done" && i.status !== "canceled"
  ).length;
  const unreadInboxCount = inboxItems.filter((i) => !i.read).length;

  const activeOperator = useMemo(() => {
    if (!usingLiveBackend) return demoUsers[0];
    return {
      id: live.currentUser.id || "op",
      name: live.currentUser.name || live.currentUser.email || tr("Operator", "Operatore"),
      handle: live.currentUser.username || "operatore",
      initials: getInitials(live.currentUser.name || live.currentUser.email, "OP"),
      role: live.currentUser.role || "Member",
      avatarUrl: live.currentUser.avatarUrl || live.currentUser.avatar || null,
      email: live.currentUser.email,
    };
  }, [usingLiveBackend, live.currentUser, demoUsers, tr]);

  const viewerRoleInWorkspace: AccountRole = usingLiveBackend
    ? ((live.workspace?.role || live.currentUser.role || "member") as AccountRole)
    : "owner";

  const openProfile = (handle: string) => {
    const clean = (handle || "me").replace(/^@+/, "");
    setProfileHandle(clean);
    setSelectedIssueId(null);
    if (isAppMode) {
      router.push(`/u/@${encodeURIComponent(clean)}`);
      return;
    }
    setRoute("profile");
    setMobileMenuOpen(false);
  };

  const handleSaveProfile = (accountId: string, patch: Partial<DemoUser>) => {
    if (usingLiveBackend) {
      const accPatch: Record<string, unknown> = {};
      const keys: Array<keyof DemoUser> = [
        "name",
        "title",
        "department",
        "bio",
        "location",
        "timezone",
        "phone",
        "github",
        "twitter",
        "website",
        "avatarUrl",
        "coverUrl",
        "coverGradient",
        "availabilityStatus",
        "statusText",
      ];
      for (const k of keys) {
        if (patch[k] !== undefined) accPatch[k] = patch[k];
      }
      if (patch.roleLevel !== undefined) accPatch.role = patch.roleLevel;
      live.storeActions.updateAccount(accountId, accPatch);
      return true;
    }
    setDemoUsers((prev) =>
      prev.map((u) =>
        u.id === accountId
          ? {
              ...u,
              ...patch,
              initials: patch.name
                ? getInitials(patch.name, u.initials)
                : u.initials,
            }
          : u
      )
    );
    return true;
  };

  const handleNavigate = (
    nextRoute: DemoRouteId,
    projectId?: string,
    detailTab?: ProjectDetailTab
  ) => {
    if (projectId) setActiveProjectId(projectId);
    if (detailTab) setActiveDetailTab(detailTab);

    if (isAppMode) {
      const desktopStaticOnly = isDesktopApp();
      if (desktopStaticOnly && !externalToolHref) {
        setRoute(nextRoute);
        return;
      }

      if (nextRoute === "inbox") {
        router.push("/inbox");
        return;
      }
      if (nextRoute === "issues") {
        router.push(initialIssuesScope === "mine" ? "/my-issues" : "/issues");
        return;
      }
      if (nextRoute === "projects") {
        router.push("/projects");
        return;
      }
      if (nextRoute === "costs") {
        router.push("/costs");
        return;
      }
      if (nextRoute === "files") {
        router.push("/files");
        return;
      }
      if (nextRoute === "clients") {
        router.push("/clients");
        return;
      }
      if (nextRoute === "nodes") {
        router.push("/nodes");
        return;
      }
      if (nextRoute === "node_builder") {
        if (desktopStaticOnly) {
          router.push("/nodes/new");
          return;
        }
        router.push(
          editingBuilderNodeId && editingBuilderNodeId !== "new"
            ? `/nodes/${encodeURIComponent(editingBuilderNodeId)}`
            : "/nodes/new"
        );
        return;
      }
      if (nextRoute === "settings") {
        router.push(`/settings/${settingsSection}`);
        return;
      }
      if (nextRoute === "project_detail") {
        const targetProj = projects.find((p) => p.id === (projectId || activeProjectId));
        const slugOrId = targetProj?.slug || targetProj?.id || projectId || "default";
        const tabSuffix = detailTab ? `&tab=${detailTab}` : "";
        if (desktopStaticOnly) {
          router.push(`/project/default?project=${encodeURIComponent(slugOrId)}${tabSuffix}`);
          return;
        }
        const qs = detailTab ? `?tab=${detailTab}` : "";
        router.push(`/project/${slugOrId}${qs}`);
        return;
      }
    }

    setRoute(nextRoute);
  };

  const handleSettingsSectionChange = (section: SettingsSectionId) => {
    setSettingsSection(section);
    if (isAppMode && (!isDesktopApp() || externalToolHref)) {
      router.push(`/settings/${section}`);
    }
  };

  const handleSwitchToLocalMode = () => {
    saveCloudConfig({ mode: "local", offlineMode: true });
    useLinearStore.setState({ supabaseStatus: "local" });
    if (isDesktopApp()) {
      useLinearStore.getState().ensureLocalStandaloneWorkspace();
    }
    notify(
      tr(
        "Local Mode (Offline) enabled. Data is saved locally.",
        "Modalita Locale (Offline) attivata. I dati vengono salvati in locale."
      )
    );
  };

  const handleSwitchToCloudMode = async () => {
    if (!hasNetworkConnection()) {
      notify(
        tr(
          "No internet connection. Cannot switch to Cloud now.",
          "Connessione internet assente. Impossibile passare al Cloud ora."
        ),
        "error"
      );
      return;
    }
    if (!isSupabaseConfigured()) {
      if (isDesktopApp()) {
        setDesktopWizardOpen(true);
        return;
      }
      router.push("/login");
      return;
    }
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      router.push("/login");
      return;
    }
    saveCloudConfig({
      mode: "cloud",
      offlineMode: false,
      linkedEmail: session.user.email || null,
    });
    await live.reloadAll();
    notify(tr("Cloud mode connected.", "Modalita Cloud connessa."));
  };

  const handleDemoInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) return;
    setLoginBusy(true);
    setLoginError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) {
        setLoginError(error.message);
        return;
      }
      setOfflinePreview(false);
      await live.reloadAll();
      notify(tr("Signed in. Real workspace connected.", "Accesso effettuato. Workspace reale collegato."));
    } catch {
      setLoginError(tr("Unable to complete sign-in.", "Impossibile completare l'accesso."));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleDemoOAuth = async (provider: "google" | "github" | "discord") => {
    setLoginBusy(true);
    setLoginError(null);
    const result = await signInWithChronoOAuth({
      provider,
      nextPath: "/demo",
    });
    if (!result.ok) {
      setLoginError(result.error || tr("OAuth sign-in failed.", "Accesso OAuth non riuscito."));
      setLoginBusy(false);
      return;
    }
    if (result.redirected) {
      return;
    }
    setOfflinePreview(false);
    await live.reloadAll();
    setLoginBusy(false);
    notify(tr("Signed in. Real workspace connected.", "Accesso effettuato. Workspace reale collegato."));
  };

  const connectPluginMeta = useMemo(() => {
    if (!connectionModalState) return null;
    const fromLive = live.catalog.find((p) => p.id === connectionModalState.provider);
    if (fromLive) return fromLive;
    const pl = plugins.find((p) => p.provider === connectionModalState.provider);
    return {
      id: connectionModalState.provider,
      name: pl?.name || connectionModalState.provider,
      category: "automation",
      description:
        pl?.detail ||
        tr(
          "Configure tool credentials, identifier, and logo.",
          "Configura credenziali, identificativo e logo dello strumento."
        ),
      authType: connectionModalState.provider === "custom_tool" ? "webhook" : "api_key",
      credentialFields:
        connectionModalState.provider === "custom_tool"
          ? [
              {
                name: "apiKeyHeader",
                label: tr(
                  "Authorization / X-API-Key Header Value",
                  "Valore Header Authorization / X-API-Key"
                ),
                type: "password",
                placeholder: tr("Bearer ... or secret", "Bearer ... o secret"),
              },
              {
                name: "hmacSecret",
                label: tr(
                  "HMAC SHA-256 Signature Secret (optional)",
                  "Secret Firma HMAC SHA-256 (opzionale)"
                ),
                type: "password",
                placeholder: "whsec_...",
              },
            ]
          : [
              {
                name: "apiKey",
                label: "API Key / Webhook Secret",
                type: "password",
                placeholder: tr("Enter key or URL", "Inserisci chiave o URL"),
              },
            ],
      configFields:
        connectionModalState.provider === "custom_tool"
          ? [
              { name: "customLogoUrl", label: tr("Custom tool logo", "Logo tool personalizzato"), type: "url" },
              {
                name: "baseUrl",
                label: tr("REST API Base Endpoint", "Endpoint base REST API"),
                type: "url",
                placeholder: tr("https://api.yourdomain.com/v1", "https://api.tuosistema.it/v1"),
              },
              {
                name: "authHeaderName",
                label: tr("Auth header name", "Nome header auth"),
                type: "text",
                defaultValue: "Authorization",
              },
            ]
          : [],
      triggers: [],
      actions: [],
    } as import("@/lib/nodes/types").NodePluginCatalogEntry;
  }, [connectionModalState, live.catalog, plugins, tr]);

  const connectProviderConnections = useMemo<NodeConnection[]>(
    () =>
      connectionModalState
        ? effectiveConnections.filter((c) => c.provider === connectionModalState.provider)
        : [],
    [connectionModalState, effectiveConnections]
  );

  const openNewNodeBuilder = () => {
    setEditingBuilderNodeId("new");
    if (isAppMode && (!isDesktopApp() || externalToolHref)) {
      router.push("/nodes/new");
      return;
    }
    setRoute("node_builder");
  };

  const openEditNodeBuilder = (node: DemoNodeItem) => {
    setEditingBuilderNodeId(node.id);
    if (isAppMode && !isDesktopApp()) {
      router.push(`/nodes/${encodeURIComponent(node.id)}`);
      return;
    }
    setRoute("node_builder");
  };

  const handleTestRunNode = async (nid: string): Promise<void> => {
    if (usingLiveBackend) {
      const run = await live.nodeActions.testRunNode(nid);
      if (run) {
        notify(
          run.status === "success"
            ? tr("Sequence completed.", "Sequenza completata.")
            : run.errorMessage || tr("Execution completed with errors.", "Esecuzione completata con errori."),
          run.status === "success" ? "success" : "error"
        );
      }
      return;
    }
    const target = demoNodes.find((n) => n.id === nid);
    if (!target) return;
    if (demoRunningNodeIds.includes(nid)) return;

    setDemoRunningNodeIds((prev) => [...prev, nid]);
    const runId = `run-${Date.now()}`;
    const stepDur = Math.max(
      180,
      Math.round((target.avgDurationMs || 420) / Math.max(1, target.steps.length))
    );

    const initialSpans = [
      {
        id: `${runId}-sp-0`,
        provider: target.triggerProvider,
        operation: `${target.triggerProvider}.${target.triggerEvent}`,
        startMs: 0,
        durationMs: 18,
        status: "success" as const,
        detail: tr("Trigger started manually", "Trigger avviato manualmente"),
        logs: [`[+0ms] Trigger ${target.triggerProvider}.${target.triggerEvent}`],
      },
      ...target.steps.map((s, idx) => ({
        id: `${runId}-sp-${idx + 1}`,
        provider: s.provider,
        operation: `${s.provider}.${s.action}`,
        startMs: 18 + idx * stepDur,
        durationMs: 0,
        status: (idx === 0 ? "running" : "pending") as "running" | "pending",
        detail:
          idx === 0
            ? tf("Running {label}...", "Esecuzione {label}...", { label: s.label })
            : tr("Waiting in sequence", "In attesa nella sequenza"),
        logs:
          idx === 0
            ? [
                tf("[+18ms] Starting step {n}: {op}", "[+18ms] Avvio step {n}: {op}", {
                  n: idx + 1,
                  op: `${s.provider}.${s.action}`,
                }),
              ]
            : [],
      })),
    ];

    setDemoRuns((prev) => [
      {
        id: runId,
        nodeId: nid,
        nodeName: target.name,
        providers: [target.triggerProvider, ...target.steps.map((s) => s.provider)],
        trigger: `${target.triggerProvider}.${target.triggerEvent}`,
        status: "running",
        durationMs: 18,
        executedAt: tr("Running", "In corso"),
        summary: tr("Sequence running...", "Sequenza in esecuzione..."),
        spans: initialSpans,
      },
      ...prev,
    ]);

    const totalSteps = target.steps.length;
    if (totalSteps === 0) {
      setDemoRunningNodeIds((prev) => prev.filter((id) => id !== nid));
      return;
    }

    target.steps.forEach((_, idx) => {
      setTimeout(() => {
        const elapsedMs = 18 + (idx + 1) * stepDur;
        const isLast = idx === totalSteps - 1;
        setDemoRuns((prev) =>
          prev.map((run) => {
            if (run.id !== runId) return run;
            const nextSpans = run.spans.map((sp, spIdx) => {
              const stepPos = spIdx - 1;
              if (stepPos === idx) {
                return {
                  ...sp,
                  status: "success" as const,
                  durationMs: stepDur,
                  detail: tf("{label} completed (HTTP 200)", "{label} completato (HTTP 200)", {
                    label: target.steps[idx].label,
                  }),
                  logs: [
                    ...(sp.logs || []),
                    tf("[+{ms}ms] Completed in {dur}ms (HTTP 200)", "[+{ms}ms] Completato in {dur}ms (HTTP 200)", {
                      ms: elapsedMs,
                      dur: stepDur,
                    }),
                  ],
                  output: { ok: true, step: idx + 1 },
                };
              }
              if (stepPos === idx + 1) {
                return {
                  ...sp,
                  status: "running" as const,
                  detail: tf("Running {label}...", "Esecuzione {label}...", {
                    label: target.steps[idx + 1].label,
                  }),
                  logs: [
                    tf("[+{ms}ms] Starting step {n}: {op}", "[+{ms}ms] Avvio step {n}: {op}", {
                      ms: elapsedMs,
                      n: idx + 2,
                      op: `${target.steps[idx + 1].provider}.${target.steps[idx + 1].action}`,
                    }),
                  ],
                };
              }
              return sp;
            });
            return {
              ...run,
              status: isLast ? "success" : "running",
              durationMs: elapsedMs,
              executedAt: isLast ? tr("Now", "Adesso") : tr("Running", "In corso"),
              summary: isLast
                ? tr("Manual test completed.", "Test manuale completato.")
                : tf("Step {step}/{total} running...", "Step {step}/{total} in esecuzione...", {
                    step: idx + 2,
                    total: totalSteps,
                  }),
              spans: nextSpans,
            };
          })
        );

        if (isLast) {
          setDemoNodes((prev) =>
            prev.map((n) =>
              n.id === nid ? { ...n, runCount: n.runCount + 1, lastRun: tr("Now", "Adesso") } : n
            )
          );
          setDemoRunningNodeIds((prev) => prev.filter((id) => id !== nid));
          notify(
            tf("Trace recorded: {name} ({ms}ms)", "Traccia registrata: {name} ({ms}ms)", {
              name: target.name,
              ms: elapsedMs,
            })
          );
        }
      }, (idx + 1) * 520);
    });
  };

  const builderInitialNode = useMemo(() => {
    if (!editingBuilderNodeId || editingBuilderNodeId === "new") return null;
    return nodes.find((n) => n.id === editingBuilderNodeId) || null;
  }, [editingBuilderNodeId, nodes]);

  const breadcrumbText = (() => {
    if (externalToolTitle) return externalToolTitle;
    if (route === "projects") return tr("Projects", "Progetti");
    if (route === "issues") {
      return initialIssuesScope === "mine"
        ? tr("My Issues", "Le mie Issue")
        : tr("Issues", "Issue");
    }
    if (route === "nodes") return tr("Nodes & Plugins", "Nodes e Plugin");
    if (route === "node_builder") {
      return editingBuilderNodeId && editingBuilderNodeId !== "new"
        ? builderInitialNode?.name || tr("Edit workflow", "Modifica flusso")
        : tr("New workflow", "Nuovo flusso");
    }
    if (route === "costs") return tr("Costs & DDT", "Costi e DDT");
    if (route === "files") return tr("Files", "Files");
    if (route === "clients") return tr("Clients", "Clienti");
    if (route === "inbox") return tr("Inbox", "Inbox");
    if (route === "settings") return tr("Settings", "Impostazioni");
    if (route === "profile") return tr("Profile", "Profilo");
    if (route === "project_detail" && currentProject) return currentProject.name;
    return tr("Workspace", "Workspace");
  })();

  const showHeaderNewIssue =
    !externalToolHref &&
    (route === "projects" ||
      route === "project_detail" ||
      route === "issues" ||
      route === "inbox");

  const workspaceOptions = useMemo(
    () =>
      live.workspaces.map((ws) => ({
        value: ws.id,
        label: ws.name,
        icon: (
          <WorkspaceIcon
            icon={ws.icon}
            iconBg={ws.iconBg}
            iconColor={ws.iconColor}
            logoUrl={ws.logoUrl}
            name={ws.name}
            size="xs"
          />
        ),
      })),
    [live.workspaces]
  );

  // When on standalone /demo without session and without offlinePreview opt-in -> crisp auth gate
  const awaitingStandaloneAuth = !isAppMode && !live.authChecked && !offlinePreview;
  const showAuthGate = !isAppMode && live.authChecked && !live.isAuthenticated && !offlinePreview;

  return (
    <div className="chrono-rework-shell h-screen w-screen overflow-hidden flex text-[var(--rw-text-primary)]">
      {!showAuthGate && !awaitingStandaloneAuth && (!showDesktopWizard || setupCompleted) && (
        <DemoSidebar
          activeRoute={
            externalToolHref
              ? "projects"
              : route === "node_builder"
                ? "nodes"
                : route
          }
          activeProjectId={currentProject?.id || activeProjectId}
          activeDetailTab={activeDetailTab}
          projects={projects}
          openIssueCount={openIssuesCount}
          nodeCount={nodes.length}
          clientCount={effectiveClients.length}
          fileCount={effectiveAssets.length}
          inboxCount={unreadInboxCount}
          workspaceName={
            usingLiveBackend
              ? live.workspace?.name || tr("Workspace", "Workspace")
              : tr("Local preview", "Anteprima locale")
          }
          activeWorkspace={usingLiveBackend ? live.workspace : null}
          activeOperator={activeOperator}
          toolLinks={isAppMode ? appToolLinks : undefined}
          activeToolHref={externalToolHref || null}
          onNavigateToolHref={isAppMode ? (href) => router.push(href) : undefined}
          onNavigate={handleNavigate}
          onOpenCommand={() => setCmdOpen(true)}
          onOpenNewIssue={() => setNewIssueOpen(true)}
          onOpenProfile={() => openProfile(activeOperator.handle || "me")}
          connectionModeLabel={connectionBanner.label}
          connectionTone={connectionBanner.tone}
          onOpenConnectionSettings={() => {
            setSettingsSection("database");
            handleNavigate("settings");
          }}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Right Raised Workbench Sheet inside Dark Shell Frame */}
      <div className="flex-1 min-w-0 h-full lg:py-2.5 lg:pr-2.5 flex">
        <main className="flex-1 min-w-0 h-full flex flex-col bg-[var(--rw-bg-canvas)] rw-workbench-sheet overflow-hidden">
          {awaitingStandaloneAuth ? (
            <div className="flex-1 flex items-center justify-center text-[12.5px] text-[#9ea4b0]">
              {tr("Checking workspace session...", "Verifica sessione workspace...")}
            </div>
          ) : showDesktopWizard ? (
            <DesktopOnboardingWizard
              isReconfigure={desktopWizardOpen && setupCompleted}
              onDismiss={
                desktopWizardOpen && setupCompleted
                  ? () => setDesktopWizardOpen(false)
                  : undefined
              }
              onComplete={({ mode, openLogin }) => {
                setSetupCompleted(true);
                setDesktopWizardOpen(false);
                if (mode === "local") {
                  useLinearStore.setState({ supabaseStatus: "local" });
                  useLinearStore.getState().ensureLocalStandaloneWorkspace();
                  notify(
                    tr(
                      "Desktop configured in Local SQLite mode.",
                      "Desktop configurato in modalita SQLite Locale."
                    )
                  );
                } else {
                  void live.reloadAll();
                  if (openLogin) {
                    router.push("/login");
                    return;
                  }
                  useLinearStore.getState().ensureLocalStandaloneWorkspace();
                  notify(
                    tr(
                      "Instance endpoints saved cleanly.",
                      "Endpoint istanza salvati correttamente."
                    )
                  );
                }
              }}
            />
          ) : showAuthGate ? (
            <div className="flex-1 overflow-y-auto chrono-rework-scroll p-6 md:p-12 flex items-center justify-center">
              <div className="w-full max-w-[440px] rw-squircle-card p-6 sm:p-7 flex flex-col gap-5">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rw-squircle-badge bg-[#191b22] border border-[#2d303b] flex items-center justify-center shrink-0">
                    <img src="/chrono-icon.svg" alt="" className="w-4 h-4" />
                  </span>
                  <div className="flex flex-col">
                    <h1 className="rw-font-display text-[17px] font-semibold text-[#f1f3f5]">
                      {tr("Connect your live workspace", "Collega il workspace reale")}
                    </h1>
                    <span className="text-[12px] text-[#9ea4b0]">
                      {tr(
                        "Sign in to load projects, issues, costs, and Nodes from Supabase.",
                        "Accedi per caricare progetti, issue, costi e Nodes da Supabase."
                      )}
                    </span>
                  </div>
                </div>

                {loginError && (
                  <div className="rw-squircle-control px-3 py-2 border border-rose-500/35 bg-rose-500/10 text-[12px] text-rose-300">
                    {loginError}
                  </div>
                )}

                <form onSubmit={handleDemoInlineLogin} className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1 text-[12px]">
                    <span className="text-[#9ea4b0]">Email</span>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder={tr("name@company.com", "nome@azienda.it")}
                      className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[12px]">
                    <span className="text-[#9ea4b0]">Password</span>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={tr("Chrono account password", "Password account Chrono")}
                      className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="h-[34px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer mt-1"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>
                      {loginBusy
                        ? tr("Signing in...", "Accesso in corso...")
                        : tr("Sign in to live data", "Accedi ai dati reali")}
                    </span>
                  </button>
                </form>

                <div className="grid grid-cols-3 gap-2">
                  {(["google", "github", "discord"] as const).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      disabled={loginBusy}
                      onClick={() => void handleDemoOAuth(prov)}
                      className="h-[30px] rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[12px] text-[#d4d8e0] capitalize cursor-pointer"
                    >
                      {prov}
                    </button>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between gap-3 text-[11.5px] text-[#6c727f]">
                  <span>
                    {tr(
                      "Want to evaluate the UI layout without credentials?",
                      "Vuoi solo valutare il layout UI senza credenziali?"
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOfflinePreview(true)}
                    className="text-[#d4d8e0] hover:text-white underline underline-offset-4 cursor-pointer shrink-0"
                  >
                    {tr("Offline preview", "Anteprima offline")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Unified 44px Header (Zero horizontal divider bar) */}
              <header className="h-[44px] px-4 md:px-6 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(true)}
                    aria-label={tr("Open navigation", "Apri navigazione")}
                    className="lg:hidden w-8 h-8 rw-squircle-control border border-[#262932] flex items-center justify-center text-[#9ea4b0] hover:text-white cursor-pointer"
                  >
                    <Menu className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2 text-[12px] text-[#6c727f] min-w-0">
                    {usingLiveBackend && workspaceOptions.length > 1 ? (
                      <div className="hidden sm:block">
                        <CompactDropdown
                          options={workspaceOptions}
                          value={live.activeWorkspaceId}
                          onChange={(wsId) => void live.storeActions.switchWorkspace(wsId, router)}
                          triggerClassName="min-h-[1.625rem] px-2 border-transparent bg-transparent hover:bg-[#1c1e25] text-[#d4d8e0]"
                        />
                      </div>
                    ) : (
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-[#d4d8e0]">
                        {usingLiveBackend && live.workspace && (
                          <WorkspaceIcon
                            icon={live.workspace.icon}
                            iconBg={live.workspace.iconBg}
                            iconColor={live.workspace.iconColor}
                            logoUrl={live.workspace.logoUrl}
                            name={live.workspace.name}
                            size="xs"
                          />
                        )}
                        <span>
                          {usingLiveBackend
                            ? live.workspace?.name || tr("Workspace", "Workspace")
                            : tr("Local preview", "Anteprima locale")}
                        </span>
                      </span>
                    )}
                    <span className="hidden sm:inline">/</span>
                    {!externalToolHref && route === "project_detail" && currentProject && (
                      <ProjectSquircleBadge
                        iconKey={currentProject.iconKey}
                        icon={currentProject.icon}
                        iconBg={currentProject.iconBg}
                        iconColor={currentProject.iconColor}
                        size="xs"
                      />
                    )}
                    <span className="text-[#f1f3f5] font-medium truncate">{breadcrumbText}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {desktopUpdateNotice?.available && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsSection("database");
                        handleNavigate("settings");
                      }}
                      title={tr("Open update details in Desktop Settings", "Apri dettagli aggiornamento nelle Impostazioni Desktop")}
                      className="h-[26px] px-2.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>
                        {tf("Update v{version}", "Aggiorna v{version}", {
                          version: desktopUpdateNotice.version || "",
                        })}
                      </span>
                    </button>
                  )}

                  {offlinePreview && !live.isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => setOfflinePreview(false)}
                      className="h-[26px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[11px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>{tr("Sign in to live data", "Accedi dati reali")}</span>
                    </button>
                  )}

                  {usingLiveBackend && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isOfflineLocal) {
                          setSettingsSection("database");
                          handleNavigate("settings");
                          return;
                        }
                        void live.reloadAll();
                      }}
                      title={connectionBanner.label}
                      className="hidden sm:inline-flex h-[26px] px-2.5 rw-squircle-control text-[11px] text-[#9ea4b0] hover:text-white hover:bg-[#1c1e25] items-center gap-1.5 cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "w-1.5 h-1.5 rounded-full shrink-0",
                          connectionBanner.tone === "cloud"
                            ? "bg-emerald-400"
                            : connectionBanner.tone === "offline"
                              ? "bg-amber-400"
                              : "bg-[#9ea4b0]"
                        )}
                      />
                      <span>
                        {isOfflineLocal
                          ? tr("Local", "Locale")
                          : live.supabaseStatus === "connected"
                            ? tr("Cloud", "Cloud")
                            : tr("Offline", "Offline")}
                      </span>
                      {!isOfflineLocal && (
                        <RefreshCw
                          className={cn(
                            "w-3 h-3",
                            (live.loadingRemoteExtras || live.revalidatingExtras) && "animate-spin"
                          )}
                        />
                      )}
                    </button>
                  )}

                  {showHeaderNewIssue && (
                    <button
                      type="button"
                      onClick={() => setNewIssueOpen(true)}
                      className="h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-[12px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <PenSquare className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{tr("New issue", "Nuova issue")}</span>
                      <KbdHint className="hidden sm:inline-flex">C</KbdHint>
                    </button>
                  )}
                </div>
              </header>

              {/* Active Workspace Canvas */}
              <div className="flex-1 min-h-0 overflow-hidden">
                {externalToolChildren ? (
                  <div className="rw-utility-page h-full overflow-y-auto chrono-rework-scroll px-4 md:px-6 pb-10">
                    {externalToolChildren}
                  </div>
                ) : route === "projects" ? (
                  <DemoProjectsView
                    projects={projects}
                    issues={issues}
                    users={users}
                    clients={effectiveClients}
                    activeOperatorId={activeOperator.id}
                    supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
                    onOpenProject={(pid) => handleNavigate("project_detail", pid, "overview")}
                    onRequestNewClient={() => setQuickClientModalOpen(true)}
                    onCreateProject={(proj) => {
                      if (usingLiveBackend) {
                        const created = live.storeActions.createProject({
                          name: proj.name,
                          summary: proj.summary,
                          description: proj.description || "",
                          status: proj.status,
                          priority: proj.priority,
                          leadId: proj.leadId || activeOperator.id,
                          clientId: proj.clientId ?? null,
                          clientIds: proj.clientIds ?? (proj.clientId ? [proj.clientId] : []),
                          coverUrl: proj.coverUrl,
                          coverGradient: proj.coverGradient ?? null,
                          icon: proj.icon ?? undefined,
                          iconBg: proj.iconBg ?? undefined,
                          iconColor: proj.iconColor ?? undefined,
                          targetDate: proj.targetDate && proj.targetDate !== "-" ? proj.targetDate : null,
                          repoUrl: proj.repoUrl,
                          links: proj.links,
                        });
                        setActiveProjectId(created.id);
                        notify(tf('Project "{name}" saved.', 'Progetto "{name}" salvato.', { name: proj.name }));
                        return;
                      }
                      setDemoProjects((prev) => [proj, ...prev]);
                      setActiveProjectId(proj.id);
                      notify(tf("Created project {id}", "Creato progetto {id}", { id: proj.identifier }));
                    }}
                  />
                ) : route === "issues" ? (
                  <DemoIssuesView
                    issues={issues}
                    projects={projects}
                    users={users}
                    currentUserId={activeOperator.id}
                    defaultScope={initialIssuesScope}
                    onSelectIssue={setSelectedIssueId}
                    onUpdateIssue={(id, patch) => {
                      if (usingLiveBackend) {
                        if (patch.status && Object.keys(patch).length === 1) {
                          live.storeActions.moveIssueToStatus(id, patch.status);
                          return;
                        }
                        const mappedAssignee =
                          patch.assigneeId !== undefined
                            ? users.find((u) => u.id === patch.assigneeId)
                            : undefined;
                        live.storeActions.updateIssue(id, {
                          ...patch,
                          ...(patch.assigneeId !== undefined
                            ? {
                                assignee: mappedAssignee
                                  ? {
                                      id: mappedAssignee.id,
                                      name: mappedAssignee.name,
                                      username: mappedAssignee.handle,
                                      email: mappedAssignee.email || "",
                                      avatarUrl: mappedAssignee.avatarUrl || undefined,
                                    }
                                  : null,
                              }
                            : {}),
                        });
                        return;
                      }
                      setDemoIssues((prev) =>
                        prev.map((i) => (i.id === id ? { ...i, ...patch } : i))
                      );
                    }}
                    onQuickCreateIssue={(iss) => {
                      if (usingLiveBackend) {
                        const created = live.storeActions.createIssue({
                          title: iss.title,
                          description: iss.description,
                          status: iss.status,
                          priority: iss.priority,
                          projectId: iss.projectId,
                          assigneeId: iss.assigneeId,
                          labels: iss.label ? [iss.label] : [],
                        });
                        notify(tf("Issue {id} saved.", "Issue {id} salvata.", { id: created.identifier }));
                        return;
                      }
                      setDemoIssues((prev) => [iss, ...prev]);
                      notify(tf("Issue {id} added.", "Issue {id} aggiunta.", { id: iss.identifier }));
                    }}
                    onOpenNewIssue={() => setNewIssueOpen(true)}
                  />
                ) : route === "project_detail" && currentProject ? (
                  <DemoProjectDetailView
                    project={currentProject}
                    allProjects={projects}
                    clients={effectiveClients}
                    supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
                    activeTab={activeDetailTab}
                    onChangeTab={setActiveDetailTab}
                    issues={issues}
                    costs={costs}
                    assets={effectiveAssets}
                    storageProviderLabel={storageProviderLabel}
                    assetsMissingTable={usingLiveBackend ? live.assetsMissingTable : false}
                    nodes={nodes}
                    users={users}
                    onUploadAsset={handleUploadProjectAsset}
                    onGetAssetUrl={handleGetProjectAssetUrl}
                    onUpdateAsset={handleUpdateProjectAsset}
                    onDeleteAsset={handleDeleteProjectAsset}
                    onGetAssetVersions={handleGetProjectAssetVersions}
                    onRestoreAssetVersion={handleRestoreProjectAssetVersion}
                    onOpenProject={(pid) => handleNavigate("project_detail", pid, activeDetailTab)}
                    onRequestNewClient={() => setQuickClientModalOpen(true)}
                    onUpdateProject={(patch) => {
                      if (usingLiveBackend) {
                        const nextLeadId = patch.leadId ?? currentProject.leadId;
                        const memberUpdateRequested =
                          patch.memberIds !== undefined ||
                          patch.projectMembers !== undefined ||
                          patch.leadId !== undefined;
                        const memberRows = memberUpdateRequested
                          ? Array.from(
                              new Set([
                                ...(patch.memberIds ??
                                  (patch.projectMembers ?? currentProject.projectMembers ?? []).map(
                                    (member) => member.accountId
                                  )),
                                ...(currentProject.leadId ? [currentProject.leadId] : []),
                                ...(nextLeadId ? [nextLeadId] : []),
                              ])
                            ).map((accountId) => {
                              const oldRole =
                                (patch.projectMembers ?? currentProject.projectMembers ?? []).find(
                                  (member) => member.accountId === accountId
                                )?.role;
                              return {
                                accountId,
                                role:
                                  accountId === nextLeadId
                                    ? "lead"
                                    : accountId === currentProject.leadId && oldRole === "lead"
                                      ? "member"
                                      : oldRole || "member",
                              };
                            })
                          : undefined;
                        live.storeActions.updateProject(currentProject.id, {
                          ...patch,
                          icon: patch.icon ?? undefined,
                          iconBg: patch.iconBg ?? undefined,
                          iconColor: patch.iconColor ?? undefined,
                          ...(memberRows ? { projectMembers: memberRows } : {}),
                          members: patch.memberIds
                            ? users
                                .filter((u) => patch.memberIds!.includes(u.id))
                                .map((u) => ({
                                  id: u.id,
                                  name: u.name,
                                  username: u.handle,
                                  email: u.email || "",
                                  avatarUrl: u.avatarUrl || undefined,
                                }))
                            : undefined,
                        });
                        notify(tr("Project updated.", "Progetto aggiornato."));
                        return;
                      }
                      setDemoProjects((prev) =>
                        prev.map((p) => (p.id === currentProject.id ? { ...p, ...patch } : p))
                      );
                    }}
                    onAddProjectUpdate={(body, status) => {
                      if (usingLiveBackend) {
                        live.storeActions.addProjectUpdate(currentProject.id, body, status);
                        return;
                      }
                      setDemoProjects((prev) =>
                        prev.map((p) =>
                          p.id === currentProject.id
                            ? {
                                ...p,
                                updates: [
                                  {
                                    id: `upd-${Date.now()}`,
                                    body,
                                    status,
                                    projectId: currentProject.id,
                                    authorId: activeOperator.id,
                                    source: "user",
                                    createdAt: new Date().toISOString(),
                                  },
                                  ...(p.updates || []),
                                ],
                              }
                            : p
                        )
                      );
                    }}
                    onToggleMilestone={(msId) => {
                      if (usingLiveBackend) {
                        live.storeActions.toggleMilestone(currentProject.id, msId);
                        return;
                      }
                      setDemoProjects((prev) =>
                        prev.map((p) =>
                          p.id === currentProject.id
                            ? {
                                ...p,
                                milestones: p.milestones.map((m) =>
                                  m.id === msId ? { ...m, completed: !m.completed } : m
                                ),
                              }
                            : p
                        )
                      );
                    }}
                    onAddMilestone={(msName, targetDate) => {
                      if (usingLiveBackend) {
                        live.storeActions.addMilestone(currentProject.id, {
                          name: msName,
                          targetDate,
                          completed: false,
                        });
                        notify(tr("Milestone added.", "Milestone aggiunta."));
                        return;
                      }
                      setDemoProjects((prev) =>
                        prev.map((p) =>
                          p.id === currentProject.id
                            ? {
                                ...p,
                                milestones: [
                                  ...p.milestones,
                                  {
                                    id: `ms-${Date.now()}`,
                                    name: msName,
                                    targetDate: targetDate || "-",
                                    completed: false,
                                  },
                                ],
                              }
                            : p
                        )
                      );
                    }}
                    onOpenIssue={setSelectedIssueId}
                    onCreateCost={async (newCost) => {
                      if (usingLiveBackend) {
                        notify(tr("Entry recorded.", "Voce registrata."));
                        try {
                          await live.costActions.createCost(newCost);
                        } catch (err: unknown) {
                          notify(
                            err instanceof Error ? err.message : tr("Error recording cost.", "Errore registrazione costo."),
                            "error"
                          );
                        }
                        return;
                      }
                      setDemoCosts((prev) => [
                        {
                          ...newCost,
                          id: `cost-${Date.now()}`,
                          docStatus: "draft",
                          date: "2026-12-26",
                        },
                        ...prev,
                      ]);
                      notify(tr("Entry recorded.", "Voce registrata."));
                    }}
                    onDeleteCost={async (costId) => {
                      if (usingLiveBackend) {
                        notify(tr("Entry deleted.", "Voce eliminata."));
                        try {
                          await live.costActions.deleteCost(costId);
                        } catch (err: unknown) {
                          notify(
                            err instanceof Error ? err.message : tr("Error deleting entry.", "Errore eliminazione voce."),
                            "error"
                          );
                        }
                        return;
                      }
                      setDemoCosts((prev) => prev.filter((c) => c.id !== costId));
                    }}
                    onExportFattureInCloud={async (ids) => {
                      if (usingLiveBackend) {
                        const res = await live.costActions.exportDdt({
                          projectId: currentProject.id,
                          costIds: ids,
                          mode: "fatture_in_cloud",
                          clientId:
                            currentProject.clientIds?.[0] ||
                            currentProject.clientId ||
                            null,
                        });
                        notify(res.message, res.ok ? "success" : "error");
                        return;
                      }
                      setDemoCosts((prev) =>
                        prev.map((c) =>
                          ids.includes(c.id)
                            ? {
                                ...c,
                                docStatus: "synced",
                                docNumber: tr("FIC-DRAFT-412", "FIC-BOZZA-412"),
                              }
                            : c
                        )
                      );
                      notify(tr("DDT draft sent to Fatture in Cloud.", "Bozza DDT inviata a Fatture in Cloud."));
                    }}
                    onExportDdtPdf={async (ids) => {
                      if (usingLiveBackend) {
                        const res = await live.costActions.exportDdt({
                          projectId: currentProject.id,
                          costIds: ids,
                          mode: "internal_pdf",
                          clientId:
                            currentProject.clientIds?.[0] ||
                            currentProject.clientId ||
                            null,
                        });
                        notify(res.message, res.ok ? "success" : "error");
                        return;
                      }
                      notify(tr("DDT draft generated.", "Bozza DDT generata."));
                    }}
                    onNotify={notify}
                    onNavigateNodes={() => handleNavigate("nodes")}
                  />
                ) : route === "costs" ? (
                  <DemoCostsView
                    costs={costs}
                    projects={projects}
                    clients={effectiveClients}
                    onOpenProject={(pid) => handleNavigate("project_detail", pid, "costs")}
                    onRequestNewClient={() => setQuickClientModalOpen(true)}
                    onCreateCost={async (newCost) => {
                      if (usingLiveBackend) {
                        notify(tr("Entry recorded.", "Voce registrata."));
                        try {
                          await live.costActions.createCost(newCost);
                        } catch (err: unknown) {
                          notify(
                            err instanceof Error ? err.message : tr("Error recording entry.", "Errore registrazione."),
                            "error"
                          );
                        }
                        return;
                      }
                      setDemoCosts((prev) => [
                        {
                          ...newCost,
                          id: `cost-${Date.now()}`,
                          docStatus: "draft",
                          date: "2026-12-26",
                        },
                        ...prev,
                      ]);
                      notify(tr("Entry recorded.", "Voce registrata."));
                    }}
                    onDeleteCost={async (costId) => {
                      if (usingLiveBackend) {
                        notify(tr("Entry deleted.", "Voce eliminata."));
                        try {
                          await live.costActions.deleteCost(costId);
                        } catch (err: unknown) {
                          notify(
                            err instanceof Error ? err.message : tr("Error deleting entry.", "Errore eliminazione voce."),
                            "error"
                          );
                        }
                        return;
                      }
                      setDemoCosts((prev) => prev.filter((c) => c.id !== costId));
                    }}
                    onExportFattureInCloud={async (projectId, ids) => {
                      if (usingLiveBackend) {
                        const linkedProj = projects.find((p) => p.id === projectId);
                        const linkedCost = costs.find((c) => ids.includes(c.id) && c.clientId);
                        const res = await live.costActions.exportDdt({
                          projectId,
                          costIds: ids,
                          mode: "fatture_in_cloud",
                          clientId:
                            linkedCost?.clientId ||
                            linkedProj?.clientIds?.[0] ||
                            linkedProj?.clientId ||
                            null,
                        });
                        notify(res.message, res.ok ? "success" : "error");
                        return;
                      }
                      setDemoCosts((prev) =>
                        prev.map((c) =>
                          ids.includes(c.id)
                            ? {
                                ...c,
                                docStatus: "synced",
                                docNumber: tr("FIC-DRAFT-412", "FIC-BOZZA-412"),
                              }
                            : c
                        )
                      );
                      notify(tr("DDT draft sent.", "Bozza DDT inviata."));
                    }}
                    onExportDdtPdf={async (projectId, ids) => {
                      if (usingLiveBackend) {
                        const linkedProj = projects.find((p) => p.id === projectId);
                        const linkedCost = costs.find((c) => ids.includes(c.id) && c.clientId);
                        const res = await live.costActions.exportDdt({
                          projectId,
                          costIds: ids,
                          mode: "internal_pdf",
                          clientId:
                            linkedCost?.clientId ||
                            linkedProj?.clientIds?.[0] ||
                            linkedProj?.clientId ||
                            null,
                        });
                        notify(res.message, res.ok ? "success" : "error");
                        return;
                      }
                      notify(tr("DDT draft generated.", "Bozza DDT generata."));
                    }}
                  />
                ) : route === "files" ? (
                  <DemoFilesHubView
                    projects={projects}
                    assets={effectiveAssets}
                    issues={issues}
                    clients={effectiveClients}
                    storageStatus={usingLiveBackend ? live.assetsStorageStatus : null}
                    missingTable={usingLiveBackend ? live.assetsMissingTable : false}
                    canMigrateToR2={
                      usingLiveBackend &&
                      (viewerRoleInWorkspace === "owner" || viewerRoleInWorkspace === "admin")
                    }
                    onUploadAsset={handleUploadProjectAsset}
                    onGetAssetUrl={handleGetProjectAssetUrl}
                    onDeleteAsset={handleDeleteProjectAsset}
                    onGetAssetVersions={handleGetProjectAssetVersions}
                    onRestoreAssetVersion={handleRestoreProjectAssetVersion}
                    onMigrateToR2={usingLiveBackend ? live.assetActions.migrateToR2 : undefined}
                    onOpenProject={(pid) => handleNavigate("project_detail", pid, "files")}
                    onOpenIssue={(issId) => setSelectedIssueId(issId)}
                    onNotify={notify}
                  />
                ) : route === "clients" ? (
                  <DemoClientsView
                    clients={effectiveClients}
                    projects={projects}
                    costs={costs}
                    supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
                    isLiveBackend={usingLiveBackend}
                    activeWorkspaceId={usingLiveBackend ? live.activeWorkspaceId : "ws-demo"}
                    missingTable={usingLiveBackend ? live.clientsMissingTable : false}
                    onSaveClient={handleSaveClient}
                    onDeleteClient={handleDeleteClient}
                    onImportFattureInCloud={handleImportFicClients}
                    onOpenProject={(pid) => handleNavigate("project_detail", pid, "overview")}
                    selectedClientId={isAppMode ? initialClientId || null : selectedClientId}
                    onOpenClient={(clientId) => {
                      if (isAppMode && !isDesktopApp()) {
                        router.push(
                          clientId
                            ? `/clients/${encodeURIComponent(clientId)}`
                            : "/clients"
                        );
                        return;
                      }
                      setSelectedClientId(clientId);
                    }}
                  />
                ) : route === "nodes" ? (
                  usingLiveBackend && live.loadingRemoteExtras && nodes.length === 0 ? (
                    <div className="h-full overflow-y-auto chrono-rework-scroll px-5 md:px-7 pt-2 pb-10">
                      <div className="w-full max-w-[1260px] flex flex-col gap-5">
                        <span className="rw-font-display text-[17px] font-semibold text-[#f1f3f5]">
                          {tr("Nodes & Plugins", "Nodes e Plugin")}
                        </span>
                        <SkeletonCardGrid count={6} />
                      </div>
                    </div>
                  ) : (
                    <DemoNodesView
                      nodes={nodes}
                      plugins={plugins}
                      connections={effectiveConnections}
                      runs={runs}
                      projects={projects}
                      catalog={live.catalog}
                      dedicatedKeyConfigured={usingLiveBackend ? live.dedicatedKeyConfigured : null}
                      busyRunNodeId={effectiveRunningNodeIds[0] || null}
                      runningNodeIds={effectiveRunningNodeIds}
                      createdInboundInfo={usingLiveBackend ? live.createdInboundInfo : null}
                      onDismissInboundInfo={live.dismissInboundInfo}
                      onOpenNewNode={openNewNodeBuilder}
                      onEditNode={openEditNodeBuilder}
                      onToggleNode={(nid) => {
                        if (usingLiveBackend) {
                          void live.nodeActions.toggleNode(nid);
                          return;
                        }
                        setDemoNodes((prev) =>
                          prev.map((n) => (n.id === nid ? { ...n, enabled: !n.enabled } : n))
                        );
                      }}
                      onDeleteNode={(nid) => {
                        if (usingLiveBackend) {
                          notify(tr("Node removed.", "Node rimosso."));
                          void live.nodeActions.deleteNode(nid).catch((err: unknown) => {
                            notify(
                              err instanceof Error ? err.message : tr("Error removing Node.", "Errore rimozione Node."),
                              "error"
                            );
                          });
                          return;
                        }
                        setDemoNodes((prev) => prev.filter((n) => n.id !== nid));
                        notify(tr("Node removed.", "Node rimosso."));
                      }}
                      onTestRunNode={(nid) => {
                        void handleTestRunNode(nid);
                      }}
                      onConnectPlugin={(pid) => {
                        setConnectionModalState({ provider: pid as NodeProviderId });
                      }}
                      onAddPluginConnection={(pid) => {
                        setConnectionModalState({ provider: pid });
                      }}
                      onImportWorkflows={async (importedWorkflows) => {
                        if (!usingLiveBackend) {
                          setDemoNodes((prev) => [...importedWorkflows, ...prev]);
                          return;
                        }

                        let importedCount = 0;
                        try {
                          for (const workflow of importedWorkflows) {
                            const created = await live.nodeActions.createNode(workflow);
                            if (!created) {
                              throw new Error(
                                tf('Workflow "{name}" could not be saved.', 'Il workflow "{name}" non è stato salvato.', {
                                  name: workflow.name,
                                })
                              );
                            }
                            importedCount += 1;
                          }
                        } catch (error) {
                          const reason =
                            error instanceof Error
                              ? error.message
                              : tr("Error during save.", "Errore durante il salvataggio.");
                          throw new Error(
                            importedCount > 0
                              ? tf(
                                  "Partial import: {done} of {total} workflows saved. {reason}",
                                  "Importazione parziale: {done} di {total} workflow salvati. {reason}",
                                  {
                                    done: importedCount,
                                    total: importedWorkflows.length,
                                    reason,
                                  }
                                )
                              : reason
                          );
                        }
                      }}
                      onConfigureConnection={(conn) => {
                        setConnectionModalState({ provider: conn.provider, connection: conn });
                      }}
                      onDuplicateConnection={(conn) => {
                        setConnectionModalState({ provider: conn.provider, cloneFrom: conn });
                      }}
                      onDeleteConnection={async (connId) => {
                        if (usingLiveBackend) {
                          notify(tr("Configuration removed.", "Configurazione rimossa."));
                          try {
                            await live.nodeActions.deleteConnection(connId);
                          } catch (err: unknown) {
                            notify(
                              err instanceof Error
                                ? err.message
                                : tr("Error removing configuration.", "Errore rimozione configurazione."),
                              "error"
                            );
                          }
                          return;
                        }
                        setDemoConnections((prev) => prev.filter((c) => c.id !== connId));
                        notify(tr("Configuration removed.", "Configurazione rimossa."));
                      }}
                    />
                  )
                ) : route === "node_builder" ? (
                  usingLiveBackend &&
                  editingBuilderNodeId &&
                  editingBuilderNodeId !== "new" &&
                  live.loadingRemoteExtras &&
                  !builderInitialNode ? (
                    <div className="h-full overflow-y-auto chrono-rework-scroll px-5 md:px-7 pt-4 pb-10">
                      <div className="w-full max-w-[1160px]">
                        <SkeletonCardGrid count={3} />
                      </div>
                    </div>
                  ) : (
                    <DemoWorkflowBuilderView
                      mode={
                        editingBuilderNodeId && editingBuilderNodeId !== "new" ? "edit" : "create"
                      }
                      initialNode={builderInitialNode}
                      projects={projects}
                      connections={effectiveConnections}
                      catalog={live.catalog}
                      workspaceId={usingLiveBackend ? live.activeWorkspaceId : null}
                      onBack={() => handleNavigate("nodes")}
                      onSave={async (draft, isNew) => {
                        if (usingLiveBackend) {
                          if (isNew) {
                            const ok = await live.nodeActions.createNode(draft);
                            if (!ok) {
                              throw new Error(tr("Failed to create Node.", "Creazione Node non riuscita."));
                            }
                            notify(tf('Node "{name}" saved.', 'Node "{name}" salvato.', { name: draft.name }));
                          } else {
                            const ok = await live.nodeActions.updateNode(draft);
                            if (!ok) {
                              throw new Error(tr("Failed to update Node.", "Aggiornamento Node non riuscito."));
                            }
                            notify(tf('Node "{name}" updated.', 'Node "{name}" aggiornato.', { name: draft.name }));
                          }
                          handleNavigate("nodes");
                          return;
                        }
                        if (isNew) {
                          setDemoNodes((prev) => [draft, ...prev]);
                          notify(tf('Node "{name}" enabled.', 'Node "{name}" attivato.', { name: draft.name }));
                        } else {
                          setDemoNodes((prev) =>
                            prev.map((n) => (n.id === draft.id ? draft : n))
                          );
                          notify(tf('Node "{name}" updated.', 'Node "{name}" aggiornato.', { name: draft.name }));
                        }
                        handleNavigate("nodes");
                      }}
                      onTestRun={handleTestRunNode}
                      onOpenAddConnection={(provider) => {
                        setConnectionModalState({ provider });
                      }}
                      onNotify={(msg, tone) =>
                        notify(
                          msg,
                          tone === "error" ? "error" : tone === "info" ? "info" : "success"
                        )
                      }
                    />
                  )
                ) : route === "inbox" ? (
                  <DemoInboxView
                    items={inboxItems}
                    onMarkAllRead={
                      usingLiveBackend
                        ? () => void live.inboxActions.markNotificationsRead()
                        : () => setDemoInboxReadMap({ "in-1": true, "in-2": true, "in-3": true })
                    }
                    onSelectItem={(item) => {
                      if (usingLiveBackend) {
                        void live.inboxActions.markNotificationsRead(item.id);
                      } else {
                        setDemoInboxReadMap((prev) => ({ ...prev, [item.id]: true }));
                      }
                      if (isAppMode && item.href) {
                        router.push(item.href);
                        return;
                      }
                      handleNavigate(item.targetRoute, item.projectId);
                    }}
                  />
                ) : route === "profile" ? (
                  <DemoProfileView
                    targetHandle={profileHandle}
                    users={users}
                    activeOperator={activeOperator}
                    viewerRoleInWorkspace={viewerRoleInWorkspace}
                    workspaceName={
                      usingLiveBackend
                        ? live.workspace?.name || tr("Workspace", "Workspace")
                        : tr("Local preview", "Anteprima locale")
                    }
                    workspaceId={usingLiveBackend ? live.activeWorkspaceId : undefined}
                    isLiveBackend={usingLiveBackend}
                    projects={projects}
                    issues={issues}
                    supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
                    timelineEvents={usingLiveBackend ? live.timelineEvents : []}
                    onOpenProject={(pid) => handleNavigate("project_detail", pid, "overview")}
                    onOpenIssue={setSelectedIssueId}
                    onOpenNewIssue={() => setNewIssueOpen(true)}
                    onNavigateProfile={openProfile}
                    onBackToProjects={() => handleNavigate("projects")}
                    onSaveProfile={handleSaveProfile}
                    onRemoveMember={(accountId) => {
                      if (usingLiveBackend) {
                        void live.reloadAll();
                      } else {
                        setDemoUsers((prev) => prev.filter((u) => u.id !== accountId));
                      }
                      notify(tr("Member removed from workspace.", "Membro rimosso dal workspace."));
                      openProfile(activeOperator.handle || "me");
                    }}
                    onNotify={notify}
                  />
                ) : route === "settings" ? (
                  <DemoSettingsView
                    activeSection={settingsSection}
                    onChangeSection={handleSettingsSectionChange}
                    onNotify={notify}
                    isLiveBackend={usingLiveBackend}
                    supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
                    preloadedSmtp={usingLiveBackend ? live.preloadedSmtp : null}
                    preloadedMembers={usingLiveBackend ? live.preloadedMembers : null}
                    preloadedApiKeys={usingLiveBackend ? live.preloadedApiKeys : null}
                    preloadedDbLatencyMs={usingLiveBackend ? live.preloadedDbLatencyMs : null}
                    preloadedEnrichmentHints={usingLiveBackend ? live.preloadedEnrichmentHints : null}
                    onSwitchToLocalMode={handleSwitchToLocalMode}
                    onSwitchToCloudMode={() => void handleSwitchToCloudMode()}
                    onOpenDesktopWizard={() => setDesktopWizardOpen(true)}
                  />
                ) : (
                  <div className="p-8 text-[13px] text-[#6c727f]">
                    {tr(
                      "Select a project from the sidebar or create your first project to get started.",
                      "Seleziona un progetto dalla sidebar o crea il primo progetto per iniziare."
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {selectedIssue && (
        <DemoIssueDrawer
          issue={selectedIssue}
          projects={projects}
          users={users}
          onUploadProjectAttachment={async (iss, file) => {
            if (!iss.projectId) {
              throw new Error(tr("Issue has no project assigned.", "Issue senza progetto associato."));
            }
            const created = await handleUploadProjectAsset({
              projectId: iss.projectId,
              file,
              filename: file.name,
              mimeType: file.type || "application/octet-stream",
              title: file.name,
              issueId: iss.id,
            });
            notify(tr("Attachment saved to Project Files.", "Allegato salvato nei File di progetto."));
            return {
              id: `att-${Date.now()}`,
              name: created.originalFilename,
              url: created.externalUrl || `asset:${created.id}`,
              mimeType: created.mimeType,
              size: created.sizeBytes,
              assetId: created.id,
              storageProvider: created.storageProvider,
              createdAt: created.createdAt,
            };
          }}
          onDeleteProjectAttachment={async (iss, att) => {
            try {
              const resolvedAssetId =
                att.assetId ||
                (att.url?.startsWith("asset:") ? att.url.slice("asset:".length) : null);

              if (resolvedAssetId && iss.projectId) {
                const matchedAsset =
                  effectiveAssets.find((a) => a.id === resolvedAssetId) ||
                  ({
                    id: resolvedAssetId,
                    workspaceId: live.activeWorkspaceId || "ws-demo",
                    projectId: iss.projectId,
                    issueId: iss.id,
                    title: att.name,
                    originalFilename: att.name,
                    category: "general",
                    visibility: "project",
                    sourceKind: "upload",
                    storageProvider: att.storageProvider || "r2",
                    mimeType: att.mimeType || "application/octet-stream",
                    sizeBytes: att.size || 0,
                    version: 1,
                    versionGroupId: resolvedAssetId,
                    isLatestVersion: true,
                    tags: [],
                    metadata: {},
                    status: "ready",
                    origin: "project_asset",
                    createdAt: att.createdAt || new Date().toISOString(),
                    updatedAt: att.createdAt || new Date().toISOString(),
                  } as ProjectAsset);
                await handleDeleteProjectAsset(matchedAsset, true);
              } else if (iss.projectId && usingLiveBackend) {
                await handleDeleteProjectAsset(
                  {
                    id: `iss-att:${iss.id}:${att.id}`,
                    workspaceId: live.activeWorkspaceId || "",
                    projectId: iss.projectId,
                    issueId: iss.id,
                    title: att.name,
                    originalFilename: att.name,
                    category: "general",
                    visibility: "project",
                    sourceKind: "upload",
                    storageProvider: att.storageProvider || "supabase",
                    externalUrl: att.url,
                    mimeType: att.mimeType || "application/octet-stream",
                    sizeBytes: att.size || 0,
                    version: 1,
                    versionGroupId: `iss-att:${iss.id}:${att.id}`,
                    isLatestVersion: true,
                    tags: [],
                    metadata: {},
                    status: "ready",
                    origin: "issue_attachment",
                    createdAt: att.createdAt || new Date().toISOString(),
                    updatedAt: att.createdAt || new Date().toISOString(),
                  },
                  true
                );
              } else if (usingLiveBackend) {
                live.storeActions.updateIssue(iss.id, {
                  attachments: (iss.attachments || []).filter((a) => a.id !== att.id),
                });
              } else {
                setDemoIssues((prev) =>
                  prev.map((i) =>
                    i.id === iss.id
                      ? {
                          ...i,
                          attachments: (i.attachments || []).filter((a) => a.id !== att.id),
                        }
                      : i
                  )
                );
              }
              notify(tr("Attachment deleted permanently.", "Allegato eliminato definitivamente."));
            } catch (err) {
              notify(
                err instanceof Error
                  ? err.message
                  : tr("Delete failed.", "Eliminazione non riuscita."),
                "error"
              );
              throw err;
            }
          }}
          onClose={() => setSelectedIssueId(null)}
          onUpdate={(id, patch) => {
            if (usingLiveBackend) {
              const mappedAssignee =
                patch.assigneeId !== undefined
                  ? users.find((u) => u.id === patch.assigneeId)
                  : undefined;
              live.storeActions.updateIssue(id, {
                ...patch,
                ...(patch.assigneeId !== undefined
                  ? {
                      assignee: mappedAssignee
                        ? {
                            id: mappedAssignee.id,
                            name: mappedAssignee.name,
                            username: mappedAssignee.handle,
                            email: mappedAssignee.email || "",
                            avatarUrl: mappedAssignee.avatarUrl || undefined,
                          }
                        : null,
                    }
                  : {}),
              });
              return;
            }
            setDemoIssues((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
          }}
          onAddComment={(id, body) => {
            if (usingLiveBackend) {
              live.storeActions.addIssueComment(id, body);
              return;
            }
            setDemoIssues((prev) =>
              prev.map((i) =>
                i.id === id
                  ? {
                      ...i,
                      comments: [
                        ...i.comments,
                        {
                          id: `c-${Date.now()}`,
                          authorName: activeOperator.name,
                          body,
                          createdAt: tr("Now", "Adesso"),
                        },
                      ],
                    }
                  : i
              )
            );
          }}
        />
      )}

      <DemoNewIssueModal
        open={newIssueOpen}
        projects={projects}
        users={users}
        onClose={() => setNewIssueOpen(false)}
        onCreate={(iss) => {
          if (usingLiveBackend) {
            const created = live.storeActions.createIssue({
              title: iss.title,
              description: iss.description,
              status: iss.status as IssueStatus,
              priority: iss.priority,
              projectId: iss.projectId,
              assigneeId: iss.assigneeId,
              labels: iss.label ? [iss.label] : [],
            });
            notify(tf("Issue {id} created.", "Issue {id} creata.", { id: created.identifier }));
            return;
          }
          setDemoIssues((prev) => [iss, ...prev]);
          notify(tf("Issue {id} created.", "Issue {id} creata.", { id: iss.identifier }));
        }}
      />

      <DemoPluginConnectionModal
        open={Boolean(connectionModalState)}
        pluginMeta={connectPluginMeta}
        existingConnection={connectionModalState?.connection || null}
        cloneFromConnection={connectionModalState?.cloneFrom || null}
        existingConnectionsForProvider={connectProviderConnections}
        supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
        workspaceId={usingLiveBackend ? live.activeWorkspaceId : null}
        googleIdentities={usingLiveBackend ? live.googleIdentities : []}
        oauthIdentities={usingLiveBackend ? live.oauthIdentities : []}
        googleOAuthConfigured={usingLiveBackend ? live.googleOAuthConfigured : false}
        oauthProvidersConfigured={usingLiveBackend ? live.oauthProvidersConfigured : {}}
        onRefreshConnections={
          usingLiveBackend
            ? async () => {
                await live.reloadConnections();
              }
            : undefined
        }
        onClose={() => setConnectionModalState(null)}
        onTest={async (payload) => {
          if (usingLiveBackend) {
            return live.nodeActions.testConnection(payload);
          }
          const hasSecretInput = Object.values(payload.credentials).some(
            (v) => typeof v === "string" && v.trim().length > 0
          );
          const hasStored = Boolean(payload.existingConnectionId || payload.cloneFromConnectionId);
          return {
            ok: hasSecretInput || hasStored || payload.provider === "custom_tool",
            message:
              hasSecretInput || hasStored || payload.provider === "custom_tool"
                ? tr(
                    "Configuration verified in local preview.",
                    "Configurazione verificata in anteprima locale."
                  )
                : tr(
                    "Enter at least one credential before testing.",
                    "Inserisci almeno una credenziale prima di testare."
                  ),
          };
        }}
        onSave={async (payload) => {
          try {
            if (usingLiveBackend) {
              const ok = await live.nodeActions.saveConnection(payload);
              if (ok) {
                notify(
                  tf('Configuration "{name}" saved.', 'Configurazione "{name}" salvata.', {
                    name: payload.name,
                  })
                );
              }
              return ok;
            }
            const now = new Date().toISOString();
            const isUpdate = Boolean(payload.existingConnectionId);
            const cloneSource = payload.cloneFromConnectionId
              ? demoConnections.find((c) => c.id === payload.cloneFromConnectionId)
              : undefined;
            const firstCred = Object.values(payload.credentials).find(
              (v) => typeof v === "string" && v.trim().length > 0
            );
            const nextHint = firstCred
              ? firstCred.length > 6
                ? `...${firstCred.slice(-4)}`
                : tr("configured", "configurato")
              : payload.config.identifier || cloneSource?.credentialHint || undefined;

            if (isUpdate && payload.existingConnectionId) {
              setDemoConnections((prev) =>
                prev.map((c) =>
                  c.id === payload.existingConnectionId
                    ? {
                        ...c,
                        name: payload.name,
                        config: { ...c.config, ...payload.config },
                        hasCredentials: c.hasCredentials || Boolean(firstCred),
                        credentialHint: firstCred
                          ? nextHint
                          : payload.config.identifier || c.credentialHint,
                        updatedAt: now,
                      }
                    : c
                )
              );
            } else {
              const created: NodeConnection = {
                id: `dconn-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
                workspaceId: "demo-ws",
                provider: payload.provider,
                name: payload.name,
                status: "active",
                authType:
                  payload.provider === "custom_tool" || payload.provider === "webhook"
                    ? "webhook"
                    : "api_key",
                config: payload.config,
                hasCredentials: Boolean(firstCred || cloneSource?.hasCredentials),
                credentialHint: nextHint || null,
                createdAt: now,
                updatedAt: now,
              };
              setDemoConnections((prev) => [created, ...prev]);
            }
            notify(
              tf('Configuration "{name}" saved.', 'Configurazione "{name}" salvata.', {
                name: payload.name,
              })
            );
            return true;
          } catch (err: unknown) {
            notify(
              err instanceof Error
                ? err.message
                : tr("Error saving configuration.", "Errore salvataggio configurazione."),
              "error"
            );
            return false;
          }
        }}
        onDisconnect={async (connId) => {
          if (usingLiveBackend) {
            await live.nodeActions.deleteConnection(connId);
          } else {
            setDemoConnections((prev) => prev.filter((c) => c.id !== connId));
          }
          notify(tr("Configuration removed.", "Configurazione rimossa."));
        }}
      />

      <DemoCommandMenu
        open={cmdOpen}
        projects={projects}
        onClose={() => setCmdOpen(false)}
        onSelectProject={(pid) => handleNavigate("project_detail", pid, "overview")}
        onAction={(act) => {
          if (
            act === "projects" ||
            act === "issues" ||
            act === "nodes" ||
            act === "costs" ||
            act === "files" ||
            act === "clients" ||
            act === "settings"
          ) {
            handleNavigate(act as DemoRouteId);
          } else if (act === "new_issue") {
            setNewIssueOpen(true);
          } else if (act === "new_node") {
            openNewNodeBuilder();
          }
        }}
      />

      {quickClientModalOpen && (
        <DemoClientModal
          open={quickClientModalOpen}
          client={null}
          allClients={effectiveClients}
          projects={projects}
          costs={costs}
          supabaseMedia={usingLiveBackend ? live.supabaseMedia : []}
          isLiveBackend={usingLiveBackend}
          activeWorkspaceId={usingLiveBackend ? live.activeWorkspaceId : "ws-demo"}
          onClose={() => setQuickClientModalOpen(false)}
          onSave={handleSaveClient}
          onDelete={handleDeleteClient}
          onOpenProject={(pid) => {
            setQuickClientModalOpen(false);
            handleNavigate("project_detail", pid, "overview");
          }}
        />
      )}

    </div>
  );
};
