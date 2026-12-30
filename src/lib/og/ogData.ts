import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEffectivePublicInstanceConfig } from "@/lib/runtimeConfig";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import {
  isSocialPreviewCrawler,
  matchOgRoutePath,
  sanitizeOgSlug,
  type OgKind,
  type OgMetaRouteTarget,
} from "./crawler";

export {
  isSocialPreviewCrawler,
  matchOgRoutePath,
  sanitizeOgSlug,
  type OgKind,
  type OgMetaRouteTarget,
};

export interface OgBrandContext {
  instanceSlug: string;
  instanceName: string;
  brandTitle: string;
  theme: "dark" | "light";
  siteUrl: string;
}

export interface OgProfileResolved {
  found: boolean;
  rawHandle: string;
  displayName: string;
  handle: string;
  initials: string;
  subtitle: string;
  updatedToken: string;
}

export interface OgProjectResolved {
  found: boolean;
  slug: string;
  identifier: string;
  name: string;
  status: string;
  summary: string;
  progressLabel: string | null;
  targetDateLabel: string | null;
  updatedToken: string;
}

export interface OgProjectsIndexResolved {
  projectCount: number | null;
  activeCount: number | null;
  updatedToken: string;
}

function tryGetSupabaseAdmin(): SupabaseClient | null {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    return getSupabaseAdmin();
  } catch {
    return null;
  }
}

function quotePg(val: string): string {
  return `"${val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function escapeLike(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function extractInitials(label: string): string {
  const cleaned = label.replace(/^@+/, "").trim();
  if (!cleaned) return "CH";
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function buildUpdatedToken(rawDate: string | null | undefined): string {
  if (!rawDate) return "1";
  const ms = Date.parse(rawDate);
  if (Number.isFinite(ms)) {
    return String(Math.floor(ms / 1000));
  }
  return "1";
}

function sanitizeOrigin(rawOrigin?: string): string {
  if (!rawOrigin) return "";
  try {
    return new URL(rawOrigin).origin;
  } catch {
    return "";
  }
}

function isLocalhostUrl(urlValue: string): boolean {
  try {
    const host = new URL(urlValue).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
  } catch {
    return false;
  }
}

function truncateCleanSummary(raw: string, maxLen = 116): string {
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  const slice = normalized.slice(0, maxLen).trimEnd();
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > 48 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,.;:/-]+$/, "")}...`;
}

export async function resolveOgBrandContext(requestOrigin?: string): Promise<OgBrandContext> {
  const cleanOrigin = sanitizeOrigin(requestOrigin);
  try {
    const cfg = await getEffectivePublicInstanceConfig(cleanOrigin);
    const instanceSlug = cfg.instanceSlug.trim();
    const instanceName = cfg.instanceName.trim();
    const brandTitle = instanceName || (instanceSlug ? `Chrono ${instanceSlug.toUpperCase()}` : "Chrono");
    const theme: "dark" | "light" = cfg.defaultTheme === "light" ? "light" : "dark";
    const resolvedSiteUrl =
      cleanOrigin && (!cfg.siteUrl || (isLocalhostUrl(cfg.siteUrl) && !isLocalhostUrl(cleanOrigin)))
        ? cleanOrigin
        : cleanOrigin || cfg.siteUrl;
    return {
      instanceSlug,
      instanceName,
      brandTitle,
      theme,
      siteUrl: resolvedSiteUrl,
    };
  } catch {
    const envSlug = (process.env.NEXT_PUBLIC_INSTANCE_SLUG || "").trim();
    const envName = (process.env.NEXT_PUBLIC_INSTANCE_NAME || "").trim();
    const envSite = (process.env.NEXT_PUBLIC_SITE_URL || cleanOrigin || "").trim().replace(/\/+$/, "");
    const envTheme = (process.env.NEXT_PUBLIC_DEFAULT_THEME || "dark").trim().toLowerCase();
    return {
      instanceSlug: envSlug,
      instanceName: envName,
      brandTitle: envName || (envSlug ? `Chrono ${envSlug.toUpperCase()}` : "Chrono"),
      theme: envTheme === "light" ? "light" : "dark",
      siteUrl: cleanOrigin || envSite,
    };
  }
}

export async function resolveOgProfile(
  rawSlug: string,
  brand: OgBrandContext
): Promise<OgProfileResolved> {
  const sanitized = sanitizeOgSlug(rawSlug);
  const cleanHandle = sanitized.replace(/^@+/, "").trim();
  const displayFallbackHandle = cleanHandle ? `@${cleanHandle}` : "@chrono";
  const lower = cleanHandle.toLowerCase();

  const makeFallback = (): OgProfileResolved => ({
    found: false,
    rawHandle: cleanHandle || "chrono",
    displayName: displayFallbackHandle,
    handle: displayFallbackHandle,
    initials: extractInitials(cleanHandle || "CH"),
    subtitle: brand.instanceSlug ? `Chrono / ${brand.instanceSlug.toUpperCase()}` : "Chrono Profile",
    updatedToken: "fallback",
  });

  if (!cleanHandle || lower === "me" || lower === "default" || lower === "user") {
    return makeFallback();
  }

  const supabase = tryGetSupabaseAdmin();
  if (!supabase) {
    return makeFallback();
  }

  try {
    const qRaw = quotePg(sanitized);
    const qClean = quotePg(cleanHandle);
    const qLike = quotePg(escapeLike(cleanHandle));

    const { data, error } = await supabase
      .from("accounts")
      .select("id, identifier, internal_id, name, username, title, department, updated_at")
      .or(
        `id.eq.${qRaw},id.eq.${qClean},internal_id.eq.${qRaw},internal_id.eq.${qClean},username.ilike.${qLike},identifier.ilike.${qLike}`
      )
      .limit(5);

    if (error || !Array.isArray(data) || data.length === 0) {
      return makeFallback();
    }

    const exact = data.find((row) => {
      const rowUsername = typeof row.username === "string" ? row.username.toLowerCase() : "";
      const rowIdentifier = typeof row.identifier === "string" ? row.identifier.toLowerCase() : "";
      const rowId = typeof row.id === "string" ? row.id : "";
      const rowInternal = typeof row.internal_id === "string" ? row.internal_id : "";
      return (
        rowUsername === lower ||
        rowIdentifier === lower ||
        rowId === sanitized ||
        rowId === cleanHandle ||
        rowInternal === sanitized ||
        rowInternal === cleanHandle
      );
    });

    if (!exact) {
      return makeFallback();
    }

    const rawName = typeof exact.name === "string" ? exact.name.trim() : "";
    const resolvedName =
      rawName && !rawName.includes("@") ? rawName : displayFallbackHandle;
    const resolvedUsername =
      typeof exact.username === "string" && exact.username.trim()
        ? exact.username.trim()
        : cleanHandle;
    const roleLabel =
      (typeof exact.title === "string" && exact.title.trim()) ||
      (typeof exact.department === "string" && exact.department.trim()) ||
      "";

    return {
      found: true,
      rawHandle: resolvedUsername,
      displayName: resolvedName,
      handle: `@${resolvedUsername}`,
      initials: extractInitials(resolvedName),
      subtitle: roleLabel,
      updatedToken: buildUpdatedToken(typeof exact.updated_at === "string" ? exact.updated_at : null),
    };
  } catch {
    return makeFallback();
  }
}

function formatTargetDate(rawDate: string | null | undefined): string | null {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export async function resolveOgProject(rawSlug: string): Promise<OgProjectResolved> {
  const sanitized = sanitizeOgSlug(rawSlug);
  const lower = sanitized.toLowerCase();

  const makeFallback = (): OgProjectResolved => ({
    found: false,
    slug: sanitized || "project",
    identifier: "PRJ",
    name: sanitized || "Project",
    status: "",
    summary: "",
    progressLabel: null,
    targetDateLabel: null,
    updatedToken: "fallback",
  });

  if (!sanitized || lower === "default") {
    return makeFallback();
  }

  const supabase = tryGetSupabaseAdmin();
  if (!supabase) {
    return makeFallback();
  }

  try {
    const qRaw = quotePg(sanitized);
    const qLike = quotePg(escapeLike(sanitized));

    const { data, error } = await supabase
      .from("projects")
      .select("id, identifier, internal_id, name, slug, summary, status, target_date, updated_at")
      .or(
        `id.eq.${qRaw},internal_id.eq.${qRaw},slug.ilike.${qLike},identifier.ilike.${qLike}`
      )
      .order("updated_at", { ascending: false })
      .limit(5);

    if (error || !Array.isArray(data) || data.length === 0) {
      return makeFallback();
    }

    const exact = data.find((row) => {
      const rowSlug = typeof row.slug === "string" ? row.slug.toLowerCase() : "";
      const rowIdentifier = typeof row.identifier === "string" ? row.identifier.toLowerCase() : "";
      const rowId = typeof row.id === "string" ? row.id : "";
      const rowInternal = typeof row.internal_id === "string" ? row.internal_id : "";
      return (
        rowSlug === lower ||
        rowIdentifier === lower ||
        rowId === sanitized ||
        rowInternal === sanitized
      );
    });

    if (!exact) {
      return makeFallback();
    }

    let progressLabel: string | null = null;
    try {
      const { data: issueRows } = await supabase
        .from("issues")
        .select("status")
        .eq("project_id", exact.id)
        .limit(500);
      if (Array.isArray(issueRows) && issueRows.length > 0) {
        const doneCount = issueRows.filter((item) => item.status === "done").length;
        progressLabel = `${doneCount} / ${issueRows.length} issues`;
      }
    } catch {
      progressLabel = null;
    }

    const projectName =
      typeof exact.name === "string" && exact.name.trim() ? exact.name.trim() : sanitized;
    const projectSlug =
      typeof exact.slug === "string" && exact.slug.trim() ? exact.slug.trim() : sanitized;
    const projectIdentifier =
      typeof exact.identifier === "string" && exact.identifier.trim()
        ? exact.identifier.trim()
        : "PRJ";
    const projectStatus =
      typeof exact.status === "string" && exact.status.trim() ? exact.status.trim() : "Planned";
    const projectSummary =
      typeof exact.summary === "string" && exact.summary.trim()
        ? truncateCleanSummary(exact.summary, 116)
        : "";

    return {
      found: true,
      slug: projectSlug,
      identifier: projectIdentifier,
      name: projectName,
      status: projectStatus,
      summary: projectSummary,
      progressLabel,
      targetDateLabel: formatTargetDate(
        typeof exact.target_date === "string" ? exact.target_date : null
      ),
      updatedToken: buildUpdatedToken(typeof exact.updated_at === "string" ? exact.updated_at : null),
    };
  } catch {
    return makeFallback();
  }
}

export async function resolveOgProjectsIndex(): Promise<OgProjectsIndexResolved> {
  const supabase = tryGetSupabaseAdmin();
  if (!supabase) {
    return { projectCount: null, activeCount: null, updatedToken: "1" };
  }
  try {
    const { data, error } = await supabase
      .from("projects")
      .select("status, updated_at")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error || !Array.isArray(data)) {
      return { projectCount: null, activeCount: null, updatedToken: "1" };
    }
    const activeCount = data.filter((item) => item.status === "In Progress").length;
    const latest = typeof data[0]?.updated_at === "string" ? data[0].updated_at : null;
    return {
      projectCount: data.length,
      activeCount,
      updatedToken: buildUpdatedToken(latest),
    };
  } catch {
    return { projectCount: null, activeCount: null, updatedToken: "1" };
  }
}

export interface BuiltOgMetaPayload {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  canonicalUrl: string;
  siteName: string;
  ogType: "website" | "profile";
}

export async function buildOgMetadataFields(options: {
  kind: OgKind;
  slug: string;
  originalPath: string;
  requestOrigin?: string;
}): Promise<BuiltOgMetaPayload> {
  const brand = await resolveOgBrandContext(options.requestOrigin);
  const baseOrigin = sanitizeOrigin(options.requestOrigin) || brand.siteUrl || "";
  const canonicalUrl = baseOrigin ? `${baseOrigin}${options.originalPath}` : options.originalPath;
  const siteName = brand.instanceName || (brand.instanceSlug ? `Chrono / ${brand.instanceSlug.toUpperCase()}` : "Chrono");

  if (options.kind === "profile") {
    const profile = await resolveOgProfile(options.slug, brand);
    const title = profile.found
      ? `${profile.displayName} (${profile.handle})`
      : profile.handle;
    const description = profile.found
      ? profile.subtitle
        ? `${profile.subtitle} su ${siteName}`
        : `Profilo ${profile.handle} su ${siteName}`
      : `Profilo ${profile.handle} su ${siteName}`;
    const imgParams = new URLSearchParams({
      kind: "profile",
      slug: sanitizeOgSlug(options.slug) || "chrono",
      v: profile.updatedToken,
    });
    const imagePath = `/api/og/image?${imgParams.toString()}`;
    return {
      title,
      description,
      imageUrl: baseOrigin ? `${baseOrigin}${imagePath}` : imagePath,
      imageAlt: profile.found ? `${profile.displayName} (${profile.handle})` : profile.handle,
      canonicalUrl,
      siteName,
      ogType: "profile",
    };
  }

  if (options.kind === "projects") {
    const indexInfo = await resolveOgProjectsIndex();
    const title = `Projects`;
    const description =
      typeof indexInfo.projectCount === "number"
        ? `${indexInfo.projectCount} progetti nella workspace ${siteName}.`
        : `Elenco progetti e roadmap su ${siteName}.`;
    const imgParams = new URLSearchParams({
      kind: "projects",
      slug: "projects",
      v: indexInfo.updatedToken,
    });
    const imagePath = `/api/og/image?${imgParams.toString()}`;
    return {
      title,
      description,
      imageUrl: baseOrigin ? `${baseOrigin}${imagePath}` : imagePath,
      imageAlt: `Projects - ${siteName}`,
      canonicalUrl,
      siteName,
      ogType: "website",
    };
  }

  const project = await resolveOgProject(options.slug);
  const title = project.found ? `${project.name} (${project.identifier})` : project.name;
  const description = project.found
    ? project.summary || `${project.identifier} - ${project.status} su ${siteName}`
    : `Progetto ${project.name} su ${siteName}`;
  const imgParams = new URLSearchParams({
    kind: "project",
    slug: sanitizeOgSlug(options.slug) || "project",
    v: project.updatedToken,
  });
  const imagePath = `/api/og/image?${imgParams.toString()}`;
  return {
    title,
    description,
    imageUrl: baseOrigin ? `${baseOrigin}${imagePath}` : imagePath,
    imageAlt: project.found ? `${project.name} (${project.identifier})` : project.name,
    canonicalUrl,
    siteName,
    ogType: "website",
  };
}

export function toNextMetadata(payload: BuiltOgMetaPayload): Metadata {
  return {
    title: payload.title,
    description: payload.description,
    openGraph: {
      type: payload.ogType,
      title: payload.title,
      description: payload.description,
      siteName: payload.siteName,
      url: payload.canonicalUrl || undefined,
      images: [
        {
          url: payload.imageUrl,
          width: 1200,
          height: 630,
          alt: payload.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: payload.title,
      description: payload.description,
      images: [payload.imageUrl],
    },
  };
}
