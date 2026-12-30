import { NextRequest, NextResponse } from "next/server";
import { CHRONO_MEDIA_BUCKET, sanitizeChronoMediaPath } from "@/lib/mediaUrl";
import { fetchS3ObjectResponse } from "@/lib/s3Storage";

type RouteContext = { params: Promise<{ path: string[] }> };

const MIME_BY_EXTENSION: Record<string, string> = {
  webp: "image/webp",
  avif: "image/avif",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};

function resolveFallbackContentType(pathValue: string): string {
  const ext = pathValue.split(".").pop()?.toLowerCase() || "";
  return MIME_BY_EXTENSION[ext] || "application/octet-stream";
}

function buildSupabaseUpstreamUrl(joinedPath: string): string | null {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!supabaseUrl) return null;

  const encodedPath = joinedPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${supabaseUrl}/storage/v1/object/public/${CHRONO_MEDIA_BUCKET}/${encodedPath}`;
}

function buildMediaResponse(
  upstream: Response,
  fallbackFilename: string,
  isHead: boolean
): NextResponse {
  const headers = new Headers();
  const contentType =
    upstream.headers.get("content-type") || resolveFallbackContentType(fallbackFilename);
  headers.set("Content-Type", contentType);
  headers.set("Cache-Control", "public, max-age=31536000, stale-while-revalidate=86400");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");

  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("Content-Length", contentLength);

  const etag = upstream.headers.get("etag");
  if (etag) headers.set("ETag", etag);

  const lastModified = upstream.headers.get("last-modified");
  if (lastModified) headers.set("Last-Modified", lastModified);

  if (contentType.toLowerCase().includes("svg")) {
    headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  }

  if (upstream.status === 304) {
    return new NextResponse(null, { status: 304, headers });
  }

  return new NextResponse(isHead ? null : upstream.body, {
    status: 200,
    headers,
  });
}

async function handleMediaRequest(req: NextRequest, context: RouteContext, isHead: boolean) {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length === 0) {
    return NextResponse.json({ error: "Media path required" }, { status: 400 });
  }

  const joinedPath = sanitizeChronoMediaPath(path.join("/"));
  if (!joinedPath) {
    return NextResponse.json({ error: "Invalid media path" }, { status: 400 });
  }

  const requestHeaders: Record<string, string> = {};
  const ifNoneMatch = req.headers.get("if-none-match");
  const ifModifiedSince = req.headers.get("if-modified-since");
  if (ifNoneMatch) requestHeaders["If-None-Match"] = ifNoneMatch;
  if (ifModifiedSince) requestHeaders["If-Modified-Since"] = ifModifiedSince;

  const fallbackFilename = path[path.length - 1] || "";
  const method = isHead ? "HEAD" : "GET";

  try {
    let supabaseRes: Response | null = null;
    const supabaseUrl = buildSupabaseUpstreamUrl(joinedPath);
    if (supabaseUrl) {
      supabaseRes = await fetch(supabaseUrl, {
        method,
        headers: requestHeaders,
        redirect: "manual",
        cache: "no-store",
      });
      if (supabaseRes.ok || supabaseRes.status === 304) {
        return buildMediaResponse(supabaseRes, fallbackFilename, isHead);
      }
    }

    const r2Res = await fetchS3ObjectResponse({
      key: joinedPath,
      method,
      headers: requestHeaders,
    });
    if (r2Res && (r2Res.ok || r2Res.status === 304)) {
      return buildMediaResponse(r2Res, fallbackFilename, isHead);
    }

    const upstreamStatus = r2Res?.status ?? supabaseRes?.status ?? 404;
    const status =
      upstreamStatus === 400 || upstreamStatus === 404
        ? 404
        : upstreamStatus > 400 && upstreamStatus < 500
          ? upstreamStatus
          : 404;
    return NextResponse.json({ error: "Media not found" }, { status });
  } catch {
    return NextResponse.json({ error: "Failed to fetch media asset" }, { status: 502 });
  }
}

export async function GET(req: NextRequest, context: RouteContext) {
  return handleMediaRequest(req, context, false);
}

export async function HEAD(req: NextRequest, context: RouteContext) {
  return handleMediaRequest(req, context, true);
}
