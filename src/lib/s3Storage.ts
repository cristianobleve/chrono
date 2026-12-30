import { AwsClient } from "aws4fetch";
import { ensureRuntimeConfigLoaded, getRuntimeEnv } from "@/lib/runtimeConfig";

export interface S3StorageConfig {
  configured: boolean;
  provider: "r2" | "s3" | null;
  accountId: string | null;
  endpoint: string | null;
  region: string;
  bucket: string;
  jurisdiction: "eu" | "fedramp" | null;
  publicBucket: string | null;
  publicDomain: string | null;
}

export interface PresignedUploadResult {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
}

export interface PresignedDownloadResult {
  url: string;
  expiresAt: string;
}

export interface S3ObjectHead {
  exists: boolean;
  sizeBytes: number | null;
  contentType: string | null;
  etag: string | null;
}

function cleanEnv(name: string): string {
  return getRuntimeEnv(name);
}

function normalizeJurisdiction(raw: string): "eu" | "fedramp" | null {
  const lower = raw.toLowerCase();
  if (lower === "eu") return "eu";
  if (lower === "fedramp") return "fedramp";
  return null;
}

/**
 * Resolves Cloudflare R2 or generic S3-compatible object storage configuration
 * from server environment variables.
 */
export function getS3StorageConfig(): S3StorageConfig {
  const accountId = cleanEnv("R2_ACCOUNT_ID") || null;
  const accessKeyId = cleanEnv("R2_ACCESS_KEY_ID") || cleanEnv("S3_ACCESS_KEY_ID");
  const secretAccessKey = cleanEnv("R2_SECRET_ACCESS_KEY") || cleanEnv("S3_SECRET_ACCESS_KEY");
  const bucket =
    cleanEnv("R2_ASSETS_BUCKET") ||
    cleanEnv("S3_ASSETS_BUCKET") ||
    cleanEnv("R2_BUCKET_NAME") ||
    "chrono-assets";
  const jurisdiction = normalizeJurisdiction(cleanEnv("R2_JURISDICTION"));
  const explicitEndpoint = (
    cleanEnv("R2_ENDPOINT") ||
    cleanEnv("R2_S3_ENDPOINT") ||
    cleanEnv("S3_ENDPOINT")
  ).replace(/\/+$/, "");

  const derivedEndpoint = accountId
    ? jurisdiction
      ? `https://${accountId}.${jurisdiction}.r2.cloudflarestorage.com`
      : `https://${accountId}.r2.cloudflarestorage.com`
    : "";

  const endpoint = explicitEndpoint || derivedEndpoint || null;
  const region = cleanEnv("R2_REGION") || cleanEnv("S3_REGION") || "auto";
  const publicBucket = cleanEnv("R2_PUBLIC_BUCKET") || cleanEnv("R2_BUCKET_NAME") || null;
  const publicDomain = cleanEnv("R2_PUBLIC_DOMAIN").replace(/\/+$/, "") || null;
  const configured = Boolean(endpoint && accessKeyId && secretAccessKey && bucket);
  const provider = configured
    ? endpoint?.includes(".r2.cloudflarestorage.com") || Boolean(accountId)
      ? "r2"
      : "s3"
    : null;

  return {
    configured,
    provider,
    accountId,
    endpoint,
    region,
    bucket,
    jurisdiction,
    publicBucket,
    publicDomain,
  };
}

export function isR2AssetsConfigured(): boolean {
  return getS3StorageConfig().configured;
}

export async function resolveS3StorageConfig(): Promise<S3StorageConfig> {
  await ensureRuntimeConfigLoaded();
  return getS3StorageConfig();
}

async function getS3ClientContext(bucketOverride?: string): Promise<{
  client: AwsClient;
  endpoint: string;
  bucket: string;
}> {
  await ensureRuntimeConfigLoaded();
  const cfg = getS3StorageConfig();
  const accessKeyId = cleanEnv("R2_ACCESS_KEY_ID") || cleanEnv("S3_ACCESS_KEY_ID");
  const secretAccessKey = cleanEnv("R2_SECRET_ACCESS_KEY") || cleanEnv("S3_SECRET_ACCESS_KEY");

  if (!cfg.configured || !cfg.endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "S3/R2 storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_ASSETS_BUCKET."
    );
  }

  return {
    client: new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region: cfg.region,
    }),
    endpoint: cfg.endpoint,
    bucket: (bucketOverride || cfg.bucket).trim(),
  };
}

function encodeS3Key(key: string): string {
  return key
    .replace(/^\/+/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildObjectUrl(endpoint: string, bucket: string, key: string): URL {
  const cleanBucket = encodeURIComponent(bucket.trim());
  const encodedKey = encodeS3Key(key);
  return new URL(`${endpoint}/${cleanBucket}/${encodedKey}`);
}

function sanitizeDispositionFilename(filename: string): string {
  const cleaned = filename.replace(/["\\\r\n]/g, "_").trim();
  return cleaned || "download";
}

/**
 * Generates a short-lived S3/R2 Presigned PUT URL for direct browser-to-bucket uploads.
 */
export async function createS3PresignedPutUrl(params: {
  key: string;
  contentType: string;
  expiresInSec?: number;
  bucket?: string;
}): Promise<PresignedUploadResult> {
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const ttl = Math.max(60, Math.min(3600, params.expiresInSec ?? 900));
  const url = buildObjectUrl(endpoint, bucket, params.key);
  url.searchParams.set("X-Amz-Expires", String(ttl));

  const contentType = params.contentType.trim() || "application/octet-stream";
  const signed = await client.sign(
    new Request(url.toString(), {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
    }),
    {
      aws: { signQuery: true },
    }
  );

  return {
    url: signed.url,
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
  };
}

/**
 * Generates a short-lived S3/R2 Presigned GET URL for private preview or attachment download.
 */
export async function createS3PresignedGetUrl(params: {
  key: string;
  expiresInSec?: number;
  downloadFilename?: string | null;
  inlineMimeType?: string | null;
  bucket?: string;
}): Promise<PresignedDownloadResult> {
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const ttl = Math.max(60, Math.min(3600, params.expiresInSec ?? 300));
  const url = buildObjectUrl(endpoint, bucket, params.key);
  url.searchParams.set("X-Amz-Expires", String(ttl));

  if (params.downloadFilename) {
    const safeName = sanitizeDispositionFilename(params.downloadFilename);
    url.searchParams.set(
      "response-content-disposition",
      `attachment; filename="${safeName}"`
    );
  }
  if (params.inlineMimeType) {
    url.searchParams.set("response-content-type", params.inlineMimeType);
  }

  const signed = await client.sign(new Request(url.toString(), { method: "GET" }), {
    aws: { signQuery: true },
  });

  return {
    url: signed.url,
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
  };
}

/**
 * Uploads raw binary bytes directly from the server into S3/R2.
 */
export async function putS3Object(params: {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
  bucket?: string;
}): Promise<{ etag: string | null }> {
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const url = buildObjectUrl(endpoint, bucket, params.key);
  const headers: Record<string, string> = {
    "Content-Type": params.contentType || "application/octet-stream",
    "Content-Length": String(params.body.byteLength),
  };
  if (params.cacheControl) {
    headers["Cache-Control"] = params.cacheControl;
  }

  const res = await client.fetch(url.toString(), {
    method: "PUT",
    headers,
    body: Buffer.from(params.body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`S3/R2 PUT failed (${res.status}): ${detail.slice(0, 240)}`);
  }

  return {
    etag: res.headers.get("etag"),
  };
}

/**
 * Inspects object existence and byte size on S3/R2 without downloading content.
 */
export async function headS3Object(params: {
  key: string;
  bucket?: string;
}): Promise<S3ObjectHead> {
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const url = buildObjectUrl(endpoint, bucket, params.key);
  const res = await client.fetch(url.toString(), { method: "HEAD" });

  if (res.status === 404) {
    return { exists: false, sizeBytes: null, contentType: null, etag: null };
  }
  if (!res.ok) {
    throw new Error(`S3/R2 HEAD failed (${res.status})`);
  }

  const lenRaw = res.headers.get("content-length");
  const sizeBytes = lenRaw ? Number.parseInt(lenRaw, 10) : null;
  return {
    exists: true,
    sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : null,
    contentType: res.headers.get("content-type"),
    etag: res.headers.get("etag"),
  };
}

/**
 * Downloads an object from S3/R2 into memory for server-side jobs or migrations.
 */
export async function getS3ObjectBuffer(params: {
  key: string;
  bucket?: string;
}): Promise<{ buffer: Buffer; contentType: string | null }> {
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const url = buildObjectUrl(endpoint, bucket, params.key);
  const res = await client.fetch(url.toString(), { method: "GET" });

  if (!res.ok) {
    throw new Error(`S3/R2 GET failed (${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: res.headers.get("content-type"),
  };
}

/**
 * Fetches a raw SigV4-authenticated S3/R2 response suitable for streaming media proxies.
 * Returns null if S3/R2 storage is not configured on this instance.
 */
export async function fetchS3ObjectResponse(params: {
  key: string;
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  bucket?: string;
}): Promise<Response | null> {
  await ensureRuntimeConfigLoaded();
  const cfg = getS3StorageConfig();
  if (!cfg.configured || !cfg.endpoint) {
    return null;
  }
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const url = buildObjectUrl(endpoint, bucket, params.key);
  return client.fetch(url.toString(), {
    method: params.method || "GET",
    headers: params.headers,
  });
}

/**
 * Deletes an object from S3/R2. Succeeds idempotently when already absent.
 */
export async function deleteS3Object(params: {
  key: string;
  bucket?: string;
}): Promise<void> {
  const { client, endpoint, bucket } = await getS3ClientContext(params.bucket);
  const url = buildObjectUrl(endpoint, bucket, params.key);
  const res = await client.fetch(url.toString(), { method: "DELETE" });

  if (!res.ok && res.status !== 404) {
    const detail = await res.text().catch(() => "");
    throw new Error(`S3/R2 DELETE failed (${res.status}): ${detail.slice(0, 240)}`);
  }
}
