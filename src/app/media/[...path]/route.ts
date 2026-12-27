import { NextRequest, NextResponse } from "next/server";
import { CHRONO_MEDIA_BUCKET, sanitizeChronoMediaPath } from "@/lib/mediaUrl";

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

function buildUpstreamObjectUrl(segments: string[]): string | null {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!supabaseUrl) return null;

  const joined = sanitizeChronoMediaPath(segments.join("/"));
  if (!joined) return null;

  const encodedPath = joined
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${supabaseUrl}/storage/v1/object/public/${CHRONO_MEDIA_BUCKET}/${encodedPath}`;
}

async function handleMediaRequest(req: NextRequest, context: RouteContext, isHead: boolean) {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length === 0) {
    return NextResponse.json({ error: "Media path required" }, { status: 400 });
  }

  const upstreamUrl = buildUpstreamObjectUrl(path);
  if (!upstreamUrl) {
    return NextResponse.json({ error: "Invalid media path or storage configuration" }, { status: 400 });
  }

  const requestHeaders: Record<string, string> = {};
  const ifNoneMatch = req.headers.get("if-none-match");
  const ifModifiedSince = req.headers.get("if-modified-since");
  if (ifNoneMatch) requestHeaders["If-None-Match"] = ifNoneMatch;
  if (ifModifiedSince) requestHeaders["If-Modified-Since"] = ifModifiedSince;

  try {
    const upstream = await fetch(upstreamUrl, {
      method: isHead ? "HEAD" : "GET",
      headers: requestHeaders,
      redirect: "manual",
      cache: "no-store",
    });

    const headers = new Headers();
    const contentType =
      upstream.headers.get("content-type") || resolveFallbackContentType(path[path.length - 1] || "");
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

    if (!upstream.ok) {
      const status =
        upstream.status === 400 || upstream.status === 404
          ? 404
          : upstream.status > 400 && upstream.status < 500
          ? upstream.status
          : 502;
      return NextResponse.json({ error: "Media not found" }, { status });
    }

    return new NextResponse(isHead ? null : upstream.body, {
      status: 200,
      headers,
    });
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
