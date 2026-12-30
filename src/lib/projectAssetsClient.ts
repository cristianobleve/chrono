"use client";

import { apiFetch } from "./cloudConfig";
import { resolveClientMediaUrl } from "./mediaUrl";
import { buildClientAuthHeaders } from "./nodes/clientAuth";
import { getSupabaseClient } from "./supabase";
import type {
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetVisibility,
} from "@/types";

export interface UploadProjectAssetInput {
  workspaceId: string;
  projectId: string;
  file: File | Blob;
  filename: string;
  mimeType?: string;
  title?: string;
  category?: ProjectAssetCategory;
  visibility?: ProjectAssetVisibility;
  sourceKind?: ProjectAssetSourceKind;
  issueId?: string | null;
  costEntryId?: string | null;
  clientId?: string | null;
  versionGroupId?: string | null;
  tags?: string[];
}

export function formatBytesCompact(bytes?: number | null): string {
  const safe = typeof bytes === "number" && Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
  if (safe === 0) return "0 B";
  if (safe < 1024) return `${safe} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function computeSha256Hex(file: File | Blob): Promise<string | null> {
  if (
    typeof window === "undefined" ||
    !window.crypto?.subtle ||
    file.size > 50 * 1024 * 1024
  ) {
    return null;
  }
  try {
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}

/**
 * Uploads a project asset directly to R2/S3 (or Supabase private bucket fallback) via
 * server-signed upload URLs, bypassing Vercel Serverless payload limits.
 */
export async function uploadProjectAssetDirect(
  input: UploadProjectAssetInput
): Promise<ProjectAsset> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const mimeType =
    input.mimeType ||
    (input.file instanceof File ? input.file.type : input.file.type) ||
    "application/octet-stream";

  const initRes = await apiFetch(
    `/api/projects/${encodeURIComponent(input.projectId)}/assets/upload-url`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: input.workspaceId,
        filename: input.filename,
        mimeType,
        sizeBytes: input.file.size,
        title: input.title,
        category: input.category,
        visibility: input.visibility,
        sourceKind: input.sourceKind,
        issueId: input.issueId || null,
        costEntryId: input.costEntryId || null,
        clientId: input.clientId || null,
        versionGroupId: input.versionGroupId || null,
        tags: input.tags || [],
      }),
    }
  );

  const initData = (await initRes.json().catch(() => ({}))) as {
    error?: string;
    asset?: ProjectAsset;
    uploadTarget?: {
      mode: "s3_put" | "supabase_signed";
      url: string;
      method: "PUT";
      headers: Record<string, string>;
      token?: string;
    };
  };

  if (!initRes.ok || !initData.asset || !initData.uploadTarget) {
    throw new Error(initData.error || "Failed to prepare direct file upload");
  }

  const { asset, uploadTarget } = initData;

  if (uploadTarget.mode === "s3_put") {
    const putRes = await fetch(uploadTarget.url, {
      method: "PUT",
      headers: uploadTarget.headers,
      body: input.file,
    });
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => "");
      throw new Error(
        `Direct R2/S3 upload failed (${putRes.status})${errText ? `: ${errText.slice(0, 140)}` : ""}`
      );
    }
  } else if (uploadTarget.mode === "supabase_signed" && asset.storagePath && uploadTarget.token) {
    const { error } = await getSupabaseClient()
      .storage.from(asset.bucketId || "chrono-assets")
      .uploadToSignedUrl(asset.storagePath, uploadTarget.token, input.file, {
        contentType: mimeType,
      });
    if (error) {
      throw new Error(`Supabase private upload failed: ${error.message}`);
    }
  } else {
    throw new Error("Unsupported upload target mode");
  }

  const sha256Checksum = await computeSha256Hex(input.file);
  const confirmHeaders = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const confirmRes = await apiFetch(
    `/api/projects/${encodeURIComponent(input.projectId)}/assets/${encodeURIComponent(asset.id)}/confirm`,
    {
      method: "POST",
      headers: confirmHeaders,
      body: JSON.stringify({
        workspaceId: input.workspaceId,
        sha256Checksum,
      }),
    }
  );

  const confirmData = (await confirmRes.json().catch(() => ({}))) as {
    error?: string;
    asset?: ProjectAsset;
  };
  if (!confirmRes.ok || !confirmData.asset) {
    throw new Error(confirmData.error || "Failed to confirm file upload");
  }

  return confirmData.asset;
}

/**
 * Resolves a short-lived signed URL for previewing or downloading a project asset.
 */
export async function resolveProjectAssetReadUrl(params: {
  workspaceId: string;
  asset: ProjectAsset;
  download?: boolean;
}): Promise<string> {
  const { asset } = params;
  if (
    asset.origin === "issue_attachment" ||
    asset.origin === "cost_attachment" ||
    asset.storageProvider === "external" ||
    asset.storageProvider === "local"
  ) {
    if (asset.externalUrl) {
      return resolveClientMediaUrl(asset.externalUrl) || asset.externalUrl;
    }
  }

  const headers = await buildClientAuthHeaders();
  const qs = new URLSearchParams({
    workspaceId: params.workspaceId,
    ...(params.download ? { download: "1" } : {}),
  });
  const res = await apiFetch(
    `/api/projects/${encodeURIComponent(asset.projectId)}/assets/${encodeURIComponent(asset.id)}/url?${qs.toString()}`,
    { headers }
  );
  const data = (await res.json().catch(() => ({}))) as { error?: string; url?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Unable to obtain signed file URL");
  }
  return data.url;
}

export async function fetchProjectAssetVersions(params: {
  workspaceId: string;
  projectId: string;
  assetId: string;
}): Promise<{ current: ProjectAsset; versions: ProjectAsset[] }> {
  const headers = await buildClientAuthHeaders();
  const qs = new URLSearchParams({ workspaceId: params.workspaceId });
  const res = await apiFetch(
    `/api/projects/${encodeURIComponent(params.projectId)}/assets/${encodeURIComponent(params.assetId)}/versions?${qs.toString()}`,
    { headers }
  );
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    current?: ProjectAsset;
    versions?: ProjectAsset[];
  };
  if (!res.ok || !data.current || !Array.isArray(data.versions)) {
    throw new Error(data.error || "Unable to load asset version history");
  }
  return { current: data.current, versions: data.versions };
}

export async function restoreProjectAssetVersion(params: {
  workspaceId: string;
  projectId: string;
  assetId: string;
}): Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch(
    `/api/projects/${encodeURIComponent(params.projectId)}/assets/${encodeURIComponent(params.assetId)}/restore`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ workspaceId: params.workspaceId }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    asset?: ProjectAsset;
    versions?: ProjectAsset[];
  };
  if (!res.ok || !data.asset || !Array.isArray(data.versions)) {
    throw new Error(data.error || "Unable to restore asset version");
  }
  return { asset: data.asset, versions: data.versions };
}
