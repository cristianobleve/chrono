"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  History,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { ProjectAsset, ProjectAssetSourceKind } from "@/types";
import { formatBytesCompact } from "@/lib/projectAssetsClient";
import { useTranslation } from "@/i18n";
import { RwNativeDialog } from "./SaaSPrimitives";
import { cn } from "@/lib/utils";

export interface AssetVersionHistoryDialogProps {
  asset: ProjectAsset | null;
  open: boolean;
  onClose: () => void;
  onLoadVersions: (
    asset: ProjectAsset
  ) => Promise<{ current: ProjectAsset; versions: ProjectAsset[] }>;
  onRestoreVersion?: (
    asset: ProjectAsset
  ) => Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }>;
  onOpenVersion: (asset: ProjectAsset) => Promise<void> | void;
  onDownloadVersion: (asset: ProjectAsset) => Promise<void> | void;
  onUploadNewVersion?: (asset: ProjectAsset) => void;
  onRequestDeleteVersion?: (asset: ProjectAsset) => void;
  refreshToken?: number;
  onNotify: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const AssetVersionHistoryDialog: React.FC<AssetVersionHistoryDialogProps> = ({
  asset,
  open,
  onClose,
  onLoadVersions,
  onRestoreVersion,
  onOpenVersion,
  onDownloadVersion,
  onUploadNewVersion,
  onRequestDeleteVersion,
  refreshToken = 0,
  onNotify,
}) => {
  const { tr, tf, formatDate } = useTranslation();
  const [versions, setVersions] = useState<ProjectAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [busyVersionId, setBusyVersionId] = useState<string | null>(null);

  const sourceKindLabel = (kind: ProjectAssetSourceKind): string => {
    switch (kind) {
      case "pdf_signed":
        return tr("Signed PDF", "PDF firmato");
      case "ddt_generated":
        return tr("DDT export", "DDT generato");
      case "agent":
        return tr("Agent upload", "Upload agente");
      case "external_link":
        return tr("External link", "Link esterno");
      default:
        return tr("Upload", "Caricamento");
    }
  };

  useEffect(() => {
    if (!open || !asset) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    onLoadVersions(asset)
      .then((res) => {
        if (cancelled) return;
        setVersions(res.versions);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : tr("Unable to load version history.", "Impossibile caricare lo storico versioni.")
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, asset?.id, refreshToken]);

  const handleRestore = async (target: ProjectAsset) => {
    if (!onRestoreVersion || restoringId || target.isLatestVersion) return;
    setRestoringId(target.id);
    try {
      const res = await onRestoreVersion(target);
      setVersions(res.versions);
      onNotify(
        tf("Restored version v{version} as current.", "Versione v{version} ripristinata come attiva.", {
          version: target.version,
        })
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : tr("Restore failed.", "Ripristino non riuscito."),
        "error"
      );
    } finally {
      setRestoringId(null);
    }
  };

  const handleOpen = async (target: ProjectAsset) => {
    setBusyVersionId(target.id);
    try {
      await onOpenVersion(target);
    } finally {
      setBusyVersionId(null);
    }
  };

  const handleDownload = async (target: ProjectAsset) => {
    setBusyVersionId(target.id);
    try {
      await onDownloadVersion(target);
    } finally {
      setBusyVersionId(null);
    }
  };

  return (
    <RwNativeDialog
      open={open && Boolean(asset)}
      onClose={onClose}
      ariaLabel={tr("Version history", "Storico versioni")}
      maxWidth="38rem"
      className="p-5 flex flex-col gap-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rw-squircle-badge bg-[#17191f] border border-[#262932] flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[#d4d8e0]" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <h3 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5] truncate">
              {asset?.title || tr("Version history", "Storico versioni")}
            </h3>
            <span className="text-[11.5px] font-mono text-[#9ea4b0]">
              {tf("{count} saved versions", "{count} versioni salvate", {
                count: versions.length || asset?.versionCount || asset?.version || 1,
              })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          {asset && onUploadNewVersion && (asset.origin || "project_asset") === "project_asset" && (
            <button
              type="button"
              onClick={() => onUploadNewVersion(asset)}
              className="min-h-9 sm:min-h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{tr("Upload new version", "Nuova versione")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Close", "Chiudi")}
            className="w-8 h-8 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-[12.5px] text-[#9ea4b0]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{tr("Loading version history...", "Caricamento storico versioni...")}</span>
        </div>
      ) : loadError ? (
        <div className="p-4 rw-squircle-tray bg-[#17191f] text-[12.5px] text-rose-300">
          {loadError}
        </div>
      ) : versions.length === 0 ? (
        <div className="py-8 text-center text-[12.5px] text-[#9ea4b0]">
          {tr("No versions found for this file.", "Nessuna versione trovata per questo file.")}
        </div>
      ) : (
        <div className="flex flex-col gap-1 max-h-[58vh] overflow-y-auto chrono-rework-scroll pr-0.5">
          {versions.map((ver) => {
            const isCurrent = ver.isLatestVersion;
            const isBusy = busyVersionId === ver.id || restoringId === ver.id;

            return (
              <div
                key={ver.id}
                className={cn(
                  "px-3 py-2.5 rw-squircle-control flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between transition-colors",
                  isCurrent ? "bg-white/[0.045]" : "hover:bg-white/[0.03]"
                )}
              >
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#242730] text-[11px] font-mono text-[#f1f3f5] shrink-0">
                      v{ver.version}
                    </span>
                    <span className="text-[12.5px] font-medium text-[#f1f3f5] truncate">
                      {ver.originalFilename}
                    </span>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300 shrink-0">
                        <Check className="w-3 h-3" />
                        <span>{tr("Current", "Attiva")}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8a909e]">
                    <span>{sourceKindLabel(ver.sourceKind)}</span>
                    <span className="font-mono tabular-nums">
                      {ver.sizeBytes > 0 ? formatBytesCompact(ver.sizeBytes) : "-"}
                    </span>
                    {ver.uploaderName && (
                      <span className="text-[#b6bcc8] truncate max-w-[160px]">
                        {ver.uploaderName}
                      </span>
                    )}
                    <span className="font-mono">
                      {formatDate(ver.createdAt, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {ver.sha256Checksum && (
                      <span className="font-mono text-[#6c727f]">
                        sha256:{ver.sha256Checksum.slice(0, 8)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOpen(ver)}
                    aria-label={tf("Open version v{version}", "Apri versione v{version}", {
                      version: ver.version,
                    })}
                    title={tr("Open preview", "Apri anteprima")}
                    className="min-h-9 sm:min-h-0 sm:h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{tr("Open", "Apri")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDownload(ver)}
                    aria-label={tf("Download version v{version}", "Scarica versione v{version}", {
                      version: ver.version,
                    })}
                    title={tr("Download", "Scarica")}
                    className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>

                  {!isCurrent && onRestoreVersion && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRestore(ver)}
                      className="min-h-9 sm:min-h-0 sm:h-[28px] px-2.5 rw-squircle-control bg-[#242730] hover:bg-[#323642] border border-[#323642] text-[11.5px] font-medium text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      {restoringId === ver.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>{tr("Restore", "Ripristina")}</span>
                    </button>
                  )}

                  {onRequestDeleteVersion && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRequestDeleteVersion(ver)}
                      aria-label={tf("Delete version v{version}", "Elimina versione v{version}", {
                        version: ver.version,
                      })}
                      title={tr("Delete version", "Elimina versione")}
                      className="w-9 h-9 sm:w-7 sm:h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-rose-500/40 text-[#9ea4b0] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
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
    </RwNativeDialog>
  );
};
