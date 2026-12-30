"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Archive,
  Download,
  ExternalLink,
  FileCode2,
  FileEdit,
  FileSearch,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  History,
  Image as ImageIcon,
  Loader2,
  Lock,
  Music,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type {
  ClientRecord,
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetVisibility,
} from "@/types";
import type { DemoIssue, DemoProject } from "./demoData";
import { CompactDropdown, RwNativeDialog, type CompactOption } from "./SaaSPrimitives";
import { AssetVersionHistoryDialog } from "./AssetVersionHistoryDialog";
import type { AdaptiveMediaMode } from "@/components/extpackets/AdaptiveMediaModal";
import { formatBytesCompact } from "@/lib/projectAssetsClient";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const AdaptiveMediaModal = dynamic(
  () => import("@/components/extpackets/AdaptiveMediaModal").then((m) => m.AdaptiveMediaModal),
  { ssr: false }
);

export type AssetMediaKind = "pdf" | "image" | "video" | "audio" | "sheet" | "archive" | "code" | "file";

export function inferAssetMediaKind(mimeType?: string, filename?: string): AssetMediaKind {
  const mime = (mimeType || "").toLowerCase();
  const name = (filename || "").toLowerCase();
  if (mime.includes("pdf") || name.endsWith(".pdf")) return "pdf";
  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(name)) return "image";
  if (mime.startsWith("video/") || /\.(mp4|webm|mov|m3u8)$/i.test(name)) return "video";
  if (mime.startsWith("audio/") || /\.(mp3|wav|m4a|ogg)$/i.test(name)) return "audio";
  if (
    mime.includes("spreadsheet") ||
    mime.includes("csv") ||
    /\.(xlsx?|csv)$/i.test(name)
  ) {
    return "sheet";
  }
  if (mime.includes("zip") || mime.includes("tar") || /\.(zip|7z|tar|gz)$/i.test(name)) {
    return "archive";
  }
  if (mime.includes("json") || mime.includes("xml") || /\.(json|xml|md|txt)$/i.test(name)) {
    return "code";
  }
  return "file";
}

export function renderAssetKindIcon(kind: AssetMediaKind, className = "w-4 h-4 shrink-0") {
  switch (kind) {
    case "pdf":
      return <FileText className={cn(className, "text-amber-300")} />;
    case "image":
      return <ImageIcon className={cn(className, "text-sky-300")} />;
    case "video":
      return <Film className={cn(className, "text-[#d4d8e0]")} />;
    case "audio":
      return <Music className={cn(className, "text-emerald-300")} />;
    case "sheet":
      return <FileSpreadsheet className={cn(className, "text-emerald-400")} />;
    case "archive":
      return <Archive className={cn(className, "text-zinc-300")} />;
    case "code":
      return <FileCode2 className={cn(className, "text-zinc-300")} />;
    default:
      return <FileText className={cn(className, "text-[#9ea4b0]")} />;
  }
}

export function useAssetLabels() {
  const { tr } = useTranslation();
  const categoryLabels = useMemo<Record<ProjectAssetCategory, string>>(
    () => ({
      contract: tr("Contract", "Contratto"),
      invoice_ddt: tr("Invoice / DDT", "Fattura / DDT"),
      deliverable: tr("Deliverable", "Deliverable"),
      design: tr("Design", "Design"),
      media: tr("Media", "Media"),
      general: tr("General", "Generale"),
    }),
    [tr]
  );

  const visibilityLabels = useMemo<Record<ProjectAssetVisibility, string>>(
    () => ({
      project: tr("Project members", "Membri progetto"),
      workspace: tr("All workspace", "Tutto il workspace"),
      restricted: tr("Restricted (Admin / Lead)", "Riservato (Admin / Lead)"),
    }),
    [tr]
  );

  return { categoryLabels, visibilityLabels };
}

export interface ConfirmDeleteAssetDialogProps {
  asset: {
    id: string;
    title: string;
    originalFilename?: string;
    sizeBytes?: number;
    storageProvider?: string;
    bucketId?: string | null;
    version?: number;
    issueIdentifier?: string | null;
    costDescription?: string | null;
  } | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export const ConfirmDeleteAssetDialog: React.FC<ConfirmDeleteAssetDialogProps> = ({
  asset,
  deleting,
  onCancel,
  onConfirm,
}) => {
  const { tr, tf } = useTranslation();
  const headingId = useId();

  const providerLabel = asset
    ? asset.storageProvider === "r2"
      ? asset.bucketId
        ? `Cloudflare R2 (${asset.bucketId})`
        : "Cloudflare R2"
      : asset.storageProvider === "s3"
        ? asset.bucketId
          ? `S3 (${asset.bucketId})`
          : "S3"
        : asset.storageProvider === "supabase"
          ? asset.bucketId
            ? `Supabase (${asset.bucketId})`
            : "Supabase Storage"
          : asset.storageProvider === "local"
            ? tr("Local browser cache", "Archivio locale")
            : tr("External reference", "Riferimento esterno")
    : "";

  return (
    <RwNativeDialog
      open={Boolean(asset)}
      onClose={() => {
        if (!deleting) onCancel();
      }}
      ariaLabelledBy={headingId}
      maxWidth="28rem"
      className="p-5 flex flex-col gap-4"
    >
      {asset && (
        <>
          <div className="flex items-start justify-between gap-3">
            <h3
              id={headingId}
              className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]"
            >
              {tr("Permanently delete this file?", "Eliminare definitivamente questo file?")}
            </h3>
            <button
              type="button"
              disabled={deleting}
              onClick={onCancel}
              aria-label={tr("Close", "Chiudi")}
              className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] disabled:opacity-40 text-[#9ea4b0] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-2.5 rw-squircle-control bg-[#101217] border border-[#232630] flex flex-col gap-1 min-w-0">
            <span className="text-[13px] font-medium text-[#f1f3f5] truncate">
              {asset.title}
            </span>
            {asset.originalFilename && asset.originalFilename !== asset.title && (
              <span className="text-[11px] font-mono text-[#7c8290] truncate">
                {asset.originalFilename}
              </span>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#7c8290] pt-0.5">
              {typeof asset.sizeBytes === "number" && asset.sizeBytes > 0 && (
                <span className="font-mono tabular-nums">
                  {formatBytesCompact(asset.sizeBytes)}
                </span>
              )}
              <span className="font-mono text-[#9ea4b0]">{providerLabel}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 text-[12.5px] text-[#9ea4b0] leading-relaxed">
            <p>
              {tr(
                "The file will be permanently removed from the storage bucket and from Chrono. This action cannot be undone.",
                "Il file verrà rimosso in modo definitivo dal bucket di archiviazione e da Chrono. L'operazione non può essere annullata."
              )}
            </p>
            {asset.issueIdentifier && (
              <p className="text-[#d4d8e0]">
                {tf(
                  "The attachment link on issue {id} will also be removed.",
                  "Verrà rimosso anche il collegamento dall'issue {id}.",
                  { id: asset.issueIdentifier }
                )}
              </p>
            )}
            {(asset.version || 1) > 1 && (
              <p className="text-[#d4d8e0]">
                {tf(
                  "Only version v{version} will be deleted. Previous versions remain available.",
                  "Verrà eliminata solo la versione v{version}. Le versioni precedenti resteranno disponibili.",
                  { version: asset.version || 1 }
                )}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              data-autofocus
              disabled={deleting}
              onClick={onCancel}
              className="h-[34px] px-3.5 rw-squircle-control border border-[#262932] bg-[#17191f] hover:border-[#3a3e4d] disabled:opacity-45 text-[12px] font-medium text-[#d4d8e0] hover:text-white cursor-pointer"
            >
              {tr("Cancel", "Annulla")}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void onConfirm()}
              className="h-[34px] px-4 rw-squircle-control bg-rose-600 hover:bg-rose-500 disabled:opacity-55 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {deleting
                  ? tr("Deleting...", "Eliminazione...")
                  : tr("Delete permanently", "Elimina definitivamente")}
              </span>
            </button>
          </div>
        </>
      )}
    </RwNativeDialog>
  );
};

export interface ProjectFilesSectionProps {
  project: DemoProject;
  assets: ProjectAsset[];
  issues: DemoIssue[];
  clients: ClientRecord[];
  storageProviderLabel?: string;
  missingTable?: boolean;
  onUploadAsset: (input: {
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
  }) => Promise<ProjectAsset>;
  onGetAssetUrl: (asset: ProjectAsset, download?: boolean) => Promise<string>;
  onUpdateAsset: (
    asset: ProjectAsset,
    patch: {
      title?: string;
      category?: ProjectAssetCategory;
      visibility?: ProjectAssetVisibility;
      issueId?: string | null;
      clientId?: string | null;
    }
  ) => Promise<ProjectAsset>;
  onDeleteAsset: (asset: ProjectAsset, permanent?: boolean) => Promise<void>;
  onGetAssetVersions?: (
    asset: ProjectAsset
  ) => Promise<{ current: ProjectAsset; versions: ProjectAsset[] }>;
  onRestoreAssetVersion?: (
    asset: ProjectAsset
  ) => Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }>;
  onOpenIssue?: (issueId: string) => void;
  onNotify: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const ProjectFilesSection: React.FC<ProjectFilesSectionProps> = ({
  project,
  assets,
  issues,
  clients,
  storageProviderLabel = "R2",
  missingTable = false,
  onUploadAsset,
  onGetAssetUrl,
  onUpdateAsset,
  onDeleteAsset,
  onGetAssetVersions,
  onRestoreAssetVersion,
  onOpenIssue,
  onNotify,
}) => {
  const { tr, tf, formatDate } = useTranslation();
  const { categoryLabels, visibilityLabels } = useAssetLabels();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const versionInputRef = useRef<HTMLInputElement | null>(null);
  const [versionTargetAsset, setVersionTargetAsset] = useState<ProjectAsset | null>(null);
  const [historyAsset, setHistoryAsset] = useState<ProjectAsset | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const [showUploadBox, setShowUploadBox] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<string[]>([]);
  const [uploadCategory, setUploadCategory] = useState<ProjectAssetCategory>("general");
  const [uploadVisibility, setUploadVisibility] = useState<ProjectAssetVisibility>("project");
  const [uploadIssueId, setUploadIssueId] = useState<string>("none");
  const [uploadClientId, setUploadClientId] = useState<string>(
    project.clientIds?.[0] || project.clientId || "none"
  );

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [originFilter, setOriginFilter] = useState<string>("all");

  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectAsset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ProjectAsset | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<ProjectAssetCategory>("general");
  const [editVisibility, setEditVisibility] = useState<ProjectAssetVisibility>("project");
  const [editIssueId, setEditIssueId] = useState<string>("none");
  const [editClientId, setEditClientId] = useState<string>("none");
  const [savingEdit, setSavingEdit] = useState(false);

  const [viewerState, setViewerState] = useState<{
    open: boolean;
    mode: AdaptiveMediaMode;
    src: string | null;
    title: string;
    asset: ProjectAsset | null;
  }>({ open: false, mode: "pdf_visualizer", src: null, title: "", asset: null });

  const projectAssets = useMemo(
    () => assets.filter((a) => a.projectId === project.id),
    [assets, project.id]
  );

  const projectIssues = useMemo(
    () => issues.filter((i) => i.projectId === project.id),
    [issues, project.id]
  );

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projectAssets.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (originFilter !== "all") {
        const origin = item.origin || "project_asset";
        if (origin !== originFilter) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.originalFilename.toLowerCase().includes(q) ||
        (item.issueIdentifier || "").toLowerCase().includes(q) ||
        (item.issueTitle || "").toLowerCase().includes(q) ||
        (item.clientName || "").toLowerCase().includes(q)
      );
    });
  }, [projectAssets, query, categoryFilter, originFilter]);

  const totalBytes = useMemo(
    () => projectAssets.reduce((sum, item) => sum + (item.sizeBytes || 0), 0),
    [projectAssets]
  );

  const categoryOptions = useMemo<CompactOption[]>(
    () => [
      { value: "general", label: categoryLabels.general },
      { value: "contract", label: categoryLabels.contract },
      { value: "invoice_ddt", label: categoryLabels.invoice_ddt },
      { value: "deliverable", label: categoryLabels.deliverable },
      { value: "design", label: categoryLabels.design },
      { value: "media", label: categoryLabels.media },
    ],
    [categoryLabels]
  );

  const visibilityOptions = useMemo<CompactOption[]>(
    () => [
      { value: "project", label: visibilityLabels.project },
      { value: "workspace", label: visibilityLabels.workspace },
      { value: "restricted", label: visibilityLabels.restricted },
    ],
    [visibilityLabels]
  );

  const issueOptions = useMemo<CompactOption[]>(
    () => [
      { value: "none", label: tr("No linked issue", "Nessuna issue collegata") },
      ...projectIssues.map((iss) => ({
        value: iss.id,
        label: `${iss.identifier} ${iss.title}`,
      })),
    ],
    [projectIssues, tr]
  );

  const clientOptions = useMemo<CompactOption[]>(
    () => [
      { value: "none", label: tr("No linked client", "Nessun cliente collegato") },
      ...clients.map((c) => ({
        value: c.id,
        label: c.name,
      })),
    ],
    [clients, tr]
  );

  const handleUploadFiles = async (fileList: FileList | File[], versionTarget?: ProjectAsset | null) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const names = files.map((f) => f.name);
    setUploadingFiles((prev) => [...prev, ...names]);

    let successCount = 0;
    for (const file of files) {
      try {
        await onUploadAsset({
          projectId: project.id,
          file,
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          title: versionTarget ? versionTarget.title : file.name,
          category: versionTarget ? versionTarget.category : uploadCategory,
          visibility: versionTarget ? versionTarget.visibility : uploadVisibility,
          sourceKind: "upload",
          issueId: versionTarget
            ? versionTarget.issueId || null
            : uploadIssueId === "none"
              ? null
              : uploadIssueId,
          clientId: versionTarget
            ? versionTarget.clientId || null
            : uploadClientId === "none"
              ? null
              : uploadClientId,
          versionGroupId: versionTarget ? versionTarget.versionGroupId : null,
        });
        successCount += 1;
      } catch (err) {
        onNotify(
          err instanceof Error
            ? err.message
            : tf("Failed to upload {name}", "Caricamento di {name} non riuscito", {
                name: file.name,
              }),
          "error"
        );
      } finally {
        setUploadingFiles((prev) => prev.filter((n) => n !== file.name));
      }
    }

    if (successCount > 0) {
      if (versionTarget) {
        setHistoryRefreshKey((prev) => prev + 1);
      }
      onNotify(
        successCount === 1
          ? tr("File uploaded to storage.", "File caricato nello storage.")
          : tf("{count} files uploaded.", "{count} file caricati.", { count: successCount })
      );
      setShowUploadBox(false);
    }
  };

  const handleOpenAsset = async (
    asset: ProjectAsset,
    preferredMode?: "pdf_visualizer" | "pdf_compiler"
  ) => {
    const kind = inferAssetMediaKind(asset.mimeType, asset.originalFilename);
    setBusyAssetId(asset.id);
    try {
      const signedUrl = await onGetAssetUrl(asset, false);

      if (kind === "image") {
        const { openExtLightboxGallery } = await import(
          "@/components/extpackets/ExtPacketsViewers"
        );
        await openExtLightboxGallery(
          [{ src: signedUrl, caption: asset.title, alt: asset.title, type: "image" }],
          0
        );
        return;
      }

      if (kind === "pdf" || kind === "video" || kind === "audio") {
        setViewerState({
          open: true,
          mode:
            preferredMode ||
            (kind === "pdf" ? "pdf_visualizer" : kind === "video" ? "video" : "audio"),
          src: signedUrl,
          title: asset.title,
          asset,
        });
        return;
      }

      const dlUrl = await onGetAssetUrl(asset, true);
      window.open(dlUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : tr("Cannot open file.", "Impossibile aprire il file."),
        "error"
      );
    } finally {
      setBusyAssetId(null);
    }
  };

  const handleDownloadAsset = async (asset: ProjectAsset) => {
    setBusyAssetId(asset.id);
    try {
      const dlUrl = await onGetAssetUrl(asset, true);
      const anchor = document.createElement("a");
      anchor.href = dlUrl;
      anchor.download = asset.originalFilename || asset.title;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : tr("Download failed.", "Download non riuscito."),
        "error"
      );
    } finally {
      setBusyAssetId(null);
    }
  };

  const openEditDialog = (asset: ProjectAsset) => {
    setEditingAsset(asset);
    setEditTitle(asset.title);
    setEditCategory(asset.category);
    setEditVisibility(asset.visibility);
    setEditIssueId(asset.issueId || "none");
    setEditClientId(asset.clientId || "none");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAsset || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      await onUpdateAsset(editingAsset, {
        title: editTitle.trim(),
        category: editCategory,
        visibility: editVisibility,
        issueId: editIssueId === "none" ? null : editIssueId,
        clientId: editClientId === "none" ? null : editClientId,
      });
      setEditingAsset(null);
      onNotify(tr("File details updated.", "Dettagli file aggiornati."));
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : tr("Update failed.", "Aggiornamento non riuscito."),
        "error"
      );
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Header Metrics & Actions */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-6 text-[12px]">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#6c727f]">{tr("Files", "File")}</span>
            <span className="text-[15px] font-mono tabular-nums font-medium text-[#f1f3f5]">
              {projectAssets.length}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#6c727f]">{tr("Total size", "Spazio occupato")}</span>
            <span className="text-[15px] font-mono tabular-nums text-[#9ea4b0]">
              {formatBytesCompact(totalBytes)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#6c727f]">{tr("Storage engine", "Motore storage")}</span>
            <span className="text-[13px] font-mono text-[#d4d8e0]">
              {storageProviderLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUploadBox((v) => !v)}
            className="min-h-10 sm:min-h-0 sm:h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>{showUploadBox ? tr("Close upload", "Chiudi upload") : tr("Upload files", "Carica file")}</span>
          </button>
        </div>
      </div>

      {missingTable && (
        <div className="p-3.5 rw-squircle-tray bg-[#17191f] border border-amber-500/30 text-[12px] text-amber-200 leading-relaxed">
          {tr(
            "The project_assets table is not yet applied on Supabase. Run migration 20261230010000_project_assets_and_storage.sql to persist uploads and versions. Legacy issue attachments remain visible below.",
            "La tabella project_assets non è ancora applicata su Supabase. Applica la migrazione 20261230010000_project_assets_and_storage.sql per salvare file e versioni. Gli allegati esistenti delle issue restano comunque visibili qui sotto."
          )}
        </div>
      )}

      {/* Upload Dropzone & Metadata Config */}
      {showUploadBox && (
        <div className="rw-squircle-card p-4 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] text-[#9ea4b0]">{tr("Category", "Categoria")}</span>
              <CompactDropdown
                size="md"
                options={categoryOptions}
                value={uploadCategory}
                onChange={(val) => setUploadCategory(val as ProjectAssetCategory)}
                fullWidth
              />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] text-[#9ea4b0]">{tr("Visibility", "Visibilità")}</span>
              <CompactDropdown
                size="md"
                options={visibilityOptions}
                value={uploadVisibility}
                onChange={(val) => setUploadVisibility(val as ProjectAssetVisibility)}
                fullWidth
              />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] text-[#9ea4b0]">{tr("Link Issue", "Collega Issue")}</span>
              <CompactDropdown
                size="md"
                options={issueOptions}
                value={uploadIssueId}
                onChange={setUploadIssueId}
                fullWidth
              />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] text-[#9ea4b0]">{tr("Link Client", "Collega Cliente")}</span>
              <CompactDropdown
                size="md"
                options={clientOptions}
                value={uploadClientId}
                onChange={setUploadClientId}
                fullWidth
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files?.length) {
                void handleUploadFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={cn(
              "p-6 rw-squircle-tray border border-dashed flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors",
              dragOver
                ? "border-[#f1f3f5] bg-white/[0.04]"
                : "border-[#323642] hover:border-[#4b5163]"
            )}
          >
            <UploadCloud className="w-6 h-6 text-[#9ea4b0]" />
            <div className="text-[13px] font-medium text-[#f1f3f5]">
              {tr(
                "Drop PDFs, contracts, images, spreadsheets, or ZIPs here",
                "Trascina qui PDF, contratti, immagini, fogli di calcolo o ZIP"
              )}
            </div>
            <div className="text-[11.5px] text-[#6c727f]">
              {tr(
                "Direct upload up to 100 MB per file without serverless limits",
                "Caricamento diretto fino a 100 MB per file senza limiti serverless"
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleUploadFiles(e.target.files);
                }
                e.target.value = "";
              }}
            />
          </div>

          {uploadingFiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#d4d8e0]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>
                {tf("Uploading {names}...", "Caricamento di {names}...", {
                  names: uploadingFiles.join(", "),
                })}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_180px_180px] gap-2 items-center">
        <div className="relative min-w-0">
          <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr("Filter by filename, issue, or client...", "Filtra per nome file, issue o cliente...")}
            className="w-full h-[36px] pl-8 pr-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
          />
        </div>
        <CompactDropdown
          size="md"
          options={[
            { value: "all", label: tr("All categories", "Tutte le categorie") },
            ...categoryOptions,
          ]}
          value={categoryFilter}
          onChange={setCategoryFilter}
          fullWidth
        />
        <CompactDropdown
          size="md"
          options={[
            { value: "all", label: tr("All sources", "Tutte le origini") },
            { value: "project_asset", label: tr("Project files", "File progetto") },
            { value: "issue_attachment", label: tr("From issues", "Da issue") },
            { value: "cost_attachment", label: tr("Costs & DDT", "Costi e DDT") },
          ]}
          value={originFilter}
          onChange={setOriginFilter}
          fullWidth
        />
      </div>

      {/* Hidden input for uploading a new version v+1 */}
      <input
        ref={versionInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          if (files?.length && versionTargetAsset) {
            void handleUploadFiles(files, versionTargetAsset);
          }
          setVersionTargetAsset(null);
          e.target.value = "";
        }}
      />

      {/* Files List */}
      {filteredAssets.length === 0 ? (
        <div className="py-8 px-4 rw-squircle-tray flex flex-col items-start gap-2 text-left">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#d4d8e0]">
            <FolderOpen className="w-4 h-4 text-[#6c727f]" />
            <span>
              {projectAssets.length === 0
                ? tr("No files stored in this project yet.", "Nessun file archiviato in questo progetto.")
                : tr("No files match the current filter.", "Nessun file corrisponde ai filtri attivi.")}
            </span>
          </div>
          {projectAssets.length === 0 && (
            <button
              type="button"
              onClick={() => setShowUploadBox(true)}
              className="mt-1 h-[30px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#3a3e4d] text-[12px] text-[#f1f3f5] cursor-pointer"
            >
              {tr("Upload the first document", "Carica il primo documento")}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {filteredAssets.map((asset) => {
            const kind = inferAssetMediaKind(asset.mimeType, asset.originalFilename);
            const isBusy = busyAssetId === asset.id;
            const origin = asset.origin || "project_asset";
            const isDirectAsset = origin === "project_asset";
            const canDeleteAsset = origin === "project_asset" || origin === "issue_attachment";

            return (
              <div
                key={asset.id}
                className="px-3 py-3 rw-squircle-control hover:bg-white/[0.035] flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => void handleOpenAsset(asset)}
                    disabled={isBusy}
                    aria-label={tf("Open {name}", "Apri {name}", { name: asset.title })}
                    className="w-9 h-9 rw-squircle-badge bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#9ea4b0]" />
                    ) : (
                      renderAssetKindIcon(kind)
                    )}
                  </button>

                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => void handleOpenAsset(asset)}
                        className="text-[13px] font-medium text-[#f1f3f5] hover:underline truncate text-left cursor-pointer max-w-full"
                      >
                        {asset.title}
                      </button>
                      {(asset.versionCount || asset.version) > 1 && onGetAssetVersions ? (
                        <button
                          type="button"
                          onClick={() => setHistoryAsset(asset)}
                          className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#242730] hover:bg-[#323642] text-[10.5px] font-mono text-[#d4d8e0] cursor-pointer"
                          title={tf("{count} saved versions", "{count} versioni salvate", {
                            count: asset.versionCount || asset.version,
                          })}
                        >
                          v{asset.version}
                          {(asset.versionCount || asset.version) > 1 &&
                          asset.version !== (asset.versionCount || asset.version)
                            ? `/${asset.versionCount}`
                            : ""}
                        </button>
                      ) : (asset.versionCount || asset.version) > 1 ? (
                        <span className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#242730] text-[10.5px] font-mono text-[#d4d8e0]">
                          v{asset.version}
                        </span>
                      ) : null}
                      {asset.visibility === "restricted" && (
                        <span
                          title={visibilityLabels.restricted}
                          className="inline-flex items-center gap-1 text-[10.5px] font-mono text-amber-300"
                        >
                          <Lock className="w-3 h-3" />
                          <span>{tr("Restricted", "Riservato")}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#7c8290]">
                      <span>{categoryLabels[asset.category]}</span>
                      <span className="font-mono tabular-nums">
                        {asset.sizeBytes > 0 ? formatBytesCompact(asset.sizeBytes) : "-"}
                      </span>
                      <span className="font-mono uppercase text-[10.5px] text-[#6c727f]">
                        {asset.storageProvider}
                      </span>
                      {asset.issueIdentifier && (
                        <button
                          type="button"
                          onClick={() => asset.issueId && onOpenIssue?.(asset.issueId)}
                          className="inline-flex items-center gap-1 font-mono text-[#d4d8e0] hover:text-white cursor-pointer"
                          title={asset.issueTitle || asset.issueIdentifier}
                        >
                          <span>{asset.issueIdentifier}</span>
                          {onOpenIssue && <ExternalLink className="w-3 h-3 text-[#6c727f]" />}
                        </button>
                      )}
                      {asset.clientName && (
                        <span className="truncate max-w-[180px] text-[#9ea4b0]">
                          {asset.clientName}
                        </span>
                      )}
                      {asset.costDescription && (
                        <span className="truncate max-w-[180px] text-[#9ea4b0]">
                          {asset.costDescription}
                        </span>
                      )}
                      <span className="font-mono">
                        {formatDate(asset.createdAt, { day: "2-digit", month: "short", year: "numeric" })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {kind === "pdf" && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenAsset(asset, "pdf_visualizer")}
                        className="min-h-9 sm:min-h-0 sm:h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileSearch className="w-3.5 h-3.5 text-amber-300" />
                        <span>{tr("View", "Apri")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleOpenAsset(asset, "pdf_compiler")}
                        className="min-h-9 sm:min-h-0 sm:h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileEdit className="w-3.5 h-3.5 text-[#9ea4b0]" />
                        <span>{tr("Sign", "Firma")}</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleDownloadAsset(asset)}
                    aria-label={tf("Download {name}", "Scarica {name}", { name: asset.title })}
                    title={tr("Download", "Scarica")}
                    className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>

                  {isDirectAsset && (
                    <>
                      {onGetAssetVersions && (
                        <button
                          type="button"
                          onClick={() => setHistoryAsset(asset)}
                          aria-label={tf("Version history for {name}", "Storico versioni per {name}", {
                            name: asset.title,
                          })}
                          title={tr("Version history", "Storico versioni")}
                          className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setVersionTargetAsset(asset);
                          versionInputRef.current?.click();
                        }}
                        aria-label={tf("Upload new version for {name}", "Carica nuova versione per {name}", {
                          name: asset.title,
                        })}
                        title={tr("New version", "Nuova versione")}
                        className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditDialog(asset)}
                        aria-label={tf("Edit {name}", "Modifica {name}", { name: asset.title })}
                        title={tr("Edit metadata", "Modifica metadati")}
                        className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  {canDeleteAsset && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(asset)}
                      aria-label={tf("Delete {name}", "Elimina {name}", { name: asset.title })}
                      title={tr("Delete permanently", "Elimina definitivamente")}
                      className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-rose-500/40 text-[#9ea4b0] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDeleteAssetDialog
        asset={deleteTarget}
        deleting={deletingAsset}
        onCancel={() => {
          if (!deletingAsset) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteTarget || deletingAsset) return;
          setDeletingAsset(true);
          try {
            await onDeleteAsset(deleteTarget, true);
            onNotify(
              tr(
                "File permanently deleted from storage.",
                "File eliminato definitivamente dallo storage."
              )
            );
            setDeleteTarget(null);
            setHistoryRefreshKey((prev) => prev + 1);
            if (historyAsset && historyAsset.id === deleteTarget.id && (historyAsset.versionCount || historyAsset.version || 1) <= 1) {
              setHistoryAsset(null);
            }
          } catch (err) {
            onNotify(
              err instanceof Error ? err.message : tr("Delete failed.", "Eliminazione non riuscita."),
              "error"
            );
          } finally {
            setDeletingAsset(false);
          }
        }}
      />

      {/* Edit Metadata Modal */}
      <RwNativeDialog
        open={Boolean(editingAsset)}
        onClose={() => setEditingAsset(null)}
        ariaLabel={tr("Edit file metadata", "Modifica metadati file")}
        maxWidth="30rem"
        className="p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
            {tr("Edit file metadata", "Modifica metadati file")}
          </h3>
          <button
            type="button"
            onClick={() => setEditingAsset(null)}
            aria-label={tr("Close", "Chiudi")}
            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveEdit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-[12px] text-[#9ea4b0]">
            <span>{tr("Document title", "Titolo documento")}</span>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="h-[36px] px-3 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] text-[#9ea4b0]">{tr("Category", "Categoria")}</span>
              <CompactDropdown
                size="md"
                options={categoryOptions}
                value={editCategory}
                onChange={(val) => setEditCategory(val as ProjectAssetCategory)}
                fullWidth
              />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] text-[#9ea4b0]">{tr("Visibility", "Visibilità")}</span>
              <CompactDropdown
                size="md"
                options={visibilityOptions}
                value={editVisibility}
                onChange={(val) => setEditVisibility(val as ProjectAssetVisibility)}
                fullWidth
              />
            </div>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[12px] text-[#9ea4b0]">{tr("Linked issue", "Issue collegata")}</span>
            <CompactDropdown
              size="md"
              options={issueOptions}
              value={editIssueId}
              onChange={setEditIssueId}
              fullWidth
            />
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[12px] text-[#9ea4b0]">{tr("Linked client", "Cliente collegato")}</span>
            <CompactDropdown
              size="md"
              options={clientOptions}
              value={editClientId}
              onChange={setEditClientId}
              fullWidth
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingAsset(null)}
              className="h-[34px] px-3.5 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
            >
              {tr("Cancel", "Annulla")}
            </button>
            <button
              type="submit"
              disabled={savingEdit || !editTitle.trim()}
              className="h-[34px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
            >
              {savingEdit ? tr("Saving...", "Salvataggio...") : tr("Save changes", "Salva modifiche")}
            </button>
          </div>
        </form>
      </RwNativeDialog>

      {onGetAssetVersions && (
        <AssetVersionHistoryDialog
          asset={historyAsset}
          open={Boolean(historyAsset)}
          onClose={() => setHistoryAsset(null)}
          onLoadVersions={onGetAssetVersions}
          onRestoreVersion={onRestoreAssetVersion}
          onOpenVersion={(ver) => handleOpenAsset(ver)}
          onDownloadVersion={(ver) => handleDownloadAsset(ver)}
          onUploadNewVersion={(target) => {
            setVersionTargetAsset(target);
            versionInputRef.current?.click();
          }}
          onRequestDeleteVersion={(ver) => setDeleteTarget(ver)}
          refreshToken={historyRefreshKey}
          onNotify={onNotify}
        />
      )}

      {viewerState.open && (
        <AdaptiveMediaModal
          open={viewerState.open}
          mode={viewerState.mode}
          src={viewerState.src}
          title={viewerState.title}
          onSaveCompiledPdf={
            viewerState.asset
              ? async (bytes, filename) => {
                  const target = viewerState.asset!;
                  const copy = new Uint8Array(bytes.byteLength);
                  copy.set(bytes);
                  const blob = new Blob([copy.buffer], { type: "application/pdf" });
                  await onUploadAsset({
                    projectId: project.id,
                    file: blob,
                    filename: filename || target.originalFilename,
                    mimeType: "application/pdf",
                    title: target.title,
                    category: target.category,
                    visibility: target.visibility,
                    sourceKind: "pdf_signed",
                    issueId: target.issueId || null,
                    costEntryId: target.costEntryId || null,
                    clientId: target.clientId || null,
                    versionGroupId:
                      (target.origin || "project_asset") === "project_asset"
                        ? target.versionGroupId
                        : null,
                  });
                  onNotify(
                    tr(
                      "Signed PDF saved as a new version in Project Files.",
                      "PDF firmato salvato come nuova versione nei File di progetto."
                    )
                  );
                }
              : undefined
          }
          onClose={() => setViewerState((prev) => ({ ...prev, open: false }))}
        />
      )}
    </div>
  );
};
