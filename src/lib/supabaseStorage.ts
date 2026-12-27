import { randomBytes } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  optimizeMediaBuffer,
  type MediaKind,
  type MediaTargetFormat,
} from "./mediaOptimizer";
import { buildPublicMediaUrl, CHRONO_MEDIA_BUCKET } from "./mediaUrl";

export { CHRONO_MEDIA_BUCKET };
const MAX_INPUT_BYTES = 50 * 1024 * 1024;
const EXTENSION_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/webm": "weba",
  "text/csv": "csv",
  "application/json": "json",
  "text/plain": "txt",
};

let cachedServerClient: SupabaseClient | null = null;
let bucketVerified = false;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedServerClient) return cachedServerClient;

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseKey = (process.env.SUPABASE_SECRET_KEY || "").trim();

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variables");
  }

  cachedServerClient = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedServerClient;
}

export async function ensureChronoMediaBucket(): Promise<void> {
  if (bucketVerified) return;
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase.storage.getBucket(CHRONO_MEDIA_BUCKET);
  if (!existing) {
    const { error } = await supabase.storage.createBucket(CHRONO_MEDIA_BUCKET, {
      public: true,
      fileSizeLimit: 50 * 1024 * 1024,
      allowedMimeTypes: [
        "image/webp",
        "image/avif",
        "image/png",
        "image/jpeg",
        "image/svg+xml",
        "image/gif",
        "application/pdf",
        "video/mp4",
        "video/webm",
        "audio/mpeg",
        "audio/wav",
        "audio/mp4",
        "audio/ogg",
        "audio/webm",
        "text/csv",
        "text/plain",
        "application/json",
      ],
    });
    if (error && !error.message?.toLowerCase().includes("already exists")) {
      throw new Error(`Failed to initialize storage bucket: ${error.message}`);
    }
  }

  bucketVerified = true;
}

function sanitizeFilenameStem(rawName?: string): string {
  const base = (rawName || "asset")
    .replace(/\.[^/.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "asset";
}

function sanitizePathSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "shared";
}

export interface StoredMediaOutput {
  url: string;
  path: string;
  filename: string;
  mimeType: string;
  size: number;
  originalSize: number;
  width: number | null;
  height: number | null;
  savingsPct: number;
}

export async function uploadOptimizedMedia(params: {
  buffer: Buffer;
  mimeType?: string;
  filename?: string;
  workspaceId?: string;
  kind?: MediaKind;
  format?: MediaTargetFormat;
}): Promise<StoredMediaOutput> {
  if (params.buffer.length === 0) {
    throw new Error("File buffer is empty");
  }
  if (params.buffer.length > MAX_INPUT_BYTES) {
    throw new Error("File exceeds the 50 MB upload limit");
  }

  await ensureChronoMediaBucket();

  const kind: MediaKind = params.kind || "attachment";
  const normalizedMime = (params.mimeType || "image/png").split(";")[0].trim().toLowerCase();
  const isImage = normalizedMime.startsWith("image/");
  const wsFolder = sanitizePathSegment(params.workspaceId || "global");
  const stem = sanitizeFilenameStem(params.filename);
  const uniqueSuffix = `${Date.now()}-${randomBytes(3).toString("hex")}`;

  let uploadBuffer = params.buffer;
  let contentType = normalizedMime;
  let finalFilename = "";
  let optimizedSize = params.buffer.length;
  let width: number | null = null;
  let height: number | null = null;
  let savingsPct = 0;

  if (isImage) {
    const optimized = await optimizeMediaBuffer(params.buffer, {
      kind,
      mimeType: params.mimeType,
      format: params.format,
    });
    if (optimized.optimizedSize > 10 * 1024 * 1024) {
      throw new Error("Optimized image exceeds the 10 MB storage limit");
    }
    uploadBuffer = optimized.buffer;
    contentType = optimized.contentType;
    finalFilename = `${stem}-${uniqueSuffix}.${optimized.extension}`;
    optimizedSize = optimized.optimizedSize;
    width = optimized.width;
    height = optimized.height;
    savingsPct = optimized.savingsPct;
  } else {
    const ext =
      EXTENSION_BY_MIME[normalizedMime] ||
      (params.filename?.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin");
    finalFilename = `${stem}-${uniqueSuffix}.${ext}`;
  }

  const storagePath = `${wsFolder}/${kind}/${finalFilename}`;

  const supabase = getSupabaseAdmin();
  const { error: uploadError } = await supabase.storage
    .from(CHRONO_MEDIA_BUCKET)
    .upload(storagePath, uploadBuffer, {
      contentType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Supabase Storage upload failed: ${uploadError.message}`);
  }

  const publicUrl = buildPublicMediaUrl(storagePath);

  return {
    url: publicUrl,
    path: storagePath,
    filename: finalFilename,
    mimeType: contentType,
    size: optimizedSize,
    originalSize: params.buffer.length,
    width,
    height,
    savingsPct,
  };
}

export function decodeDataUrlOrBase64(input: string, fallbackMime = "image/png"): {
  buffer: Buffer;
  mimeType: string;
} {
  const dataUrlMatch = input.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1],
      buffer: Buffer.from(dataUrlMatch[2], "base64"),
    };
  }
  return {
    mimeType: fallbackMime,
    buffer: Buffer.from(input, "base64"),
  };
}

function isDisallowedRemoteHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) {
    return true;
  }
  return false;
}

export async function fetchRemoteImageBuffer(imageUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
}> {
  let parsed: URL;
  try {
    parsed = new URL(imageUrl);
  } catch {
    throw new Error("Invalid remote image URL");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Remote image URL must use HTTP or HTTPS");
  }
  if (isDisallowedRemoteHost(parsed.hostname)) {
    throw new Error("Remote image host is not allowed");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: { Accept: "image/*" },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch remote image (HTTP ${res.status})`);
    }
    const contentType = res.headers.get("content-type") || "image/png";
    if (!contentType.toLowerCase().startsWith("image/")) {
      throw new Error(`Remote URL did not return an image (${contentType})`);
    }
    const arrayBuffer = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: contentType.split(";")[0].trim(),
    };
  } finally {
    clearTimeout(timer);
  }
}
