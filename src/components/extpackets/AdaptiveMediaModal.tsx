"use client";

import React, { useEffect, useState } from "react";
import { Check, FileEdit, FileSearch, Film, FolderOpen, Loader2, Music, Save, X } from "lucide-react";
import { RwNativeDialog } from "@/components/rework/SaaSPrimitives";
import {
  ExtAudioPlayerSurface,
  ExtPdfCompilerSurface,
  ExtPdfVisualizerSurface,
  ExtVideoPlayerSurface,
} from "./ExtPacketsViewers";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export type AdaptiveMediaMode = "pdf_visualizer" | "pdf_compiler" | "video" | "audio";

export interface AdaptiveMediaModalProps {
  open: boolean;
  mode: AdaptiveMediaMode;
  src: string | File | Blob | ArrayBuffer | Uint8Array | null;
  title: string;
  onSaveCompiledPdf?: (bytes: Uint8Array, filename: string) => Promise<void> | void;
  onClose: () => void;
}

export const AdaptiveMediaModal: React.FC<AdaptiveMediaModalProps> = ({
  open,
  mode,
  src,
  title,
  onSaveCompiledPdf,
  onClose,
}) => {
  const { tr } = useTranslation();
  const [activeMode, setActiveMode] = useState<AdaptiveMediaMode>(mode);
  const [overrideSrc, setOverrideSrc] = useState<File | null>(null);
  const [overrideTitle, setOverrideTitle] = useState<string | null>(null);
  const [compiledResult, setCompiledResult] = useState<{
    bytes: Uint8Array;
    filename: string;
  } | null>(null);
  const [savingCompiled, setSavingCompiled] = useState(false);
  const [savedCompiled, setSavedCompiled] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveMode(mode);
    setOverrideSrc(null);
    setOverrideTitle(null);
    setCompiledResult(null);
    setSavingCompiled(false);
    setSavedCompiled(false);
  }, [open, mode, src]);

  const effectiveSrc = overrideSrc || src;
  const effectiveTitle = overrideTitle || title;

  const isPdfMode = activeMode === "pdf_visualizer" || activeMode === "pdf_compiler";

  if (!effectiveSrc) return null;

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="adaptive-media-title"
      maxWidth={activeMode === "audio" ? "38rem" : "74rem"}
      className="h-[88dvh] max-h-[88dvh] p-4 sm:p-5 flex flex-col gap-3.5"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {activeMode === "pdf_visualizer" ? (
            <FileSearch className="w-4 h-4 text-[#9ea4b0] shrink-0" />
          ) : activeMode === "pdf_compiler" ? (
            <FileEdit className="w-4 h-4 text-amber-300 shrink-0" />
          ) : activeMode === "video" ? (
            <Film className="w-4 h-4 text-[#9ea4b0] shrink-0" />
          ) : (
            <Music className="w-4 h-4 text-[#9ea4b0] shrink-0" />
          )}
          <div className="flex flex-col min-w-0">
            <h2
              id="adaptive-media-title"
              className="rw-font-display text-[15px] font-semibold text-[#f1f3f5] truncate"
            >
              {effectiveTitle}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isPdfMode && (
            <>
              <div className="p-0.5 rw-squircle-tray inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setActiveMode("pdf_visualizer")}
                  className={cn(
                    "h-[26px] px-2.5 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                    activeMode === "pdf_visualizer"
                      ? "bg-[#262933] text-[#f1f3f5] font-medium"
                      : "text-[#6c727f] hover:text-[#f1f3f5]"
                  )}
                >
                  <FileSearch className="w-3 h-3" />
                  <span>PdfVisualizer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode("pdf_compiler")}
                  className={cn(
                    "h-[26px] px-2.5 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                    activeMode === "pdf_compiler"
                      ? "bg-[#262933] text-[#f1f3f5] font-medium"
                      : "text-[#6c727f] hover:text-[#f1f3f5]"
                  )}
                >
                  <FileEdit className="w-3 h-3" />
                  <span>{tr("Fill & Sign", "Compila e Firma")}</span>
                </button>
              </div>

              <label className="h-[28px] px-2.5 rw-squircle-control border border-[#2c303b] bg-[#17191f] hover:border-[#414757] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer">
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{tr("Open local PDF", "Apri PDF locale")}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setOverrideSrc(f);
                      setOverrideTitle(f.name);
                      setCompiledResult(null);
                      setSavedCompiled(false);
                    }
                  }}
                />
              </label>

              {onSaveCompiledPdf && compiledResult && (
                <button
                  type="button"
                  disabled={savingCompiled}
                  onClick={async () => {
                    setSavingCompiled(true);
                    try {
                      await onSaveCompiledPdf(compiledResult.bytes, compiledResult.filename);
                      setSavedCompiled(true);
                    } finally {
                      setSavingCompiled(false);
                    }
                  }}
                  className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-50 text-[#0c0d10] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingCompiled ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : savedCompiled ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {savingCompiled
                      ? tr("Saving...", "Salvataggio...")
                      : savedCompiled
                        ? tr("Saved to Files", "Salvato in Files")
                        : tr("Save to Project Files", "Salva in File progetto")}
                  </span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Close viewer", "Chiudi visualizzatore")}
            className="w-8 h-8 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Viewer Canvas */}
      <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {activeMode === "pdf_visualizer" && (
          <ExtPdfVisualizerSurface
            src={effectiveSrc}
            title={effectiveTitle}
            className="w-full h-full rounded-[12px] overflow-hidden border border-[#23262f] bg-[#0c0d10]"
          />
        )}

        {activeMode === "pdf_compiler" && (
          <ExtPdfCompilerSurface
            src={effectiveSrc}
            title={effectiveTitle}
            onCompiled={(bytes, filename) => {
              setCompiledResult({ bytes, filename });
              setSavedCompiled(false);
            }}
            className="w-full h-full rounded-[12px] overflow-hidden border border-[#23262f] bg-[#0c0d10]"
          />
        )}

        {activeMode === "video" && typeof effectiveSrc === "string" && (
          <ExtVideoPlayerSurface src={effectiveSrc} title={effectiveTitle} />
        )}

        {activeMode === "audio" && typeof effectiveSrc === "string" && (
          <ExtAudioPlayerSurface src={effectiveSrc} title={effectiveTitle} />
        )}
      </div>
    </RwNativeDialog>
  );
};
