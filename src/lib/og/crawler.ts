export type OgKind = "profile" | "project" | "projects";

export interface OgMetaRouteTarget {
  kind: OgKind;
  slug: string;
  originalPath: string;
}

const MAX_SLUG_LENGTH = 80;

const CRAWLER_UA_PATTERNS = [
  /whatsapp/i,
  /telegrambot/i,
  /facebookexternalhit/i,
  /facebot/i,
  /meta-externalagent/i,
  /instagram/i,
  /twitterbot/i,
  /slackbot/i,
  /slack-imgproxy/i,
  /discordbot/i,
  /linkedinbot/i,
  /applebot/i,
  /applemessagesbot/i,
  /skypeuripreview/i,
  /pinterest/i,
  /iframely/i,
  /embedly/i,
  /vkshare/i,
  /redditbot/i,
  /opengraph/i,
  /bingpreview/i,
];

export function isSocialPreviewCrawler(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return CRAWLER_UA_PATTERNS.some((pattern) => pattern.test(userAgent));
}

export function sanitizeOgSlug(rawValue: string | null | undefined, maxLen = MAX_SLUG_LENGTH): string {
  if (!rawValue) return "";
  let decoded = rawValue;
  try {
    decoded = decodeURIComponent(rawValue);
  } catch {
    decoded = rawValue;
  }
  return decoded
    .replace(/[\x00-\x1f\x7f<>"'`\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function matchOgRoutePath(pathname: string): OgMetaRouteTarget | null {
  if (pathname === "/projects" || pathname === "/projects/") {
    return { kind: "projects", slug: "projects", originalPath: "/projects" };
  }

  const atMatch = pathname.match(/^\/(@[^/]+)\/?$/);
  if (atMatch?.[1]) {
    const slug = sanitizeOgSlug(atMatch[1]);
    if (slug) {
      return { kind: "profile", slug, originalPath: pathname };
    }
  }

  const uMatch = pathname.match(/^\/u\/([^/]+)\/?$/);
  if (uMatch?.[1]) {
    const slug = sanitizeOgSlug(uMatch[1]);
    if (slug) {
      return { kind: "profile", slug, originalPath: pathname };
    }
  }

  const profilesMatch = pathname.match(/^\/profiles\/([^/]+)\/?$/);
  if (profilesMatch?.[1]) {
    const slug = sanitizeOgSlug(profilesMatch[1]);
    if (slug) {
      return { kind: "profile", slug, originalPath: pathname };
    }
  }

  const projectMatch = pathname.match(/^\/project\/([^/]+)\/?$/);
  if (projectMatch?.[1]) {
    const slug = sanitizeOgSlug(projectMatch[1]);
    if (slug) {
      return { kind: "project", slug, originalPath: pathname };
    }
  }

  return null;
}

export function resolveRequestOriginFromHeaders(headers: Headers, fallbackOrigin: string): string {
  const rawHost = headers.get("x-forwarded-host") || headers.get("host");
  const rawProto = headers.get("x-forwarded-proto") || "https";
  if (rawHost) {
    const host = rawHost.split(",")[0]?.trim();
    const proto = rawProto.split(",")[0]?.trim() || "https";
    if (host) {
      return `${proto}://${host}`;
    }
  }
  return fallbackOrigin;
}
