"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useTranslation } from "@/i18n";
import { useLinearStore } from "@/store/useLinearStore";
import { supabase } from "@/lib/supabase";
import {
  apiFetch,
  getCloudConfig,
  getConnectionSnapshot,
  hasRemoteApiBackend,
  isOfflineModeActive,
  subscribeConnectionState,
  type ConnectionSnapshot,
} from "@/lib/cloudConfig";
import { isDesktopApp } from "@/lib/desktop";
import {
  LOCAL_STORAGE_KEYS,
  readLocalCollection,
  writeLocalCollection,
} from "@/lib/desktopStorage";
import { supabaseSync } from "@/lib/supabaseSync";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import {
  extractChronoMediaPath,
  resolveClientMediaUrl,
  type StoredMediaAssetItem,
} from "@/lib/mediaUrl";
import {
  fetchProjectAssetVersions,
  resolveProjectAssetReadUrl,
  restoreProjectAssetVersion,
  uploadProjectAssetDirect,
} from "@/lib/projectAssetsClient";
import type { NodePluginCatalogEntry } from "@/lib/nodes/types";
import { sanitizeStepSafetyConfig, sanitizeTriggerFilter } from "@/lib/nodes/safety";
import { OFFLINE_FALLBACK_CATALOG } from "./DemoModals";
import type {
  ClientRecord,
  CostEntry,
  GoogleOAuthIdentitySummary,
  NodeConnection,
  NodeProviderId,
  NodeRun,
  NodeWorkflow,
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetVisibility,
} from "@/types";
import type {
  DemoCostRow,
  DemoIssue,
  DemoNodeItem,
  DemoNodeRunItem,
  DemoPluginConnection,
  DemoProject,
  DemoRunSpan,
  DemoRunSpanStatus,
  DemoUser,
} from "./demoData";
import type { DemoRouteId } from "./DemoSidebar";
import { getInitials, resolveProjectCover } from "./SaaSPrimitives";
import { inferProjectIconKey } from "./ProjectSquircleBadge";

export interface LiveInboxItem {
  id: string;
  actor: string;
  verb: string;
  object: string;
  timeLabel: string;
  read: boolean;
  provider: NodeProviderId;
  targetRoute: DemoRouteId;
  projectId?: string;
  href?: string | null;
}

export interface PreloadedSmtpState {
  encryptionKeyConfigured: boolean | null;
  envFallbackConfigured: boolean;
  smtp: {
    configured: boolean;
    hasCredentials: boolean;
    credentialHint: string | null;
    lastTestedAt: string | null;
    lastError: string | null;
    config: {
      smtpHost?: string;
      smtpPort?: number;
      encryption?: "starttls" | "tls" | "none";
      fromEmail?: string;
      fromName?: string;
      rejectUnauthorized?: boolean;
    };
  } | null;
}

export interface PreloadedMembersState {
  members: Array<{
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
  }>;
  invitations: Array<{
    id: string;
    email: string;
    role: "admin" | "member" | "guest";
    status: "pending" | "accepted" | "revoked" | "expired";
    created_at: string;
  }>;
  error: string | null;
}

export interface PreloadedApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export type LiveNotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
  read_at?: string | null;
  created_at: string;
  metadata?: Record<string, unknown>;
};

export interface AssetsStorageStatus {
  r2Configured: boolean;
  provider: "r2" | "s3" | "supabase";
  bucket: string;
  jurisdiction: string | null;
}

export interface WorkspaceExtrasSnapshot {
  rawClients: ClientRecord[];
  clientsMissingTable: boolean;
  rawCosts: CostEntry[];
  rawAssets: ProjectAsset[];
  assetsMissingTable: boolean;
  assetsStorageStatus: AssetsStorageStatus | null;
  rawConnections: NodeConnection[];
  googleIdentities: GoogleOAuthIdentitySummary[];
  oauthIdentities: GoogleOAuthIdentitySummary[];
  googleOAuthConfigured: boolean;
  oauthProvidersConfigured: Record<string, boolean>;
  googlePickerConfig: { apiKey: string | null; appId: string | null };
  rawNodes: NodeWorkflow[];
  rawRuns: NodeRun[];
  rawNotifications: LiveNotificationRow[];
  supabaseMedia: StoredMediaAssetItem[];
  preloadedSmtp: PreloadedSmtpState | null;
  preloadedMembers: PreloadedMembersState | null;
  preloadedApiKeys: PreloadedApiKeyRow[] | null;
  preloadedDbLatencyMs: number | null;
  preloadedEnrichmentHints: Record<string, string> | null;
  updatedAt: number;
}

const workspaceExtrasCache = new Map<string, WorkspaceExtrasSnapshot>();
let cachedCatalogSnapshot: NodePluginCatalogEntry[] = [];
let cachedDedicatedKeyConfigured: boolean | null = null;
let cachedSessionUserId: string | null = null;

function createEmptyExtrasSnapshot(): WorkspaceExtrasSnapshot {
  return {
    rawClients: [],
    clientsMissingTable: false,
    rawCosts: [],
    rawAssets: [],
    assetsMissingTable: false,
    assetsStorageStatus: null,
    rawConnections: [],
    googleIdentities: [],
    oauthIdentities: [],
    googleOAuthConfigured: false,
    oauthProvidersConfigured: {},
    googlePickerConfig: { apiKey: null, appId: null },
    rawNodes: [],
    rawRuns: [],
    rawNotifications: [],
    supabaseMedia: [],
    preloadedSmtp: null,
    preloadedMembers: null,
    preloadedApiKeys: null,
    preloadedDbLatencyMs: null,
    preloadedEnrichmentHints: null,
    updatedAt: 0,
  };
}

function patchWorkspaceCache(
  wsId: string,
  updater: (prev: WorkspaceExtrasSnapshot) => Partial<WorkspaceExtrasSnapshot>
) {
  if (!wsId) return;
  const base = workspaceExtrasCache.get(wsId) || createEmptyExtrasSnapshot();
  workspaceExtrasCache.set(wsId, {
    ...base,
    ...updater(base),
    updatedAt: Date.now(),
  });
}

export function useConnectionState(): ConnectionSnapshot {
  const [snap, setSnap] = useState<ConnectionSnapshot>(() => getConnectionSnapshot());

  useEffect(() => {
    setSnap(getConnectionSnapshot());
    return subscribeConnectionState(setSnap);
  }, []);

  return snap;
}

export function useLiveWorkspaceData(enabled: boolean) {
  const { tr, tf, formatDate } = useTranslation();
  const store = useLinearStore();
  const connectionState = useConnectionState();
  const initialWsId = enabled ? store.currentWorkspaceId || store.workspace?.id || "" : "";
  const initialCached = initialWsId ? workspaceExtrasCache.get(initialWsId) : undefined;

  const formatRelativeTime = useCallback(
    (iso?: string | null): string => {
      if (!iso) return tr("Never", "Mai");
      const ts = new Date(iso).getTime();
      if (Number.isNaN(ts)) return iso;
      const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
      if (diffSec < 60) return tr("Just now", "Adesso");
      const diffMin = Math.round(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m`;
      const diffHrs = Math.round(diffMin / 60);
      if (diffHrs < 24) return `${diffHrs}h`;
      return formatDate(ts, { day: "2-digit", month: "short" });
    },
    [tr, formatDate]
  );

  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [catalog, setCatalog] = useState<NodePluginCatalogEntry[]>(() => cachedCatalogSnapshot);
  const catalogLoadedRef = useRef(cachedCatalogSnapshot.length > 0);
  const [supabaseMedia, setSupabaseMedia] = useState<StoredMediaAssetItem[]>(
    () => initialCached?.supabaseMedia || []
  );
  const [dedicatedKeyConfigured, setDedicatedKeyConfigured] = useState<boolean | null>(
    () => cachedDedicatedKeyConfigured
  );
  const [preloadedSmtp, setPreloadedSmtp] = useState<PreloadedSmtpState | null>(
    () => initialCached?.preloadedSmtp || null
  );
  const [preloadedMembers, setPreloadedMembers] = useState<PreloadedMembersState | null>(
    () => initialCached?.preloadedMembers || null
  );
  const [preloadedApiKeys, setPreloadedApiKeys] = useState<PreloadedApiKeyRow[] | null>(
    () => initialCached?.preloadedApiKeys || null
  );
  const [preloadedDbLatencyMs, setPreloadedDbLatencyMs] = useState<number | null>(
    () => initialCached?.preloadedDbLatencyMs ?? null
  );
  const [preloadedEnrichmentHints, setPreloadedEnrichmentHints] = useState<Record<string, string> | null>(
    () => initialCached?.preloadedEnrichmentHints || null
  );
  const [rawClients, setRawClients] = useState<ClientRecord[]>(
    () => initialCached?.rawClients || []
  );
  const [clientsMissingTable, setClientsMissingTable] = useState(
    () => initialCached?.clientsMissingTable || false
  );
  const [rawCosts, setRawCosts] = useState<CostEntry[]>(() => initialCached?.rawCosts || []);
  const [rawAssets, setRawAssets] = useState<ProjectAsset[]>(() => initialCached?.rawAssets || []);
  const [assetsMissingTable, setAssetsMissingTable] = useState(
    () => initialCached?.assetsMissingTable || false
  );
  const [assetsStorageStatus, setAssetsStorageStatus] = useState<AssetsStorageStatus | null>(
    () => initialCached?.assetsStorageStatus || null
  );
  const [rawConnections, setRawConnections] = useState<NodeConnection[]>(
    () => initialCached?.rawConnections || []
  );
  const [googleIdentities, setGoogleIdentities] = useState<GoogleOAuthIdentitySummary[]>(
    () => initialCached?.googleIdentities || []
  );
  const [oauthIdentities, setOAuthIdentities] = useState<GoogleOAuthIdentitySummary[]>(
    () => initialCached?.oauthIdentities || []
  );
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState<boolean>(
    () => Boolean(initialCached?.googleOAuthConfigured)
  );
  const [oauthProvidersConfigured, setOAuthProvidersConfigured] = useState<
    Record<string, boolean>
  >(() => initialCached?.oauthProvidersConfigured || {});
  const [googlePickerConfig, setGooglePickerConfig] = useState<{
    apiKey: string | null;
    appId: string | null;
  }>(() => initialCached?.googlePickerConfig || { apiKey: null, appId: null });
  const [rawNodes, setRawNodes] = useState<NodeWorkflow[]>(() => initialCached?.rawNodes || []);
  const [rawRuns, setRawRuns] = useState<NodeRun[]>(() => initialCached?.rawRuns || []);
  const [rawNotifications, setRawNotifications] = useState<LiveNotificationRow[]>(
    () => initialCached?.rawNotifications || []
  );
  const [loadingRemoteExtras, setLoadingRemoteExtras] = useState(false);
  const [revalidatingExtras, setRevalidatingExtras] = useState(false);
  const pulledWsSetRef = useRef<Set<string>>(new Set());
  const prevExtrasWsRef = useRef<string>(initialCached ? initialWsId : "");
  const latestExtrasReqRef = useRef(0);
  const inFlightDeleteCostIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletedTempCostIdsRef = useRef<Set<string>>(new Set());
  const inFlightDeleteClientIdsRef = useRef<Set<string>>(new Set());
  const inFlightDeleteConnectionIdsRef = useRef<Set<string>>(new Set());
  const inFlightDeleteNodeIdsRef = useRef<Set<string>>(new Set());
  const [runningNodeIds, setRunningNodeIds] = useState<string[]>([]);
  const busyRunNodeId = runningNodeIds[0] || null;
  const [createdInboundInfo, setCreatedInboundInfo] = useState<{
    nodeId: string;
    nodeName: string;
    webhookUrl: string;
    token: string;
  } | null>(null);

  const syncCacheOnAuthChange = useCallback((nextSession: Session | null) => {
    const nextUid = nextSession?.user?.id || null;
    if (!nextUid) {
      if (cachedSessionUserId !== null) {
        workspaceExtrasCache.clear();
        cachedDedicatedKeyConfigured = null;
        cachedSessionUserId = null;
      }
      return;
    }
    if (cachedSessionUserId && cachedSessionUserId !== nextUid) {
      workspaceExtrasCache.clear();
      cachedDedicatedKeyConfigured = null;
    }
    cachedSessionUserId = nextUid;
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      syncCacheOnAuthChange(data.session || null);
      setSession(data.session || null);
      setAuthChecked(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      syncCacheOnAuthChange(nextSession || null);
      setSession(nextSession || null);
      setAuthChecked(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncCacheOnAuthChange]);

  const isAuthenticated = Boolean(session?.user);
  const activeWorkspaceId = store.currentWorkspaceId || store.workspace?.id || "";
  const isOfflineOrLocal =
    connectionState.isOffline ||
    !connectionState.supabaseConfigured ||
    isOfflineModeActive() ||
    (isDesktopApp() && !isAuthenticated);

  useEffect(() => {
    if (!enabled) return;
    if (isOfflineOrLocal) {
      if (catalog.length === 0) {
        setCatalog(OFFLINE_FALLBACK_CATALOG);
      }
      return;
    }
    if (!isAuthenticated) return;
    const pullKey = activeWorkspaceId || "__default__";
    const needsWsPull =
      store.workspaces.length === 0 ||
      !pulledWsSetRef.current.has(pullKey);

    if (needsWsPull) {
      pulledWsSetRef.current.add(pullKey);
      void store.pullFromSupabase(true);
    }
  }, [enabled, isOfflineOrLocal, isAuthenticated, activeWorkspaceId, store.workspaces.length, catalog.length]);

  // Eager cold-start load of full plugin catalog (only when remote backend is active)
  useEffect(() => {
    if (!enabled || isOfflineOrLocal || catalogLoadedRef.current || !hasRemoteApiBackend()) {
      if (enabled && isOfflineOrLocal && catalog.length === 0) {
        setCatalog(OFFLINE_FALLBACK_CATALOG);
      }
      return;
    }
    let active = true;
    void apiFetch("/api/nodes/catalog")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.plugins)) return;
        cachedCatalogSnapshot = data.plugins;
        catalogLoadedRef.current = true;
        setCatalog(data.plugins);
        if (data.dedicatedEncryptionKeyConfigured === true) {
          cachedDedicatedKeyConfigured = true;
          setDedicatedKeyConfigured(true);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [enabled, isOfflineOrLocal, catalog.length]);

  const applyExtrasSnapshot = useCallback((snap: WorkspaceExtrasSnapshot) => {
    setRawClients(snap.rawClients);
    setClientsMissingTable(snap.clientsMissingTable);
    setRawCosts(snap.rawCosts);
    setRawAssets(snap.rawAssets || []);
    setAssetsMissingTable(Boolean(snap.assetsMissingTable));
    setAssetsStorageStatus(snap.assetsStorageStatus || null);
    setRawConnections(snap.rawConnections);
    setGoogleIdentities(snap.googleIdentities || []);
    setOAuthIdentities(snap.oauthIdentities || snap.googleIdentities || []);
    setGoogleOAuthConfigured(Boolean(snap.googleOAuthConfigured));
    setOAuthProvidersConfigured(snap.oauthProvidersConfigured || {});
    setGooglePickerConfig(snap.googlePickerConfig || { apiKey: null, appId: null });
    setRawNodes(snap.rawNodes);
    setRawRuns(snap.rawRuns);
    setRawNotifications(snap.rawNotifications);
    setSupabaseMedia(snap.supabaseMedia);
    setPreloadedSmtp(snap.preloadedSmtp);
    setPreloadedMembers(snap.preloadedMembers);
    setPreloadedApiKeys(snap.preloadedApiKeys);
    setPreloadedDbLatencyMs(snap.preloadedDbLatencyMs);
    setPreloadedEnrichmentHints(snap.preloadedEnrichmentHints);
  }, []);

  const resetExtrasState = useCallback(() => {
    setRawClients([]);
    setClientsMissingTable(false);
    setRawCosts([]);
    setRawAssets([]);
    setAssetsMissingTable(false);
    setAssetsStorageStatus(null);
    setRawConnections([]);
    setGoogleIdentities([]);
    setOAuthIdentities([]);
    setGoogleOAuthConfigured(false);
    setOAuthProvidersConfigured({});
    setGooglePickerConfig({ apiKey: null, appId: null });
    setRawNodes([]);
    setRawRuns([]);
    setSupabaseMedia([]);
    setPreloadedSmtp(null);
    setPreloadedMembers(null);
    setPreloadedApiKeys(null);
    setPreloadedDbLatencyMs(null);
    setPreloadedEnrichmentHints(null);
  }, []);

  const loadLocalExtras = useCallback(() => {
    if (!enabled || !activeWorkspaceId) return;
    const allClients = readLocalCollection<ClientRecord>(LOCAL_STORAGE_KEYS.clients, []);
    const allCosts = readLocalCollection<CostEntry>(LOCAL_STORAGE_KEYS.costs, []);
    const allAssets = readLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, []);
    const allConnections = readLocalCollection<NodeConnection>(
      LOCAL_STORAGE_KEYS.nodeConnections,
      []
    );
    const allNodes = readLocalCollection<NodeWorkflow>(LOCAL_STORAGE_KEYS.nodes, []);
    const allRuns = readLocalCollection<NodeRun>(LOCAL_STORAGE_KEYS.nodeRuns, []);
    const allInbox = readLocalCollection<LiveNotificationRow>(LOCAL_STORAGE_KEYS.inbox, []);

    const matchWs = <T extends { workspaceId?: string }>(items: T[]) =>
      items.filter((it) => !it.workspaceId || it.workspaceId === activeWorkspaceId);

    setRawClients(matchWs(allClients));
    setClientsMissingTable(false);
    setRawCosts(matchWs(allCosts));
    setRawAssets(matchWs(allAssets));
    setAssetsMissingTable(false);
    setAssetsStorageStatus({
      r2Configured: false,
      provider: "supabase",
      bucket: "local-cache",
      jurisdiction: null,
    });
    setRawConnections(matchWs(allConnections));
    setRawNodes(matchWs(allNodes));
    setRawRuns(matchWs(allRuns));
    setRawNotifications(allInbox);
    if (catalog.length === 0) {
      setCatalog(OFFLINE_FALLBACK_CATALOG);
    }
    setLoadingRemoteExtras(false);
    setRevalidatingExtras(false);
  }, [enabled, activeWorkspaceId, catalog.length]);

  const loadRemoteExtras = useCallback(
    async (opts?: { forceSpinner?: boolean }) => {
      if (!enabled || !activeWorkspaceId) return;
      if (isOfflineOrLocal) {
        loadLocalExtras();
        return;
      }
      if (!isAuthenticated || !hasRemoteApiBackend()) return;
      const targetWsId = activeWorkspaceId;
      const reqId = ++latestExtrasReqRef.current;
      const cached = workspaceExtrasCache.get(targetWsId);
      const hasCached = Boolean(cached);

      if (prevExtrasWsRef.current !== targetWsId) {
        prevExtrasWsRef.current = targetWsId;
        if (cached) {
          applyExtrasSnapshot(cached);
        } else {
          resetExtrasState();
        }
      }

      if (!hasCached || opts?.forceSpinner) {
        setLoadingRemoteExtras(true);
      } else {
        setLoadingRemoteExtras(false);
      }
      setRevalidatingExtras(true);

      try {
        const headers = await buildClientAuthHeaders();
        if (reqId !== latestExtrasReqRef.current) return;

        const wsParam = `workspaceId=${encodeURIComponent(targetWsId)}`;
        const needsCatalog = !catalogLoadedRef.current || cachedDedicatedKeyConfigured === null;
        const workingSnapshot: WorkspaceExtrasSnapshot = cached
          ? { ...cached }
          : createEmptyExtrasSnapshot();

        const commitSlice = (patch: Partial<WorkspaceExtrasSnapshot>, applyUi: () => void) => {
          Object.assign(workingSnapshot, patch, { updatedAt: Date.now() });
          workspaceExtrasCache.set(targetWsId, { ...workingSnapshot });
          if (reqId === latestExtrasReqRef.current) {
            applyUi();
          }
        };

        const coreTasks: Array<Promise<void>> = [
          (async () => {
            const res = await apiFetch(`/api/clients?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.clients)) {
              const missing = Boolean(data.missingTable);
              commitSlice({ rawClients: data.clients, clientsMissingTable: missing }, () => {
                setRawClients(data.clients);
                setClientsMissingTable(missing);
              });
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/costs?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.entries)) {
              commitSlice({ rawCosts: data.entries }, () => setRawCosts(data.entries));
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/assets?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.assets)) {
              const missing = Boolean(data.missingTable);
              const storage = (data.storageStatus || null) as AssetsStorageStatus | null;
              commitSlice(
                {
                  rawAssets: data.assets,
                  assetsMissingTable: missing,
                  assetsStorageStatus: storage,
                },
                () => {
                  setRawAssets(data.assets);
                  setAssetsMissingTable(missing);
                  setAssetsStorageStatus(storage);
                }
              );
            }
          })(),
          ...(needsCatalog
            ? [
                (async () => {
                  const res = await apiFetch("/api/nodes/catalog", { headers });
                  const data = await res.json().catch(() => ({}));
                  if (res.ok && Array.isArray(data.plugins)) {
                    cachedCatalogSnapshot = data.plugins;
                    catalogLoadedRef.current = true;
                    if (typeof data.dedicatedEncryptionKeyConfigured === "boolean") {
                      cachedDedicatedKeyConfigured = data.dedicatedEncryptionKeyConfigured;
                    }
                    if (reqId === latestExtrasReqRef.current) {
                      setCatalog(data.plugins);
                      if (typeof data.dedicatedEncryptionKeyConfigured === "boolean") {
                        setDedicatedKeyConfigured(data.dedicatedEncryptionKeyConfigured);
                      }
                    }
                  }
                })(),
              ]
            : []),
          (async () => {
            const res = await apiFetch(`/api/nodes/connections?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.connections)) {
              const nextIdentities = Array.isArray(data.googleIdentities)
                ? (data.googleIdentities as GoogleOAuthIdentitySummary[])
                : [];
              const nextAllIdentities = Array.isArray(data.oauthIdentities)
                ? (data.oauthIdentities as GoogleOAuthIdentitySummary[])
                : nextIdentities;
              const nextOAuthConfigured = Boolean(data.googleOAuthConfigured);
              const nextProvidersConfigured =
                data.oauthProvidersConfigured && typeof data.oauthProvidersConfigured === "object"
                  ? (data.oauthProvidersConfigured as Record<string, boolean>)
                  : {};
              const nextPickerConfig =
                data.googlePickerConfig && typeof data.googlePickerConfig === "object"
                  ? {
                      apiKey:
                        typeof data.googlePickerConfig.apiKey === "string"
                          ? data.googlePickerConfig.apiKey
                          : null,
                      appId:
                        typeof data.googlePickerConfig.appId === "string"
                          ? data.googlePickerConfig.appId
                          : null,
                    }
                  : { apiKey: null, appId: null };
              commitSlice(
                {
                  rawConnections: data.connections,
                  googleIdentities: nextIdentities,
                  oauthIdentities: nextAllIdentities,
                  googleOAuthConfigured: nextOAuthConfigured,
                  oauthProvidersConfigured: nextProvidersConfigured,
                  googlePickerConfig: nextPickerConfig,
                },
                () => {
                  setRawConnections(data.connections);
                  setGoogleIdentities(nextIdentities);
                  setOAuthIdentities(nextAllIdentities);
                  setGoogleOAuthConfigured(nextOAuthConfigured);
                  setOAuthProvidersConfigured(nextProvidersConfigured);
                  setGooglePickerConfig(nextPickerConfig);
                }
              );
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/nodes?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.nodes)) {
              commitSlice({ rawNodes: data.nodes }, () => setRawNodes(data.nodes));
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/nodes/runs?${wsParam}&limit=40`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.runs)) {
              commitSlice({ rawRuns: data.runs }, () => setRawRuns(data.runs));
            }
          })(),
        ];

        const secondaryTasks: Array<Promise<void>> = [
          (async () => {
            const res = await apiFetch(`/api/clients/settings?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.hints) {
              commitSlice({ preloadedEnrichmentHints: data.hints }, () =>
                setPreloadedEnrichmentHints(data.hints)
              );
            }
          })(),
          (async () => {
            const res = await apiFetch("/api/notifications?limit=25", { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.notifications)) {
              commitSlice({ rawNotifications: data.notifications }, () =>
                setRawNotifications(data.notifications)
              );
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/v1/media?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.assets)) {
              commitSlice({ supabaseMedia: data.assets }, () => setSupabaseMedia(data.assets));
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/workspace/smtp?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
              const smtpState: PreloadedSmtpState = {
                encryptionKeyConfigured:
                  typeof data.encryptionKeyConfigured === "boolean"
                    ? data.encryptionKeyConfigured
                    : null,
                envFallbackConfigured: Boolean(data.envFallbackConfigured),
                smtp: data.smtp || null,
              };
              commitSlice({ preloadedSmtp: smtpState }, () => setPreloadedSmtp(smtpState));
            }
          })(),
          (async () => {
            const res = await apiFetch(
              `/api/workspace/invites?workspace_id=${encodeURIComponent(targetWsId)}`,
              { headers }
            );
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
              const membersState: PreloadedMembersState = {
                members: Array.isArray(data.members) ? data.members : [],
                invitations: Array.isArray(data.invitations) ? data.invitations : [],
                error: null,
              };
              commitSlice({ preloadedMembers: membersState }, () =>
                setPreloadedMembers(membersState)
              );
            } else if (data?.error) {
              const membersState: PreloadedMembersState = {
                members: [],
                invitations: [],
                error: String(data.error),
              };
              commitSlice({ preloadedMembers: membersState }, () =>
                setPreloadedMembers(membersState)
              );
            }
          })(),
          (async () => {
            const res = await apiFetch(`/api/keys?${wsParam}`, { headers });
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.keys)) {
              commitSlice({ preloadedApiKeys: data.keys }, () => setPreloadedApiKeys(data.keys));
            }
          })(),
          (async () => {
            if (getCloudConfig().mode !== "cloud") return;
            const dbProbe = await supabaseSync.checkConnection().catch(() => null);
            if (dbProbe && dbProbe.connected) {
              commitSlice({ preloadedDbLatencyMs: dbProbe.latencyMs }, () =>
                setPreloadedDbLatencyMs(dbProbe.latencyMs)
              );
            }
          })(),
        ];

        const coreSettlement = Promise.allSettled(coreTasks);
        const secondarySettlement = Promise.allSettled(secondaryTasks);

        await coreSettlement;
        if (reqId === latestExtrasReqRef.current) {
          setLoadingRemoteExtras(false);
        }

        await secondarySettlement;
        workspaceExtrasCache.set(targetWsId, { ...workingSnapshot, updatedAt: Date.now() });
      } finally {
        if (reqId === latestExtrasReqRef.current) {
          setLoadingRemoteExtras(false);
          setRevalidatingExtras(false);
        }
      }
    },
    [
      enabled,
      isOfflineOrLocal,
      isAuthenticated,
      activeWorkspaceId,
      applyExtrasSnapshot,
      resetExtrasState,
      loadLocalExtras,
    ]
  );

  useEffect(() => {
    void loadRemoteExtras();
  }, [loadRemoteExtras]);

  const users = useMemo<DemoUser[]>(() => {
    const map = new Map<string, DemoUser>();
    for (const acc of store.accounts) {
      map.set(acc.id, {
        id: acc.id,
        name: acc.name || acc.email || tr("User", "Utente"),
        handle: acc.username || acc.email?.split("@")[0] || "user",
        initials: getInitials(acc.name || acc.email),
        role: acc.title || acc.role || tr("Member", "Membro"),
        roleLevel: acc.role || "member",
        avatarUrl: acc.avatarUrl || null,
        email: acc.email,
        department: acc.department || null,
        title: acc.title || null,
        bio: acc.bio || null,
        location: acc.location || null,
        timezone: acc.timezone || null,
        phone: acc.phone || null,
        github: acc.github || null,
        twitter: acc.twitter || null,
        website: acc.website || null,
        coverUrl: acc.coverUrl || null,
        coverGradient: acc.coverGradient || null,
        availabilityStatus: acc.availabilityStatus || "online",
        statusText: acc.statusText || null,
        lastSeenAt: acc.lastSeenAt || null,
      });
    }
    if (store.currentUser?.id && !map.has(store.currentUser.id)) {
      map.set(store.currentUser.id, {
        id: store.currentUser.id,
        name: store.currentUser.name || store.currentUser.email || tr("Operator", "Operatore"),
        handle: store.currentUser.username || "operator",
        initials: getInitials(store.currentUser.name || store.currentUser.email),
        role: store.currentUser.title || store.currentUser.role || "Owner",
        roleLevel: (store.currentUser.role as any) || "owner",
        avatarUrl: store.currentUser.avatarUrl || store.currentUser.avatar || null,
        email: store.currentUser.email,
        department: store.currentUser.department || null,
        title: store.currentUser.title || null,
        bio: store.currentUser.bio || null,
        location: store.currentUser.location || null,
        timezone: store.currentUser.timezone || null,
        phone: store.currentUser.phone || null,
        github: store.currentUser.github || null,
        twitter: store.currentUser.twitter || null,
        website: store.currentUser.website || null,
        coverUrl: store.currentUser.coverUrl || null,
        coverGradient: store.currentUser.coverGradient || null,
        availabilityStatus: store.currentUser.availabilityStatus || "online",
        statusText: store.currentUser.statusText || null,
        lastSeenAt: store.currentUser.lastSeenAt || null,
      });
    }
    return Array.from(map.values());
  }, [store.accounts, store.currentUser, tr]);

  const projects = useMemo<DemoProject[]>(() => {
    const wsProjects = store.projects.filter(
      (p) => !activeWorkspaceId || !p.workspaceId || p.workspaceId === activeWorkspaceId
    );
    return wsProjects.map((p) => {
      const normalizedCover = p.coverUrl ? resolveClientMediaUrl(p.coverUrl) || p.coverUrl : "";
      return {
        id: p.id,
        identifier: p.identifier || p.slug.toUpperCase().slice(0, 6),
        slug: p.slug,
        name: p.name,
        summary: p.summary || tr("No project description.", "Nessuna descrizione di progetto."),
        description: p.description || "",
        coverUrl: normalizedCover || (!p.coverGradient ? resolveProjectCover(null, p.id) : ""),
        coverGradient: p.coverGradient || null,
        iconKey: inferProjectIconKey(p.name, p.slug, p.icon),
        icon: p.icon || null,
        iconBg: p.iconBg || null,
        iconColor: p.iconColor || null,
        status: p.status,
        priority: p.priority,
        leadId: p.leadId || "",
        projectMembers: p.projectMembers || [],
        memberIds: Array.from(
          new Set([
            ...(p.leadId ? [p.leadId] : []),
            ...(p.projectMembers || []).map((member) => member.accountId),
          ])
        ),
        startDate: p.startDate ? p.startDate.slice(0, 10) : null,
        targetDate: p.targetDate ? p.targetDate.slice(0, 10) : "-",
        repoUrl: p.repoUrl || p.links?.find((l) => l.category === "github")?.url,
        links: p.links || [],
        updates: p.updates || [],
        parentProjectId: p.parentProjectId || null,
        relatedProjectIds: p.relatedProjectIds || [],
        clientId: p.clientId || null,
        clientIds: p.clientIds || (p.clientId ? [p.clientId] : []),
        milestones: (p.milestones || []).map((m) => ({
          id: m.id,
          name: m.name,
          targetDate: m.targetDate ? m.targetDate.slice(0, 10) : "-",
          completed: Boolean(m.completed),
        })),
      };
    });
  }, [store.projects, activeWorkspaceId, users, tr]);

  const commentsByIssue = useMemo(() => {
    const map = new Map<string, DemoIssue["comments"]>();
    for (const c of store.issueComments || []) {
      const list = map.get(c.issueId) || [];
      list.push({
        id: c.id,
        authorName: c.authorName || tr("User", "Utente"),
        body: c.body,
        createdAt: formatRelativeTime(c.createdAt),
      });
      map.set(c.issueId, list);
    }
    return map;
  }, [store.issueComments, formatRelativeTime, tr]);

  const issues = useMemo<DemoIssue[]>(() => {
    const wsIssues = store.issues.filter(
      (i) => !activeWorkspaceId || !i.workspaceId || i.workspaceId === activeWorkspaceId
    );
    return wsIssues.map((i) => ({
      id: i.id,
      identifier: i.identifier,
      title: i.title,
      description: i.description || "",
      status: i.status,
      priority: i.priority,
      projectId: i.projectId || null,
      assigneeId: i.assigneeId || null,
      label: i.labels?.[0] || "Core",
      dueDate: i.dueDate ? i.dueDate.slice(0, 10) : null,
      attachments: Array.isArray(i.attachments) ? i.attachments : [],
      comments: commentsByIssue.get(i.id) || [],
    }));
  }, [store.issues, activeWorkspaceId, commentsByIssue]);

  const costs = useMemo<DemoCostRow[]>(() => {
    const clientById = new Map(rawClients.map((cl) => [cl.id, cl]));
    return rawCosts.map((c) => {
      const linked = c.clientId ? clientById.get(c.clientId) : undefined;
      return {
        id: c.id,
        projectId: c.projectId,
        type: c.entryType,
        description: c.description,
        quantity: c.quantity,
        unit: c.unit,
        unitPrice: c.unitPrice,
        vatRate: c.vatRate,
        clientId: c.clientId || null,
        counterparty: linked?.name || c.counterpartyName || tr("Client", "Cliente"),
        counterpartyVat: linked?.vatNumber || linked?.taxCode || c.counterpartyVat,
        docStatus: c.syncStatus === "synced" ? "synced" : "draft",
        docNumber: c.externalDocId || c.documentRef || undefined,
        externalDocUrl: c.externalDocUrl || null,
        date: c.entryDate,
      };
    });
  }, [rawCosts, rawClients, tr]);

  const plugins = useMemo<DemoPluginConnection[]>(() => {
    const byProvider = new Map<NodeProviderId, NodeConnection[]>();
    for (const conn of rawConnections) {
      const existing = byProvider.get(conn.provider) || [];
      existing.push(conn);
      byProvider.set(conn.provider, existing);
    }

    return catalog.map((pl) => {
      const conns = byProvider.get(pl.id) || [];
      const activeConn = conns.find((c) => c.status === "active") || conns[0];
      const native = pl.id === "chrono" || pl.id === "ddt_pdf" || pl.id === "ai_parser";

      return {
        id: pl.id,
        connectionId: activeConn?.id,
        provider: pl.id,
        name: pl.name,
        category: pl.category,
        connected: native || Boolean(activeConn && activeConn.status === "active"),
        hint:
          conns.length > 1
            ? tf("{count} setups", "{count} configurazioni", { count: conns.length })
            : activeConn?.credentialHint || (activeConn ? activeConn.name : undefined),
        status: activeConn?.status,
        lastTestedAt: activeConn?.lastTestedAt || null,
        lastError: activeConn?.lastError || null,
        customLogoUrl:
          typeof activeConn?.config?.customLogoUrl === "string" && activeConn.config.customLogoUrl.trim()
            ? activeConn.config.customLogoUrl.trim()
            : null,
        detail: pl.description,
        triggersCount: pl.triggers.length,
        actionsCount: pl.actions.length,
        instances: conns,
        connectionsCount: conns.length,
      };
    });
  }, [catalog, rawConnections, tf]);

  const nodes = useMemo<DemoNodeItem[]>(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const connById = new Map(rawConnections.map((c) => [c.id, c]));
    const activeConnByProvider = new Map<NodeProviderId, NodeConnection>();
    for (const c of rawConnections) {
      if (!activeConnByProvider.has(c.provider) || c.status === "active") {
        activeConnByProvider.set(c.provider, c);
      }
    }

    const resolveCustomLogo = (provider: NodeProviderId, connId?: string | null) => {
      const targetConn = connId
        ? connById.get(connId)
        : activeConnByProvider.get(provider);
      const rawUrl = targetConn?.config?.customLogoUrl;
      return typeof rawUrl === "string" && rawUrl.trim() ? rawUrl.trim() : null;
    };

    return rawNodes.map((n) => {
      const trigPlugin = catalog.find((p) => p.id === n.triggerProvider);
      const trigDef = trigPlugin?.triggers.find((t) => t.id === n.triggerEvent);
      const trigConn = n.triggerConnectionId ? connById.get(n.triggerConnectionId) : undefined;
      const cfgCustomLogo =
        typeof n.triggerConfig?.customLogoUrl === "string" && n.triggerConfig.customLogoUrl.trim()
          ? n.triggerConfig.customLogoUrl.trim()
          : null;
      return {
        id: n.id,
        name: n.name,
        description: n.description || null,
        enabled: n.enabled,
        projectId: n.projectId || null,
        triggerProvider: n.triggerProvider,
        triggerEvent: n.triggerEvent,
        triggerLabel: trigDef?.label || n.triggerEvent,
        triggerConnectionId: n.triggerConnectionId || null,
        triggerConnectionName: trigConn?.name || null,
        triggerCustomLogoUrl:
          cfgCustomLogo || resolveCustomLogo(n.triggerProvider, n.triggerConnectionId),
        triggerConfig: n.triggerConfig || {},
        steps: (n.steps || []).map((st, idx) => {
          const stepConn = st.connectionId ? connById.get(st.connectionId) : undefined;
          const safety = sanitizeStepSafetyConfig(st);
          return {
            id: st.id || `st-${idx}`,
            provider: st.provider,
            action: st.action,
            label:
              catalog.find((p) => p.id === st.provider)?.actions.find((a) => a.id === st.action)?.label ||
              st.action,
            connectionId: st.connectionId || null,
            connectionName: stepConn?.name || null,
            customLogoUrl: resolveCustomLogo(st.provider, st.connectionId),
            params: st.params || {},
            continueOnError: safety.continueOnError,
            retryCount: safety.retryCount,
            retryDelayMs: safety.retryDelayMs,
            timeoutMs: safety.timeoutMs,
            condition: safety.condition,
          };
        }),
        runCount: n.runCount || 0,
        avgDurationMs: 120,
        lastRun: formatRelativeTime(n.lastRunAt),
        inboundUrl: n.hasInboundWebhook ? `${origin}/api/nodes/webhooks/${n.id}` : undefined,
      };
    });
  }, [rawNodes, catalog, rawConnections, formatRelativeTime]);

  const hasActiveRuns = useMemo(
    () => rawRuns.some((r) => r.status === "running" || r.status === "pending"),
    [rawRuns]
  );

  useEffect(() => {
    if (
      !enabled ||
      isOfflineOrLocal ||
      !isAuthenticated ||
      !activeWorkspaceId ||
      !hasActiveRuns ||
      runningNodeIds.length > 0 ||
      !hasRemoteApiBackend()
    ) {
      return;
    }
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const headers = await buildClientAuthHeaders();
        const res = await apiFetch(
          `/api/nodes/runs?workspaceId=${encodeURIComponent(activeWorkspaceId)}&limit=40`,
          { headers }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json().catch(() => null);
        if (data && Array.isArray(data.runs) && !cancelled) {
          setRawRuns(data.runs as NodeRun[]);
          patchWorkspaceCache(activeWorkspaceId, () => ({
            rawRuns: data.runs as NodeRun[],
          }));
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [enabled, isAuthenticated, activeWorkspaceId, hasActiveRuns, runningNodeIds.length]);

  const runs = useMemo<DemoNodeRunItem[]>(() => {
    const nodeMap = new Map(rawNodes.map((n) => [n.id, n]));
    const normalizeStatus = (val: unknown): DemoRunSpanStatus => {
      if (val === "running" || val === "pending" || val === "failed" || val === "skipped") {
        return val;
      }
      return "success";
    };

    return rawRuns.map((r) => {
      const parentNode = nodeMap.get(r.nodeId);
      const output = (r.outputPayload || {}) as { _spans?: unknown };
      const rawSpans = Array.isArray(output._spans) ? output._spans : [];
      const parsedSpans: DemoRunSpan[] =
        rawSpans.length > 0
          ? rawSpans.map((sp: any, idx: number) => ({
              id: String(sp.id || `${r.id}-sp-${idx}`),
              provider: (sp.provider || "chrono") as NodeProviderId,
              operation: String(sp.operation || r.triggerEvent),
              startMs: Number(sp.startMs ?? 0),
              durationMs: Math.max(0, Number(sp.durationMs ?? 0)),
              status: normalizeStatus(sp.status),
              detail: String(sp.detail || tr("Completed", "Completato")),
              logs: Array.isArray(sp.logs) ? sp.logs.map(String) : undefined,
              error: typeof sp.error === "string" ? sp.error : null,
              output: sp.output,
            }))
          : [
              {
                id: `${r.id}-root`,
                provider: parentNode?.triggerProvider || "chrono",
                operation: r.triggerEvent,
                startMs: 0,
                durationMs: Math.max(1, r.durationMs || 45),
                status: normalizeStatus(r.status),
                detail: r.errorMessage || tr("Execution recorded", "Esecuzione registrata"),
                error: r.errorMessage || null,
              },
            ];

      const providers = Array.from(new Set(parsedSpans.map((sp) => sp.provider)));
      const runStatus = normalizeStatus(r.status);
      return {
        id: r.id,
        nodeId: r.nodeId,
        nodeName: parentNode?.name || r.triggerEvent,
        providers: providers.length > 0 ? providers : ["chrono"],
        trigger: `${parentNode?.triggerProvider || "chrono"}.${r.triggerEvent}`,
        status: runStatus,
        durationMs: Math.max(
          0,
          typeof r.durationMs === "number"
            ? r.durationMs
            : parsedSpans.reduce((s, sp) => s + sp.durationMs, 0)
        ),
        executedAt:
          runStatus === "running" || runStatus === "pending"
            ? tr("Running", "In corso")
            : formatRelativeTime(r.executedAt),
        summary:
          r.errorMessage ||
          (runStatus === "running" || runStatus === "pending"
            ? tr("Running sequence...", "Sequenza in esecuzione...")
            : tr("Execution completed", "Esecuzione completata")),
        spans: parsedSpans,
      };
    });
  }, [rawRuns, rawNodes, tr, formatRelativeTime]);

  const inboxItems = useMemo<LiveInboxItem[]>(() => {
    if (rawNotifications.length > 0) {
      return rawNotifications.map((n) => ({
        id: n.id,
        actor: n.title || tr("Notification", "Notifica"),
        verb: "",
        object: n.body || "",
        timeLabel: formatRelativeTime(n.created_at),
        read: Boolean(n.read_at),
        provider: n.type?.includes("discord")
          ? "discord"
          : n.type?.includes("gmail")
            ? "gmail"
            : "chrono",
        targetRoute: n.href?.includes("settings") ? "settings" : "projects",
        href: n.href || null,
      }));
    }

    const acts: LiveInboxItem[] = [];
    for (const proj of store.projects) {
      for (const act of proj.activities || []) {
        acts.push({
          id: act.id,
          actor: users.find((u) => u.id === act.userId)?.name || tr("System", "Sistema"),
          verb: act.action,
          object: act.details || proj.name,
          timeLabel: formatRelativeTime(act.createdAt),
          read: true,
          provider: "chrono",
          targetRoute: "project_detail",
          projectId: proj.id,
        });
      }
    }
    return acts.slice(0, 20);
  }, [rawNotifications, store.projects, users, tr, formatRelativeTime]);

  // Actions
  const mutateLocalCollection = useCallback(
    <T extends { workspaceId?: string }>(storageKey: string, updater: (wsItems: T[]) => T[]): T[] => {
      const all = readLocalCollection<T>(storageKey, []);
      const others = all.filter((it) => it.workspaceId && it.workspaceId !== activeWorkspaceId);
      const currentWs = all.filter((it) => !it.workspaceId || it.workspaceId === activeWorkspaceId);
      const nextWs = updater(currentWs);
      writeLocalCollection(storageKey, [...nextWs, ...others]);
      return nextWs;
    },
    [activeWorkspaceId]
  );

  const saveClient = async (
    payload: Omit<ClientRecord, "id" | "workspaceId" | "createdAt" | "updatedAt"> & {
      id?: string;
    }
  ) => {
    if (!activeWorkspaceId) return false;
    const isUpdate = Boolean(payload.id);

    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      const targetId = payload.id || `cli-${Date.now()}`;
      const nextClients = mutateLocalCollection<ClientRecord>(
        LOCAL_STORAGE_KEYS.clients,
        (prev) => {
          const existing = prev.find((c) => c.id === targetId);
          const nextRecord: ClientRecord = {
            ...payload,
            id: targetId,
            workspaceId: activeWorkspaceId,
            createdAt: existing?.createdAt || now,
            updatedAt: now,
          };
          const updated = isUpdate
            ? prev.map((c) => (c.id === targetId ? nextRecord : c))
            : [...prev, nextRecord];
          return updated.sort((a, b) => a.name.localeCompare(b.name));
        }
      );
      setClientsMissingTable(false);
      setRawClients(nextClients);
      if (isUpdate) {
        const saved = nextClients.find((c) => c.id === targetId);
        if (saved) {
          const nextCosts = mutateLocalCollection<CostEntry>(LOCAL_STORAGE_KEYS.costs, (prev) =>
            prev.map((entry) =>
              entry.clientId === saved.id
                ? {
                    ...entry,
                    counterpartyName: saved.name,
                    counterpartyVat: saved.vatNumber || saved.taxCode || entry.counterpartyVat,
                  }
                : entry
            )
          );
          setRawCosts(nextCosts);
        }
      }
      return true;
    }

    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch(
      isUpdate ? `/api/clients/${encodeURIComponent(payload.id!)}` : "/api/clients",
      {
        method: isUpdate ? "PATCH" : "POST",
        headers,
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          ...payload,
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || tr("Failed to save client record.", "Salvataggio scheda cliente non riuscito."));
    }
    if (data.client) {
      const saved = data.client as ClientRecord;
      setClientsMissingTable(false);
      setRawClients((prev) => {
        const next = isUpdate
          ? prev.map((c) => (c.id === saved.id ? saved : c))
          : [...prev, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      patchWorkspaceCache(activeWorkspaceId, (prev) => {
        const nextClients = isUpdate
          ? prev.rawClients.map((c) => (c.id === saved.id ? saved : c))
          : [...prev.rawClients, saved];
        return {
          clientsMissingTable: false,
          rawClients: nextClients.sort((a, b) => a.name.localeCompare(b.name)),
          ...(isUpdate
            ? {
                rawCosts: prev.rawCosts.map((entry) =>
                  entry.clientId === saved.id
                    ? {
                        ...entry,
                        counterpartyName: saved.name,
                        counterpartyVat: saved.vatNumber || saved.taxCode || entry.counterpartyVat,
                      }
                    : entry
                ),
              }
            : {}),
        };
      });
      if (isUpdate) {
        setRawCosts((prev) =>
          prev.map((entry) =>
            entry.clientId === saved.id
              ? {
                  ...entry,
                  counterpartyName: saved.name,
                  counterpartyVat: saved.vatNumber || saved.taxCode || entry.counterpartyVat,
                }
              : entry
          )
        );
      }
      if (extractChronoMediaPath(saved.logoUrl)) {
        void (async () => {
          try {
            const mediaHeaders = await buildClientAuthHeaders();
            const mediaRes = await apiFetch(
              `/api/v1/media?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
              { headers: mediaHeaders }
            );
            const mediaData = await mediaRes.json().catch(() => ({}));
            if (mediaRes.ok && Array.isArray(mediaData.assets)) {
              setSupabaseMedia(mediaData.assets);
              patchWorkspaceCache(activeWorkspaceId, () => ({ supabaseMedia: mediaData.assets }));
            }
          } catch {
            // Non-fatal background catalog refresh
          }
        })();
      }
    }
    return true;
  };

  const deleteClient = async (clientId: string) => {
    if (!activeWorkspaceId) return;
    if (isOfflineOrLocal) {
      const nextClients = mutateLocalCollection<ClientRecord>(LOCAL_STORAGE_KEYS.clients, (prev) =>
        prev.filter((c) => c.id !== clientId)
      );
      const nextCosts = mutateLocalCollection<CostEntry>(LOCAL_STORAGE_KEYS.costs, (prev) =>
        prev.map((c) => (c.clientId === clientId ? { ...c, clientId: null } : c))
      );
      setRawClients(nextClients);
      setRawCosts(nextCosts);
      return;
    }
    if (inFlightDeleteClientIdsRef.current.has(clientId)) return;
    inFlightDeleteClientIdsRef.current.add(clientId);

    const prevClients = rawClients;
    const prevCosts = rawCosts;
    setRawClients((prev) => prev.filter((c) => c.id !== clientId));
    setRawCosts((prev) =>
      prev.map((c) => (c.clientId === clientId ? { ...c, clientId: null } : c))
    );
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawClients: prev.rawClients.filter((c) => c.id !== clientId),
      rawCosts: prev.rawCosts.map((c) => (c.clientId === clientId ? { ...c, clientId: null } : c)),
    }));

    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/clients/${encodeURIComponent(clientId)}?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || tr("Failed to delete client.", "Eliminazione cliente non riuscita."));
      }
    } catch (error) {
      setRawClients(prevClients);
      setRawCosts(prevCosts);
      patchWorkspaceCache(activeWorkspaceId, () => ({
        rawClients: prevClients,
        rawCosts: prevCosts,
      }));
      throw error;
    } finally {
      inFlightDeleteClientIdsRef.current.delete(clientId);
    }
  };

  const importClientsFromFattureInCloud = async () => {
    if (isOfflineOrLocal) {
      throw new Error(
        tr(
          "Import from Fatture in Cloud is only available in Cloud mode.",
          "Importazione da Fatture in Cloud disponibile solo in modalita Cloud."
        )
      );
    }
    if (!activeWorkspaceId) {
      return { importedCount: 0, updatedCount: 0, totalFetched: 0 };
    }
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/clients/import-fic", {
      method: "POST",
      headers,
      body: JSON.stringify({ workspaceId: activeWorkspaceId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data.error ||
          tr(
            "Import from Fatture in Cloud failed.",
            "Importazione da Fatture in Cloud non riuscita."
          )
      );
    }
    await loadRemoteExtras();
    return {
      importedCount: Number(data.importedCount || 0),
      updatedCount: Number(data.updatedCount || 0),
      totalFetched: Number(data.totalFetched || 0),
    };
  };

  const createCost = async (
    input: Omit<DemoCostRow, "id" | "docStatus" | "date"> & { clientRequestId?: string }
  ) => {
    if (!activeWorkspaceId) return;
    const linkedClient = input.clientId
      ? rawClients.find((c) => c.id === input.clientId)
      : undefined;
    const now = new Date().toISOString();
    const requestId =
      input.clientRequestId?.trim() ||
      `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (isOfflineOrLocal) {
      const entry: CostEntry = {
        id: `cost-${Date.now()}`,
        workspaceId: activeWorkspaceId,
        projectId: input.projectId,
        clientId: input.clientId || null,
        entryType: input.type,
        description: input.description,
        quantity: input.quantity,
        unit: input.unit,
        unitPrice: input.unitPrice,
        vatRate: input.vatRate,
        currency: "EUR",
        counterpartyName: linkedClient?.name || input.counterparty,
        counterpartyVat:
          linkedClient?.vatNumber || linkedClient?.taxCode || input.counterpartyVat || null,
        syncStatus: "draft",
        entryDate: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      };
      const nextCosts = mutateLocalCollection<CostEntry>(LOCAL_STORAGE_KEYS.costs, (prev) => [
        entry,
        ...prev,
      ]);
      setRawCosts(nextCosts);
      return;
    }

    const tempId = `temp-cost-${requestId}`;
    const optimisticEntry: CostEntry = {
      id: tempId,
      workspaceId: activeWorkspaceId,
      projectId: input.projectId,
      clientId: input.clientId || null,
      entryType: input.type,
      description: input.description,
      quantity: input.quantity,
      unit: input.unit,
      unitPrice: input.unitPrice,
      vatRate: input.vatRate,
      currency: "EUR",
      counterpartyName: linkedClient?.name || input.counterparty,
      counterpartyVat:
        linkedClient?.vatNumber || linkedClient?.taxCode || input.counterpartyVat || null,
      syncStatus: "draft",
      entryDate: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
    };

    setRawCosts((prev) => [optimisticEntry, ...prev]);
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawCosts: [optimisticEntry, ...prev.rawCosts],
    }));

    try {
      const headers = await buildClientAuthHeaders({
        "Content-Type": "application/json",
        "Idempotency-Key": requestId,
      });
      const res = await apiFetch("/api/costs", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          projectId: input.projectId,
          clientId: input.clientId || null,
          clientRequestId: requestId,
          entryType: input.type,
          description: input.description,
          quantity: input.quantity,
          unit: input.unit,
          unitPrice: input.unitPrice,
          vatRate: input.vatRate,
          counterpartyName: linkedClient?.name || input.counterparty,
          counterpartyVat:
            linkedClient?.vatNumber || linkedClient?.taxCode || input.counterpartyVat || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || tr("Failed to save cost entry.", "Salvataggio costo non riuscito."));
      }

      if (data.entry) {
        const saved = data.entry as CostEntry;
        if (pendingDeletedTempCostIdsRef.current.has(tempId)) {
          pendingDeletedTempCostIdsRef.current.delete(tempId);
          void apiFetch(
            `/api/costs/${encodeURIComponent(saved.id)}?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
            { method: "DELETE", headers: await buildClientAuthHeaders() }
          ).catch(() => undefined);
          return;
        }
        setRawCosts((prev) => {
          const withoutDupes = prev.filter((c) => c.id !== tempId && c.id !== saved.id);
          return [saved, ...withoutDupes];
        });
        patchWorkspaceCache(activeWorkspaceId, (prev) => ({
          rawCosts: [saved, ...prev.rawCosts.filter((c) => c.id !== tempId && c.id !== saved.id)],
        }));
      }
    } catch (error) {
      pendingDeletedTempCostIdsRef.current.delete(tempId);
      setRawCosts((prev) => prev.filter((c) => c.id !== tempId));
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawCosts: prev.rawCosts.filter((c) => c.id !== tempId),
      }));
      throw error;
    }
  };

  const deleteCost = async (costId: string) => {
    if (!activeWorkspaceId) return;
    if (isOfflineOrLocal) {
      const nextCosts = mutateLocalCollection<CostEntry>(LOCAL_STORAGE_KEYS.costs, (prev) =>
        prev.filter((c) => c.id !== costId)
      );
      setRawCosts(nextCosts);
      return;
    }

    if (costId.startsWith("temp-cost-")) {
      pendingDeletedTempCostIdsRef.current.add(costId);
      setRawCosts((prev) => prev.filter((c) => c.id !== costId));
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawCosts: prev.rawCosts.filter((c) => c.id !== costId),
      }));
      return;
    }

    if (inFlightDeleteCostIdsRef.current.has(costId)) return;
    inFlightDeleteCostIdsRef.current.add(costId);

    const prevCosts = rawCosts;
    setRawCosts((prev) => prev.filter((c) => c.id !== costId));
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawCosts: prev.rawCosts.filter((c) => c.id !== costId),
    }));

    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/costs/${encodeURIComponent(costId)}?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || tr("Failed to delete cost entry.", "Eliminazione voce non riuscita."));
      }
    } catch (error) {
      setRawCosts(prevCosts);
      patchWorkspaceCache(activeWorkspaceId, () => ({
        rawCosts: prevCosts,
      }));
      throw error;
    } finally {
      inFlightDeleteCostIdsRef.current.delete(costId);
    }
  };

  const exportDdt = async (params: {
    projectId: string;
    costIds: string[];
    mode: "internal_pdf" | "fatture_in_cloud";
    clientId?: string | null;
  }) => {
    if (!activeWorkspaceId) return { ok: false, message: tr("No active workspace.", "Workspace non attivo") };
    if (isOfflineOrLocal) {
      if (params.mode === "fatture_in_cloud") {
        return {
          ok: false,
          message: tr(
            "Fatture in Cloud requires online Cloud mode. Use local DDT PDF instead.",
            "Fatture in Cloud richiede modalita Cloud online. Usa DDT PDF locale."
          ),
        };
      }
      const docNum = `DDT-LOC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
      const idSet = new Set(params.costIds);
      const nextCosts = mutateLocalCollection<CostEntry>(LOCAL_STORAGE_KEYS.costs, (prev) =>
        prev.map((c) =>
          idSet.has(c.id)
            ? {
                ...c,
                syncStatus: "synced",
                externalDocProvider: "ddt_pdf",
                externalDocId: docNum,
                updatedAt: new Date().toISOString(),
              }
            : c
        )
      );
      setRawCosts(nextCosts);
      return {
        ok: true,
        message: tf("Document {docNum} saved locally.", "Documento {docNum} registrato in locale.", { docNum }),
      };
    }
    const linked = params.clientId
      ? rawClients.find((c) => c.id === params.clientId)
      : undefined;
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/costs/export-ddt", {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        projectId: params.projectId,
        costIds: params.costIds,
        mode: params.mode,
        ...(params.clientId ? { clientId: params.clientId } : {}),
        ...(linked
          ? {
              recipientName: linked.name,
              recipientVat: linked.vatNumber || linked.taxCode || undefined,
            }
          : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, message: data.error || tr("DDT export failed.", "Esportazione DDT non riuscita.") };
    }
    await loadRemoteExtras();
    return {
      ok: true,
      message:
        params.mode === "fatture_in_cloud"
          ? tr("DDT draft sent to Fatture in Cloud.", "Bozza DDT inviata a Fatture in Cloud.")
          : tf("Document {docNum} ready for PdfVisualizer.", "Documento {docNum} pronto per PdfVisualizer.", {
              docNum: data.ddt?.documentNumber || "DDT",
            }),
    };
  };

  const serializeNodeSteps = (draftSteps: DemoNodeItem["steps"]) =>
    draftSteps.map((s) => {
      const safety = sanitizeStepSafetyConfig(s);
      return {
        id: s.id,
        provider: s.provider,
        action: s.action,
        connectionId: s.connectionId || null,
        params: s.params || {},
        ...(safety.continueOnError ? { continueOnError: true } : {}),
        ...(safety.retryCount > 0 ? { retryCount: safety.retryCount } : {}),
        ...(safety.retryCount > 0 ? { retryDelayMs: safety.retryDelayMs } : {}),
        ...(safety.timeoutMs !== 15000 ? { timeoutMs: safety.timeoutMs } : {}),
        ...(safety.condition ? { condition: safety.condition } : {}),
      };
    });

  const buildNodeTriggerConfig = (draft: DemoNodeItem): Record<string, string | number | boolean | null> => {
    const filter = sanitizeTriggerFilter(draft.triggerConfig);
    if (!filter) return {};
    return {
      filterField: filter.field,
      filterOperator: filter.operator,
      filterValue: filter.value ?? "",
    };
  };

  const createNode = async (draft: DemoNodeItem) => {
    if (!activeWorkspaceId) return false;
    const serializedSteps = serializeNodeSteps(draft.steps);
    const sanitizedTriggerCfg = buildNodeTriggerConfig(draft);
    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      const created: NodeWorkflow = {
        id: draft.id || `node-${Date.now()}`,
        workspaceId: activeWorkspaceId,
        projectId: draft.projectId || null,
        name: draft.name,
        description: draft.description || null,
        enabled: draft.enabled,
        triggerProvider: draft.triggerProvider,
        triggerEvent: draft.triggerEvent,
        triggerConnectionId: draft.triggerConnectionId || null,
        triggerConfig: sanitizedTriggerCfg,
        steps: serializedSteps,
        lastRunAt: null,
        runCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      const nextNodes = mutateLocalCollection<NodeWorkflow>(LOCAL_STORAGE_KEYS.nodes, (prev) => [
        created,
        ...prev,
      ]);
      setRawNodes(nextNodes);
      return true;
    }
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/nodes", {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        projectId: draft.projectId,
        name: draft.name,
        description: draft.description || null,
        enabled: draft.enabled,
        triggerProvider: draft.triggerProvider,
        triggerEvent: draft.triggerEvent,
        triggerConnectionId: draft.triggerConnectionId || null,
        triggerConfig: sanitizedTriggerCfg,
        steps: serializedSteps,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || tr("Failed to create Node.", "Creazione Node non riuscita."));
    }
    if (data.node) {
      setRawNodes((prev) => [data.node, ...prev]);
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawNodes: [data.node, ...prev.rawNodes],
      }));
      if (data.inboundToken && typeof window !== "undefined") {
        setCreatedInboundInfo({
          nodeId: data.node.id,
          nodeName: data.node.name,
          webhookUrl: `${window.location.origin}/api/nodes/webhooks/${data.node.id}`,
          token: data.inboundToken,
        });
      }
    }
    return true;
  };

  const updateNode = async (draft: DemoNodeItem) => {
    if (!activeWorkspaceId) return false;
    const serializedSteps = serializeNodeSteps(draft.steps);
    const sanitizedTriggerCfg = buildNodeTriggerConfig(draft);
    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      const nextNodes = mutateLocalCollection<NodeWorkflow>(LOCAL_STORAGE_KEYS.nodes, (prev) =>
        prev.map((n) =>
          n.id === draft.id
            ? {
                ...n,
                name: draft.name,
                description: draft.description || null,
                enabled: draft.enabled,
                projectId: draft.projectId || null,
                triggerProvider: draft.triggerProvider,
                triggerEvent: draft.triggerEvent,
                triggerConnectionId: draft.triggerConnectionId || null,
                triggerConfig: sanitizedTriggerCfg,
                steps: serializedSteps,
                updatedAt: now,
              }
            : n
        )
      );
      setRawNodes(nextNodes);
      return true;
    }
    const prevSnapshot = rawNodes;
    setRawNodes((prev) =>
      prev.map((n) =>
        n.id === draft.id
          ? {
              ...n,
              name: draft.name,
              enabled: draft.enabled,
              projectId: draft.projectId,
              triggerProvider: draft.triggerProvider,
              triggerEvent: draft.triggerEvent,
              triggerConnectionId: draft.triggerConnectionId || null,
              triggerConfig: sanitizedTriggerCfg,
              steps: serializedSteps,
            }
          : n
      )
    );

    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/nodes", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        id: draft.id,
        name: draft.name,
        description: draft.description || null,
        enabled: draft.enabled,
        projectId: draft.projectId,
        triggerProvider: draft.triggerProvider,
        triggerEvent: draft.triggerEvent,
        triggerConnectionId: draft.triggerConnectionId || null,
        triggerConfig: sanitizedTriggerCfg,
        steps: serializedSteps,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setRawNodes(prevSnapshot);
      throw new Error(data.error || tr("Failed to update Node.", "Aggiornamento Node non riuscito."));
    }
    if (data.node) {
      setRawNodes((prev) => prev.map((n) => (n.id === draft.id ? data.node : n)));
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawNodes: prev.rawNodes.map((n) => (n.id === draft.id ? data.node : n)),
      }));
    }
    return true;
  };

  const toggleNode = async (nodeId: string) => {
    const target = rawNodes.find((n) => n.id === nodeId);
    if (!target || !activeWorkspaceId) return;
    const nextEnabled = !target.enabled;
    if (isOfflineOrLocal) {
      const nextNodes = mutateLocalCollection<NodeWorkflow>(LOCAL_STORAGE_KEYS.nodes, (prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, enabled: nextEnabled, updatedAt: new Date().toISOString() }
            : n
        )
      );
      setRawNodes(nextNodes);
      return;
    }
    setRawNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, enabled: nextEnabled } : n))
    );
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/nodes", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        id: nodeId,
        enabled: nextEnabled,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.node) {
      setRawNodes((prev) => prev.map((n) => (n.id === nodeId ? data.node : n)));
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawNodes: prev.rawNodes.map((n) => (n.id === nodeId ? data.node : n)),
      }));
    } else if (!res.ok) {
      setRawNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, enabled: target.enabled } : n))
      );
    }
  };

  const deleteNode = async (nodeId: string) => {
    if (!activeWorkspaceId) return;
    if (isOfflineOrLocal) {
      const nextNodes = mutateLocalCollection<NodeWorkflow>(LOCAL_STORAGE_KEYS.nodes, (prev) =>
        prev.filter((n) => n.id !== nodeId)
      );
      setRawNodes(nextNodes);
      return;
    }
    if (inFlightDeleteNodeIdsRef.current.has(nodeId)) return;
    inFlightDeleteNodeIdsRef.current.add(nodeId);

    const prevSnapshot = rawNodes;
    setRawNodes((prev) => prev.filter((n) => n.id !== nodeId));
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawNodes: prev.rawNodes.filter((n) => n.id !== nodeId),
    }));

    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/nodes?id=${encodeURIComponent(nodeId)}&workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || tr("Failed to delete Node.", "Eliminazione Node non riuscita."));
      }
    } catch (error) {
      setRawNodes(prevSnapshot);
      patchWorkspaceCache(activeWorkspaceId, () => ({
        rawNodes: prevSnapshot,
      }));
      throw error;
    } finally {
      inFlightDeleteNodeIdsRef.current.delete(nodeId);
    }
  };

  const testRunNode = async (nodeId: string) => {
    if (!activeWorkspaceId) return null;
    if (isOfflineOrLocal) {
      const targetNode = rawNodes.find((n) => n.id === nodeId);
      if (!targetNode) return null;
      const runId = `run-loc-${Date.now()}`;
      const startedIso = new Date().toISOString();
      const stepDur = 65;
      const spans = [
        {
          id: `${runId}-trigger`,
          provider: targetNode.triggerProvider,
          operation: `${targetNode.triggerProvider}.${targetNode.triggerEvent}`,
          startMs: 0,
          durationMs: 12,
          status: "success",
          detail: tr("Local trigger executed", "Trigger locale eseguito"),
          logs: [tr("[+0ms] Local test run (SQLite)", "[+0ms] Esecuzione test locale (SQLite)")],
        },
        ...(targetNode.steps || []).map((st, idx) => ({
          id: `${runId}-s${idx + 1}`,
          provider: st.provider,
          operation: `${st.provider}.${st.action}`,
          startMs: 12 + idx * stepDur,
          durationMs: stepDur,
          status: "success",
          detail: tr("Step simulated in local mode", "Step simulato in modalita locale"),
          logs: [
            tf("[+{ms}ms] Completed in local mode", "[+{ms}ms] Completato in modalita locale", {
              ms: 12 + (idx + 1) * stepDur,
            }),
          ],
        })),
      ];
      const totalMs = 12 + (targetNode.steps || []).length * stepDur;
      const localRun: NodeRun = {
        id: runId,
        workspaceId: activeWorkspaceId,
        nodeId,
        status: "success",
        triggerEvent: targetNode.triggerEvent,
        idempotencyKey: null,
        inputPayload: {},
        outputPayload: { _spans: spans },
        errorMessage: null,
        durationMs: totalMs,
        executedAt: startedIso,
      };
      const nextRuns = mutateLocalCollection<NodeRun>(LOCAL_STORAGE_KEYS.nodeRuns, (prev) =>
        [localRun, ...prev].slice(0, 40)
      );
      const nextNodes = mutateLocalCollection<NodeWorkflow>(LOCAL_STORAGE_KEYS.nodes, (prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, runCount: (n.runCount || 0) + 1, lastRunAt: startedIso }
            : n
        )
      );
      setRawRuns(nextRuns);
      setRawNodes(nextNodes);
      return localRun;
    }
    setRunningNodeIds((prev) => (prev.includes(nodeId) ? prev : [...prev, nodeId]));

    const targetNode = rawNodes.find((n) => n.id === nodeId);
    const tempRunId = `temp-run-${nodeId}-${Date.now()}`;
    const startedIso = new Date().toISOString();
    let activeRunId = tempRunId;
    let finalRun: NodeRun | null = null;

    if (targetNode) {
      const optimisticSpans = [
        {
          id: `${tempRunId}-trigger`,
          provider: targetNode.triggerProvider,
          operation: `${targetNode.triggerProvider}.${targetNode.triggerEvent}`,
          startMs: 0,
          durationMs: 2,
          status: "success",
          detail: tr("Starting manual run...", "Avvio esecuzione manuale..."),
          logs: [tr("[+0ms] Sending request to runner", "[+0ms] Invio richiesta al runner")],
        },
        ...(targetNode.steps || []).map((st, idx) => ({
          id: `${tempRunId}-s${idx + 1}`,
          provider: st.provider,
          operation: `${st.provider}.${st.action}`,
          startMs: 0,
          durationMs: 0,
          status: idx === 0 ? "running" : "pending",
          detail:
            idx === 0
              ? tr("Initializing step...", "Inizializzazione step...")
              : tr("Waiting in queue", "In attesa nella sequenza"),
          logs: [] as string[],
        })),
      ];
      const optimisticRun: NodeRun = {
        id: tempRunId,
        workspaceId: activeWorkspaceId,
        nodeId,
        status: "running",
        triggerEvent: targetNode.triggerEvent,
        idempotencyKey: null,
        inputPayload: {},
        outputPayload: { _spans: optimisticSpans },
        errorMessage: null,
        durationMs: 0,
        executedAt: startedIso,
      };
      setRawRuns((prev) => [optimisticRun, ...prev]);
    }

    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch(`/api/nodes/${encodeURIComponent(nodeId)}/run?stream=1`, {
        method: "POST",
        headers,
        body: JSON.stringify({ workspaceId: activeWorkspaceId, stream: true }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (res.ok && res.body && contentType.includes("application/x-ndjson")) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const handleEvent = (ev: any) => {
          if (!ev || typeof ev !== "object") return;
          if (ev.type === "run:started" && ev.run) {
            const incoming = ev.run as NodeRun;
            activeRunId = incoming.id;
            setRawRuns((prev) => [
              incoming,
              ...prev.filter((r) => r.id !== tempRunId && r.id !== incoming.id),
            ]);
          } else if (
            (ev.type === "step:running" || ev.type === "step:finished") &&
            ev.runId &&
            Array.isArray(ev.spans)
          ) {
            setRawRuns((prev) =>
              prev.map((r) =>
                r.id === ev.runId
                  ? {
                      ...r,
                      outputPayload: {
                        ...(r.outputPayload || {}),
                        _spans: ev.spans,
                      },
                    }
                  : r
              )
            );
          } else if (ev.type === "run:finished" && ev.run) {
            const finished = ev.run as NodeRun;
            finalRun = finished;
            activeRunId = finished.id;
            setRawRuns((prev) => {
              const filtered = prev.filter((r) => r.id !== tempRunId && r.id !== finished.id);
              return [finished, ...filtered];
            });
            setRawNodes((prev) =>
              prev.map((n) =>
                n.id === nodeId
                  ? { ...n, runCount: (n.runCount || 0) + 1, lastRunAt: finished.executedAt }
                  : n
              )
            );
            patchWorkspaceCache(activeWorkspaceId, (prev) => ({
              rawRuns: [
                finished,
                ...prev.rawRuns.filter((r) => r.id !== tempRunId && r.id !== finished.id),
              ],
              rawNodes: prev.rawNodes.map((n) =>
                n.id === nodeId
                  ? { ...n, runCount: (n.runCount || 0) + 1, lastRunAt: finished.executedAt }
                  : n
              ),
            }));
          } else if (ev.type === "error") {
            setRawRuns((prev) =>
              prev.map((r) =>
                r.id === activeRunId
                  ? {
                      ...r,
                      status: "failed",
                      errorMessage: String(ev.error || tr("Execution failed", "Esecuzione fallita")),
                    }
                  : r
              )
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              handleEvent(JSON.parse(trimmed));
            } catch {
              // Ignore malformed partial line
            }
          }
        }
        if (buffer.trim()) {
          try {
            handleEvent(JSON.parse(buffer.trim()));
          } catch {
            // Ignore trailing incomplete chunk
          }
        }
        return finalRun;
      }

      const data = await res.json().catch(() => ({}));
      if (data.run) {
        finalRun = data.run as NodeRun;
        setRawRuns((prev) => [
          finalRun!,
          ...prev.filter((r) => r.id !== tempRunId && r.id !== finalRun!.id),
        ]);
        setRawNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? { ...n, runCount: (n.runCount || 0) + 1, lastRunAt: data.run.executedAt }
              : n
          )
        );
        patchWorkspaceCache(activeWorkspaceId, (prev) => ({
          rawRuns: [
            finalRun!,
            ...prev.rawRuns.filter((r) => r.id !== tempRunId && r.id !== finalRun!.id),
          ],
          rawNodes: prev.rawNodes.map((n) =>
            n.id === nodeId
              ? { ...n, runCount: (n.runCount || 0) + 1, lastRunAt: data.run.executedAt }
              : n
          ),
        }));
      } else {
        setRawRuns((prev) =>
          prev.map((r) =>
            r.id === tempRunId
              ? {
                  ...r,
                  status: "failed",
                  errorMessage: data.error || tr("Manual execution failed", "Esecuzione manuale fallita"),
                }
              : r
          )
        );
      }
      return finalRun;
    } finally {
      setRunningNodeIds((prev) => prev.filter((id) => id !== nodeId));
    }
  };

  const reloadConnections = useCallback(async () => {
    if (!activeWorkspaceId || isOfflineOrLocal) return;
    const headers = await buildClientAuthHeaders();
    const res = await apiFetch(
      `/api/nodes/connections?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
      { headers }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.connections)) {
      const nextIdentities = Array.isArray(data.googleIdentities)
        ? (data.googleIdentities as GoogleOAuthIdentitySummary[])
        : [];
      const nextAllIdentities = Array.isArray(data.oauthIdentities)
        ? (data.oauthIdentities as GoogleOAuthIdentitySummary[])
        : nextIdentities;
      const nextOAuthConfigured = Boolean(data.googleOAuthConfigured);
      const nextProvidersConfigured =
        data.oauthProvidersConfigured && typeof data.oauthProvidersConfigured === "object"
          ? (data.oauthProvidersConfigured as Record<string, boolean>)
          : {};
      const nextPickerConfig =
        data.googlePickerConfig && typeof data.googlePickerConfig === "object"
          ? {
              apiKey:
                typeof data.googlePickerConfig.apiKey === "string"
                  ? data.googlePickerConfig.apiKey
                  : null,
              appId:
                typeof data.googlePickerConfig.appId === "string"
                  ? data.googlePickerConfig.appId
                  : null,
            }
          : { apiKey: null, appId: null };
      setRawConnections(data.connections);
      setGoogleIdentities(nextIdentities);
      setOAuthIdentities(nextAllIdentities);
      setGoogleOAuthConfigured(nextOAuthConfigured);
      setOAuthProvidersConfigured(nextProvidersConfigured);
      setGooglePickerConfig(nextPickerConfig);
      patchWorkspaceCache(activeWorkspaceId, () => ({
        rawConnections: data.connections,
        googleIdentities: nextIdentities,
        oauthIdentities: nextAllIdentities,
        googleOAuthConfigured: nextOAuthConfigured,
        oauthProvidersConfigured: nextProvidersConfigured,
        googlePickerConfig: nextPickerConfig,
      }));
    }
  }, [activeWorkspaceId, isOfflineOrLocal, patchWorkspaceCache]);

  const testConnection = async (payload: {
    provider: NodeProviderId;
    existingConnectionId?: string;
    cloneFromConnectionId?: string;
    oauthIdentityId?: string | null;
    config: Record<string, string>;
    credentials: Record<string, string>;
  }) => {
    if (!activeWorkspaceId) return { ok: false, message: tr("No workspace selected.", "Workspace non selezionato.") };
    if (isOfflineOrLocal) {
      const hasSecret = Object.values(payload.credentials).some(
        (v) => typeof v === "string" && v.trim().length > 0
      );
      const hasExisting = Boolean(payload.existingConnectionId || payload.cloneFromConnectionId);
      const ok = hasSecret || hasExisting || payload.provider === "custom_tool" || payload.provider === "chrono" || payload.provider === "ddt_pdf";
      return {
        ok,
        message: ok
          ? tr("Configuration verified in local mode.", "Configurazione verificata in modalita locale.")
          : tr("Enter at least one credential before testing.", "Inserisci almeno una credenziale prima di testare."),
      };
    }
    const existingConnId = payload.existingConnectionId || payload.cloneFromConnectionId;
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/nodes/connections/test", {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        existingConnectionId: existingConnId,
        oauthIdentityId: payload.oauthIdentityId || null,
        provider: payload.provider,
        config: payload.config,
        credentials: payload.credentials,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(data.ok),
      message:
        data.message ||
        (data.ok
          ? tr("Connection verified.", "Connessione verificata.")
          : tr("Verification failed.", "Verifica fallita.")),
    };
  };

  const saveConnection = async (payload: {
    existingConnectionId?: string | null;
    cloneFromConnectionId?: string | null;
    oauthIdentityId?: string | null;
    provider: NodeProviderId;
    name: string;
    config: Record<string, string>;
    credentials: Record<string, string>;
  }) => {
    if (!activeWorkspaceId) return false;
    const isUpdate = Boolean(payload.existingConnectionId);
    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      const firstCred = Object.values(payload.credentials).find(
        (v) => typeof v === "string" && v.trim().length > 0
      );
      const nextHint = firstCred
        ? firstCred.length > 6
          ? `...${firstCred.slice(-4)}`
          : tr("configured", "configurato")
        : payload.config.identifier || null;
      const nextConnections = mutateLocalCollection<NodeConnection>(
        LOCAL_STORAGE_KEYS.nodeConnections,
        (prev) => {
          if (isUpdate && payload.existingConnectionId) {
            return prev.map((c) =>
              c.id === payload.existingConnectionId
                ? {
                    ...c,
                    name: payload.name,
                    config: { ...c.config, ...payload.config },
                    hasCredentials: c.hasCredentials || Boolean(firstCred),
                    credentialHint: firstCred ? nextHint : payload.config.identifier || c.credentialHint,
                    updatedAt: now,
                  }
                : c
            );
          }
          const created: NodeConnection = {
            id: `lconn-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
            workspaceId: activeWorkspaceId,
            provider: payload.provider,
            name: payload.name,
            status: "active",
            authType:
              payload.provider === "custom_tool" || payload.provider === "webhook"
                ? "webhook"
                : "api_key",
            config: payload.config,
            hasCredentials: Boolean(firstCred || payload.cloneFromConnectionId),
            credentialHint: nextHint,
            createdAt: now,
            updatedAt: now,
          };
          return [created, ...prev];
        }
      );
      setRawConnections(nextConnections);
      return true;
    }
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/nodes/connections", {
      method: isUpdate ? "PATCH" : "POST",
      headers,
      body: JSON.stringify(
        isUpdate
          ? {
              id: payload.existingConnectionId,
              workspaceId: activeWorkspaceId,
              provider: payload.provider,
              name: payload.name,
              config: payload.config,
              credentials: payload.credentials,
              ...(payload.oauthIdentityId !== undefined
                ? { oauthIdentityId: payload.oauthIdentityId }
                : {}),
            }
          : {
              workspaceId: activeWorkspaceId,
              provider: payload.provider,
              name: payload.name,
              config: payload.config,
              credentials: payload.credentials,
              ...(payload.oauthIdentityId ? { oauthIdentityId: payload.oauthIdentityId } : {}),
              ...(payload.cloneFromConnectionId
                ? { cloneFromConnectionId: payload.cloneFromConnectionId }
                : {}),
            }
      ),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || tr("Failed to save connection.", "Salvataggio connessione non riuscito."));
    }
    if (data.connection) {
      setRawConnections((prev) =>
        isUpdate
          ? prev.map((c) => (c.id === payload.existingConnectionId ? data.connection : c))
          : [data.connection, ...prev]
      );
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawConnections: isUpdate
          ? prev.rawConnections.map((c) =>
              c.id === payload.existingConnectionId ? data.connection : c
            )
          : [data.connection, ...prev.rawConnections],
      }));
    }
    if (
      payload.provider === "google_drive" ||
      payload.provider === "google_sheets" ||
      payload.provider === "gmail" ||
      payload.oauthIdentityId
    ) {
      void reloadConnections();
    }
    return true;
  };

  const deleteConnection = async (connectionId: string) => {
    if (!activeWorkspaceId) return;
    if (isOfflineOrLocal) {
      const nextConnections = mutateLocalCollection<NodeConnection>(
        LOCAL_STORAGE_KEYS.nodeConnections,
        (prev) => prev.filter((c) => c.id !== connectionId)
      );
      setRawConnections(nextConnections);
      return;
    }
    if (inFlightDeleteConnectionIdsRef.current.has(connectionId)) return;
    inFlightDeleteConnectionIdsRef.current.add(connectionId);

    const prevConnections = rawConnections;
    setRawConnections((prev) => prev.filter((c) => c.id !== connectionId));
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawConnections: prev.rawConnections.filter((c) => c.id !== connectionId),
    }));

    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/nodes/connections?id=${encodeURIComponent(connectionId)}&workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || tr("Failed to delete configuration.", "Eliminazione configurazione non riuscita."));
      }
    } catch (error) {
      setRawConnections(prevConnections);
      patchWorkspaceCache(activeWorkspaceId, () => ({
        rawConnections: prevConnections,
      }));
      throw error;
    } finally {
      inFlightDeleteConnectionIdsRef.current.delete(connectionId);
    }
  };

  const markNotificationsRead = async (id?: string) => {
    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      const all = readLocalCollection<LiveNotificationRow>(LOCAL_STORAGE_KEYS.inbox, []);
      const next = all.map((n) => (!id || n.id === id ? { ...n, read_at: n.read_at || now } : n));
      writeLocalCollection(LOCAL_STORAGE_KEYS.inbox, next);
      setRawNotifications(next);
      return;
    }
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/notifications", {
      method: "PATCH",
      headers,
      body: JSON.stringify(id ? { id } : { all: true }),
    });
    if (res.ok) {
      const now = new Date().toISOString();
      setRawNotifications((prev) =>
        prev.map((n) => (!id || n.id === id ? { ...n, read_at: n.read_at || now } : n))
      );
      patchWorkspaceCache(activeWorkspaceId, (prev) => ({
        rawNotifications: prev.rawNotifications.map((n) =>
          !id || n.id === id ? { ...n, read_at: n.read_at || now } : n
        ),
      }));
    }
  };

  const computeLatestLocalAssets = (allLocal: ProjectAsset[], wsId: string): ProjectAsset[] => {
    const wsItems = allLocal.filter((a) => (!a.workspaceId || a.workspaceId === wsId) && !a.deletedAt);
    const counts = new Map<string, number>();
    for (const item of wsItems) {
      const gid = item.versionGroupId || item.id;
      counts.set(gid, (counts.get(gid) || 0) + 1);
    }
    return wsItems
      .filter((item) => item.isLatestVersion !== false)
      .map((item) => ({
        ...item,
        versionCount: counts.get(item.versionGroupId || item.id) ?? 1,
      }));
  };

  const refreshAssets = useCallback(async () => {
    if (!activeWorkspaceId) return;
    if (isOfflineOrLocal) {
      const allLocal = readLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, []);
      setRawAssets(computeLatestLocalAssets(allLocal, activeWorkspaceId));
      return;
    }
    const headers = await buildClientAuthHeaders();
    const res = await apiFetch(`/api/assets?workspaceId=${encodeURIComponent(activeWorkspaceId)}`, {
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.assets)) {
      const missing = Boolean(data.missingTable);
      const storage = (data.storageStatus || null) as AssetsStorageStatus | null;
      setRawAssets(data.assets);
      setAssetsMissingTable(missing);
      setAssetsStorageStatus(storage);
      patchWorkspaceCache(activeWorkspaceId, () => ({
        rawAssets: data.assets,
        assetsMissingTable: missing,
        assetsStorageStatus: storage,
      }));
    }
  }, [activeWorkspaceId, isOfflineOrLocal]);

  const uploadAsset = async (input: {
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
    tags?: string[];
  }): Promise<ProjectAsset> => {
    if (!activeWorkspaceId) {
      throw new Error(tr("No workspace selected.", "Nessun workspace selezionato."));
    }

    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      const assetId = `l-ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const proj = projects.find((p) => p.id === input.projectId);
      const localUrl =
        typeof URL !== "undefined" && input.file instanceof Blob
          ? URL.createObjectURL(input.file)
          : "";
      const groupId = input.versionGroupId || assetId;
      let nextVersion = 1;
      let groupCount = 1;
      const allNext = mutateLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, (prev) => {
        const existingGroup = prev.filter((item) => (item.versionGroupId || item.id) === groupId);
        const maxV = existingGroup.reduce((acc, item) => Math.max(acc, item.version || 1), 0);
        nextVersion = existingGroup.length > 0 ? maxV + 1 : 1;
        groupCount = existingGroup.length + 1;
        const createdItem: ProjectAsset = {
          id: assetId,
          workspaceId: activeWorkspaceId,
          projectId: input.projectId,
          projectName: proj?.name || null,
          projectIdentifier: proj?.identifier || null,
          issueId: input.issueId || null,
          costEntryId: input.costEntryId || null,
          clientId: input.clientId || null,
          uploadedBy: store.currentUser?.id || null,
          uploaderName: store.currentUser?.name || null,
          title: input.title?.trim() || input.filename,
          originalFilename: input.filename,
          category: input.category || "general",
          visibility: input.visibility || "project",
          sourceKind: input.sourceKind || "upload",
          storageProvider: "local",
          bucketId: "local-cache",
          storagePath: null,
          externalUrl: localUrl || null,
          mimeType: input.mimeType || "application/octet-stream",
          sizeBytes: input.file.size,
          version: nextVersion,
          versionCount: groupCount,
          versionGroupId: groupId,
          isLatestVersion: true,
          tags: input.tags || [],
          metadata: {},
          status: "ready",
          origin: "project_asset",
          createdAt: now,
          updatedAt: now,
        };
        const updatedPrev = prev.map((item) =>
          (item.versionGroupId || item.id) === groupId
            ? { ...item, isLatestVersion: false, versionCount: groupCount, updatedAt: now }
            : item
        );
        return [createdItem, ...updatedPrev];
      });
      const created = allNext.find((item) => item.id === assetId)!;
      setRawAssets(computeLatestLocalAssets(allNext, activeWorkspaceId));
      return created;
    }

    const created = await uploadProjectAssetDirect({
      workspaceId: activeWorkspaceId,
      ...input,
    });
    setRawAssets((prev) => [
      created,
      ...prev.filter((item) => item.id !== created.id && item.versionGroupId !== created.versionGroupId),
    ]);
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawAssets: [
        created,
        ...prev.rawAssets.filter(
          (item) => item.id !== created.id && item.versionGroupId !== created.versionGroupId
        ),
      ],
    }));
    return created;
  };

  const getAssetUrl = async (asset: ProjectAsset, download = false): Promise<string> => {
    if (!activeWorkspaceId) {
      throw new Error(tr("No workspace selected.", "Nessun workspace selezionato."));
    }
    return resolveProjectAssetReadUrl({
      workspaceId: activeWorkspaceId,
      asset,
      download,
    });
  };

  const updateAsset = async (
    asset: ProjectAsset,
    patch: {
      title?: string;
      category?: ProjectAssetCategory;
      visibility?: ProjectAssetVisibility;
      issueId?: string | null;
      costEntryId?: string | null;
      clientId?: string | null;
      tags?: string[];
    }
  ): Promise<ProjectAsset> => {
    if (!activeWorkspaceId) {
      throw new Error(tr("No workspace selected.", "Nessun workspace selezionato."));
    }
    if (isOfflineOrLocal) {
      const now = new Date().toISOString();
      let updatedItem: ProjectAsset = { ...asset, ...patch, updatedAt: now };
      const next = mutateLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, (prev) =>
        prev.map((item) => {
          if (item.id === asset.id) {
            updatedItem = { ...item, ...patch, updatedAt: now };
            return updatedItem;
          }
          return item;
        })
      );
      setRawAssets(next);
      return updatedItem;
    }

    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch(
      `/api/projects/${encodeURIComponent(asset.projectId)}/assets/${encodeURIComponent(asset.id)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          ...patch,
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.asset) {
      throw new Error(data.error || tr("Failed to update file.", "Aggiornamento file non riuscito."));
    }
    const nextAsset = data.asset as ProjectAsset;
    setRawAssets((prev) => prev.map((item) => (item.id === nextAsset.id ? nextAsset : item)));
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawAssets: prev.rawAssets.map((item) => (item.id === nextAsset.id ? nextAsset : item)),
    }));
    return nextAsset;
  };

  const deleteAsset = async (asset: ProjectAsset, permanent = true): Promise<void> => {
    if (!activeWorkspaceId) return;
    const syncIssueAttachmentCleanup = () => {
      if (!asset.issueId && !asset.id.startsWith("iss-att:")) return;
      const syntheticPrefix = asset.id.startsWith("iss-att:")
        ? asset.id.slice("iss-att:".length)
        : null;
      const splitIdx = syntheticPrefix ? syntheticPrefix.indexOf(":") : -1;
      const targetIssueId =
        splitIdx > 0 ? syntheticPrefix!.slice(0, splitIdx) : asset.issueId;
      const syntheticAttId =
        splitIdx > 0 ? syntheticPrefix!.slice(splitIdx + 1) : null;
      if (!targetIssueId) return;

      useLinearStore.setState((prev) => ({
        issues: prev.issues.map((iss) => {
          if (iss.id !== targetIssueId || !Array.isArray(iss.attachments)) return iss;
          const nextAtts = iss.attachments.filter(
            (att) =>
              att.assetId !== asset.id &&
              att.url !== `asset:${asset.id}` &&
              (!syntheticAttId || att.id !== syntheticAttId)
          );
          return nextAtts.length === iss.attachments.length
            ? iss
            : { ...iss, attachments: nextAtts };
        }),
      }));
    };

    if (isOfflineOrLocal) {
      const groupId = asset.versionGroupId || asset.id;
      const allNext = mutateLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, (prev) => {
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
      setRawAssets(computeLatestLocalAssets(allNext, activeWorkspaceId));
      syncIssueAttachmentCleanup();
      return;
    }

    const headers = await buildClientAuthHeaders();
    const qs = new URLSearchParams({
      workspaceId: activeWorkspaceId,
      permanent: permanent ? "1" : "0",
    });
    const res = await apiFetch(
      `/api/projects/${encodeURIComponent(asset.projectId)}/assets/${encodeURIComponent(asset.id)}?${qs.toString()}`,
      { method: "DELETE", headers }
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || tr("Failed to delete file.", "Eliminazione file non riuscita."));
    }

    setRawAssets((prev) => prev.filter((item) => item.id !== asset.id));
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawAssets: prev.rawAssets.filter((item) => item.id !== asset.id),
    }));
    syncIssueAttachmentCleanup();

    if ((asset.versionCount || asset.version || 1) > 1) {
      await refreshAssets();
    }
  };

  const getAssetVersions = async (
    asset: ProjectAsset
  ): Promise<{ current: ProjectAsset; versions: ProjectAsset[] }> => {
    if (!activeWorkspaceId) {
      throw new Error(tr("No workspace selected.", "Nessun workspace selezionato."));
    }
    if (isOfflineOrLocal) {
      const groupId = asset.versionGroupId || asset.id;
      const allLocal = readLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, []);
      const group = allLocal
        .filter((item) => (item.versionGroupId || item.id) === groupId && !item.deletedAt)
        .sort((a, b) => (b.version || 1) - (a.version || 1));
      const versions = (group.length > 0 ? group : [asset]).map((item) => ({
        ...item,
        versionCount: Math.max(1, group.length),
      }));
      const current = versions.find((v) => v.isLatestVersion) || versions[0];
      return { current, versions };
    }
    return fetchProjectAssetVersions({
      workspaceId: activeWorkspaceId,
      projectId: asset.projectId,
      assetId: asset.id,
    });
  };

  const restoreAssetVersion = async (
    asset: ProjectAsset
  ): Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }> => {
    if (!activeWorkspaceId) {
      throw new Error(tr("No workspace selected.", "Nessun workspace selezionato."));
    }
    if (isOfflineOrLocal) {
      const groupId = asset.versionGroupId || asset.id;
      const now = new Date().toISOString();
      const allNext = mutateLocalCollection<ProjectAsset>(LOCAL_STORAGE_KEYS.assets, (prev) =>
        prev.map((item) => {
          if ((item.versionGroupId || item.id) !== groupId) return item;
          return {
            ...item,
            isLatestVersion: item.id === asset.id,
            updatedAt: now,
          };
        })
      );
      setRawAssets(computeLatestLocalAssets(allNext, activeWorkspaceId));
      const versions = allNext
        .filter((item) => (item.versionGroupId || item.id) === groupId && !item.deletedAt)
        .sort((a, b) => (b.version || 1) - (a.version || 1));
      const promoted = versions.find((v) => v.id === asset.id) || {
        ...asset,
        isLatestVersion: true,
      };
      return { asset: promoted, versions };
    }
    const result = await restoreProjectAssetVersion({
      workspaceId: activeWorkspaceId,
      projectId: asset.projectId,
      assetId: asset.id,
    });
    setRawAssets((prev) => [
      result.asset,
      ...prev.filter(
        (item) =>
          item.id !== result.asset.id && item.versionGroupId !== result.asset.versionGroupId
      ),
    ]);
    patchWorkspaceCache(activeWorkspaceId, (prev) => ({
      rawAssets: [
        result.asset,
        ...prev.rawAssets.filter(
          (item) =>
            item.id !== result.asset.id && item.versionGroupId !== result.asset.versionGroupId
        ),
      ],
    }));
    return result;
  };

  const migrateToR2 = async (opts?: { dryRun?: boolean; includePublicMedia?: boolean }) => {
    if (!activeWorkspaceId || isOfflineOrLocal) {
      throw new Error(
        tr(
          "R2 migration requires an active Cloud session.",
          "La migrazione verso R2 richiede una sessione Cloud attiva."
        )
      );
    }
    const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
    const res = await apiFetch("/api/assets/migrate", {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        dryRun: Boolean(opts?.dryRun),
        includePublicMedia: Boolean(opts?.includePublicMedia),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || tr("Migration failed.", "Migrazione non riuscita."));
    }
    if (!opts?.dryRun) {
      await refreshAssets();
    }
    return data.report;
  };

  return {
    session,
    authChecked,
    isAuthenticated,
    isOfflineOrLocal,
    connectionState,
    loadingRemoteExtras,
    loadingExtras: loadingRemoteExtras,
    revalidatingExtras,
    workspace: store.workspace,
    workspaces: store.workspaces,
    activeWorkspaceId,
    currentUser: store.currentUser,
    supabaseStatus: store.supabaseStatus,
    catalog,
    supabaseMedia,
    assets: rawAssets,
    assetsMissingTable,
    assetsStorageStatus,
    dedicatedKeyConfigured,
    preloadedSmtp,
    preloadedMembers,
    preloadedApiKeys,
    preloadedDbLatencyMs,
    preloadedEnrichmentHints,
    rawConnections,
    googleIdentities,
    oauthIdentities,
    googleOAuthConfigured,
    oauthProvidersConfigured,
    googlePickerConfig,
    reloadConnections,
    clients: rawClients,
    clientsMissingTable,
    busyRunNodeId,
    runningNodeIds,
    createdInboundInfo,
    dismissInboundInfo: () => setCreatedInboundInfo(null),
    users,
    projects,
    issues,
    costs,
    nodes,
    plugins,
    runs,
    inboxItems,
    timelineEvents: store.timelineEvents,
    reloadAll: async () => {
      if (activeWorkspaceId) pulledWsSetRef.current.add(activeWorkspaceId);
      await Promise.all([
        store.pullFromSupabase(true),
        loadRemoteExtras({ forceSpinner: true }),
      ]);
    },
    storeActions: {
      switchWorkspace: store.switchWorkspace,
      createProject: store.createProject,
      updateProject: store.updateProject,
      addMilestone: store.addMilestone,
      toggleMilestone: store.toggleMilestone,
      addProjectUpdate: store.addProjectUpdate,
      createIssue: store.createIssue,
      updateIssue: store.updateIssue,
      moveIssueToStatus: store.moveIssueToStatus,
      addIssueComment: store.addIssueComment,
      updateAccount: store.updateAccount,
      updateCurrentUser: store.updateCurrentUser,
      deleteAccount: store.deleteAccount,
    },
    costActions: {
      createCost,
      deleteCost,
      exportDdt,
    },
    assetActions: {
      refreshAssets,
      uploadAsset,
      getAssetUrl,
      getAssetVersions,
      restoreAssetVersion,
      updateAsset,
      deleteAsset,
      migrateToR2,
    },
    clientActions: {
      saveClient,
      deleteClient,
      importFattureInCloud: importClientsFromFattureInCloud,
    },
    nodeActions: {
      createNode,
      updateNode,
      toggleNode,
      deleteNode,
      testRunNode,
      testConnection,
      saveConnection,
      deleteConnection,
    },
    inboxActions: {
      markNotificationsRead,
    },
  };
}
