import { getRuntimeLanguage, trStatic } from "@/i18n/translator";
import { isDesktopApp } from "./desktop";
import { saveCloudConfigToSqlite } from "./desktopStorage";

export type ChronoConnectionMode = "local" | "cloud";
export type ChronoStorageMode = "local" | "instance_proxy" | "custom_cdn";

export interface ChronoCloudConfig {
  mode: ChronoConnectionMode;
  offlineMode: boolean;
  setupCompleted: boolean;
  instanceSlug?: string;
  connectorUrl: string;
  serverUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  storageMode: ChronoStorageMode;
  mediaBaseUrl: string;
  linkedEmail: string | null;
  lastSyncedAt: string | null;
}

export interface ConnectionSnapshot {
  mode: ChronoConnectionMode;
  offlineMode: boolean;
  networkOnline: boolean;
  isOffline: boolean;
  supabaseConfigured: boolean;
  linkedEmail: string | null;
  connectorUrl: string;
  reason: "local_mode" | "network_offline" | "unconfigured" | "cloud";
}

const CLOUD_CONFIG_STORAGE_KEY = "chrono_cloud_config_v1";
const DEFAULT_CONNECTOR_URL = "http://127.0.0.1:4789";

const ENV_SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const ENV_SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const ENV_CHRONO_API_URL = (process.env.NEXT_PUBLIC_CHRONO_API_URL || "").trim();

const DEFAULT_CONFIG: ChronoCloudConfig = {
  mode: "local",
  offlineMode: true,
  setupCompleted: false,
  instanceSlug: "",
  connectorUrl: DEFAULT_CONNECTOR_URL,
  serverUrl: "",
  supabaseUrl: "",
  supabaseAnonKey: "",
  storageMode: "local",
  mediaBaseUrl: "",
  linkedEmail: null,
  lastSyncedAt: null,
};

type ConfigListener = (config: ChronoCloudConfig) => void;
const listeners = new Set<ConfigListener>();

export function normalizeServerUrl(raw: string): string {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

export function getCloudConfig(): ChronoCloudConfig {
  if (typeof window === "undefined") {
    const hasEnvCloud = Boolean(ENV_SUPABASE_URL && ENV_SUPABASE_ANON_KEY);
    return {
      ...DEFAULT_CONFIG,
      mode: hasEnvCloud ? "cloud" : "local",
      offlineMode: !hasEnvCloud,
      connectorUrl: DEFAULT_CONNECTOR_URL,
      serverUrl: normalizeServerUrl(ENV_CHRONO_API_URL),
      supabaseUrl: ENV_SUPABASE_URL,
      supabaseAnonKey: ENV_SUPABASE_ANON_KEY,
    };
  }

  try {
    const raw = window.localStorage.getItem(CLOUD_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChronoCloudConfig>;
      const mode: ChronoConnectionMode = parsed.mode === "cloud" ? "cloud" : "local";
      const offlineMode =
        typeof parsed.offlineMode === "boolean" ? parsed.offlineMode : mode === "local";
      return {
        mode: offlineMode ? "local" : mode,
        offlineMode,
        setupCompleted:
          typeof parsed.setupCompleted === "boolean" ? parsed.setupCompleted : true,
        instanceSlug: typeof parsed.instanceSlug === "string" ? parsed.instanceSlug.trim() : "",
        connectorUrl:
          normalizeServerUrl(parsed.connectorUrl || DEFAULT_CONNECTOR_URL) || DEFAULT_CONNECTOR_URL,
        serverUrl: normalizeServerUrl(parsed.serverUrl || ""),
        supabaseUrl: (parsed.supabaseUrl || "").trim(),
        supabaseAnonKey: (parsed.supabaseAnonKey || "").trim(),
        storageMode:
          parsed.storageMode === "instance_proxy" || parsed.storageMode === "custom_cdn"
            ? parsed.storageMode
            : offlineMode
              ? "local"
              : "instance_proxy",
        mediaBaseUrl: normalizeServerUrl(parsed.mediaBaseUrl || ""),
        linkedEmail: parsed.linkedEmail || null,
        lastSyncedAt: parsed.lastSyncedAt || null,
      };
    }
  } catch {
    // Fallback to environment defaults
  }

  // On web, default to cloud mode when Supabase env vars are configured.
  // On desktop standalone builds, stay agnostic in local SQLite mode until configured by the user.
  const desktop = isDesktopApp();
  const webCloudReady = !desktop && Boolean(ENV_SUPABASE_URL && ENV_SUPABASE_ANON_KEY);
  return {
    ...DEFAULT_CONFIG,
    mode: webCloudReady ? "cloud" : "local",
    offlineMode: !webCloudReady,
    setupCompleted: !desktop,
    instanceSlug: "",
    connectorUrl: DEFAULT_CONNECTOR_URL,
    serverUrl: desktop ? "" : normalizeServerUrl(ENV_CHRONO_API_URL),
    supabaseUrl: desktop ? "" : ENV_SUPABASE_URL,
    supabaseAnonKey: desktop ? "" : ENV_SUPABASE_ANON_KEY,
    storageMode: webCloudReady ? "instance_proxy" : "local",
    mediaBaseUrl: "",
  };
}

export function saveCloudConfig(updates: Partial<ChronoCloudConfig>): ChronoCloudConfig {
  const current = getCloudConfig();
  let nextMode: ChronoConnectionMode = updates.mode ?? current.mode;
  let nextOffline = updates.offlineMode ?? current.offlineMode;

  if (updates.mode !== undefined && updates.offlineMode === undefined) {
    nextOffline = updates.mode === "local";
  } else if (updates.offlineMode !== undefined && updates.mode === undefined) {
    nextMode = updates.offlineMode ? "local" : "cloud";
  }

  const next: ChronoCloudConfig = {
    ...current,
    ...updates,
    mode: nextMode,
    offlineMode: nextOffline,
    connectorUrl:
      updates.connectorUrl !== undefined
        ? normalizeServerUrl(updates.connectorUrl) || DEFAULT_CONNECTOR_URL
        : current.connectorUrl,
    serverUrl:
      updates.serverUrl !== undefined ? normalizeServerUrl(updates.serverUrl) : current.serverUrl,
    supabaseUrl:
      updates.supabaseUrl !== undefined ? updates.supabaseUrl.trim() : current.supabaseUrl,
    supabaseAnonKey:
      updates.supabaseAnonKey !== undefined
        ? updates.supabaseAnonKey.trim()
        : current.supabaseAnonKey,
    storageMode: updates.storageMode ?? current.storageMode,
    mediaBaseUrl:
      updates.mediaBaseUrl !== undefined
        ? normalizeServerUrl(updates.mediaBaseUrl)
        : current.mediaBaseUrl,
    setupCompleted: updates.setupCompleted ?? current.setupCompleted,
    instanceSlug:
      updates.instanceSlug !== undefined ? updates.instanceSlug.trim() : current.instanceSlug,
  };

  if (typeof window !== "undefined") {
    const serialized = JSON.stringify(next);
    try {
      window.localStorage.setItem(CLOUD_CONFIG_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
    if (isDesktopApp()) {
      saveCloudConfigToSqlite(serialized);
    }
    listeners.forEach((fn) => fn(next));
  }

  return next;
}

export function subscribeCloudConfig(listener: ConfigListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getEffectiveSupabaseCredentials(): { url: string; anonKey: string } | null {
  const cfg = getCloudConfig();
  const desktop = isDesktopApp();
  const url = (cfg.supabaseUrl || (desktop ? "" : ENV_SUPABASE_URL)).trim();
  const anonKey = (cfg.supabaseAnonKey || (desktop ? "" : ENV_SUPABASE_ANON_KEY)).trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getEffectiveSupabaseCredentials() !== null;
}

export function hasNetworkConnection(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export function isOfflineModeActive(): boolean {
  const cfg = getCloudConfig();
  if (cfg.mode === "local" || cfg.offlineMode) return true;
  if (!isSupabaseConfigured()) return true;
  if (!hasNetworkConnection()) return true;
  return false;
}

export function getConnectionSnapshot(): ConnectionSnapshot {
  const cfg = getCloudConfig();
  const networkOnline = hasNetworkConnection();
  const supabaseConfigured = isSupabaseConfigured();
  const isOffline =
    cfg.mode === "local" || cfg.offlineMode || !networkOnline || !supabaseConfigured;
  let reason: ConnectionSnapshot["reason"] = "cloud";
  if (cfg.mode === "local" || cfg.offlineMode) {
    reason = "local_mode";
  } else if (!networkOnline) {
    reason = "network_offline";
  } else if (!supabaseConfigured) {
    reason = "unconfigured";
  }

  return {
    mode: cfg.mode,
    offlineMode: cfg.offlineMode,
    networkOnline,
    isOffline,
    supabaseConfigured,
    linkedEmail: cfg.linkedEmail,
    connectorUrl: cfg.connectorUrl || DEFAULT_CONNECTOR_URL,
    reason,
  };
}

export function subscribeConnectionState(listener: (snap: ConnectionSnapshot) => void): () => void {
  const emit = () => listener(getConnectionSnapshot());
  const unsubConfig = subscribeCloudConfig(emit);
  if (typeof window !== "undefined") {
    window.addEventListener("online", emit);
    window.addEventListener("offline", emit);
  }
  return () => {
    unsubConfig();
    if (typeof window !== "undefined") {
      window.removeEventListener("online", emit);
      window.removeEventListener("offline", emit);
    }
  };
}

export function getChronoApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return normalizeServerUrl(ENV_CHRONO_API_URL);
  }
  const cfg = getCloudConfig();
  if (cfg.serverUrl) return cfg.serverUrl;
  if (ENV_CHRONO_API_URL) return normalizeServerUrl(ENV_CHRONO_API_URL);
  if (!isDesktopApp()) return "";
  return "";
}

export function hasRemoteApiBackend(): boolean {
  if (typeof window === "undefined") return false;
  if (isOfflineModeActive() || !isSupabaseConfigured()) return false;
  if (!isDesktopApp()) return true;
  return Boolean(getChronoApiBaseUrl());
}

export function buildApiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const baseUrl = getChronoApiBaseUrl();
  if (!baseUrl) return cleanPath;
  return `${baseUrl}${cleanPath}`;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (typeof window !== "undefined" && isOfflineModeActive()) {
    throw new Error(
      trStatic(
        "Local offline mode active: network calls are disabled.",
        "Modalità locale offline attiva: chiamate di rete disabilitate."
      )
    );
  }
  if (typeof window !== "undefined" && isDesktopApp() && !hasRemoteApiBackend()) {
    throw new Error(
      trStatic(
        "No remote Chrono server configured for this online action.",
        "Nessun server Chrono remoto configurato per questa azione online."
      )
    );
  }
  const url = buildApiUrl(path);
  const headers = new Headers(init?.headers);
  if (!headers.has("x-chrono-lang")) {
    headers.set("x-chrono-lang", getRuntimeLanguage());
  }
  return fetch(url, { ...init, headers });
}

export interface RemoteChronoServerProbe {
  ok: boolean;
  serverUrl: string;
  instanceSlug?: string;
  siteUrl?: string;
  mediaBaseUrl?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  r2Configured?: boolean;
  latencyMs?: number;
  error?: string;
}

export async function probeChronoServer(rawUrl: string): Promise<RemoteChronoServerProbe> {
  const serverUrl = normalizeServerUrl(rawUrl);
  if (!serverUrl) {
    return {
      ok: false,
      serverUrl: "",
      error: trStatic(
        "Enter a valid Chrono server address.",
        "Inserisci un indirizzo server Chrono valido."
      ),
    };
  }
  if (!hasNetworkConnection()) {
    return {
      ok: false,
      serverUrl,
      error: trStatic("No internet connection.", "Connessione internet assente."),
    };
  }

  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    const res = await fetch(`${serverUrl}/api/public-config`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const elapsed = Math.round(
      (typeof performance !== "undefined" ? performance.now() : Date.now()) - started
    );

    if (!res.ok) {
      return {
        ok: false,
        serverUrl,
        latencyMs: elapsed,
        error: trStatic(
          "The server responded with status {{status}}.",
          "Il server ha risposto con stato {{status}}.",
          { status: res.status }
        ),
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      instanceSlug?: string;
      siteUrl?: string;
      mediaBaseUrl?: string;
      supabaseUrl?: string;
      supabaseAnonKey?: string;
      r2Configured?: boolean;
    };

    if (!data?.supabaseUrl || !data?.supabaseAnonKey) {
      return {
        ok: false,
        serverUrl,
        latencyMs: elapsed,
        error: trStatic(
          "Public Supabase configuration missing on the remote Chrono server.",
          "Configurazione pubblica Supabase mancante sul server Chrono remoto."
        ),
      };
    }

    return {
      ok: true,
      serverUrl,
      instanceSlug: (data.instanceSlug || "").trim(),
      siteUrl: (data.siteUrl || serverUrl).trim(),
      mediaBaseUrl: (data.mediaBaseUrl || `${serverUrl}/media`).trim(),
      supabaseUrl: data.supabaseUrl,
      supabaseAnonKey: data.supabaseAnonKey,
      r2Configured: Boolean(data.r2Configured),
      latencyMs: elapsed,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : trStatic("Server connection error", "Errore di connessione al server");
    return { ok: false, serverUrl, error: message };
  }
}
