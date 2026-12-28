"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, Check, Download, ShieldCheck } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { SpringCopyPill } from "@/components/marketing/HairlinePrimitives";
import { HairlineFigure } from "@/components/marketing/HairlineFigure";
import { getClientPlatform } from "@/lib/desktop";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const RELEASE_VERSION = "3.0.0";
const RELEASE_TAG = `v${RELEASE_VERSION}`;
const RELEASE_BASE_URL = `https://github.com/cristianobleve/chrono/releases/download/${RELEASE_TAG}`;
const RELEASES_PAGE_URL = `https://github.com/cristianobleve/chrono/releases/tag/${RELEASE_TAG}`;

type PlatformTab = "windows" | "macos" | "linux";
type BundleInstallMode = "complete" | "partial";

interface ReleaseArtifact {
  id: string;
  filename: string;
  labelIt: string;
  labelEn: string;
  format: string;
  noteIt: string;
  noteEn: string;
  primary?: boolean;
}

const WINDOWS_ARTIFACTS: ReleaseArtifact[] = [
  {
    id: "win-unified",
    filename: `Chrono_${RELEASE_VERSION}_x64-setup.exe`,
    labelIt: "Bundle Unico (Installer Custom)",
    labelEn: "Unified Bundle (Custom Installer)",
    format: "Bundle .exe",
    noteIt:
      "Installer guidato con scelta modulare tra Installazione completa (Dashboard + Connector Locale) e Installazione parziale (solo Dashboard).",
    noteEn:
      "Custom GUI installer with modular selection between Complete setup (Dashboard + Local Connector) and Partial setup (Dashboard only).",
    primary: true,
  },
  {
    id: "win-desktop",
    filename: "chrono_desktop.exe",
    labelIt: "Client Desktop Standalone",
    labelEn: "Standalone Desktop Client",
    format: "Portable .exe",
    noteIt:
      "Eseguibile singolo Tauri 2 pronto all'avvio senza installazione, con persistenza SQLite locale su chrono.db.",
    noteEn:
      "Single Tauri 2 portable executable ready to run without setup, backed by local SQLite storage in chrono.db.",
  },
  {
    id: "win-connector",
    filename: "chrono-connector.exe",
    labelIt: "Connector Locale Rust",
    labelEn: "Local Rust Connector",
    format: "Daemon .exe",
    noteIt:
      "Servizio tray su 127.0.0.1:4789 per coda offline persistente, sync diretto Supabase Postgres e compressione WebP lossless.",
    noteEn:
      "Local tray service on 127.0.0.1:4789 handling disk-backed offline queues, direct Supabase Postgres sync, and lossless WebP encoding.",
  },
];

const WINGET_COMMAND = "winget install Cristiano.Chrono";
const BUILD_COMMANDS_MAC = [
  "git clone https://github.com/cristianobleve/chrono.git",
  "cd chrono",
  "npm install",
  "npm run desktop:build:mac",
].join("\n");

const BUILD_COMMANDS_LINUX = [
  "git clone https://github.com/cristianobleve/chrono.git",
  "cd chrono",
  "npm install",
  "npm run desktop:build",
].join("\n");

export interface DownloadPortalProps {
  compact?: boolean;
}

export const DownloadPortal: React.FC<DownloadPortalProps> = ({ compact = false }) => {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [platform, setPlatform] = useState<PlatformTab>("windows");
  const [bundleMode, setBundleMode] = useState<BundleInstallMode>("complete");

  useEffect(() => {
    const os = getClientPlatform();
    if (os === "macos") setPlatform("macos");
    else if (os === "linux") setPlatform("linux");
    else setPlatform("windows");
  }, []);

  const buildCommand = platform === "macos" ? BUILD_COMMANDS_MAC : BUILD_COMMANDS_LINUX;
  const verifyPowershellCmd = `Get-FileHash .\\Chrono_${RELEASE_VERSION}_x64-setup.exe -Algorithm SHA256`;

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="download-hero-title"
        className={cn(
          "w-full bg-white max-w-[1080px] mx-auto px-5 sm:px-7",
          compact ? "py-10 md:py-14" : "py-12 md:py-16"
        )}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-[78px] flex flex-col gap-5 min-w-0">
            <h1
              id="download-hero-title"
              className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]"
            >
              {compact
                ? isIt
                  ? "Installer Chrono v3.0.0"
                  : "Chrono v3.0.0 Installer"
                : "Chrono Desktop v3.0.0"}
            </h1>

            <p className="hl-rise text-[15px] text-neutral-500 leading-[1.6] max-w-[46ch]" style={{ "--i": 1 } as React.CSSProperties}>
              {isIt
                ? "Scarica il Bundle Unico Windows per installare la Dashboard Desktop su SQLite locale e il servizio Rust chrono-connector in un solo passaggio."
                : "Download the Windows Unified Bundle to install the local SQLite Desktop Dashboard and the Rust chrono-connector service in one setup flow."}
            </p>

            <HairlineFigure
              kind="hub"
              variant="light"
              showReadout
              label={isIt ? "Connettore locale Rust e SQLite" : "Local Rust connector and SQLite"}
              caption={isIt ? "Servizio 127.0.0.1:4789 + chrono.db" : "Service 127.0.0.1:4789 + chrono.db"}
            />

            <div role="note" className="hl-card p-4 text-[13px] leading-[1.6] text-neutral-600">
              <strong className="text-[#0a0a0a] font-medium block mb-1">
                {isIt ? "Stato firma e verifica checksum SHA256" : "Binary signing status and SHA256 check"}
              </strong>
              {isIt
                ? `I binari ${RELEASE_TAG} sono rilasciati senza certificato Authenticode commerciale. Verifica il digest SHA256 tramite SHA256SUMS.txt prima di procedere con SmartScreen.`
                : `${RELEASE_TAG} binaries ship without a commercial Authenticode certificate. Always match the SHA256 digest against SHA256SUMS.txt before approving Windows SmartScreen.`}
            </div>
          </div>

          {/* Right Platform Panels */}
          <div className="lg:col-span-7 flex flex-col gap-9 min-w-0">
            <div
              role="tablist"
              aria-label={isIt ? "Seleziona piattaforma" : "Select platform"}
              className="inline-flex items-center gap-1 rounded-[10px] bg-neutral-100/90 border border-black/[0.06] p-1 self-start"
            >
              {(
                [
                  { id: "windows", label: "Windows x64" },
                  { id: "macos", label: "macOS" },
                  { id: "linux", label: "Linux" },
                ] as const
              ).map((tab) => {
                const active = platform === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setPlatform(tab.id)}
                    className={cn(
                      "min-h-[34px] px-3.5 rounded-[7px] text-[13px] cursor-pointer hl-press",
                      active
                        ? "bg-white text-[#0a0a0a] font-medium shadow-[var(--hl-card)]"
                        : "text-neutral-500 hover:text-[#0a0a0a]"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {platform === "windows" ? (
              <div className="flex flex-col gap-10">
                {/* Featured Unified Bundle */}
                <section aria-labelledby="unified-bundle-heading" className="hl-tier-featured p-6 flex flex-col gap-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between min-w-0">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <h2
                        id="unified-bundle-heading"
                        className="text-[19px] font-medium tracking-[-0.02em] text-[#0a0a0a]"
                      >
                        {isIt ? "Bundle Unico Windows x64" : "Windows x64 Unified Bundle"}
                      </h2>
                      <p className="text-[13.5px] text-neutral-500 leading-[1.6] max-w-[50ch]">
                        {isIt
                          ? "Un solo eseguibile con interfaccia custom per installare l'intero ecosistema locale o il solo client desktop."
                          : "A single installer executable with custom interface to install the full local stack or the desktop client alone."}
                      </p>
                    </div>

                    <a
                      href={`${RELEASE_BASE_URL}/Chrono_${RELEASE_VERSION}_x64-setup.exe`}
                      download={`Chrono_${RELEASE_VERSION}_x64-setup.exe`}
                      className="h-[40px] px-4 rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center justify-center gap-2 shrink-0 self-start"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isIt ? "Scarica Bundle Unico" : "Download Unified Bundle"}</span>
                    </a>
                  </div>

                  {/* Modular Selector */}
                  <div
                    role="group"
                    aria-label={isIt ? "Modalita di installazione" : "Installation mode"}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setBundleMode("complete")}
                      aria-pressed={bundleMode === "complete"}
                      className={cn(
                        "p-4 rounded-[10px] text-left flex flex-col gap-1 cursor-pointer hl-press border",
                        bundleMode === "complete"
                          ? "border-[#0a0a0a] bg-neutral-50"
                          : "border-black/[0.07] bg-white hover:border-black/20"
                      )}
                    >
                      <span className="text-[13.5px] font-medium text-[#0a0a0a]">
                        {isIt ? "Installazione completa" : "Complete installation"}
                      </span>
                      <span className="text-[12px] text-neutral-500">
                        {isIt ? "Dashboard + Connector Locale" : "Dashboard + Local Connector"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBundleMode("partial")}
                      aria-pressed={bundleMode === "partial"}
                      className={cn(
                        "p-4 rounded-[10px] text-left flex flex-col gap-1 cursor-pointer hl-press border",
                        bundleMode === "partial"
                          ? "border-[#0a0a0a] bg-neutral-50"
                          : "border-black/[0.07] bg-white hover:border-black/20"
                      )}
                    >
                      <span className="text-[13.5px] font-medium text-[#0a0a0a]">
                        {isIt ? "Installazione parziale" : "Partial installation"}
                      </span>
                      <span className="text-[12px] text-neutral-500">
                        {isIt ? "Solo Dashboard" : "Dashboard only"}
                      </span>
                    </button>
                  </div>

                  <ul className="flex flex-col gap-2 text-[13.5px] leading-[1.55] text-neutral-600">
                    {bundleMode === "complete" ? (
                      <>
                        <li className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {isIt
                              ? "Client desktop chrono_desktop.exe con SQLite locale chrono.db"
                              : "Desktop client chrono_desktop.exe with local SQLite chrono.db"}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {isIt
                              ? "Demone Rust chrono-connector.exe attivo su 127.0.0.1:4789 per coda offline e WebP"
                              : "Rust chrono-connector.exe daemon on 127.0.0.1:4789 for offline queue and WebP"}
                          </span>
                        </li>
                      </>
                    ) : (
                      <>
                        <li className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {isIt
                              ? "Solo client desktop chrono_desktop.exe e database locale chrono.db"
                              : "Standalone chrono_desktop.exe client and local SQLite chrono.db only"}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {isIt
                              ? "Nessun processo tray aggiuntivo installato in background"
                              : "No additional background tray service installed"}
                          </span>
                        </li>
                      </>
                    )}
                  </ul>
                </section>

                {/* Winget Command */}
                <section className="flex flex-col gap-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-[16px] font-medium text-[#0a0a0a]">
                      {isIt ? "Installa da terminale con Winget" : "Install from terminal with Winget"}
                    </h2>
                    <span className="font-mono text-xs text-neutral-400">Cristiano.Chrono</span>
                  </div>
                  <SpringCopyPill
                    isIt={isIt}
                    className="w-full"
                    commands={[
                      {
                        id: "winget",
                        manager: "winget",
                        command: WINGET_COMMAND,
                        ariaLabelIt: "Copia comando Winget",
                        ariaLabelEn: "Copy Winget command",
                      },
                    ]}
                  />
                </section>

                {/* All Windows Artifacts */}
                <section className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-[16px] font-medium text-[#0a0a0a]">
                      {isIt ? "Pacchetti Windows v3.0.0 su GitHub Releases" : "Windows v3.0.0 packages on GitHub Releases"}
                    </h2>
                    <a
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-neutral-500 hover:text-[#0a0a0a] inline-flex items-center gap-1"
                    >
                      <span>GitHub Releases</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="border-t border-black/[0.08]">
                    {WINDOWS_ARTIFACTS.map((item) => (
                      <article
                        key={item.id}
                        className="py-5 border-b border-black/[0.08] flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between min-w-0"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-baseline gap-2.5 flex-wrap">
                            <h3 className="text-[15px] font-medium text-[#0a0a0a]">
                              {isIt ? item.labelIt : item.labelEn}
                            </h3>
                            <span className="font-mono text-xs text-neutral-400">{item.format}</span>
                          </div>
                          <p className="text-xs font-mono text-neutral-500 break-all">{item.filename}</p>
                          <p className="text-[13.5px] text-neutral-600 leading-[1.55] max-w-[50ch]">
                            {isIt ? item.noteIt : item.noteEn}
                          </p>
                        </div>

                        <a
                          href={`${RELEASE_BASE_URL}/${item.filename}`}
                          download={item.filename}
                          className={cn(
                            "h-[36px] px-3.5 rounded-[8px] text-[12.5px] font-medium hl-press inline-flex items-center gap-1.5 shrink-0 self-start",
                            item.primary
                              ? "bg-[#0a0a0a] text-white hover:bg-neutral-800 shadow-[var(--hl-card)]"
                              : "border border-neutral-200 hover:border-[#0a0a0a] text-[#0a0a0a] bg-white"
                          )}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isIt ? "Scarica" : "Download"}</span>
                        </a>
                      </article>
                    ))}
                  </div>
                </section>

                {/* SHA256 Verification */}
                <section id="sha256" className="scroll-mt-24 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[16px] font-medium text-[#0a0a0a]">
                      {isIt ? "Verifica integrita SHA256 (PowerShell)" : "SHA256 integrity check (PowerShell)"}
                    </h2>
                    <a
                      href={`${RELEASE_BASE_URL}/SHA256SUMS.txt`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-emerald-700 hover:underline inline-flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>SHA256SUMS.txt</span>
                    </a>
                  </div>

                  <p className="text-[13.5px] text-neutral-500 leading-[1.6]">
                    {isIt
                      ? "Confronta il digest SHA256 calcolato sul file scaricato con il manifesto ufficiale SHA256SUMS.txt."
                      : "Compare your computed SHA256 digest against the official SHA256SUMS.txt manifest."}
                  </p>

                  <SpringCopyPill
                    isIt={isIt}
                    className="w-full"
                    commands={[
                      {
                        id: "ps-hash",
                        manager: "Get-FileHash",
                        command: verifyPowershellCmd,
                        ariaLabelIt: "Copia comando Get-FileHash",
                        ariaLabelEn: "Copy Get-FileHash command",
                      },
                    ]}
                  />
                </section>
              </div>
            ) : (
              <section className="flex flex-col gap-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                    {platform === "macos" ? "macOS (Apple Silicon / Intel)" : "Linux (AppImage / deb)"}
                  </h2>
                  <a
                    href={RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-neutral-500 hover:text-[#0a0a0a] inline-flex items-center gap-1"
                  >
                    <span>GitHub Releases</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <p className="text-[14.5px] text-neutral-600 leading-[1.6]">
                  {isIt
                    ? `Il Bundle Unico precompilato della release ${RELEASE_TAG} e destinato a Windows x64. Su ${platform === "macos" ? "macOS" : "Linux"} puoi compilare il client desktop Tauri 2 e il connettore Rust dal sorgente:`
                    : `The prebuilt Unified Bundle for ${RELEASE_TAG} targets Windows x64. On ${platform === "macos" ? "macOS" : "Linux"}, build the Tauri 2 client and Rust connector from source:`}
                </p>

                <div className="hl-card p-4 overflow-x-auto">
                  <pre className="text-xs sm:text-[13px] font-mono text-[#0a0a0a] leading-[1.7] whitespace-pre select-all">
                    {buildCommand}
                  </pre>
                </div>

                <SpringCopyPill
                  isIt={isIt}
                  className="w-full"
                  commands={[
                    {
                      id: "build-connector",
                      manager: "cargo",
                      command: "cargo build --release --manifest-path tools/chrono-connector/Cargo.toml",
                      ariaLabelIt: "Copia comando build Rust connector",
                      ariaLabelEn: "Copy Rust connector build command",
                    },
                  ]}
                />
              </section>
            )}
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
};
