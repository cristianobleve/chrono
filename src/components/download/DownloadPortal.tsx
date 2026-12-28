"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  HardDrive,
  Layers,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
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
  {
    id: "win-msi",
    filename: `Chrono_${RELEASE_VERSION}_x64_en-US.msi`,
    labelIt: "Pacchetto MSI Windows",
    labelEn: "Windows MSI Package",
    format: "Installer .msi",
    noteIt: "Pacchetto Windows Installer standard per distribuzioni aziendali gestite.",
    noteEn: "Standard Windows Installer package for managed enterprise deployments.",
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
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const os = getClientPlatform();
    if (os === "macos") setPlatform("macos");
    else if (os === "linux") setPlatform("linux");
    else setPlatform("windows");
  }, []);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Clipboard unavailable in restricted browser contexts
    }
  };

  const buildCommand = platform === "macos" ? BUILD_COMMANDS_MAC : BUILD_COMMANDS_LINUX;
  const verifyPowershellCmd = `Get-FileHash .\\Chrono_${RELEASE_VERSION}_x64-setup.exe -Algorithm SHA256`;

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="download-hero-title"
        className={cn(
          "w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16",
          compact ? "py-14 md:py-24" : "py-20 md:py-28"
        )}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Sticky Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 flex flex-col gap-6 min-w-0">
            <dl className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#6c727f]">
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">Version</dt>
                <dd className="text-[#f1f3f5]">{RELEASE_TAG}</dd>
              </div>
              <div>Tauri 2.12</div>
              <div>SQLite chrono.db</div>
              <div>127.0.0.1:4789</div>
            </dl>

            <h1
              id="download-hero-title"
              className="rw-font-display text-[clamp(2.75rem,5.5vw,4.75rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#f1f3f5]"
            >
              {compact
                ? isIt
                  ? "Installer Chrono v3.0.0"
                  : "Chrono v3.0.0 Installer"
                : "Chrono Desktop v3.0.0"}
            </h1>

            <p className="text-base md:text-[17px] text-[#9ea4b0] leading-[1.6] max-w-[46ch]">
              {isIt
                ? "Scarica il Bundle Unico Windows per installare la Dashboard Desktop su SQLite locale e il servizio Rust chrono-connector in un solo passaggio guidato."
                : "Download the Windows Unified Bundle to install the local SQLite Desktop Dashboard and the Rust chrono-connector service in one guided flow."}
            </p>

            <div className="rw-squircle-tray p-5 flex flex-col gap-3 text-[13px] leading-[1.6] text-[#9ea4b0]">
              <h2 className="text-sm font-semibold text-[#f1f3f5]">
                {isIt ? "Scelta modulare nell'installer GUI" : "Modular choice inside the GUI installer"}
              </h2>
              <p>
                {isIt
                  ? "Durante l'esecuzione di Chrono_3.0.0_x64-setup.exe puoi selezionare Installazione completa (Dashboard + Connector Locale) oppure Installazione parziale (solo Dashboard)."
                  : "When running Chrono_3.0.0_x64-setup.exe, choose between Complete installation (Dashboard + Local Connector) or Partial installation (Dashboard only)."}
              </p>
            </div>

            <div role="note" className="rw-squircle-tray p-5 text-[13px] leading-[1.6] text-[#9ea4b0]">
              <strong className="text-[#f1f3f5] font-semibold block mb-1">
                {isIt ? "Nota su firma Windows SmartScreen" : "Windows SmartScreen note"}
              </strong>
              {isIt
                ? `I pacchetti ${RELEASE_TAG} non includono una firma Authenticode commerciale. Se appare SmartScreen seleziona Ulteriori informazioni > Esegui comunque, oppure installa da Winget e verifica l'impronta con SHA256SUMS.txt.`
                : `${RELEASE_TAG} binaries do not include a commercial Authenticode certificate yet. If SmartScreen prompts, choose More info > Run anyway, or install via Winget and verify against SHA256SUMS.txt.`}
            </div>
          </div>

          {/* Right Platform Panels */}
          <div className="lg:col-span-7 flex flex-col gap-10 min-w-0">
            <div
              role="tablist"
              aria-label={isIt ? "Seleziona piattaforma" : "Select platform"}
              className="rw-plane-tablist"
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
                      "min-h-[44px] px-2 text-sm font-medium transition-colors duration-150 cursor-pointer",
                      active ? "text-[#f1f3f5]" : "text-[#9ea4b0] hover:text-[#f1f3f5]"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {platform === "windows" ? (
              <div className="flex flex-col gap-10">
                {/* Featured Unified Bundle Workbench Block */}
                <section
                  aria-labelledby="unified-bundle-heading"
                  className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 md:p-8 flex flex-col gap-6"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between min-w-0">
                    <div className="flex flex-col gap-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <h2
                          id="unified-bundle-heading"
                          className="rw-font-display text-xl md:text-2xl font-semibold tracking-[-0.025em] text-[#f1f3f5]"
                        >
                          {isIt ? "Bundle Unico Windows x64" : "Windows x64 Unified Bundle"}
                        </h2>
                        <span className="font-mono text-xs px-2.5 py-1 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[#f1f3f5]">
                          {RELEASE_VERSION}
                        </span>
                      </div>
                      <p className="text-sm text-[#9ea4b0] leading-[1.6] max-w-[54ch]">
                        {isIt
                          ? "Un solo eseguibile con interfaccia custom per installare l'intero ecosistema locale o il solo client desktop."
                          : "A single installer executable with a custom setup wizard to install the full local stack or the desktop client alone."}
                      </p>
                    </div>

                    <a
                      href={`${RELEASE_BASE_URL}/Chrono_${RELEASE_VERSION}_x64-setup.exe`}
                      download={`Chrono_${RELEASE_VERSION}_x64-setup.exe`}
                      className="min-h-[44px] px-5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-sm font-semibold text-[#0c0d10] inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 self-start"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isIt ? "Scarica Bundle Unico" : "Download Unified Bundle"}</span>
                    </a>
                  </div>

                  {/* Interactive Bundle Mode Breakdown */}
                  <div className="flex flex-col gap-3">
                    <div
                      role="group"
                      aria-label={isIt ? "Modalità di installazione" : "Installation mode"}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => setBundleMode("complete")}
                        aria-pressed={bundleMode === "complete"}
                        className={cn(
                          "min-h-[44px] p-4 rw-squircle-card text-left flex flex-col gap-1.5 cursor-pointer transition-colors duration-150",
                          bundleMode === "complete"
                            ? "bg-[#242730] border-[#323642]"
                            : "bg-[#17191f] border-[#20222b] hover:bg-[#1c1e25]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span className="text-sm font-semibold text-[#f1f3f5]">
                            {isIt ? "Installazione completa" : "Complete installation"}
                          </span>
                          <Layers className="w-4 h-4 text-[#9ea4b0] shrink-0" />
                        </div>
                        <span className="text-xs text-[#9ea4b0]">
                          {isIt ? "Dashboard + Connector Locale" : "Dashboard + Local Connector"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBundleMode("partial")}
                        aria-pressed={bundleMode === "partial"}
                        className={cn(
                          "min-h-[44px] p-4 rw-squircle-card text-left flex flex-col gap-1.5 cursor-pointer transition-colors duration-150",
                          bundleMode === "partial"
                            ? "bg-[#242730] border-[#323642]"
                            : "bg-[#17191f] border-[#20222b] hover:bg-[#1c1e25]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span className="text-sm font-semibold text-[#f1f3f5]">
                            {isIt ? "Installazione parziale" : "Partial installation"}
                          </span>
                          <HardDrive className="w-4 h-4 text-[#9ea4b0] shrink-0" />
                        </div>
                        <span className="text-xs text-[#9ea4b0]">
                          {isIt ? "Solo Dashboard" : "Dashboard only"}
                        </span>
                      </button>
                    </div>

                    <div className="rw-squircle-tray p-4 text-xs text-[#9ea4b0] leading-[1.6]">
                      {bundleMode === "complete" ? (
                        <ul className="flex flex-col gap-1.5">
                          <li className="flex items-center gap-2 text-[#f1f3f5]">
                            <Check className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
                            <span>
                              {isIt
                                ? "Client desktop chrono_desktop.exe con SQLite locale chrono.db"
                                : "Desktop client chrono_desktop.exe with local SQLite chrono.db"}
                            </span>
                          </li>
                          <li className="flex items-center gap-2 text-[#f1f3f5]">
                            <Check className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
                            <span>
                              {isIt
                                ? "Demone Rust chrono-connector.exe attivo su 127.0.0.1:4789 per coda offline e WebP"
                                : "Rust chrono-connector.exe daemon on 127.0.0.1:4789 for offline queue and WebP"}
                            </span>
                          </li>
                        </ul>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          <li className="flex items-center gap-2 text-[#f1f3f5]">
                            <Check className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
                            <span>
                              {isIt
                                ? "Solo client desktop chrono_desktop.exe e database locale chrono.db"
                                : "Standalone chrono_desktop.exe client and local SQLite chrono.db only"}
                            </span>
                          </li>
                          <li className="flex items-center gap-2 text-[#f1f3f5]">
                            <Check className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
                            <span>
                              {isIt
                                ? "Nessun processo tray aggiuntivo installato in background"
                                : "No additional background tray service installed"}
                            </span>
                          </li>
                        </ul>
                      )}
                    </div>
                  </div>
                </section>

                {/* Winget Command */}
                <section className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                    <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                      {isIt ? "Installa da terminale con Winget" : "Install from terminal with Winget"}
                    </h2>
                    <span className="font-mono text-xs text-[#6c727f]">Cristiano.Chrono</span>
                  </div>

                  <div className="rw-squircle-tray px-4 py-3 flex items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <Terminal className="w-4 h-4 text-[#6c727f] shrink-0" />
                      <code className="text-sm font-mono text-[#f1f3f5] whitespace-nowrap overflow-x-auto select-all">
                        {WINGET_COMMAND}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText("winget", WINGET_COMMAND)}
                      aria-label={isIt ? "Copia comando Winget" : "Copy Winget command"}
                      className="min-h-[44px] min-w-[44px] px-3 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-xs font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                    >
                      {copiedId === "winget" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{isIt ? "Copiato" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#9ea4b0]" />
                          <span>{isIt ? "Copia" : "Copy"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>

                {/* All Windows Artifacts */}
                <section className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                    <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                      {isIt ? "Tutti i pacchetti Windows v3.0.0" : "All Windows v3.0.0 packages"}
                    </h2>
                    <a
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] text-xs text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1 transition-colors duration-150 self-start sm:self-auto"
                    >
                      <span>GitHub Releases</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-col gap-3">
                    {WINDOWS_ARTIFACTS.map((item) => (
                      <article
                        key={item.id}
                        className="rw-squircle-card p-5 md:p-6 flex flex-col gap-4 min-w-0"
                      >
                        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between min-w-0">
                          <div className="flex flex-col gap-1.5 min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                              <h3 className="text-base font-semibold text-[#f1f3f5]">
                                {isIt ? item.labelIt : item.labelEn}
                              </h3>
                              <span className="font-mono text-xs px-2 py-0.5 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[#9ea4b0]">
                                {item.format}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-[#6c727f] break-all">
                              {item.filename}
                            </p>
                            <p className="text-[13.5px] text-[#9ea4b0] leading-[1.55] max-w-[54ch]">
                              {isIt ? item.noteIt : item.noteEn}
                            </p>
                          </div>

                          <a
                            href={`${RELEASE_BASE_URL}/${item.filename}`}
                            download={item.filename}
                            className={cn(
                              "min-h-[44px] px-4 rw-squircle-control text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 self-start",
                              item.primary
                                ? "bg-[#f1f3f5] text-[#0c0d10] hover:bg-white"
                                : "border border-[#262932] bg-[#17191f] hover:bg-[#242730] hover:border-[#323642] text-[#f1f3f5]"
                            )}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{isIt ? "Scarica" : "Download"}</span>
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                {/* SHA256 Verification */}
                <section id="sha256" className="flex flex-col gap-4 scroll-mt-28">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                      {isIt ? "Verifica integrità SHA256 (PowerShell)" : "SHA256 integrity check (PowerShell)"}
                    </h2>
                    <a
                      href={`${RELEASE_BASE_URL}/SHA256SUMS.txt`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] text-xs font-mono text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 transition-colors duration-150 self-start sm:self-auto"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>SHA256SUMS.txt</span>
                    </a>
                  </div>

                  <p className="text-sm text-[#9ea4b0] leading-[1.6]">
                    {isIt
                      ? "Confronta il digest SHA256 calcolato sul file scaricato con il manifesto ufficiale SHA256SUMS.txt pubblicato nella release v3.0.0."
                      : "Compare the computed SHA256 digest of your downloaded binary with the official SHA256SUMS.txt manifest published with release v3.0.0."}
                  </p>

                  <div className="rw-squircle-tray px-4 py-3 flex items-center justify-between gap-3 min-w-0">
                    <code className="text-xs font-mono text-[#f1f3f5] whitespace-nowrap overflow-x-auto select-all">
                      {verifyPowershellCmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyText("ps-hash", verifyPowershellCmd)}
                      aria-label={isIt ? "Copia comando Get-FileHash" : "Copy Get-FileHash command"}
                      className="min-h-[44px] min-w-[44px] px-3 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-xs font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                    >
                      {copiedId === "ps-hash" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{isIt ? "Copiato" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#9ea4b0]" />
                          <span>{isIt ? "Copia" : "Copy"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>
              </div>
            ) : (
              <section className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 md:p-8 flex flex-col gap-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="rw-font-display text-xl md:text-2xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                    {platform === "macos" ? "macOS (Apple Silicon / Intel)" : "Linux (AppImage / deb)"}
                  </h2>
                  <a
                    href={RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] text-xs text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1 transition-colors duration-150 self-start sm:self-auto"
                  >
                    <span>GitHub Releases</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <p className="text-sm text-[#9ea4b0] leading-[1.6]">
                  {isIt
                    ? `Il Bundle Unico precompilato della release ${RELEASE_TAG} è destinato a Windows x64. Su ${platform === "macos" ? "macOS" : "Linux"} puoi compilare il client desktop Tauri 2 e il connettore Rust direttamente dal repository sorgente:`
                    : `The prebuilt Unified Bundle for ${RELEASE_TAG} targets Windows x64. On ${platform === "macos" ? "macOS" : "Linux"}, build the Tauri 2 desktop client and Rust connector from source:`}
                </p>

                <div className="rw-squircle-tray p-5 flex items-start justify-between gap-4 min-w-0">
                  <pre className="text-xs font-mono text-[#f1f3f5] leading-[1.75] overflow-x-auto select-all min-w-0">
                    {buildCommand}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyText("build-src", buildCommand)}
                    aria-label={isIt ? "Copia comandi di build" : "Copy build commands"}
                    className="min-h-[44px] min-w-[44px] px-3 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-xs font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                  >
                    {copiedId === "build-src" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isIt ? "Copiato" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#9ea4b0]" />
                        <span>{isIt ? "Copia" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="rw-squircle-tray p-4 flex flex-col gap-2 text-xs text-[#9ea4b0]">
                  <span className="font-medium text-[#f1f3f5]">
                    {isIt ? "Compilazione opzionale chrono-connector" : "Optional chrono-connector build"}
                  </span>
                  <code className="font-mono text-[#f1f3f5] overflow-x-auto whitespace-nowrap">
                    cargo build --release --manifest-path tools/chrono-connector/Cargo.toml
                  </code>
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#6c727f]">
              <Link
                href="/"
                className="min-h-[44px] inline-flex items-center text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150"
              >
                {isIt ? "Torna alla home" : "Back to home"}
              </Link>
              <Link
                href="/security"
                className="min-h-[44px] inline-flex items-center text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150"
              >
                {isIt ? "Architettura e sicurezza" : "Architecture and security"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
};
