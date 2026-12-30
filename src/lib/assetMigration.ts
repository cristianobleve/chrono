import type { AuthenticatedApiContext } from "./apiAuth";
import { CHRONO_MEDIA_BUCKET, extractChronoMediaPath } from "./mediaUrl";
import { uploadBufferAsProjectAsset } from "./projectAssetService";
import { putS3Object, resolveS3StorageConfig } from "./s3Storage";
import { getSupabaseAdmin } from "./supabaseStorage";
import type { IssueAttachment } from "@/types";

export interface AssetMigrationReport {
  dryRun: boolean;
  r2Configured: boolean;
  attachmentsScanned: number;
  attachmentsMigrated: number;
  costsScanned: number;
  costsMigrated: number;
  publicMediaScanned: number;
  publicMediaMigrated: number;
  skipped: Array<{ ref: string; reason: string }>;
  errors: Array<{ ref: string; error: string }>;
}

async function downloadFromChronoMedia(storagePath: string): Promise<{
  buffer: Buffer;
  mimeType: string;
}> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(CHRONO_MEDIA_BUCKET)
    .download(storagePath);

  if (error || !data) {
    throw new Error(error?.message || `Unable to download '${storagePath}' from chrono-media`);
  }

  const arrayBuffer = await data.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: data.type || "application/octet-stream",
  };
}

/**
 * Migrates Supabase chrono-media issue/cost attachments into the private R2 `chrono-assets`
 * bucket (creating corresponding `project_assets` rows) and optionally mirrors public media
 * when `R2_PUBLIC_BUCKET` + `R2_PUBLIC_DOMAIN` are configured.
 */
export async function migrateWorkspaceSupabaseAssetsToR2(params: {
  auth: AuthenticatedApiContext;
  dryRun?: boolean;
  includePublicMedia?: boolean;
}): Promise<AssetMigrationReport> {
  const s3Cfg = await resolveS3StorageConfig();
  const dryRun = Boolean(params.dryRun);
  const report: AssetMigrationReport = {
    dryRun,
    r2Configured: s3Cfg.configured,
    attachmentsScanned: 0,
    attachmentsMigrated: 0,
    costsScanned: 0,
    costsMigrated: 0,
    publicMediaScanned: 0,
    publicMediaMigrated: 0,
    skipped: [],
    errors: [],
  };

  if (!s3Cfg.configured && !dryRun) {
    throw new Error(
      "R2 is not configured yet. Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_ASSETS_BUCKET first."
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: issues } = await supabase
    .from("issues")
    .select("id, project_id, attachments")
    .eq("workspace_id", params.auth.workspaceId);

  for (const issue of issues || []) {
    const attachments = Array.isArray(issue.attachments)
      ? (issue.attachments as IssueAttachment[])
      : [];
    if (attachments.length === 0) continue;

    let changed = false;
    const nextAttachments: IssueAttachment[] = [];

    for (const att of attachments) {
      report.attachmentsScanned++;
      const storagePath = extractChronoMediaPath(att.url);
      if (!storagePath || att.storageProvider === "r2" || att.assetId) {
        nextAttachments.push(att);
        continue;
      }

      if (!issue.project_id) {
        report.skipped.push({
          ref: `issue:${issue.id}:${att.name}`,
          reason: "Issue has no linked project_id for project_assets scoping",
        });
        nextAttachments.push(att);
        continue;
      }

      if (dryRun) {
        report.attachmentsMigrated++;
        nextAttachments.push(att);
        continue;
      }

      try {
        const downloaded = await downloadFromChronoMedia(storagePath);
        const createdAsset = await uploadBufferAsProjectAsset({
          auth: params.auth,
          projectRef: String(issue.project_id),
          buffer: downloaded.buffer,
          filename: att.name || storagePath.split("/").pop() || "attachment",
          mimeType: att.mimeType || downloaded.mimeType,
          issueId: String(issue.id),
          metadata: {
            migratedFrom: `supabase:${CHRONO_MEDIA_BUCKET}/${storagePath}`,
            legacyUrl: att.url,
          },
        });
        nextAttachments.push({
          ...att,
          assetId: createdAsset.id,
          storageProvider: createdAsset.storageProvider,
          size: createdAsset.sizeBytes,
        });
        changed = true;
        report.attachmentsMigrated++;
      } catch (err) {
        report.errors.push({
          ref: `issue:${issue.id}:${att.name}`,
          error: err instanceof Error ? err.message : "Migration error",
        });
        nextAttachments.push(att);
      }
    }

    if (changed && !dryRun) {
      await supabase
        .from("issues")
        .update({
          attachments: nextAttachments,
          updated_at: new Date().toISOString(),
        })
        .eq("id", issue.id)
        .eq("workspace_id", params.auth.workspaceId);
    }
  }

  const { data: costs, error: costsErr } = await supabase
    .from("cost_entries")
    .select("id, project_id, client_id, description, attachment_url")
    .eq("workspace_id", params.auth.workspaceId);

  if (!costsErr) {
    for (const cost of costs || []) {
      const rawUrl = cost.attachment_url ? String(cost.attachment_url).trim() : "";
      if (!rawUrl || rawUrl.startsWith("asset:")) continue;
      report.costsScanned++;

      const storagePath = extractChronoMediaPath(rawUrl);
      if (!storagePath) {
        report.skipped.push({
          ref: `cost:${cost.id}`,
          reason: "External attachment URL is not stored in chrono-media",
        });
        continue;
      }

      if (dryRun) {
        report.costsMigrated++;
        continue;
      }

      try {
        const downloaded = await downloadFromChronoMedia(storagePath);
        await uploadBufferAsProjectAsset({
          auth: params.auth,
          projectRef: String(cost.project_id),
          buffer: downloaded.buffer,
          filename: storagePath.split("/").pop() || `${cost.id}.pdf`,
          mimeType: downloaded.mimeType,
          title: String(cost.description || "Cost document"),
          category: "invoice_ddt",
          visibility: "restricted",
          costEntryId: String(cost.id),
          clientId: cost.client_id ? String(cost.client_id) : null,
          metadata: {
            migratedFrom: `supabase:${CHRONO_MEDIA_BUCKET}/${storagePath}`,
            legacyUrl: rawUrl,
          },
        });
        report.costsMigrated++;
      } catch (err) {
        report.errors.push({
          ref: `cost:${cost.id}`,
          error: err instanceof Error ? err.message : "Migration error",
        });
      }
    }
  }

  if (params.includePublicMedia && s3Cfg.publicBucket && s3Cfg.publicDomain) {
    const { data: projects } = await supabase
      .from("projects")
      .select("id, cover_url, icon")
      .eq("workspace_id", params.auth.workspaceId);

    for (const proj of projects || []) {
      const fields: Array<{ key: "cover_url" | "icon"; val: string | null }> = [
        { key: "cover_url", val: proj.cover_url ? String(proj.cover_url) : null },
        { key: "icon", val: proj.icon ? String(proj.icon) : null },
      ];
      const updates: Record<string, string> = {};

      for (const f of fields) {
        const path = extractChronoMediaPath(f.val);
        if (!path) continue;
        report.publicMediaScanned++;
        if (dryRun) {
          report.publicMediaMigrated++;
          continue;
        }
        try {
          const downloaded = await downloadFromChronoMedia(path);
          await putS3Object({
            key: path,
            body: downloaded.buffer,
            contentType: downloaded.mimeType,
            cacheControl: "public, max-age=31536000, immutable",
            bucket: s3Cfg.publicBucket,
          });
          updates[f.key] = `${s3Cfg.publicDomain}/${path}`;
          report.publicMediaMigrated++;
        } catch (err) {
          report.errors.push({
            ref: `project:${proj.id}:${f.key}`,
            error: err instanceof Error ? err.message : "Public media migration error",
          });
        }
      }

      if (Object.keys(updates).length > 0 && !dryRun) {
        await supabase
          .from("projects")
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq("id", proj.id)
          .eq("workspace_id", params.auth.workspaceId);
      }
    }
  }

  return report;
}
