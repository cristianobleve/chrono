import { buildApiUrl, getChronoApiBaseUrl, getCloudConfig } from "./cloudConfig";
import { isDesktopApp } from "./desktop";

export const CHRONO_MEDIA_BUCKET = "chrono-media";
export const DEFAULT_CHRONO_MEDIA_BASE_URL = "/media";

export interface StoredMediaAssetItem {
  path: string;
  name: string;
  kind: "cover" | "icon" | "attachment" | "other";
  url: string;
  size: number | null;
  mimeType: string | null;
  updatedAt: string | null;
  workspaceScoped: boolean;
}

const SUPABASE_PUBLIC_BUCKET_RE =
  /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/chrono-media\/([^?#]+?)(?:\?[^#]*)?$/i;
const R2_PRIVATE_ENDPOINT_RE =
  /^https?:\/\/[a-z0-9-]+(?:\.(?:eu|fedramp))?\.r2\.cloudflarestorage\.com\/([^/?#]+)\/([^?#]+?)(?:\?([^#]*))?$/i;
const MEDIA_HTTP_PATH_RE = /^https?:\/\/([^/]+)\/media\/([^?#]+?)(?:\?[^#]*)?$/i;
const RELATIVE_MEDIA_PATH_RE = /^\/media\/([^?#]+?)(?:\?[^#]*)?$/i;

export function getCanonicalMediaBaseUrl(): string {
  if (typeof window !== "undefined") {
    const cfg = getCloudConfig();
    if (cfg.mediaBaseUrl) {
      return cfg.mediaBaseUrl.replace(/\/+$/, "");
    }
    if (cfg.serverUrl && isDesktopApp()) {
      return `${cfg.serverUrl.replace(/\/+$/, "")}/media`;
    }
  }
  const configured = (
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL ||
    process.env.CHRONO_MEDIA_BASE_URL ||
    DEFAULT_CHRONO_MEDIA_BASE_URL
  )
    .trim()
    .replace(/\/+$/, "");
  return configured || DEFAULT_CHRONO_MEDIA_BASE_URL;
}

function getCanonicalMediaHostname(): string | null {
  try {
    return new URL(getCanonicalMediaBaseUrl()).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function sanitizeChronoMediaPath(rawPath: string): string | null {
  const cleaned = rawPath.replace(/^\/+/, "").trim();
  if (!cleaned || cleaned.includes("\\")) return null;

  const segments = cleaned.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === ".." || /[\x00-\x1f]/.test(seg))) {
    return null;
  }

  return segments.join("/");
}

function isKnownChronoMediaHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().split(":")[0];
  const configuredHost = getCanonicalMediaHostname();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    (configuredHost !== null && lower === configuredHost)
  );
}

/**
 * Extracts the storage path inside `chrono-media` from either a legacy Supabase Storage
 * public URL or a branded `/media/...` URL. Returns null for unrelated external URLs.
 */
export function extractChronoMediaPath(rawUrl?: string | null): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const supaMatch = trimmed.match(SUPABASE_PUBLIC_BUCKET_RE);
  if (supaMatch?.[1]) {
    return sanitizeChronoMediaPath(supaMatch[1]);
  }

  const r2Match = trimmed.match(R2_PRIVATE_ENDPOINT_RE);
  if (r2Match?.[2]) {
    const query = r2Match[3] || "";
    if (!/X-Amz-Signature=/i.test(query)) {
      let decodedKey = r2Match[2];
      try {
        decodedKey = decodeURIComponent(r2Match[2]);
      } catch {
        decodedKey = r2Match[2];
      }
      return sanitizeChronoMediaPath(decodedKey);
    }
  }

  const relMatch = trimmed.match(RELATIVE_MEDIA_PATH_RE);
  if (relMatch?.[1]) {
    return sanitizeChronoMediaPath(relMatch[1]);
  }

  const httpMediaMatch = trimmed.match(MEDIA_HTTP_PATH_RE);
  if (httpMediaMatch?.[1] && httpMediaMatch?.[2] && isKnownChronoMediaHost(httpMediaMatch[1])) {
    return sanitizeChronoMediaPath(httpMediaMatch[2]);
  }

  return null;
}

export function buildPublicMediaUrl(storagePath: string): string {
  const safePath = sanitizeChronoMediaPath(storagePath) || storagePath.replace(/^\/+/, "");
  return `${getCanonicalMediaBaseUrl()}/${safePath}`;
}

export function normalizeStoredMediaUrl(rawUrl: string): string;
export function normalizeStoredMediaUrl(rawUrl: string | null | undefined): string | null;
export function normalizeStoredMediaUrl(rawUrl?: string | null): string | null {
  if (rawUrl === undefined || rawUrl === null) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const mediaPath = extractChronoMediaPath(trimmed);
  if (!mediaPath) return rawUrl;

  return buildPublicMediaUrl(mediaPath);
}

export function rewriteLegacyMediaUrlsInText(text: string): string;
export function rewriteLegacyMediaUrlsInText(text: string | null | undefined): string | null;
export function rewriteLegacyMediaUrlsInText(text?: string | null): string | null {
  if (text === undefined || text === null) return null;
  return text.replace(
    /https?:\/\/[a-z0-9.-]+\.supabase\.co\/storage\/v1\/object\/public\/chrono-media\/([^\s)"'<>]+)/gi,
    (_full, rawPath: string) => {
      const clean = sanitizeChronoMediaPath(rawPath);
      return clean ? buildPublicMediaUrl(clean) : _full;
    }
  );
}

export function normalizeProjectMediaFields<T extends Record<string, any>>(row: T): T {
  const next = { ...row } as Record<string, any>;
  if (typeof next.cover_url === "string") {
    next.cover_url = normalizeStoredMediaUrl(next.cover_url);
  }
  if (typeof next.coverUrl === "string") {
    next.coverUrl = normalizeStoredMediaUrl(next.coverUrl);
  }
  if (typeof next.icon === "string" && extractChronoMediaPath(next.icon)) {
    next.icon = normalizeStoredMediaUrl(next.icon);
  }
  if (typeof next.icon_bg === "string" && extractChronoMediaPath(next.icon_bg)) {
    next.icon_bg = normalizeStoredMediaUrl(next.icon_bg);
  }
  if (typeof next.iconBg === "string" && extractChronoMediaPath(next.iconBg)) {
    next.iconBg = normalizeStoredMediaUrl(next.iconBg);
  }
  if (typeof next.description === "string") {
    next.description = rewriteLegacyMediaUrlsInText(next.description);
  }
  return next as T;
}

export function normalizeAccountMediaFields<T extends Record<string, any>>(row: T): T {
  const next = { ...row } as Record<string, any>;
  if (typeof next.avatar_url === "string") {
    next.avatar_url = normalizeStoredMediaUrl(next.avatar_url);
  }
  if (typeof next.avatarUrl === "string") {
    next.avatarUrl = normalizeStoredMediaUrl(next.avatarUrl);
  }
  if (typeof next.cover_url === "string") {
    next.cover_url = normalizeStoredMediaUrl(next.cover_url);
  }
  if (typeof next.coverUrl === "string") {
    next.coverUrl = normalizeStoredMediaUrl(next.coverUrl);
  }
  return next as T;
}

/**
 * Resolves a media URL for UI rendering across web and standalone Tauri desktop builds.
 */
export function resolveClientMediaUrl(rawUrl: string): string;
export function resolveClientMediaUrl(rawUrl: string | null | undefined): string | null;
export function resolveClientMediaUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const mediaPath = extractChronoMediaPath(rawUrl);
  if (!mediaPath) return rawUrl;

  if (typeof window === "undefined") {
    return `/media/${mediaPath}`;
  }

  if (isDesktopApp()) {
    const cfg = getCloudConfig();
    if (cfg.storageMode === "custom_cdn" && cfg.mediaBaseUrl) {
      return `${cfg.mediaBaseUrl.replace(/\/+$/, "")}/${mediaPath}`;
    }
    const apiBase = getChronoApiBaseUrl();
    return apiBase ? buildApiUrl(`/media/${mediaPath}`) : `/media/${mediaPath}`;
  }

  return `/media/${mediaPath}`;
}
