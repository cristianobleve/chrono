"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronDown,
  Download,
  ExternalLink,
  FileEdit,
  FileSearch,
  FolderOpen,
  HardDrive,
  History,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type {
  ClientRecord,
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetVisibility,
} from "@/types";
import type { DemoIssue, DemoProject } from "./demoData";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { CompactDropdown, type CompactOption } from "./SaaSPrimitives";
import { AssetVersionHistoryDialog } from "./AssetVersionHistoryDialog";
import {
  ConfirmDeleteAssetDialog,
  inferAssetMediaKind,
  renderAssetKindIcon,
  useAssetLabels,
} from "./ProjectFilesSection";
import type { AdaptiveMediaMode } from "@/components/extpackets/AdaptiveMediaModal";
import { formatBytesCompact } from "@/lib/projectAssetsClient";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const AdaptiveMediaModal = dynamic(
  () => import("@/components/extpackets/AdaptiveMediaModal").then((m) => m.AdaptiveMediaModal),
  { ssr: false }
);

export interface DemoFilesHubViewProps {
  projects: DemoProject[];
  assets: ProjectAsset[];
  issues: DemoIssue[];
  clients: ClientRecord[];
  storageStatus?: {
    r2Configured: boolean;
    provider: "r2" | "s3" | "supabase";
    bucket: string;
    jurisdiction: string | null;
  } | null;
  missingTable?: boolean;
  canMigrateToR2?: boolean;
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
  onDeleteAsset: (asset: ProjectAsset, permanent?: boolean) => Promise<void>;
  onGetAssetVersions?: (
    asset: ProjectAsset
  ) => Promise<{ current: ProjectAsset; versions: ProjectAsset[] }>;
  onRestoreAssetVersion?: (
    asset: ProjectAsset
  ) => Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }>;
  onMigrateToR2?: (opts?: { dryRun?: boolean; includePublicMedia?: boolean }) => Promise<{
    attachmentsMigrated?: number;
    costsMigrated?: number;
    errors?: Array<{ ref: string; error: string }>;
  }>;
  onOpenProject: (projectId: string) => void;
  onOpenIssue: (issueId: string) => void;
  onNotify: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const DemoFilesHubView: React.FC<DemoFilesHubViewProps> = ({
  projects,
  assets,
  issues,
  clients,
  storageStatus,
  missingTable = false,
  canMigrateToR2 = false,
  onUploadAsset,
  onGetAssetUrl,
  onDeleteAsset,
  onGetAssetVersions,
  onRestoreAssetVersion,
  onMigrateToR2,
  onOpenProject,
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
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [originFilter, setOriginFilter] = useState<string>("all");

  const [collapsedProjects, setCollapsedProjects] = useState<Record<string, boolean>>({});
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadProjectId, setUploadProjectId] = useState<string>(projects[0]?.id || "");
  const [uploadCategory, setUploadCategory] = useState<ProjectAssetCategory>("general");
  const [uploadVisibility, setUploadVisibility] = useState<ProjectAssetVisibility>("project");
  const [uploadIssueId, setUploadIssueId] = useState<string>("none");
  const [uploadClientId, setUploadClientId] = useState<string>("none");
  const [uploadingNames, setUploadingNames] = useState<string[]>([]);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectAsset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const [viewerState, setViewerState] = useState<{
    open: boolean;
    mode: AdaptiveMediaMode;
    src: string | null;
    title: string;
    asset: ProjectAsset | null;
  }>({ open: false, mode: "pdf_visualizer", src: null, title: "", asset: null });

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((item) => {
      if (projectFilter !== "all" && item.projectId !== projectFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (originFilter !== "all") {
        const origin = item.origin || "project_asset";
        if (origin !== originFilter) return false;
      }
      if (!q) return true;
      const proj = projectById.get(item.projectId);
      return (
        item.title.toLowerCase().includes(q) ||
        item.originalFilename.toLowerCase().includes(q) ||
        (proj?.name || item.projectName || "").toLowerCase().includes(q) ||
        (proj?.identifier || item.projectIdentifier || "").toLowerCase().includes(q) ||
        (item.issueIdentifier || "").toLowerCase().includes(q) ||
        (item.issueTitle || "").toLowerCase().includes(q) ||
        (item.clientName || "").toLowerCase().includes(q) ||
        (item.uploaderName || "").toLowerCase().includes(q)
      );
    });
  }, [assets, projectFilter, categoryFilter, originFilter, query, projectById]);

  const groupedByProject = useMemo(() => {
    const groups = new Map<
      string,
      {
        projectId: string;
        project: DemoProject | null;
        items: ProjectAsset[];
        totalBytes: number;
      }
    >();

    for (const item of filteredAssets) {
      const existing = groups.get(item.projectId);
      if (existing) {
        existing.items.push(item);
        existing.totalBytes += item.sizeBytes || 0;
      } else {
        groups.set(item.projectId, {
          projectId: item.projectId,
          project: projectById.get(item.projectId) || null,
          items: [item],
          totalBytes: item.sizeBytes || 0,
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) => {
      const aLatest = a.items[0]?.createdAt || "";
      const bLatest = b.items[0]?.createdAt || "";
      return bLatest.localeCompare(aLatest);
    });
  }, [filteredAssets, projectById]);

  const legacySupaCount = useMemo(
    () =>
      assets.filter(
        (a) => a.origin !== "project_asset" && a.storageProvider === "supabase"
      ).length,
    [assets]
  );

  const totalBytesAll = useMemo(
    () => assets.reduce((sum, item) => sum + (item.sizeBytes || 0), 0),
    [assets]
  );

  const effectiveUploadProjectId =
    uploadProjectId && projectById.has(uploadProjectId)
      ? uploadProjectId
      : projects[0]?.id || "";

  const uploadProjectIssues = useMemo(
    () => issues.filter((i) => i.projectId === effectiveUploadProjectId),
    [issues, effectiveUploadProjectId]
  );

  const projectOptions = useMemo<CompactOption[]>(
    () => [
      { value: "all", label: tr("All projects", "Tutti i progetti") },
      ...projects.map((p) => ({
        value: p.id,
        label: `${p.identifier} ${p.name}`,
      })),
    ],
    [projects, tr]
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

  const handleUploadFiles = async (fileList: FileList | File[], versionTarget?: ProjectAsset | null) => {
    const targetProjectId = versionTarget ? versionTarget.projectId : effectiveUploadProjectId;
    if (!targetProjectId) {
      onNotify(tr("Create or select a project first.", "Crea o seleziona prima un progetto."), "error");
      return;
    }
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setUploadingNames((prev) => [...prev, ...files.map((f) => f.name)]);

    let okCount = 0;
    for (const file of files) {
      try {
        await onUploadAsset({
          projectId: targetProjectId,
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
        okCount += 1;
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
        setUploadingNames((prev) => prev.filter((n) => n !== file.name));
      }
    }

    if (okCount > 0) {
      if (versionTarget) {
        setHistoryRefreshKey((prev) => prev + 1);
      }
      onNotify(
        okCount === 1
          ? tr("File uploaded.", "File caricato.")
          : tf("{count} files uploaded.", "{count} file caricati.", { count: okCount })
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
        err instanceof Error ? err.message : tr("Download failed.", "Download non riuscito."),
        "error"
      );
    } finally {
      setBusyAssetId(null);
    }
  };

  const storageLabel = storageStatus?.r2Configured
    ? storageStatus.jurisdiction === "eu"
      ? `Cloudflare R2 EU (${storageStatus.bucket})`
      : `Cloudflare R2 (${storageStatus.bucket})`
    : `Supabase (${storageStatus?.bucket || "chrono-assets"})`;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto chrono-rework-scroll px-5 pb-12 pt-3 md:px-7">
      <input
        ref={versionInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const target = versionTargetAsset;
          setVersionTargetAsset(null);
          if (e.target.files?.length && target) {
            void handleUploadFiles(e.target.files, target);
          }
          e.target.value = "";
        }}
      />
      <div className="w-full max-w-[1320px] flex flex-col gap-6">
        {/* Top Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="rw-font-display text-[20px] font-semibold tracking-tight text-[#f1f3f5]">
              {tr("Files", "Files")}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-[#9ea4b0]">
              <span className="font-mono tabular-nums">
                {tf("{count} documents", "{count} documenti", { count: assets.length })}
              </span>
              <span className="font-mono tabular-nums">
                {formatBytesCompact(totalBytesAll)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-[#d4d8e0]">
                <HardDrive className="w-3.5 h-3.5 text-[#9ea4b0]" />
                <span>{storageLabel}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canMigrateToR2 && storageStatus?.r2Configured && legacySupaCount > 0 && onMigrateToR2 && (
              <button
                type="button"
                disabled={migrating}
                onClick={async () => {
                  setMigrating(true);
                  try {
                    const report = await onMigrateToR2({ dryRun: false });
                    const moved =
                      (report.attachmentsMigrated || 0) + (report.costsMigrated || 0);
                    onNotify(
                      tf(
                        "Migrated {count} legacy attachments to Cloudflare R2.",
                        "Migrati {count} allegati legacy verso Cloudflare R2.",
                        { count: moved }
                      )
                    );
                  } catch (err) {
                    onNotify(
                      err instanceof Error
                        ? err.message
                        : tr("Migration failed.", "Migrazione non riuscita."),
                      "error"
                    );
                  } finally {
                    setMigrating(false);
                  }
                }}
                className="min-h-10 sm:min-h-0 sm:h-[32px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] hover:border-[#3a3e4d] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {migrating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>
                  {tf("Migrate legacy ({count})", "Migra allegati ({count})", {
                    count: legacySupaCount,
                  })}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowUploadBox((v) => !v)}
              className="min-h-10 sm:min-h-0 sm:h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>{showUploadBox ? tr("Close upload", "Chiudi upload") : tr("Upload file", "Carica file")}</span>
            </button>
          </div>
        </div>

        {missingTable && (
          <div className="p-3.5 rw-squircle-tray bg-[#17191f] border border-amber-500/30 text-[12px] text-amber-200 leading-relaxed">
            {tr(
              "The project_assets table is not yet applied on Supabase. Apply migration 20261230010000_project_assets_and_storage.sql to enable persistent R2/S3 uploads. Legacy issue attachments are already aggregated below.",
              "La tabella project_assets non è ancora applicata su Supabase. Applica la migrazione 20261230010000_project_assets_and_storage.sql per abilitare upload R2/S3 persistenti. Gli allegati delle issue sono già aggregati qui sotto."
            )}
          </div>
        )}

        {/* Upload Composer */}
        {showUploadBox && (
          <div className="rw-squircle-card p-4 flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[11px] text-[#9ea4b0]">{tr("Project", "Progetto")}</span>
                <CompactDropdown
                  size="md"
                  options={projects.map((p) => ({
                    value: p.id,
                    label: `${p.identifier} ${p.name}`,
                  }))}
                  value={effectiveUploadProjectId}
                  onChange={(pid) => {
                    setUploadProjectId(pid);
                    setUploadIssueId("none");
                  }}
                  fullWidth
                />
              </div>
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
                <span className="text-[11px] text-[#9ea4b0]">{tr("Linked issue", "Issue collegata")}</span>
                <CompactDropdown
                  size="md"
                  options={[
                    { value: "none", label: tr("None", "Nessuna") },
                    ...uploadProjectIssues.map((iss) => ({
                      value: iss.id,
                      label: `${iss.identifier} ${iss.title}`,
                    })),
                  ]}
                  value={uploadIssueId}
                  onChange={setUploadIssueId}
                  fullWidth
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[11px] text-[#9ea4b0]">{tr("Client", "Cliente")}</span>
                <CompactDropdown
                  size="md"
                  options={[
                    { value: "none", label: tr("None", "Nessuno") },
                    ...clients.map((c) => ({ value: c.id, label: c.name })),
                  ]}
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
                "p-5 rw-squircle-tray border border-dashed flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-colors",
                dragOver
                  ? "border-[#f1f3f5] bg-white/[0.04]"
                  : "border-[#323642] hover:border-[#4b5163]"
              )}
            >
              <UploadCloud className="w-5 h-5 text-[#9ea4b0]" />
              <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                {tr(
                  "Drop files here or click to browse",
                  "Trascina qui i file o clicca per selezionare"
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

            {uploadingNames.length > 0 && (
              <div className="flex items-center gap-2 text-[12px] text-[#d4d8e0]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {tf("Uploading {names}...", "Caricamento di {names}...", {
                    names: uploadingNames.join(", "),
                  })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_220px_180px_180px] gap-2 items-center">
          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(
                "Search document, project, issue, or client...",
                "Cerca documento, progetto, issue o cliente..."
              )}
              className="w-full h-[36px] pl-8 pr-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
            />
          </div>
          <CompactDropdown
            size="md"
            options={projectOptions}
            value={projectFilter}
            onChange={setProjectFilter}
            fullWidth
          />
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

        {/* Grouped Project Sections */}
        {groupedByProject.length === 0 ? (
          <div className="p-8 rw-squircle-tray flex flex-col items-start gap-2">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#d4d8e0]">
              <FolderOpen className="w-4 h-4 text-[#6c727f]" />
              <span>
                {assets.length === 0
                  ? tr(
                      "No documents uploaded across workspace projects yet.",
                      "Nessun documento ancora presente nei progetti del workspace."
                    )
                  : tr("No documents match your active filters.", "Nessun documento corrisponde ai filtri.")}
              </span>
            </div>
            {assets.length === 0 && (
              <button
                type="button"
                onClick={() => setShowUploadBox(true)}
                className="mt-1 h-[30px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#3a3e4d] text-[12px] text-[#f1f3f5] cursor-pointer"
              >
                {tr("Upload your first file", "Carica il primo file")}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {groupedByProject.map((group) => {
              const isOpen = !collapsedProjects[group.projectId];
              const projName =
                group.project?.name ||
                group.items[0]?.projectName ||
                tr("Project", "Progetto");
              const projIdentifier =
                group.project?.identifier || group.items[0]?.projectIdentifier || "";

              return (
                <section
                  key={group.projectId}
                  className="t-acc rw-squircle-card p-4 flex flex-col"
                  data-open={isOpen ? "true" : "false"}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setCollapsedProjects((prev) => ({
                          ...prev,
                          [group.projectId]: isOpen,
                        }))
                      }
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <span className="t-acc-chevron text-[#9ea4b0]">
                        <ChevronDown className="w-4 h-4" />
                      </span>
                      <ProjectSquircleBadge
                        iconKey={group.project?.iconKey}
                        icon={group.project?.icon}
                        iconBg={group.project?.iconBg}
                        iconColor={group.project?.iconColor}
                        name={projName}
                        size="sm"
                      />
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="rw-font-display text-[14.5px] font-semibold text-[#f1f3f5] truncate">
                          {projName}
                        </span>
                        {projIdentifier && (
                          <span className="text-[11px] font-mono text-[#6c727f]">
                            {projIdentifier}
                          </span>
                        )}
                        <span className="text-[11px] font-mono text-[#9ea4b0] tabular-nums">
                          ({group.items.length} / {formatBytesCompact(group.totalBytes)})
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setUploadProjectId(group.projectId);
                          setShowUploadBox(true);
                        }}
                        className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{tr("Add file", "Aggiungi")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProject(group.projectId)}
                        className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#9ea4b0] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{tr("Open project", "Apri progetto")}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="t-acc-panel" aria-hidden={!isOpen}>
                    <div className="t-acc-panel-inner min-h-0">
                      <div className="pt-3 flex flex-col gap-1">
                        {group.items.map((asset) => {
                          const kind = inferAssetMediaKind(
                            asset.mimeType,
                            asset.originalFilename
                          );
                          const isBusy = busyAssetId === asset.id;
                          const origin = asset.origin || "project_asset";
                          const canDeleteAsset =
                            origin === "project_asset" || origin === "issue_attachment";

                          return (
                            <div
                              key={asset.id}
                              className="px-2.5 py-2.5 rw-squircle-control hover:bg-white/[0.04] flex flex-col gap-2 md:flex-row md:items-center md:justify-between transition-colors"
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleOpenAsset(asset)}
                                  className="w-8 h-8 rw-squircle-badge bg-[#14151a] border border-[#262932] hover:border-[#3a3e4d] flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9ea4b0]" />
                                  ) : (
                                    renderAssetKindIcon(kind, "w-3.5 h-3.5 shrink-0")
                                  )}
                                </button>

                                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => void handleOpenAsset(asset)}
                                      className="text-[12.5px] font-medium text-[#f1f3f5] hover:underline truncate text-left cursor-pointer max-w-full"
                                    >
                                      {asset.title}
                                    </button>
                                    {(asset.versionCount || asset.version) > 1 && onGetAssetVersions ? (
                                      <button
                                        type="button"
                                        onClick={() => setHistoryAsset(asset)}
                                        className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#242730] hover:bg-[#323642] text-[10px] font-mono text-[#d4d8e0] cursor-pointer"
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
                                      <span className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#242730] text-[10px] font-mono text-[#d4d8e0]">
                                        v{asset.version}
                                      </span>
                                    ) : null}
                                    {asset.visibility === "restricted" && (
                                      <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-amber-300">
                                        <Lock className="w-3 h-3" />
                                        <span>{tr("Restricted", "Riservato")}</span>
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#7c8290]">
                                    <span>{categoryLabels[asset.category]}</span>
                                    <span className="font-mono tabular-nums">
                                      {asset.sizeBytes > 0
                                        ? formatBytesCompact(asset.sizeBytes)
                                        : "-"}
                                    </span>
                                    <span className="font-mono uppercase text-[10px] text-[#6c727f]">
                                      {asset.storageProvider}
                                    </span>
                                    {asset.issueIdentifier && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          asset.issueId && onOpenIssue(asset.issueId)
                                        }
                                        className="inline-flex items-center gap-1 font-mono text-[#d4d8e0] hover:text-white cursor-pointer"
                                        title={asset.issueTitle || asset.issueIdentifier}
                                      >
                                        <span>
                                          {asset.issueIdentifier}
                                          {asset.issueTitle
                                            ? ` ${asset.issueTitle.slice(0, 32)}`
                                            : ""}
                                        </span>
                                      </button>
                                    )}
                                    {asset.clientName && (
                                      <span className="text-[#9ea4b0]">{asset.clientName}</span>
                                    )}
                                    {asset.uploaderName && (
                                      <span className="text-[#9ea4b0]">{asset.uploaderName}</span>
                                    )}
                                    <span className="font-mono">
                                      {formatDate(asset.createdAt, {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                      })}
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
                                      className="h-[26px] px-2 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-[#3a3e4d] text-[11px] text-[#d4d8e0] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <FileSearch className="w-3 h-3 text-amber-300" />
                                      <span>{tr("View", "Apri")}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleOpenAsset(asset, "pdf_compiler")}
                                      className="h-[26px] px-2 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-[#3a3e4d] text-[11px] text-[#d4d8e0] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <FileEdit className="w-3 h-3 text-[#9ea4b0]" />
                                      <span>{tr("Sign", "Firma")}</span>
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadAsset(asset)}
                                  aria-label={tf("Download {name}", "Scarica {name}", {
                                    name: asset.title,
                                  })}
                                  className="w-7 h-7 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                {origin === "project_asset" && (
                                  <>
                                    {onGetAssetVersions && (
                                      <button
                                        type="button"
                                        onClick={() => setHistoryAsset(asset)}
                                        aria-label={tf("Version history for {name}", "Storico versioni per {name}", {
                                          name: asset.title,
                                        })}
                                        title={tr("Version history", "Storico versioni")}
                                        className="w-7 h-7 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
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
                                      className="w-7 h-7 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                {canDeleteAsset && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(asset)}
                                    aria-label={tf("Delete {name}", "Elimina {name}", {
                                      name: asset.title,
                                    })}
                                    title={tr("Delete permanently", "Elimina definitivamente")}
                                    className="w-7 h-7 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-rose-500/40 text-[#9ea4b0] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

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
              err instanceof Error
                ? err.message
                : tr("Delete failed.", "Eliminazione non riuscita."),
              "error"
            );
          } finally {
            setDeletingAsset(false);
          }
        }}
      />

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
                    projectId: target.projectId,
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
