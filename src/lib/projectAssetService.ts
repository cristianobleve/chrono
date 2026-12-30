import { createHash, randomUUID } from "crypto";
import type { AuthenticatedApiContext } from "./apiAuth";
import { findProjectInWorkspace, recordActivityLog } from "./chronoApiService";
import { isMissingRelationError } from "./costService";
import { extractChronoMediaPath, resolveClientMediaUrl } from "./mediaUrl";
import { dispatchChronoNodeEvent } from "./nodes/engine";
import { runPostResponseTask } from "./serverBackground";
import {
  createS3PresignedGetUrl,
  createS3PresignedPutUrl,
  deleteS3Object,
  getS3StorageConfig,
  headS3Object,
  isR2AssetsConfigured,
  putS3Object,
  resolveS3StorageConfig,
} from "./s3Storage";
import { getSupabaseAdmin } from "./supabaseStorage";
import type {
  IssueAttachment,
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetStorageProvider,
  ProjectAssetVisibility,
} from "@/types";

export const PRIVATE_ASSETS_BUCKET = "chrono-assets";
export const MAX_ASSET_FILE_BYTES = 100 * 1024 * 1024;

const BLOCKED_EXTENSIONS = new Set([
  "html",
  "htm",
  "xhtml",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "tsx",
  "vbs",
  "exe",
  "dll",
  "msi",
  "bat",
  "cmd",
  "ps1",
  "sh",
  "scr",
  "jar",
]);

const ALLOWED_EXACT_MIMES = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/xml",
  "text/xml",
  "application/rtf",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-tar",
  "application/gzip",
  "application/x-7z-compressed",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/octet-stream",
]);

const SAFE_OCTET_EXTENSIONS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "avif",
  "gif",
  "svg",
  "txt",
  "md",
  "csv",
  "json",
  "xml",
  "rtf",
  "zip",
  "tar",
  "gz",
  "7z",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "fig",
  "sketch",
  "psd",
  "ai",
  "dwg",
  "dxf",
  "mp4",
  "webm",
  "mov",
  "mp3",
  "wav",
  "m4a",
  "ogg",
]);

const INLINE_SAFE_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/mp4",
  "audio/ogg",
  "audio/webm",
  "text/plain",
  "text/csv",
  "application/json",
]);

interface ProjectAssetDbRow {
  id: string;
  workspace_id: string;
  project_id: string;
  issue_id: string | null;
  cost_entry_id: string | null;
  client_id: string | null;
  uploaded_by: string | null;
  title: string;
  original_filename: string;
  category: string;
  visibility: string;
  source_kind: string;
  storage_provider: string;
  bucket_id: string | null;
  storage_path: string | null;
  external_url: string | null;
  mime_type: string;
  size_bytes: number | string | null;
  sha256_checksum: string | null;
  version: number | string | null;
  version_group_id: string;
  is_latest_version: boolean;
  tags: string[] | null;
  metadata: Record<string, unknown> | null;
  status: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export class AssetServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function sanitizePathSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "shared";
}

function sanitizeFilename(rawName: string): string {
  const trimmed = rawName.trim();
  const base = trimmed.split(/[/\\]/).pop() || "asset";
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
  return cleaned || "asset";
}

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export function normalizeAssetCategory(
  raw: unknown,
  mimeType?: string,
  filename?: string
): ProjectAssetCategory {
  if (
    raw === "contract" ||
    raw === "invoice_ddt" ||
    raw === "deliverable" ||
    raw === "design" ||
    raw === "media" ||
    raw === "general"
  ) {
    return raw;
  }
  return inferAssetCategory(mimeType, filename);
}

export function inferAssetCategory(mimeType?: string, filename?: string): ProjectAssetCategory {
  const mime = (mimeType || "").toLowerCase();
  const lower = (filename || "").toLowerCase();

  if (/(contratt|contract|nda|accordo|agreement|firma|signed)/i.test(lower)) {
    return "contract";
  }
  if (/(ddt|fattur|invoice|ricevut|receipt|preventiv|quote|ordine)/i.test(lower)) {
    return "invoice_ddt";
  }
  if (
    mime.startsWith("video/") ||
    mime.startsWith("audio/") ||
    /\.(mp4|webm|mov|mp3|wav|m4a|ogg)$/i.test(lower)
  ) {
    return "media";
  }
  if (
    mime.startsWith("image/") ||
    /\.(fig|sketch|psd|ai|svg|png|jpg|jpeg|webp|avif)$/i.test(lower)
  ) {
    return "design";
  }
  if (mime === "application/pdf" || /\.(pdf|docx?|xlsx?|pptx?|zip)$/i.test(lower)) {
    return "deliverable";
  }
  return "general";
}

export function normalizeAssetVisibility(raw: unknown): ProjectAssetVisibility {
  if (raw === "workspace" || raw === "project" || raw === "restricted") {
    return raw;
  }
  return "project";
}

export function normalizeSourceKind(raw: unknown): ProjectAssetSourceKind {
  if (
    raw === "upload" ||
    raw === "ddt_generated" ||
    raw === "pdf_signed" ||
    raw === "agent" ||
    raw === "external_link"
  ) {
    return raw;
  }
  return "upload";
}

export function validateAssetMimeAndExtension(filename: string, mimeType: string): {
  mimeType: string;
  extension: string;
} {
  const ext = getFileExtension(filename);
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    throw new AssetServiceError(`File extension '.${ext}' is blocked for security reasons`, 415);
  }

  const normalizedMime = (mimeType || "application/octet-stream")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (normalizedMime === "text/html" || normalizedMime === "application/javascript") {
    throw new AssetServiceError(`MIME type '${normalizedMime}' is blocked for security reasons`, 415);
  }

  const isPrefixAllowed =
    normalizedMime.startsWith("image/") ||
    normalizedMime.startsWith("video/") ||
    normalizedMime.startsWith("audio/");

  if (!isPrefixAllowed && !ALLOWED_EXACT_MIMES.has(normalizedMime)) {
    throw new AssetServiceError(`Unsupported file type '${normalizedMime}'`, 415);
  }

  if (normalizedMime === "application/octet-stream" && ext && !SAFE_OCTET_EXTENSIONS.has(ext)) {
    throw new AssetServiceError(`Unsupported binary extension '.${ext}'`, 415);
  }

  return {
    mimeType: normalizedMime,
    extension: ext,
  };
}

export function buildAssetStoragePath(params: {
  workspaceId: string;
  projectId: string;
  assetId: string;
  version: number;
  filename: string;
}): string {
  const ws = sanitizePathSegment(params.workspaceId);
  const prj = sanitizePathSegment(params.projectId);
  const id = sanitizePathSegment(params.assetId);
  const safeName = sanitizeFilename(params.filename);
  return `${ws}/projects/${prj}/${id}/v${params.version}-${safeName}`;
}

async function ensurePrivateSupabaseBucket(): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase.storage.getBucket(PRIVATE_ASSETS_BUCKET);
  if (!existing) {
    const { error } = await supabase.storage.createBucket(PRIVATE_ASSETS_BUCKET, {
      public: false,
      fileSizeLimit: 50 * 1024 * 1024,
    });
    if (error && !error.message?.toLowerCase().includes("already exists")) {
      throw new AssetServiceError(
        `Failed to initialize private assets bucket: ${error.message}`,
        500
      );
    }
  }
}

async function isAccountProjectLead(
  projectId: string,
  accountId: string,
  projectLeadId?: string | null
): Promise<boolean> {
  if (projectLeadId && projectLeadId === accountId) return true;
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", projectId)
    .eq("account_id", accountId)
    .maybeSingle();

  if (error) return false;
  return data?.role === "lead";
}

async function getAccountProjectRole(
  projectId: string,
  accountId: string,
  projectLeadId?: string | null
): Promise<"lead" | "member" | "viewer" | null> {
  if (projectLeadId && projectLeadId === accountId) return "lead";
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", projectId)
    .eq("account_id", accountId)
    .maybeSingle();

  if (error || !data) return null;
  if (data.role === "lead" || data.role === "member" || data.role === "viewer") {
    return data.role;
  }
  return null;
}

export async function canReadAsset(
  auth: AuthenticatedApiContext,
  visibility: ProjectAssetVisibility,
  projectId: string,
  projectLeadId?: string | null
): Promise<boolean> {
  if (visibility !== "restricted") return true;
  if (auth.role === "owner" || auth.role === "admin") return true;
  return isAccountProjectLead(projectId, auth.accountId, projectLeadId);
}

export async function assertCanWriteProjectAssets(
  auth: AuthenticatedApiContext,
  projectId: string,
  projectLeadId?: string | null
): Promise<void> {
  if (auth.role === "guest") {
    throw new AssetServiceError("Guests cannot upload or modify project files", 403);
  }
  if (auth.role === "owner" || auth.role === "admin") return;
  const projectRole = await getAccountProjectRole(projectId, auth.accountId, projectLeadId);
  if (projectRole === "viewer") {
    throw new AssetServiceError("Project viewers have read-only access to files", 403);
  }
}

function mapAssetRow(
  row: ProjectAssetDbRow,
  lookups: {
    projectsById: Map<string, { name: string; identifier: string | null }>;
    issuesById: Map<string, { identifier: string; title: string }>;
    costsById: Map<string, { description: string }>;
    clientsById: Map<string, { name: string }>;
    accountsById: Map<string, { name: string; avatarUrl: string | null }>;
  }
): ProjectAsset {
  const proj = lookups.projectsById.get(row.project_id);
  const iss = row.issue_id ? lookups.issuesById.get(row.issue_id) : undefined;
  const cost = row.cost_entry_id ? lookups.costsById.get(row.cost_entry_id) : undefined;
  const client = row.client_id ? lookups.clientsById.get(row.client_id) : undefined;
  const uploader = row.uploaded_by ? lookups.accountsById.get(row.uploaded_by) : undefined;

  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    projectName: proj?.name || null,
    projectIdentifier: proj?.identifier || null,
    issueId: row.issue_id,
    issueIdentifier: iss?.identifier || null,
    issueTitle: iss?.title || null,
    costEntryId: row.cost_entry_id,
    costDescription: cost?.description || null,
    clientId: row.client_id,
    clientName: client?.name || null,
    uploadedBy: row.uploaded_by,
    uploaderName: uploader?.name || null,
    uploaderAvatarUrl: uploader?.avatarUrl || null,
    title: row.title,
    originalFilename: row.original_filename,
    category: normalizeAssetCategory(row.category, row.mime_type, row.original_filename),
    visibility: normalizeAssetVisibility(row.visibility),
    sourceKind: normalizeSourceKind(row.source_kind),
    storageProvider: (row.storage_provider || "r2") as ProjectAssetStorageProvider,
    bucketId: row.bucket_id,
    storagePath: row.storage_path,
    externalUrl: row.external_url,
    mimeType: row.mime_type || "application/octet-stream",
    sizeBytes: Number(row.size_bytes ?? 0),
    sha256Checksum: row.sha256_checksum,
    version: Number(row.version ?? 1),
    versionGroupId: row.version_group_id || row.id,
    isLatestVersion: row.is_latest_version !== false,
    tags: Array.isArray(row.tags) ? row.tags : [],
    metadata: row.metadata && typeof row.metadata === "object" ? row.metadata : {},
    status:
      row.status === "pending" || row.status === "archived" ? row.status : "ready",
    origin: "project_asset",
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listWorkspaceOrProjectAssets(params: {
  auth: AuthenticatedApiContext;
  projectId?: string | null;
  includeAggregated?: boolean;
  includeAllVersions?: boolean;
  includeDeleted?: boolean;
  versionGroupId?: string | null;
}): Promise<{
  assets: ProjectAsset[];
  missingTable: boolean;
  storageStatus: {
    r2Configured: boolean;
    provider: "r2" | "s3" | "supabase";
    bucket: string;
    jurisdiction: string | null;
  };
}> {
  const supabase = getSupabaseAdmin();
  const s3Cfg = await resolveS3StorageConfig();
  const includeAggregated = params.includeAggregated !== false;

  const [projectsRes, issuesRes, costsRes, clientsRes, accountsRes, pmRes] =
    await Promise.all([
      supabase
        .from("projects")
        .select("id, name, identifier, lead_id")
        .eq("workspace_id", params.auth.workspaceId),
      supabase
        .from("issues")
        .select("id, identifier, title, project_id, attachments, created_at, updated_at")
        .eq("workspace_id", params.auth.workspaceId),
      supabase
        .from("cost_entries")
        .select("id, project_id, description, client_id, attachment_url, entry_date, created_at")
        .eq("workspace_id", params.auth.workspaceId),
      supabase
        .from("clients")
        .select("id, name")
        .eq("workspace_id", params.auth.workspaceId),
      supabase
        .from("workspace_members")
        .select("account_id, accounts(id, name, avatar_url)")
        .eq("workspace_id", params.auth.workspaceId),
      supabase
        .from("project_members")
        .select("project_id, role")
        .eq("account_id", params.auth.accountId),
    ]);

  const projectsById = new Map<string, { name: string; identifier: string | null; leadId: string | null }>();
  for (const p of projectsRes.data || []) {
    projectsById.set(String(p.id), {
      name: String(p.name || ""),
      identifier: p.identifier ? String(p.identifier) : null,
      leadId: p.lead_id ? String(p.lead_id) : null,
    });
  }

  const issuesById = new Map<string, { identifier: string; title: string }>();
  for (const iss of issuesRes.data || []) {
    issuesById.set(String(iss.id), {
      identifier: String(iss.identifier || ""),
      title: String(iss.title || ""),
    });
  }

  const costsById = new Map<string, { description: string }>();
  if (!costsRes.error) {
    for (const c of costsRes.data || []) {
      costsById.set(String(c.id), {
        description: String(c.description || ""),
      });
    }
  }

  const clientsById = new Map<string, { name: string }>();
  if (!clientsRes.error) {
    for (const cl of clientsRes.data || []) {
      clientsById.set(String(cl.id), {
        name: String(cl.name || ""),
      });
    }
  }

  const accountsById = new Map<string, { name: string; avatarUrl: string | null }>();
  for (const row of accountsRes.data || []) {
    const acc = Array.isArray(row.accounts) ? row.accounts[0] : row.accounts;
    if (acc && typeof acc === "object" && "id" in acc) {
      const typedAcc = acc as { id: string; name?: string; avatar_url?: string | null };
      accountsById.set(String(typedAcc.id), {
        name: String(typedAcc.name || ""),
        avatarUrl: typedAcc.avatar_url ? resolveClientMediaUrl(String(typedAcc.avatar_url)) : null,
      });
    }
  }

  const leadProjectIds = new Set<string>();
  for (const [pid, meta] of projectsById.entries()) {
    if (meta.leadId === params.auth.accountId) {
      leadProjectIds.add(pid);
    }
  }
  if (!pmRes.error) {
    for (const row of pmRes.data || []) {
      if (row.role === "lead") {
        leadProjectIds.add(String(row.project_id));
      }
    }
  }

  let assetsQuery = supabase
    .from("project_assets")
    .select("*")
    .eq("workspace_id", params.auth.workspaceId)
    .eq("status", "ready")
    .order("created_at", { ascending: false });

  if (params.projectId) {
    assetsQuery = assetsQuery.eq("project_id", params.projectId);
  }
  if (params.versionGroupId) {
    assetsQuery = assetsQuery.eq("version_group_id", params.versionGroupId);
  }
  if (!params.includeDeleted) {
    assetsQuery = assetsQuery.is("deleted_at", null);
  }
  if (!params.includeAllVersions) {
    assetsQuery = assetsQuery.eq("is_latest_version", true);
  }

  const assetsRes = await assetsQuery;
  const missingTable = Boolean(assetsRes.error && isMissingRelationError(assetsRes.error));
  if (assetsRes.error && !missingTable) {
    throw new AssetServiceError(assetsRes.error.message, 500);
  }

  const isWsPrivileged = params.auth.role === "owner" || params.auth.role === "admin";
  const mappedAssets: ProjectAsset[] = [];
  const representedAssetIds = new Set<string>();
  const representedCostIds = new Set<string>();
  const representedLegacyUrls = new Set<string>();
  const versionCountByGroup = new Map<string, number>();

  if (!missingTable) {
    const rawRows = (assetsRes.data || []) as ProjectAssetDbRow[];

    if (params.includeAllVersions) {
      for (const row of rawRows) {
        const gid = row.version_group_id || row.id;
        versionCountByGroup.set(gid, (versionCountByGroup.get(gid) || 0) + 1);
      }
    } else if (rawRows.length > 0) {
      let countQuery = supabase
        .from("project_assets")
        .select("id, version_group_id")
        .eq("workspace_id", params.auth.workspaceId)
        .eq("status", "ready");
      if (params.projectId) {
        countQuery = countQuery.eq("project_id", params.projectId);
      }
      if (!params.includeDeleted) {
        countQuery = countQuery.is("deleted_at", null);
      }
      const { data: countRows } = await countQuery;
      for (const cr of countRows || []) {
        const gid = String(cr.version_group_id || cr.id);
        versionCountByGroup.set(gid, (versionCountByGroup.get(gid) || 0) + 1);
      }
    }

    for (const rawRow of rawRows) {
      const visibility = normalizeAssetVisibility(rawRow.visibility);
      if (
        visibility === "restricted" &&
        !isWsPrivileged &&
        !leadProjectIds.has(rawRow.project_id)
      ) {
        continue;
      }

      const item = mapAssetRow(rawRow, {
        projectsById,
        issuesById,
        costsById,
        clientsById,
        accountsById,
      });
      item.versionCount = versionCountByGroup.get(item.versionGroupId) ?? 1;
      mappedAssets.push(item);
      representedAssetIds.add(item.id);
      if (item.costEntryId) representedCostIds.add(item.costEntryId);
      if (item.externalUrl) representedLegacyUrls.add(item.externalUrl);
      const legacyUrl =
        item.metadata && typeof item.metadata.legacyUrl === "string"
          ? item.metadata.legacyUrl
          : null;
      if (legacyUrl) representedLegacyUrls.add(legacyUrl);
    }
  }

  if (includeAggregated) {
    for (const iss of issuesRes.data || []) {
      const issProjectId = iss.project_id ? String(iss.project_id) : null;
      if (!issProjectId) continue;
      if (params.projectId && issProjectId !== params.projectId) continue;

      const proj = projectsById.get(issProjectId);
      if (!proj) continue;

      const attachments = Array.isArray(iss.attachments)
        ? (iss.attachments as IssueAttachment[])
        : [];
      for (const att of attachments) {
        if (!att || (!att.url && !att.assetId)) continue;
        if (att.assetId && representedAssetIds.has(att.assetId)) continue;
        if (att.url && representedLegacyUrls.has(att.url)) continue;

        const mime = att.mimeType || "application/octet-stream";
        const filename = att.name || "attachment";
        const isSupa = Boolean(att.url && extractChronoMediaPath(att.url));

        mappedAssets.push({
          id: `iss-att:${iss.id}:${att.id}`,
          workspaceId: params.auth.workspaceId,
          projectId: issProjectId,
          projectName: proj.name,
          projectIdentifier: proj.identifier,
          issueId: String(iss.id),
          issueIdentifier: String(iss.identifier || ""),
          issueTitle: String(iss.title || ""),
          costEntryId: null,
          costDescription: null,
          clientId: null,
          clientName: null,
          uploadedBy: null,
          uploaderName: null,
          uploaderAvatarUrl: null,
          title: filename,
          originalFilename: filename,
          category: inferAssetCategory(mime, filename),
          visibility: "project",
          sourceKind: "upload",
          storageProvider: att.storageProvider || (isSupa ? "supabase" : "external"),
          bucketId: isSupa ? "chrono-media" : null,
          storagePath: isSupa ? extractChronoMediaPath(att.url) : null,
          externalUrl: att.url,
          mimeType: mime,
          sizeBytes: Number(att.size ?? 0),
          sha256Checksum: null,
          version: 1,
          versionGroupId: `iss-att:${iss.id}:${att.id}`,
          isLatestVersion: true,
          tags: [],
          metadata: { attachmentId: att.id },
          status: "ready",
          origin: "issue_attachment",
          deletedAt: null,
          createdAt: att.createdAt || String(iss.updated_at || iss.created_at),
          updatedAt: att.createdAt || String(iss.updated_at || iss.created_at),
        });
      }
    }

    if (!costsRes.error) {
      for (const cost of costsRes.data || []) {
        const attUrl = cost.attachment_url ? String(cost.attachment_url).trim() : "";
        if (!attUrl) continue;
        const costId = String(cost.id);
        const costProjId = String(cost.project_id);
        if (params.projectId && costProjId !== params.projectId) continue;
        if (representedCostIds.has(costId) || representedLegacyUrls.has(attUrl)) continue;

        const proj = projectsById.get(costProjId);
        if (!proj) continue;

        const isSupa = Boolean(extractChronoMediaPath(attUrl));
        const filename = attUrl.split("/").pop()?.split("?")[0] || `${cost.description || "cost-doc"}.pdf`;

        mappedAssets.push({
          id: `cost-att:${costId}`,
          workspaceId: params.auth.workspaceId,
          projectId: costProjId,
          projectName: proj.name,
          projectIdentifier: proj.identifier,
          issueId: null,
          issueIdentifier: null,
          issueTitle: null,
          costEntryId: costId,
          costDescription: String(cost.description || ""),
          clientId: cost.client_id ? String(cost.client_id) : null,
          clientName: cost.client_id ? clientsById.get(String(cost.client_id))?.name || null : null,
          uploadedBy: null,
          uploaderName: null,
          uploaderAvatarUrl: null,
          title: String(cost.description || filename),
          originalFilename: filename,
          category: "invoice_ddt",
          visibility: isWsPrivileged || leadProjectIds.has(costProjId) ? "restricted" : "project",
          sourceKind: "upload",
          storageProvider: isSupa ? "supabase" : "external",
          bucketId: isSupa ? "chrono-media" : null,
          storagePath: isSupa ? extractChronoMediaPath(attUrl) : null,
          externalUrl: attUrl,
          mimeType: filename.toLowerCase().endsWith(".pdf")
            ? "application/pdf"
            : "application/octet-stream",
          sizeBytes: 0,
          sha256Checksum: null,
          version: 1,
          versionGroupId: `cost-att:${costId}`,
          isLatestVersion: true,
          tags: [],
          metadata: {},
          status: "ready",
          origin: "cost_attachment",
          deletedAt: null,
          createdAt: String(cost.created_at || cost.entry_date),
          updatedAt: String(cost.created_at || cost.entry_date),
        });
      }
    }
  }

  mappedAssets.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    assets: mappedAssets,
    missingTable,
    storageStatus: {
      r2Configured: s3Cfg.configured,
      provider: s3Cfg.configured ? (s3Cfg.provider === "s3" ? "s3" : "r2") : "supabase",
      bucket: s3Cfg.configured ? s3Cfg.bucket : PRIVATE_ASSETS_BUCKET,
      jurisdiction: s3Cfg.jurisdiction,
    },
  };
}

export async function createPresignedProjectAssetUpload(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  title?: string;
  category?: unknown;
  visibility?: unknown;
  sourceKind?: unknown;
  issueId?: string | null;
  costEntryId?: string | null;
  clientId?: string | null;
  versionGroupId?: string | null;
  tags?: string[];
}): Promise<{
  asset: ProjectAsset;
  uploadTarget: {
    mode: "s3_put" | "supabase_signed";
    url: string;
    method: "PUT";
    headers: Record<string, string>;
    token?: string;
    expiresAt: string;
  };
}> {
  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0) {
    throw new AssetServiceError("File size must be greater than 0 bytes", 400);
  }
  if (params.sizeBytes > MAX_ASSET_FILE_BYTES) {
    throw new AssetServiceError("File exceeds the 100 MB limit", 413);
  }

  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError(`Project '${params.projectRef}' not found`, 404);
  }

  await assertCanWriteProjectAssets(params.auth, project.id, project.lead_id);

  const { mimeType } = validateAssetMimeAndExtension(params.filename, params.mimeType);
  const cleanFilename = sanitizeFilename(params.filename);
  const assetId = `ast_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
  const supabase = getSupabaseAdmin();

  let version = 1;
  const versionGroupId = params.versionGroupId?.trim() || assetId;
  if (params.versionGroupId?.trim()) {
    const { data: existingGroup } = await supabase
      .from("project_assets")
      .select("version")
      .eq("workspace_id", params.auth.workspaceId)
      .eq("project_id", project.id)
      .eq("version_group_id", versionGroupId)
      .order("version", { ascending: false })
      .limit(1);

    if (existingGroup && existingGroup.length > 0) {
      version = Number(existingGroup[0].version || 1) + 1;
    }
  }

  const storagePath = buildAssetStoragePath({
    workspaceId: params.auth.workspaceId,
    projectId: project.id,
    assetId,
    version,
    filename: cleanFilename,
  });

  const s3Cfg = await resolveS3StorageConfig();
  const useR2 = s3Cfg.configured;
  const storageProvider: ProjectAssetStorageProvider = useR2
    ? s3Cfg.provider === "s3"
      ? "s3"
      : "r2"
    : "supabase";
  const bucketId = useR2 ? s3Cfg.bucket : PRIVATE_ASSETS_BUCKET;

  let uploadTarget: {
    mode: "s3_put" | "supabase_signed";
    url: string;
    method: "PUT";
    headers: Record<string, string>;
    token?: string;
    expiresAt: string;
  };

  if (useR2) {
    const presigned = await createS3PresignedPutUrl({
      key: storagePath,
      contentType: mimeType,
      expiresInSec: 900,
      bucket: bucketId,
    });
    uploadTarget = {
      mode: "s3_put",
      url: presigned.url,
      method: "PUT",
      headers: presigned.headers,
      expiresAt: presigned.expiresAt,
    };
  } else {
    if (params.sizeBytes > 50 * 1024 * 1024) {
      throw new AssetServiceError(
        "Supabase fallback bucket is capped at 50 MB. Configure R2 for larger uploads.",
        413
      );
    }
    await ensurePrivateSupabaseBucket();
    const { data, error } = await supabase.storage
      .from(PRIVATE_ASSETS_BUCKET)
      .createSignedUploadUrl(storagePath);

    if (error || !data?.signedUrl) {
      throw new AssetServiceError(
        error?.message || "Failed to generate Supabase signed upload URL",
        500
      );
    }

    uploadTarget = {
      mode: "supabase_signed",
      url: data.signedUrl,
      method: "PUT",
      headers: {
        "Content-Type": mimeType,
      },
      token: data.token,
      expiresAt: new Date(Date.now() + 7200 * 1000).toISOString(),
    };
  }

  const category = normalizeAssetCategory(params.category, mimeType, cleanFilename);
  const visibility = normalizeAssetVisibility(params.visibility);
  const sourceKind = normalizeSourceKind(params.sourceKind);
  const title = (params.title || "").trim() || cleanFilename;
  const now = new Date().toISOString();

  const { data: inserted, error: insertErr } = await supabase
    .from("project_assets")
    .insert({
      id: assetId,
      workspace_id: params.auth.workspaceId,
      project_id: project.id,
      issue_id: params.issueId || null,
      cost_entry_id: params.costEntryId || null,
      client_id: params.clientId || null,
      uploaded_by: params.auth.accountId,
      title,
      original_filename: cleanFilename,
      category,
      visibility,
      source_kind: sourceKind,
      storage_provider: storageProvider,
      bucket_id: bucketId,
      storage_path: storagePath,
      mime_type: mimeType,
      size_bytes: Math.round(params.sizeBytes),
      version,
      version_group_id: versionGroupId,
      is_latest_version: true,
      tags: Array.isArray(params.tags) ? params.tags.map(String).slice(0, 12) : [],
      metadata: {},
      status: "pending",
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();

  if (insertErr) {
    if (isMissingRelationError(insertErr)) {
      throw new AssetServiceError(
        "Tabella project_assets non presente su Supabase. Applica la migrazione 20261230010000_project_assets_and_storage.sql.",
        503
      );
    }
    throw new AssetServiceError(insertErr.message, 500);
  }

  const emptyLookups = {
    projectsById: new Map([[project.id, { name: String(project.name), identifier: project.identifier || null }]]),
    issuesById: new Map(),
    costsById: new Map(),
    clientsById: new Map(),
    accountsById: new Map(),
  };

  return {
    asset: mapAssetRow(inserted as ProjectAssetDbRow, emptyLookups),
    uploadTarget,
  };
}

export async function confirmProjectAssetUpload(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  assetId: string;
  sha256Checksum?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<ProjectAsset> {
  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError("Project not found", 404);
  }

  const supabase = getSupabaseAdmin();
  const { data: row, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("id", params.assetId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .maybeSingle();

  if (error || !row) {
    throw new AssetServiceError("Asset record not found", 404);
  }

  const typed = row as ProjectAssetDbRow;
  let actualSizeBytes = Number(typed.size_bytes ?? 0);

  if (typed.storage_path) {
    if (typed.storage_provider === "r2" || typed.storage_provider === "s3") {
      const head = await headS3Object({
        key: typed.storage_path,
        bucket: typed.bucket_id || undefined,
      });
      if (!head.exists) {
        throw new AssetServiceError(
          "Uploaded object was not found in S3/R2 storage yet",
          409
        );
      }
      if (head.sizeBytes !== null) {
        actualSizeBytes = head.sizeBytes;
      }
    } else if (typed.storage_provider === "supabase") {
      const folder = typed.storage_path.split("/").slice(0, -1).join("/");
      const fileName = typed.storage_path.split("/").pop() || "";
      const { data: listData } = await supabase.storage
        .from(typed.bucket_id || PRIVATE_ASSETS_BUCKET)
        .list(folder, { limit: 10, search: fileName });
      const found = (listData || []).find((f) => f.name === fileName);
      if (!found) {
        throw new AssetServiceError(
          "Uploaded object was not found in Supabase private storage yet",
          409
        );
      }
      if (typeof found.metadata?.size === "number") {
        actualSizeBytes = found.metadata.size;
      }
    }
  }

  const now = new Date().toISOString();
  if (Number(typed.version || 1) > 1 && typed.version_group_id) {
    await supabase
      .from("project_assets")
      .update({ is_latest_version: false, updated_at: now })
      .eq("workspace_id", params.auth.workspaceId)
      .eq("version_group_id", typed.version_group_id)
      .neq("id", typed.id);
  }

  const mergedMeta = {
    ...(typed.metadata || {}),
    ...(params.metadata || {}),
  };

  const { data: updated, error: updErr } = await supabase
    .from("project_assets")
    .update({
      status: "ready",
      is_latest_version: true,
      size_bytes: actualSizeBytes,
      sha256_checksum: params.sha256Checksum || typed.sha256_checksum,
      metadata: mergedMeta,
      updated_at: now,
    })
    .eq("id", typed.id)
    .select("*")
    .single();

  if (updErr) {
    throw new AssetServiceError(updErr.message, 500);
  }

  const finalRow = updated as ProjectAssetDbRow;
  await syncLinkedRecordsToActiveVersion({
    workspaceId: params.auth.workspaceId,
    projectId: project.id,
    versionGroupId: finalRow.version_group_id || finalRow.id,
    activeAsset: finalRow,
    now,
  });
  runPostResponseTask(async () => {
    await Promise.all([
      recordActivityLog(params.auth, {
        action: "project.asset_uploaded",
        details: `Uploaded ${finalRow.title} (${finalRow.mime_type}, ${actualSizeBytes} bytes, v${finalRow.version})`,
        projectId: project.id,
        entityType: "project",
        entityId: project.id,
      }),
      dispatchChronoNodeEvent({
        workspaceId: params.auth.workspaceId,
        accountId: params.auth.accountId,
        event:
          finalRow.source_kind === "pdf_signed"
            ? "project_asset.signed"
            : "project_asset.uploaded",
        projectId: project.id,
        payload: {
          assetId: finalRow.id,
          projectId: project.id,
          projectIdentifier: project.identifier,
          projectName: project.name,
          title: finalRow.title,
          filename: finalRow.original_filename,
          mimeType: finalRow.mime_type,
          sizeBytes: actualSizeBytes,
          category: finalRow.category,
          version: finalRow.version,
          issueId: finalRow.issue_id,
          costEntryId: finalRow.cost_entry_id,
        },
        idempotencyKey: `asset:${finalRow.id}:ready`,
      }),
    ]);
  });

  const { assets } = await listWorkspaceOrProjectAssets({
    auth: params.auth,
    projectId: project.id,
    includeAggregated: false,
    includeAllVersions: true,
  });

  return (
    assets.find((a) => a.id === finalRow.id) ||
    mapAssetRow(finalRow, {
      projectsById: new Map([[project.id, { name: String(project.name), identifier: project.identifier || null }]]),
      issuesById: new Map(),
      costsById: new Map(),
      clientsById: new Map(),
      accountsById: new Map(),
    })
  );
}

/**
 * Direct server-side buffer upload into R2/Supabase private storage (used by CLI, API agents,
 * server-side DDT archiving, and migrations).
 */
export async function uploadBufferAsProjectAsset(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  buffer: Buffer;
  filename: string;
  mimeType: string;
  title?: string;
  category?: unknown;
  visibility?: unknown;
  sourceKind?: unknown;
  issueId?: string | null;
  costEntryId?: string | null;
  clientId?: string | null;
  versionGroupId?: string | null;
  tags?: string[];
  metadata?: Record<string, unknown>;
}): Promise<ProjectAsset> {
  if (params.buffer.byteLength === 0) {
    throw new AssetServiceError("File buffer is empty", 400);
  }
  const sha256Checksum = createHash("sha256").update(params.buffer).digest("hex");

  const { asset, uploadTarget } = await createPresignedProjectAssetUpload({
    auth: params.auth,
    projectRef: params.projectRef,
    filename: params.filename,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.byteLength,
    title: params.title,
    category: params.category,
    visibility: params.visibility,
    sourceKind: params.sourceKind,
    issueId: params.issueId,
    costEntryId: params.costEntryId,
    clientId: params.clientId,
    versionGroupId: params.versionGroupId,
    tags: params.tags,
  });

  if (uploadTarget.mode === "s3_put" && asset.storagePath) {
    await putS3Object({
      key: asset.storagePath,
      body: params.buffer,
      contentType: asset.mimeType,
      bucket: asset.bucketId || undefined,
    });
  } else if (asset.storagePath) {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(asset.bucketId || PRIVATE_ASSETS_BUCKET)
      .upload(asset.storagePath, params.buffer, {
        contentType: asset.mimeType,
        upsert: false,
      });
    if (error) {
      throw new AssetServiceError(`Supabase private upload failed: ${error.message}`, 500);
    }
  }

  return confirmProjectAssetUpload({
    auth: params.auth,
    projectRef: params.projectRef,
    assetId: asset.id,
    sha256Checksum,
    metadata: params.metadata,
  });
}

export async function getSignedProjectAssetUrl(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  assetId: string;
  download?: boolean;
}): Promise<{ url: string; expiresAt: string; asset: ProjectAsset }> {
  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError("Project not found", 404);
  }

  const supabase = getSupabaseAdmin();
  const { data: row, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("id", params.assetId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .maybeSingle();

  if (error || !row) {
    throw new AssetServiceError("Asset not found", 404);
  }

  const typed = row as ProjectAssetDbRow;
  const visibility = normalizeAssetVisibility(typed.visibility);
  const allowed = await canReadAsset(
    params.auth,
    visibility,
    project.id,
    project.lead_id
  );
  if (!allowed) {
    throw new AssetServiceError(
      "This file is restricted to workspace admins or the project lead",
      403
    );
  }

  if (typed.storage_provider === "external" && typed.external_url) {
    return {
      url: typed.external_url,
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
      asset: mapAssetRow(typed, {
        projectsById: new Map([[project.id, { name: String(project.name), identifier: project.identifier || null }]]),
        issuesById: new Map(),
        costsById: new Map(),
        clientsById: new Map(),
        accountsById: new Map(),
      }),
    };
  }

  if (!typed.storage_path) {
    throw new AssetServiceError("Asset storage path missing", 404);
  }

  const forceAttachment =
    Boolean(params.download) || !INLINE_SAFE_MIMES.has((typed.mime_type || "").toLowerCase());
  const downloadName = forceAttachment ? typed.original_filename : null;

  let signedUrl: string;
  let expiresAt: string;

  if (typed.storage_provider === "r2" || typed.storage_provider === "s3") {
    const signed = await createS3PresignedGetUrl({
      key: typed.storage_path,
      expiresInSec: 300,
      downloadFilename: downloadName,
      inlineMimeType: forceAttachment ? null : typed.mime_type,
      bucket: typed.bucket_id || undefined,
    });
    signedUrl = signed.url;
    expiresAt = signed.expiresAt;
  } else {
    const bucket = typed.bucket_id || PRIVATE_ASSETS_BUCKET;
    const { data: supaSigned, error: signErr } = await supabase.storage
      .from(bucket)
      .createSignedUrl(typed.storage_path, 300, {
        download: downloadName || undefined,
      });

    if (signErr || !supaSigned?.signedUrl) {
      throw new AssetServiceError(
        signErr?.message || "Failed to create Supabase signed URL",
        500
      );
    }
    signedUrl = supaSigned.signedUrl;
    expiresAt = new Date(Date.now() + 300 * 1000).toISOString();
  }

  return {
    url: signedUrl,
    expiresAt,
    asset: mapAssetRow(typed, {
      projectsById: new Map([[project.id, { name: String(project.name), identifier: project.identifier || null }]]),
      issuesById: new Map(),
      costsById: new Map(),
      clientsById: new Map(),
      accountsById: new Map(),
    }),
  };
}

export async function updateProjectAssetMetadata(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  assetId: string;
  patch: {
    title?: string;
    category?: ProjectAssetCategory;
    visibility?: ProjectAssetVisibility;
    issueId?: string | null;
    costEntryId?: string | null;
    clientId?: string | null;
    tags?: string[];
  };
}): Promise<ProjectAsset> {
  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError("Project not found", 404);
  }
  await assertCanWriteProjectAssets(params.auth, project.id, project.lead_id);

  const supabase = getSupabaseAdmin();
  const { data: existing, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("id", params.assetId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .maybeSingle();

  if (error || !existing) {
    throw new AssetServiceError("Asset not found", 404);
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof params.patch.title === "string" && params.patch.title.trim()) {
    updates.title = params.patch.title.trim();
  }
  if (params.patch.category !== undefined) {
    updates.category = normalizeAssetCategory(
      params.patch.category,
      existing.mime_type,
      existing.original_filename
    );
  }
  if (params.patch.visibility !== undefined) {
    updates.visibility = normalizeAssetVisibility(params.patch.visibility);
  }
  if (params.patch.issueId !== undefined) {
    updates.issue_id = params.patch.issueId || null;
  }
  if (params.patch.costEntryId !== undefined) {
    updates.cost_entry_id = params.patch.costEntryId || null;
  }
  if (params.patch.clientId !== undefined) {
    updates.client_id = params.patch.clientId || null;
  }
  if (Array.isArray(params.patch.tags)) {
    updates.tags = params.patch.tags.map(String).slice(0, 12);
  }

  const { data: updated, error: updErr } = await supabase
    .from("project_assets")
    .update(updates)
    .eq("id", params.assetId)
    .select("*")
    .single();

  if (updErr) {
    throw new AssetServiceError(updErr.message, 500);
  }

  const { assets } = await listWorkspaceOrProjectAssets({
    auth: params.auth,
    projectId: project.id,
    includeAggregated: false,
    includeAllVersions: true,
  });

  return (
    assets.find((a) => a.id === params.assetId) ||
    mapAssetRow(updated as ProjectAssetDbRow, {
      projectsById: new Map([[project.id, { name: String(project.name), identifier: project.identifier || null }]]),
      issuesById: new Map(),
      costsById: new Map(),
      clientsById: new Map(),
      accountsById: new Map(),
    })
  );
}

async function purgeAssetStorageObject(params: {
  storageProvider: string;
  bucketId: string | null;
  storagePath: string | null;
}): Promise<void> {
  if (!params.storagePath) return;
  if (params.storageProvider === "r2" || params.storageProvider === "s3") {
    await deleteS3Object({
      key: params.storagePath,
      bucket: params.bucketId || undefined,
    });
    return;
  }
  if (params.storageProvider === "supabase") {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(params.bucketId || PRIVATE_ASSETS_BUCKET)
      .remove([params.storagePath]);
    if (error && !error.message?.toLowerCase().includes("not found")) {
      throw new AssetServiceError(
        error.message || "Failed to remove file from Supabase storage bucket",
        500
      );
    }
  }
}

async function detachAssetFromLinkedRecords(params: {
  workspaceId: string;
  assetId: string;
  issueId: string | null;
  costEntryId: string | null;
}): Promise<void> {
  const supabase = getSupabaseAdmin();

  if (params.issueId) {
    const { data: issueRow } = await supabase
      .from("issues")
      .select("attachments")
      .eq("id", params.issueId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();

    if (issueRow && Array.isArray(issueRow.attachments)) {
      const assetRefUrl = `asset:${params.assetId}`;
      const nextAtts = (issueRow.attachments as IssueAttachment[]).filter(
        (att) => att && att.assetId !== params.assetId && att.url !== assetRefUrl
      );
      if (nextAtts.length !== issueRow.attachments.length) {
        await supabase
          .from("issues")
          .update({
            attachments: nextAtts,
            updated_at: new Date().toISOString(),
          })
          .eq("id", params.issueId)
          .eq("workspace_id", params.workspaceId);
      }
    }
  }

  if (params.costEntryId) {
    const { data: costRow } = await supabase
      .from("cost_entries")
      .select("attachment_url")
      .eq("id", params.costEntryId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();

    if (costRow?.attachment_url === `asset:${params.assetId}`) {
      await supabase
        .from("cost_entries")
        .update({ attachment_url: null })
        .eq("id", params.costEntryId)
        .eq("workspace_id", params.workspaceId);
    }
  }
}

async function deleteLegacyIssueAttachment(params: {
  auth: AuthenticatedApiContext;
  projectId: string;
  syntheticId: string;
  permanent: boolean;
}): Promise<void> {
  const raw = params.syntheticId.slice("iss-att:".length);
  const splitIdx = raw.indexOf(":");
  if (splitIdx <= 0) {
    throw new AssetServiceError("Invalid attachment reference", 400);
  }
  const issueId = raw.slice(0, splitIdx);
  const attachmentId = raw.slice(splitIdx + 1);

  const supabase = getSupabaseAdmin();
  const { data: issueRow, error } = await supabase
    .from("issues")
    .select("id, title, attachments")
    .eq("id", issueId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", params.projectId)
    .maybeSingle();

  if (error || !issueRow) {
    throw new AssetServiceError("Issue attachment not found", 404);
  }

  const currentAtts = Array.isArray(issueRow.attachments)
    ? (issueRow.attachments as IssueAttachment[])
    : [];
  const target = currentAtts.find((a) => a && a.id === attachmentId);
  if (!target) {
    throw new AssetServiceError("Attachment not found on issue", 404);
  }

  if (target.assetId) {
    await deleteProjectAsset({
      auth: params.auth,
      projectRef: params.projectId,
      assetId: target.assetId,
      permanent: params.permanent,
    });
    return;
  }

  if (params.permanent && target.url) {
    const legacyMediaPath = extractChronoMediaPath(target.url);
    if (legacyMediaPath) {
      await purgeAssetStorageObject({
        storageProvider: "supabase",
        bucketId: "chrono-media",
        storagePath: legacyMediaPath,
      });
    }
  }

  const nextAtts = currentAtts.filter((a) => a && a.id !== attachmentId);
  const { error: updErr } = await supabase
    .from("issues")
    .update({
      attachments: nextAtts,
      updated_at: new Date().toISOString(),
    })
    .eq("id", issueId)
    .eq("workspace_id", params.auth.workspaceId);

  if (updErr) {
    throw new AssetServiceError(updErr.message, 500);
  }

  runPostResponseTask(async () => {
    await recordActivityLog(params.auth, {
      action: params.permanent ? "project.asset_purged" : "project.asset_deleted",
      details: `Removed issue attachment ${target.name}`,
      projectId: params.projectId,
      entityType: "project",
      entityId: params.projectId,
    });
  });
}

export async function deleteProjectAsset(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  assetId: string;
  permanent?: boolean;
}): Promise<void> {
  const permanent = params.permanent ?? true;
  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError("Project not found", 404);
  }
  await assertCanWriteProjectAssets(params.auth, project.id, project.lead_id);

  if (params.assetId.startsWith("iss-att:")) {
    await deleteLegacyIssueAttachment({
      auth: params.auth,
      projectId: project.id,
      syntheticId: params.assetId,
      permanent,
    });
    return;
  }

  const supabase = getSupabaseAdmin();
  const { data: existing, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("id", params.assetId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .maybeSingle();

  if (error || !existing) {
    throw new AssetServiceError("Asset not found", 404);
  }

  const typed = existing as ProjectAssetDbRow;

  if (permanent) {
    await purgeAssetStorageObject({
      storageProvider: typed.storage_provider,
      bucketId: typed.bucket_id,
      storagePath: typed.storage_path,
    });

    const { error: delErr } = await supabase
      .from("project_assets")
      .delete()
      .eq("id", typed.id);
    if (delErr) throw new AssetServiceError(delErr.message, 500);

    await detachAssetFromLinkedRecords({
      workspaceId: params.auth.workspaceId,
      assetId: typed.id,
      issueId: typed.issue_id,
      costEntryId: typed.cost_entry_id,
    });

    if (typed.is_latest_version && typed.version_group_id) {
      const { data: previousRows } = await supabase
        .from("project_assets")
        .select("id")
        .eq("workspace_id", params.auth.workspaceId)
        .eq("project_id", project.id)
        .eq("version_group_id", typed.version_group_id)
        .is("deleted_at", null)
        .order("version", { ascending: false })
        .limit(1);

      if (previousRows && previousRows.length > 0) {
        await supabase
          .from("project_assets")
          .update({
            is_latest_version: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", previousRows[0].id);
      }
    }
  } else {
    const now = new Date().toISOString();
    const { error: softErr } = await supabase
      .from("project_assets")
      .update({
        deleted_at: now,
        updated_at: now,
      })
      .eq("id", typed.id);
    if (softErr) throw new AssetServiceError(softErr.message, 500);
  }

  runPostResponseTask(async () => {
    await recordActivityLog(params.auth, {
      action: permanent ? "project.asset_purged" : "project.asset_deleted",
      details: `${permanent ? "Permanently deleted" : "Moved to trash"} asset ${typed.title}`,
      projectId: project.id,
      entityType: "project",
      entityId: project.id,
    });
  });
}

export async function listProjectAssetVersions(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  assetId: string;
}): Promise<{ current: ProjectAsset; versions: ProjectAsset[] }> {
  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError("Project not found", 404);
  }

  const supabase = getSupabaseAdmin();
  const { data: target, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("id", params.assetId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !target) {
    throw new AssetServiceError("Asset not found", 404);
  }

  const typed = target as ProjectAssetDbRow;
  const allowed = await canReadAsset(
    params.auth,
    normalizeAssetVisibility(typed.visibility),
    project.id,
    project.lead_id
  );
  if (!allowed) {
    throw new AssetServiceError("Permission denied", 403);
  }

  const versionGroupId = typed.version_group_id || typed.id;
  const { assets } = await listWorkspaceOrProjectAssets({
    auth: params.auth,
    projectId: project.id,
    includeAggregated: false,
    includeAllVersions: true,
    includeDeleted: false,
    versionGroupId,
  });

  const sorted = [...assets].sort((a, b) => {
    const vDiff = (b.version || 1) - (a.version || 1);
    if (vDiff !== 0) return vDiff;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const current = sorted.find((item) => item.isLatestVersion) || sorted[0];
  if (!current) {
    throw new AssetServiceError("Asset version not found", 404);
  }

  return { current, versions: sorted };
}

export async function restoreProjectAssetVersion(params: {
  auth: AuthenticatedApiContext;
  projectRef: string;
  assetId: string;
}): Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }> {
  const project = await findProjectInWorkspace(params.auth.workspaceId, params.projectRef);
  if (!project) {
    throw new AssetServiceError("Project not found", 404);
  }
  await assertCanWriteProjectAssets(params.auth, project.id, project.lead_id);

  const supabase = getSupabaseAdmin();
  const { data: target, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("id", params.assetId)
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .eq("status", "ready")
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !target) {
    throw new AssetServiceError("Asset version not found", 404);
  }

  const typed = target as ProjectAssetDbRow;
  const groupId = typed.version_group_id || typed.id;
  const now = new Date().toISOString();

  const { error: demoteErr } = await supabase
    .from("project_assets")
    .update({ is_latest_version: false, updated_at: now })
    .eq("workspace_id", params.auth.workspaceId)
    .eq("project_id", project.id)
    .eq("version_group_id", groupId)
    .neq("id", typed.id);
  if (demoteErr) {
    throw new AssetServiceError(demoteErr.message, 500);
  }

  const { data: updatedRow, error: promoteErr } = await supabase
    .from("project_assets")
    .update({ is_latest_version: true, updated_at: now })
    .eq("id", typed.id)
    .eq("workspace_id", params.auth.workspaceId)
    .select("*")
    .single();
  if (promoteErr || !updatedRow) {
    throw new AssetServiceError(promoteErr?.message || "Failed restoring asset version", 500);
  }

  const finalRow = updatedRow as ProjectAssetDbRow;
  await syncLinkedRecordsToActiveVersion({
    workspaceId: params.auth.workspaceId,
    projectId: project.id,
    versionGroupId: groupId,
    activeAsset: finalRow,
    now,
  });

  runPostResponseTask(async () => {
    await recordActivityLog(params.auth, {
      action: "project.asset_version_restored",
      details: `Restored ${finalRow.title} v${finalRow.version} as current version`,
      projectId: project.id,
      entityType: "project",
      entityId: project.id,
    });
  });

  const { current, versions } = await listProjectAssetVersions({
    auth: params.auth,
    projectRef: project.id,
    assetId: finalRow.id,
  });

  return { asset: current, versions };
}

async function syncLinkedRecordsToActiveVersion(params: {
  workspaceId: string;
  projectId: string;
  versionGroupId: string;
  activeAsset: ProjectAssetDbRow;
  now: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const activeUrl = `asset:${params.activeAsset.id}`;

  const { data: groupRows } = await supabase
    .from("project_assets")
    .select("id")
    .eq("workspace_id", params.workspaceId)
    .eq("project_id", params.projectId)
    .eq("version_group_id", params.versionGroupId);

  const groupIds = new Set<string>(
    (groupRows || []).map((r) => String(r.id)).filter(Boolean)
  );
  groupIds.add(params.activeAsset.id);

  if (params.activeAsset.cost_entry_id) {
    await supabase
      .from("cost_entries")
      .update({
        attachment_url: activeUrl,
        updated_at: params.now,
      })
      .eq("id", params.activeAsset.cost_entry_id)
      .eq("workspace_id", params.workspaceId);
  } else {
    const oldUrls = Array.from(groupIds)
      .filter((id) => id !== params.activeAsset.id)
      .map((id) => `asset:${id}`);
    if (oldUrls.length > 0) {
      await supabase
        .from("cost_entries")
        .update({
          attachment_url: activeUrl,
          updated_at: params.now,
        })
        .eq("workspace_id", params.workspaceId)
        .in("attachment_url", oldUrls);
    }
  }

  const { data: projIssues } = await supabase
    .from("issues")
    .select("id, attachments")
    .eq("workspace_id", params.workspaceId)
    .eq("project_id", params.projectId);

  for (const iss of projIssues || []) {
    const atts = Array.isArray(iss.attachments) ? (iss.attachments as IssueAttachment[]) : [];
    if (atts.length === 0) continue;
    let changed = false;
    const nextAtts = atts.map((att) => {
      if (!att) return att;
      const attAssetId =
        typeof att.assetId === "string" && att.assetId.trim()
          ? att.assetId.trim()
          : typeof att.url === "string" && att.url.startsWith("asset:")
            ? att.url.slice("asset:".length)
            : null;
      if (attAssetId && groupIds.has(attAssetId) && attAssetId !== params.activeAsset.id) {
        changed = true;
        return {
          ...att,
          assetId: params.activeAsset.id,
          url: activeUrl,
          name: params.activeAsset.original_filename || att.name,
          mimeType: params.activeAsset.mime_type || att.mimeType,
          size: Number(params.activeAsset.size_bytes ?? att.size ?? 0),
        };
      }
      return att;
    });
    if (changed) {
      await supabase
        .from("issues")
        .update({ attachments: nextAtts, updated_at: params.now })
        .eq("id", iss.id)
        .eq("workspace_id", params.workspaceId);
    }
  }
}

export function isR2StorageActive(): boolean {
  return isR2AssetsConfigured();
}
