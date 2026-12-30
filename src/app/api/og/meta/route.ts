import { NextRequest, NextResponse } from "next/server";
import { buildOgMetadataFields, sanitizeOgSlug, type OgKind } from "@/lib/og/ogData";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseKind(raw: string | null): OgKind {
  if (raw === "project" || raw === "projects" || raw === "profile") {
    return raw;
  }
  return "profile";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizePath(rawPath: string | null): string {
  if (!rawPath || !rawPath.startsWith("/") || rawPath.startsWith("//")) {
    return "/";
  }
  return rawPath.replace(/[\x00-\x1f\x7f<>"'`\\]/g, "");
}

export async function GET(req: NextRequest) {
  const kind = parseKind(
    req.headers.get("x-chrono-og-kind") || req.nextUrl.searchParams.get("kind")
  );
  const slug = sanitizeOgSlug(
    req.headers.get("x-chrono-og-slug") || req.nextUrl.searchParams.get("slug")
  );
  const originalPath = sanitizePath(
    req.headers.get("x-chrono-og-path") || req.nextUrl.searchParams.get("path")
  );

  const forwardedHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const forwardedProto =
    req.headers.get("x-forwarded-proto") ||
    req.nextUrl.protocol.replace(":", "") ||
    "https";
  const requestOrigin = forwardedHost
    ? `${forwardedProto.split(",")[0].trim()}://${forwardedHost.split(",")[0].trim()}`
    : req.nextUrl.origin;

  const meta = await buildOgMetadataFields({
    kind,
    slug,
    originalPath,
    requestOrigin,
  });

  const fullTitle = meta.title.includes(meta.siteName)
    ? meta.title
    : `${meta.title} | ${meta.siteName}`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(fullTitle)}</title>
    <meta name="description" content="${escapeHtml(meta.description)}" />
    <meta property="og:type" content="${escapeHtml(meta.ogType)}" />
    <meta property="og:site_name" content="${escapeHtml(meta.siteName)}" />
    <meta property="og:title" content="${escapeHtml(meta.title)}" />
    <meta property="og:description" content="${escapeHtml(meta.description)}" />
    <meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />
    <meta property="og:image" content="${escapeHtml(meta.imageUrl)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(meta.title)}" />
    <meta name="twitter:description" content="${escapeHtml(meta.description)}" />
    <meta name="twitter:image" content="${escapeHtml(meta.imageUrl)}" />
  </head>
  <body>
    <main>
      <h1>${escapeHtml(meta.title)}</h1>
      <p>${escapeHtml(meta.description)}</p>
    </main>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=600",
      Vary: "User-Agent",
    },
  });
}
