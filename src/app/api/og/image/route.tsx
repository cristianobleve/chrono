import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { resolveRequestOriginFromHeaders } from "@/lib/og/crawler";
import { getOgFonts } from "@/lib/og/fonts";
import {
  resolveOgBrandContext,
  resolveOgProfile,
  resolveOgProject,
  resolveOgProjectsIndex,
  sanitizeOgSlug,
  type OgBrandContext,
  type OgKind,
} from "@/lib/og/ogData";
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  renderProfileOgElement,
  renderProjectOgElement,
  renderProjectsIndexOgElement,
} from "@/lib/og/renderOgImage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseKind(raw: string | null): OgKind {
  if (raw === "project" || raw === "projects" || raw === "profile") {
    return raw;
  }
  return "profile";
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const kind = parseKind(url.searchParams.get("kind"));
  const slug = sanitizeOgSlug(url.searchParams.get("slug"));
  const themeParam = url.searchParams.get("theme");

  const requestOrigin = resolveRequestOriginFromHeaders(req.headers, url.origin);

  const [fonts, baseBrand] = await Promise.all([
    getOgFonts(),
    resolveOgBrandContext(requestOrigin),
  ]);

  const resolvedTheme: "dark" | "light" =
    themeParam === "light" ? "light" : themeParam === "dark" ? "dark" : baseBrand.theme;
  const brand: OgBrandContext = {
    ...baseBrand,
    theme: resolvedTheme,
  };

  try {
    let element: React.ReactElement;
    if (kind === "profile") {
      const profile = await resolveOgProfile(slug, brand);
      element = renderProfileOgElement(profile, brand);
    } else if (kind === "projects") {
      const indexInfo = await resolveOgProjectsIndex();
      element = renderProjectsIndexOgElement(indexInfo, brand);
    } else {
      const project = await resolveOgProject(slug);
      element = renderProjectOgElement(project, brand);
    }

    return new ImageResponse(element, {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400",
      },
    });
  } catch {
    const cleanHandle = slug.replace(/^@+/, "") || "chrono";
    const fallbackElement = renderProfileOgElement(
      {
        found: false,
        rawHandle: cleanHandle,
        displayName: `@${cleanHandle}`,
        handle: `@${cleanHandle}`,
        initials: cleanHandle.slice(0, 2).toUpperCase(),
        subtitle: "Chrono",
        updatedToken: "fallback",
      },
      brand
    );

    return new ImageResponse(fallbackElement, {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=60",
      },
    });
  }
}
