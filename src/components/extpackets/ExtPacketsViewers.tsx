"use client";

import React, { useEffect, useRef } from "react";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import { useTranslation } from "@/i18n";

const PDF_WORKER_SRC = "/workers/pdf.worker.min.mjs";

async function ensureLocalPdfJs(): Promise<void> {
  const win = window as unknown as {
    pdfjsLib?: { GlobalWorkerOptions?: { workerSrc?: string } };
  };
  if (!win.pdfjsLib) {
    const pdfjs = await import("pdfjs-dist");
    if (pdfjs?.GlobalWorkerOptions) {
      pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
    }
    win.pdfjsLib = pdfjs;
  } else if (win.pdfjsLib.GlobalWorkerOptions) {
    win.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
  }
}

export interface ExtPdfVisualizerSurfaceProps {
  src: string | File | Blob | ArrayBuffer | Uint8Array;
  title?: string;
  className?: string;
  onLoaded?: (info: { numPages?: number; summary?: string }) => void;
}

export const ExtPdfVisualizerSurface: React.FC<ExtPdfVisualizerSurfaceProps> = ({
  src,
  title,
  className,
  onLoaded,
}) => {
  const { tr } = useTranslation();
  const resolvedTitle = title || tr("PDF Document", "Documento PDF");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !src) return;
    let active = true;

    void (async () => {
      await ensureLocalPdfJs();
      const [{ PdfVisualizer }] = await Promise.all([
        import("@cristianobleve/pdfvisualizer"),
        import("@cristianobleve/pdfvisualizer/css"),
      ]);
      if (!active || !containerRef.current) return;
      containerRef.current.innerHTML = "";
      new PdfVisualizer(containerRef.current, {
        src,
        theme: "studio-dark",
        workerSrc: PDF_WORKER_SRC,
        branding: {
          title: resolvedTitle,
          showLogo: false,
          showPoweredBy: false,
        },
        features: {
          analyzer: {
            enabled: true,
            autoRun: true,
            detectCodiceFiscale: true,
            detectVat: true,
            extractFinancials: true,
            extractContacts: true,
            extractLinks: true,
          },
          viewer: {
            defaultZoom: "fit-width",
            allowDownload: true,
            allowPrint: true,
            showThumbnails: true,
            enableSearch: true,
            showThemeToggle: true,
          },
        },
        onLoaded: (intel) => {
          onLoaded?.({
            numPages: intel.stats?.pageCount,
          });
        },
      });
    })();

    return () => {
      active = false;
      if (el) el.innerHTML = "";
    };
  }, [src, resolvedTitle, onLoaded]);

  return (
    <div
      ref={containerRef}
      className={className || "w-full h-full min-h-[540px] rounded-[12px] overflow-hidden bg-[#0c0d10]"}
    />
  );
};

export interface ExtPdfCompilerSurfaceProps {
  src?: string | File | Blob | ArrayBuffer | Uint8Array;
  loadSample?: boolean;
  title?: string;
  signerName?: string;
  signerEmail?: string;
  className?: string;
  onCompiled?: (bytes: Uint8Array, filename: string) => void;
}

export const ExtPdfCompilerSurface: React.FC<ExtPdfCompilerSurfaceProps> = ({
  src,
  loadSample = false,
  title,
  signerName,
  signerEmail = "",
  className,
  onCompiled,
}) => {
  const { tr } = useTranslation();
  const resolvedTitle = title || tr("Fill & Sign PDF", "Compilazione e Firma PDF");
  const resolvedSignerName = signerName || tr("Chrono Operator", "Operatore Chrono");
  const resolvedSignerRole = tr("Workspace Operator", "Operatore Workspace");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let active = true;

    void (async () => {
      await ensureLocalPdfJs();
      const [{ PdfCompiler }] = await Promise.all([
        import("@cristianobleve/pdfcompiler"),
        import("@cristianobleve/pdfcompiler/css"),
      ]);
      if (!active || !containerRef.current) return;
      containerRef.current.innerHTML = "";
      new PdfCompiler(containerRef.current, {
        ...(src ? { src } : { loadSample }),
        title: resolvedTitle,
        theme: "studio-dark",
        workerSrc: PDF_WORKER_SRC,
        allowUpload: true,
        embedCertificatePage: false,
        autoFetchIp: false,
        signer: {
          name: resolvedSignerName,
          email: signerEmail || undefined,
          role: resolvedSignerRole,
        },
        onCompiled: (result) => {
          onCompiled?.(result.pdfBytes, result.filename);
        },
      });
    })();

    return () => {
      active = false;
      if (el) el.innerHTML = "";
    };
  }, [src, loadSample, resolvedTitle, resolvedSignerName, resolvedSignerRole, signerEmail, onCompiled]);

  return (
    <div
      ref={containerRef}
      className={className || "w-full h-full min-h-[540px] rounded-[12px] overflow-hidden bg-[#0c0d10]"}
    />
  );
};

export interface ExtVideoPlayerSurfaceProps {
  src: string;
  title?: string;
  poster?: string;
  className?: string;
}

export const ExtVideoPlayerSurface: React.FC<ExtVideoPlayerSurfaceProps> = ({
  src,
  title,
  poster,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !src) return;
    let active = true;
    let instance: { destroy?: () => void } | null = null;

    void (async () => {
      const [{ PlayerCore }] = await Promise.all([
        import("@cristianobleve/player"),
        import("@cristianobleve/player/css"),
      ]);
      if (!active || !containerRef.current) return;
      containerRef.current.innerHTML = "";
      instance = new PlayerCore(containerRef.current, {
        src,
        title,
        poster,
        theme: "monochrome",
        preset: "video",
        autoPoster: true,
        aspectRatio: "16/9",
        useDefaultUI: true,
        useShortcuts: true,
      });
    })();

    return () => {
      active = false;
      instance?.destroy?.();
      if (el) el.innerHTML = "";
    };
  }, [src, title, poster]);

  return (
    <div
      ref={containerRef}
      className={className || "w-full aspect-video rounded-[12px] overflow-hidden bg-black"}
    />
  );
};

export interface ExtAudioPlayerSurfaceProps {
  src: string;
  title: string;
  artist?: string;
  className?: string;
}

export const ExtAudioPlayerSurface: React.FC<ExtAudioPlayerSurfaceProps> = ({
  src,
  title,
  artist = "Chrono Media",
  className,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !src) return;
    let active = true;
    let instance: { destroy?: () => void } | null = null;

    void (async () => {
      const { ExtAudio } = await import("@cristianobleve/audio");
      if (!active || !containerRef.current) return;
      containerRef.current.innerHTML = "";
      instance = new ExtAudio({
        target: containerRef.current,
        theme: "monochrome",
        variant: "standard",
        playlist: [{ id: "track-1", title, artist, src }],
      });
    })();

    return () => {
      active = false;
      instance?.destroy?.();
      if (el) el.innerHTML = "";
    };
  }, [src, title, artist]);

  return <div ref={containerRef} className={className || "w-full"} />;
};

export interface ExtUploaderSurfaceProps {
  endpoint?: string;
  kind?: "attachment" | "cover" | "icon";
  onUploaded: (payload: { url: string; filename: string; mimeType: string; size?: number }) => void;
  onError?: (message: string) => void;
  className?: string;
}

export const ExtUploaderSurface: React.FC<ExtUploaderSurfaceProps> = ({
  endpoint = "/api/upload",
  onUploaded,
  onError,
  className,
}) => {
  const { tr } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onUploadedRef = useRef(onUploaded);
  const onErrorRef = useRef(onError);
  const trRef = useRef(tr);
  onUploadedRef.current = onUploaded;
  onErrorRef.current = onError;
  trRef.current = tr;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let active = true;
    let uploader: { destroy?: () => void } | null = null;

    void (async () => {
      const [{ ExtUploader }, headers] = await Promise.all([
        import("@cristianobleve/uploader"),
        buildClientAuthHeaders().catch(() => ({} as Record<string, string>)),
      ]);
      if (!active || !containerRef.current) return;
      containerRef.current.innerHTML = "";
      uploader = new ExtUploader({
        target: containerRef.current,
        endpoint,
        headers,
        theme: "dark",
        maxFileSizeMB: 50,
        chunkSizeMB: 10,
        multiple: true,
        demoFallback: true,
        ui: {
          showSubtitle: false,
          showQueue: true,
          showPreview: true,
          showProgress: true,
        },
        onSuccess: (response, file) => {
          const obj = (response && typeof response === "object" ? response : {}) as Record<
            string,
            unknown
          >;
          const fallbackUrl = file ? URL.createObjectURL(file) : "";
          const url = typeof obj.url === "string" && obj.url ? obj.url : fallbackUrl;
          const filename =
            (typeof obj.filename === "string" && obj.filename) ||
            file?.name ||
            trRef.current("attachment", "allegato");
          const mimeType =
            (typeof obj.mimeType === "string" && obj.mimeType) ||
            file?.type ||
            "application/octet-stream";
          const size = typeof obj.size === "number" ? obj.size : file?.size;
          if (url) {
            onUploadedRef.current({ url, filename, mimeType, size });
          }
        },
        onError: (err) => {
          onErrorRef.current?.(
            err?.message || trRef.current("Error uploading file.", "Errore durante l'upload del file.")
          );
        },
      });
    })();

    return () => {
      active = false;
      uploader?.destroy?.();
      if (el) el.innerHTML = "";
    };
  }, [endpoint]);

  return <div ref={containerRef} className={className || "w-full"} />;
};

export async function openExtLightboxGallery(
  items: Array<{ src: string; caption?: string; alt?: string; type?: "image" | "video" }>,
  startIndex = 0
): Promise<void> {
  const { ExtLightbox } = await import("@cristianobleve/lightbox");
  const instance = new ExtLightbox({
    items,
    startIndex,
    allowZoom: true,
    allowRotate: true,
    showThumbnails: items.length > 1,
  });
  instance.open(startIndex);
}
