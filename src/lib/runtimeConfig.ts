import { createClient } from "@supabase/supabase-js";
import { decryptSecrets, encryptSecrets } from "@/lib/nodes/crypto";
import { isMissingRelationError } from "@/lib/costService";

export type ChronoColorPaletteId =
  | "monochrome"
  | "slate"
  | "cobalt"
  | "emerald"
  | "stone";

export type ChronoThemeMode = "system" | "dark" | "light";

export interface PublicInstanceConfig {
  instanceSlug: string;
  instanceName: string;
  disableLanding: boolean;
  siteUrl: string;
  mediaBaseUrl: string;
  defaultTheme: ChronoThemeMode;
  defaultPalette: ChronoColorPaletteId;
}

export const RUNTIME_SECRET_ENV_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_ASSETS_BUCKET",
  "R2_JURISDICTION",
  "R2_ENDPOINT",
  "R2_REGION",
  "R2_BUCKET_NAME",
  "R2_PUBLIC_BUCKET",
  "R2_PUBLIC_DOMAIN",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_ENCRYPTION",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "SMTP_TLS_REJECT_UNAUTHORIZED",
  "GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "GROQ_API_KEY",
  "AI_ALLOWED_BASE_URLS",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_PICKER_API_KEY",
  "GOOGLE_APP_ID",
  "OAUTH_ENCRYPTION_KEY",
  "VERCEL_CLIENT_ID",
  "VERCEL_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "GITLAB_CLIENT_ID",
  "GITLAB_CLIENT_SECRET",
  "GITLAB_BASE_URL",
  "LINEAR_CLIENT_ID",
  "LINEAR_CLIENT_SECRET",
  "NOTION_CLIENT_ID",
  "NOTION_CLIENT_SECRET",
  "SUPABASE_OAUTH_CLIENT_ID",
  "SUPABASE_OAUTH_CLIENT_SECRET",
  "FIC_CLIENT_ID",
  "FIC_CLIENT_SECRET",
  "SLACK_CLIENT_ID",
  "SLACK_CLIENT_SECRET",
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_SECRET",
  "OPENAPI_IT_API_KEY",
  "BRANDFETCH_CLIENT_ID",
  "LOGODEV_PUBLIC_KEY",
] as const;

export type RuntimeSecretEnvKey = (typeof RUNTIME_SECRET_ENV_KEYS)[number];

interface RuntimeCacheState {
  loadedAt: number;
  publicConfig: Partial<PublicInstanceConfig>;
  secrets: Record<string, string>;
  tableMissing: boolean;
}

const CACHE_TTL_MS = 15_000;
const GLOBAL_CACHE_KEY = "__chronoRuntimeConfigCache";

function getGlobalCache(): RuntimeCacheState {
  const g = globalThis as Record<string, unknown>;
  const existing = g[GLOBAL_CACHE_KEY] as RuntimeCacheState | undefined;
  if (existing) return existing;
  const fresh: RuntimeCacheState = {
    loadedAt: 0,
    publicConfig: {},
    secrets: {},
    tableMissing: false,
  };
  g[GLOBAL_CACHE_KEY] = fresh;
  return fresh;
}

export function invalidateRuntimeConfigCache(): void {
  const cache = getGlobalCache();
  cache.loadedAt = 0;
  cache.publicConfig = {};
  cache.secrets = {};
  cache.tableMissing = false;
}

function normalizeThemeMode(raw: unknown): ChronoThemeMode {
  if (raw === "light" || raw === "dark" || raw === "system") return raw;
  return "dark";
}

function normalizePaletteId(raw: unknown): ChronoColorPaletteId {
  if (
    raw === "monochrome" ||
    raw === "slate" ||
    raw === "cobalt" ||
    raw === "emerald" ||
    raw === "stone"
  ) {
    return raw;
  }
  return "monochrome";
}

function getSupabaseAdminCredentials(): { url: string; secretKey: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!url || !secretKey) return null;
  return { url, secretKey };
}

export async function ensureRuntimeConfigLoaded(force = false): Promise<{
  publicConfig: Partial<PublicInstanceConfig>;
  secrets: Record<string, string>;
  tableMissing: boolean;
}> {
  const cache = getGlobalCache();
  if (!force && cache.loadedAt > 0 && Date.now() - cache.loadedAt < CACHE_TTL_MS) {
    return {
      publicConfig: cache.publicConfig,
      secrets: cache.secrets,
      tableMissing: cache.tableMissing,
    };
  }

  const creds = getSupabaseAdminCredentials();
  if (!creds) {
    cache.loadedAt = Date.now();
    return { publicConfig: {}, secrets: {}, tableMissing: false };
  }

  try {
    const sb = createClient(creds.url, creds.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await sb
      .from("instance_settings")
      .select("public_config, secrets_encrypted")
      .eq("id", "default")
      .maybeSingle();

    if (error) {
      cache.tableMissing = isMissingRelationError(error);
      cache.loadedAt = Date.now();
      return {
        publicConfig: cache.publicConfig,
        secrets: cache.secrets,
        tableMissing: cache.tableMissing,
      };
    }

    cache.tableMissing = false;
    const rawPub =
      data?.public_config && typeof data.public_config === "object"
        ? (data.public_config as Record<string, unknown>)
        : {};
    const parsedPublic: Partial<PublicInstanceConfig> = {};
    if (typeof rawPub.instanceSlug === "string") parsedPublic.instanceSlug = rawPub.instanceSlug.trim();
    if (typeof rawPub.instanceName === "string") parsedPublic.instanceName = rawPub.instanceName.trim();
    if (typeof rawPub.disableLanding === "boolean") parsedPublic.disableLanding = rawPub.disableLanding;
    if (typeof rawPub.siteUrl === "string") parsedPublic.siteUrl = rawPub.siteUrl.trim().replace(/\/+$/, "");
    if (typeof rawPub.mediaBaseUrl === "string") {
      parsedPublic.mediaBaseUrl = rawPub.mediaBaseUrl.trim().replace(/\/+$/, "");
    }
    if (rawPub.defaultTheme) parsedPublic.defaultTheme = normalizeThemeMode(rawPub.defaultTheme);
    if (rawPub.defaultPalette) parsedPublic.defaultPalette = normalizePaletteId(rawPub.defaultPalette);

    let parsedSecrets: Record<string, string> = {};
    if (typeof data?.secrets_encrypted === "string" && data.secrets_encrypted.trim()) {
      try {
        parsedSecrets = decryptSecrets(data.secrets_encrypted);
      } catch (decErr) {
        console.warn("[runtimeConfig] Unable to decrypt runtime vault:", decErr);
      }
    }

    cache.publicConfig = parsedPublic;
    cache.secrets = parsedSecrets;
    cache.loadedAt = Date.now();
    return {
      publicConfig: cache.publicConfig,
      secrets: cache.secrets,
      tableMissing: false,
    };
  } catch (err) {
    console.warn("[runtimeConfig] Error loading runtime config:", err);
    cache.loadedAt = Date.now();
    return {
      publicConfig: cache.publicConfig,
      secrets: cache.secrets,
      tableMissing: cache.tableMissing,
    };
  }
}

export function getRuntimeEnv(name: string): string {
  const fromEnv = (process.env[name] || "").trim();
  if (fromEnv) return fromEnv;
  const cache = getGlobalCache();
  const fromVault = (cache.secrets[name] || "").trim();
  if (fromVault) return fromVault;
  return "";
}

export function resolveEnvPublicInstanceConfig(): PublicInstanceConfig {
  const instanceSlug = (
    process.env.NEXT_PUBLIC_INSTANCE_SLUG ||
    process.env.CHRONO_INSTANCE_SLUG ||
    ""
  ).trim();
  const instanceName = (
    process.env.NEXT_PUBLIC_INSTANCE_NAME ||
    process.env.CHRONO_INSTANCE_NAME ||
    ""
  ).trim();
  const disableLandingRaw = (
    process.env.NEXT_PUBLIC_DISABLE_LANDING ||
    process.env.CHRONO_DISABLE_LANDING ||
    ""
  )
    .trim()
    .toLowerCase();
  const disableLanding = disableLandingRaw === "true" || disableLandingRaw === "1";
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const mediaBaseUrl = (
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL ||
    process.env.CHRONO_MEDIA_BASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  return {
    instanceSlug,
    instanceName,
    disableLanding,
    siteUrl,
    mediaBaseUrl,
    defaultTheme: normalizeThemeMode(process.env.NEXT_PUBLIC_DEFAULT_THEME),
    defaultPalette: normalizePaletteId(process.env.NEXT_PUBLIC_DEFAULT_PALETTE),
  };
}

export async function getEffectivePublicInstanceConfig(
  requestOrigin?: string
): Promise<PublicInstanceConfig> {
  const loaded = await ensureRuntimeConfigLoaded();
  const envCfg = resolveEnvPublicInstanceConfig();
  const dbCfg = loaded.publicConfig;

  const siteUrl = (dbCfg.siteUrl || envCfg.siteUrl || requestOrigin || "")
    .trim()
    .replace(/\/+$/, "");
  const mediaBaseUrl = (
    dbCfg.mediaBaseUrl ||
    envCfg.mediaBaseUrl ||
    (siteUrl ? `${siteUrl}/media` : "/media")
  )
    .trim()
    .replace(/\/+$/, "");

  return {
    instanceSlug: (dbCfg.instanceSlug || envCfg.instanceSlug || "").trim(),
    instanceName: (dbCfg.instanceName || envCfg.instanceName || "").trim(),
    disableLanding:
      typeof dbCfg.disableLanding === "boolean" ? dbCfg.disableLanding : envCfg.disableLanding,
    siteUrl,
    mediaBaseUrl,
    defaultTheme: dbCfg.defaultTheme || envCfg.defaultTheme,
    defaultPalette: dbCfg.defaultPalette || envCfg.defaultPalette,
  };
}

export async function saveRuntimeInstanceSettings(params: {
  publicConfig?: Partial<PublicInstanceConfig>;
  secretsPatch?: Record<string, string | null | undefined>;
  updatedBy?: string | null;
  supabaseUrl?: string;
  supabaseSecretKey?: string;
}): Promise<{ saved: boolean; tableMissing: boolean; error?: string }> {
  const url = (
    params.supabaseUrl ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const secretKey = (params.supabaseSecretKey || process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!url || !secretKey) {
    return { saved: false, tableMissing: false, error: "Supabase admin credentials not provided." };
  }

  const sb = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: existing, error: readErr } = await sb
    .from("instance_settings")
    .select("public_config, secrets_encrypted")
    .eq("id", "default")
    .maybeSingle();

  if (readErr) {
    if (isMissingRelationError(readErr)) {
      return {
        saved: false,
        tableMissing: true,
        error: "Table public.instance_settings not found. Run migration 20261230000000_instance_settings.sql.",
      };
    }
    return { saved: false, tableMissing: false, error: readErr.message };
  }

  const prevPub =
    existing?.public_config && typeof existing.public_config === "object"
      ? (existing.public_config as Record<string, unknown>)
      : {};
  const nextPub = {
    ...prevPub,
    ...(params.publicConfig || {}),
  };

  let prevSecrets: Record<string, string> = {};
  if (typeof existing?.secrets_encrypted === "string" && existing.secrets_encrypted.trim()) {
    try {
      prevSecrets = decryptSecrets(existing.secrets_encrypted);
    } catch {
      prevSecrets = {};
    }
  }

  const nextSecrets: Record<string, string> = { ...prevSecrets };
  for (const [key, val] of Object.entries(params.secretsPatch || {})) {
    if (val === null) {
      delete nextSecrets[key];
    } else if (typeof val === "string" && val.trim().length > 0) {
      nextSecrets[key] = val.trim();
    }
  }

  // Temporarily populate SUPABASE_SECRET_KEY so first-time encryption succeeds even on Vercel before redeploy
  const prevSecretEnv = process.env.SUPABASE_SECRET_KEY;
  if (!prevSecretEnv && secretKey) {
    process.env.SUPABASE_SECRET_KEY = secretKey;
  }
  let encrypted = existing?.secrets_encrypted || null;
  try {
    encrypted = Object.keys(nextSecrets).length > 0 ? encryptSecrets(nextSecrets) : null;
  } finally {
    if (!prevSecretEnv && secretKey) {
      delete process.env.SUPABASE_SECRET_KEY;
    }
  }

  const { error: upsertErr } = await sb.from("instance_settings").upsert({
    id: "default",
    public_config: nextPub,
    secrets_encrypted: encrypted,
    updated_at: new Date().toISOString(),
    updated_by: params.updatedBy || null,
  });

  if (upsertErr) {
    if (isMissingRelationError(upsertErr)) {
      return {
        saved: false,
        tableMissing: true,
        error: "Table public.instance_settings not found.",
      };
    }
    return { saved: false, tableMissing: false, error: upsertErr.message };
  }

  invalidateRuntimeConfigCache();
  await ensureRuntimeConfigLoaded(true);
  return { saved: true, tableMissing: false };
}
