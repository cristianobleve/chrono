"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy, Download, ShieldCheck } from "lucide-react";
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
      // Clipboard API unavailable
    }
  };

  const buildCommand = platform === "macos" ? BUILD_COMMANDS_MAC : BUILD_COMMANDS_LINUX;
  const verifyPowershellCmd = `Get-FileHash .\\Chrono_${RELEASE_VERSION}_x64-setup.exe -Algorithm SHA256`;

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="download-hero-title"
        className={cn(
          "w-full bg-[#09090b] max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16",
          compact ? "py-14 md:py-20" : "py-16 md:py-24"
        )}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Sticky Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 flex flex-col gap-6 min-w-0">
            <h1
              id="download-hero-title"
              className="rw-font-display text-[clamp(2.25rem,4.5vw,3.75rem)] font-semibold tracking-[-0.02em] leading-[1.08] text-zinc-50"
            >
              {compact
                ? isIt
                  ? "Installer Chrono v3.0.0"
                  : "Chrono v3.0.0 Installer"
                : "Chrono Desktop v3.0.0"}
            </h1>

            <p className="text-base text-zinc-400 leading-[1.6] max-w-[48ch]">
              {isIt
                ? "Scarica il Bundle Unico Windows per installare la Dashboard Desktop su SQLite locale e il servizio Rust chrono-connector in un solo passaggio."
                : "Download the Windows Unified Bundle to install the local SQLite Desktop Dashboard and the Rust chrono-connector service in one setup flow."}
            </p>

            <div className="border-t border-zinc-800 pt-5 flex flex-col gap-2 text-[13.5px] leading-[1.6] text-zinc-400">
              <h2 className="text-sm font-semibold text-zinc-100">
                {isIt ? "Scelta modulare nell'installer GUI" : "Modular choice inside the GUI installer"}
              </h2>
              <p>
                {isIt
                  ? "Durante l'esecuzione di Chrono_3.0.0_x64-setup.exe puoi selezionare Installazione completa (Dashboard + Connector Locale) oppure Installazione parziale (solo Dashboard)."
                  : "When running Chrono_3.0.0_x64-setup.exe, pick Complete installation (Dashboard + Local Connector) or Partial installation (Dashboard only)."}
              </p>
            </div>

            <div role="note" className="border-t border-zinc-800 pt-5 text-[13.5px] leading-[1.6] text-zinc-400">
              <strong className="text-zinc-100 font-semibold block mb-1">
                {isIt ? "Stato firma e verifica checksum SHA256" : "Binary signing status and SHA256 check"}
              </strong>
              {isIt
                ? `I binari ${RELEASE_TAG} sono rilasciati senza certificato Authenticode commerciale. Verifica sempre il checksum SHA256 tramite SHA256SUMS.txt prima di procedere con SmartScreen.`
                : `${RELEASE_TAG} binaries ship without a commercial Authenticode certificate. Always verify the SHA256 digest against SHA256SUMS.txt before approving Windows SmartScreen.`}
            </div>
          </div>

          {/* Right Platform Panels */}
          <div className="lg:col-span-7 flex flex-col gap-10 min-w-0">
            <div
              role="tablist"
              aria-label={isIt ? "Seleziona piattaforma" : "Select platform"}
              className="flex items-center gap-6 border-b border-zinc-800"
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
                      "min-h-[44px] py-2 text-sm font-medium border-b-2 -mb-[1px] transition-colors duration-150 cursor-pointer",
                      active
                        ? "border-zinc-100 text-zinc-50"
                        : "border-transparent text-zinc-400 hover:text-zinc-100"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {platform === "windows" ? (
              <div className="flex flex-col gap-12">
                {/* Featured Unified Bundle */}
                <section aria-labelledby="unified-bundle-heading" className="border-b border-zinc-800 pb-10 flex flex-col gap-6">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between min-w-0">
                    <div className="flex flex-col gap-2 min-w-0">
                      <h2
                        id="unified-bundle-heading"
                        className="rw-font-display text-xl md:text-2xl font-semibold tracking-[-0.02em] leading-[1.15] text-zinc-50"
                      >
                        {isIt ? "Bundle Unico Windows x64" : "Windows x64 Unified Bundle"}
                      </h2>
                      <p className="text-[14.5px] text-zinc-400 leading-[1.6] max-w-[54ch]">
                        {isIt
                          ? "Un solo eseguibile con interfaccia custom per installare l'intero ecosistema locale o il solo client desktop."
                          : "A single installer executable with custom interface to install the full local stack or the desktop client alone."}
                      </p>
                    </div>

                    <a
                      href={`${RELEASE_BASE_URL}/Chrono_${RELEASE_VERSION}_x64-setup.exe`}
                      download={`Chrono_${RELEASE_VERSION}_x64-setup.exe`}
                      className="min-h-[44px] px-5 rounded-[4px] bg-zinc-50 hover:bg-white text-sm font-semibold text-zinc-950 inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 self-start"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isIt ? "Scarica Bundle Unico" : "Download Unified Bundle"}</span>
                    </a>
                  </div>

                  {/* Interactive Bundle Mode Selector */}
                  <div className="border-t border-zinc-800 pt-5 flex flex-col gap-4">
                    <div
                      role="group"
                      aria-label={isIt ? "Modalita di installazione" : "Installation mode"}
                      className="grid grid-cols-1 sm:grid-cols-2 border border-zinc-800"
                    >
                      <button
                        type="button"
                        onClick={() => setBundleMode("complete")}
                        aria-pressed={bundleMode === "complete"}
                        className={cn(
                          "min-h-[44px] p-4 text-left flex flex-col gap-1 cursor-pointer transition-colors duration-150 border-b sm:border-b-0 sm:border-r border-zinc-800",
                          bundleMode === "complete"
                            ? "bg-zinc-900 text-zinc-50"
                            : "bg-transparent text-zinc-400 hover:text-zinc-200"
                        )}
                      >
                        <span className="text-sm font-semibold text-zinc-100">
                          {isIt ? "Installazione completa" : "Complete installation"}
                        </span>
                        <span className="text-xs text-zinc-400">
                          {isIt ? "Dashboard + Connector Locale" : "Dashboard + Local Connector"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBundleMode("partial")}
                        aria-pressed={bundleMode === "partial"}
                        className={cn(
                          "min-h-[44px] p-4 text-left flex flex-col gap-1 cursor-pointer transition-colors duration-150",
                          bundleMode === "partial"
                            ? "bg-zinc-900 text-zinc-50"
                            : "bg-transparent text-zinc-400 hover:text-zinc-200"
                        )}
                      >
                        <span className="text-sm font-semibold text-zinc-100">
                          {isIt ? "Installazione parziale" : "Partial installation"}
                        </span>
                        <span className="text-xs text-zinc-400">
                          {isIt ? "Solo Dashboard" : "Dashboard only"}
                        </span>
                      </button>
                    </div>

                    <ul className="flex flex-col gap-2 text-[13.5px] leading-[1.6] text-zinc-300">
                      {bundleMode === "complete" ? (
                        <>
                          <li className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-zinc-400 shrink-0 mt-1" />
                            <span>
                              {isIt
                                ? "Client desktop chrono_desktop.exe con SQLite locale chrono.db"
                                : "Desktop client chrono_desktop.exe with local SQLite chrono.db"}
                            </span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-zinc-400 shrink-0 mt-1" />
                            <span>
                              {isIt
                                ? "Demone Rust chrono-connector.exe attivo su 127.0.0.1:4789 per coda offline e WebP"
                                : "Rust chrono-connector.exe daemon on 127.0.0.1:4789 for offline queue and WebP"}
                            </span>
                          </li>
                        </>
                      ) : (
                        <>
                          <li className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-zinc-400 shrink-0 mt-1" />
                            <span>
                              {isIt
                                ? "Solo client desktop chrono_desktop.exe e database locale chrono.db"
                                : "Standalone chrono_desktop.exe client and local SQLite chrono.db only"}
                            </span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-zinc-400 shrink-0 mt-1" />
                            <span>
                              {isIt
                                ? "Nessun processo tray aggiuntivo installato in background"
                                : "No additional background tray service installed"}
                            </span>
                          </li>
                        </>
                      )}
                    </ul>
                  </div>
                </section>

                {/* Winget Command */}
                <section className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="rw-font-display text-lg font-semibold tracking-[-0.015em] text-zinc-100">
                      {isIt ? "Installa da terminale con Winget" : "Install from terminal with Winget"}
                    </h2>
                    <span className="font-mono text-xs text-zinc-500">Cristiano.Chrono</span>
                  </div>

                  <div className="border border-zinc-800 bg-[#09090b] flex items-stretch min-w-0">
                    <div className="flex-1 min-w-0 overflow-x-auto px-4 py-3 flex items-center">
                      <code className="text-sm font-mono text-zinc-100 whitespace-nowrap select-all">
                        {WINGET_COMMAND}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText("winget", WINGET_COMMAND)}
                      aria-label={isIt ? "Copia comando Winget" : "Copy Winget command"}
                      className="shrink-0 min-h-[44px] min-w-[84px] px-4 border-l border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copiedId === "winget" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-zinc-100" />
                          <span>{isIt ? "Copiato" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-zinc-400" />
                          <span>{isIt ? "Copia" : "Copy"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>

                {/* All Windows Artifacts */}
                <section className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="rw-font-display text-lg font-semibold tracking-[-0.015em] text-zinc-100">
                      {isIt ? "Pacchetti Windows v3.0.0 su GitHub Releases" : "Windows v3.0.0 packages on GitHub Releases"}
                    </h2>
                    <a
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] text-xs text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>GitHub Releases</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="border-t border-zinc-800">
                    {WINDOWS_ARTIFACTS.map((item) => (
                      <article
                        key={item.id}
                        className="py-5 border-b border-zinc-800 flex flex-col gap-4 md:flex-row md:items-start md:justify-between min-w-0"
                      >
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex items-baseline gap-3 flex-wrap min-w-0">
                            <h3 className="text-base font-semibold text-zinc-100">
                              {isIt ? item.labelIt : item.labelEn}
                            </h3>
                            <span className="font-mono text-xs text-zinc-400">{item.format}</span>
                          </div>
                          <p className="text-xs font-mono text-zinc-500 break-all">
                            {item.filename}
                          </p>
                          <p className="text-[14px] text-zinc-400 leading-[1.6] max-w-[54ch]">
                            {isIt ? item.noteIt : item.noteEn}
                          </p>
                        </div>

                        <a
                          href={`${RELEASE_BASE_URL}/${item.filename}`}
                          download={item.filename}
                          className={cn(
                            "min-h-[44px] px-4 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 self-start",
                            item.primary
                              ? "bg-zinc-50 text-zinc-950 hover:bg-white"
                              : "border border-zinc-800 hover:border-zinc-600 text-zinc-100"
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
                <section id="sha256" className="flex flex-col gap-3 scroll-mt-28">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="rw-font-display text-lg font-semibold tracking-[-0.015em] text-zinc-100">
                      {isIt ? "Verifica integrita SHA256 (PowerShell)" : "SHA256 integrity check (PowerShell)"}
                    </h2>
                    <a
                      href={`${RELEASE_BASE_URL}/SHA256SUMS.txt`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] text-xs font-mono text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>SHA256SUMS.txt</span>
                    </a>
                  </div>

                  <p className="text-[14px] text-zinc-400 leading-[1.6]">
                    {isIt
                      ? "Confronta il digest SHA256 calcolato sul file scaricato con il manifesto ufficiale SHA256SUMS.txt pubblicato nella release v3.0.0."
                      : "Compare the computed SHA256 digest of your downloaded binary with the official SHA256SUMS.txt manifest published with release v3.0.0."}
                  </p>

                  <div className="border border-zinc-800 bg-[#09090b] flex items-stretch min-w-0">
                    <div className="flex-1 min-w-0 overflow-x-auto px-4 py-3 flex items-center">
                      <code className="text-xs sm:text-[13px] font-mono text-zinc-100 whitespace-nowrap select-all">
                        {verifyPowershellCmd}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText("ps-hash", verifyPowershellCmd)}
                      aria-label={isIt ? "Copia comando Get-FileHash" : "Copy Get-FileHash command"}
                      className="shrink-0 min-h-[44px] min-w-[84px] px-4 border-l border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copiedId === "ps-hash" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-zinc-100" />
                          <span>{isIt ? "Copiato" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-zinc-400" />
                          <span>{isIt ? "Copia" : "Copy"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>
              </div>
            ) : (
              <section className="border-t border-zinc-800 pt-8 flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-zinc-100">
                    {platform === "macos" ? "macOS (Apple Silicon / Intel)" : "Linux (AppImage / deb)"}
                  </h2>
                  <a
                    href={RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] text-xs text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 transition-colors"
                  >
                    <span>GitHub Releases</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <p className="text-[14.5px] text-zinc-400 leading-[1.6]">
                  {isIt
                    ? `Il Bundle Unico precompilato della release ${RELEASE_TAG} e destinato a Windows x64. Su ${platform === "macos" ? "macOS" : "Linux"} puoi compilare il client desktop Tauri 2 e il connettore Rust direttamente dal repository sorgente:`
                    : `The prebuilt Unified Bundle for ${RELEASE_TAG} targets Windows x64. On ${platform === "macos" ? "macOS" : "Linux"}, build the Tauri 2 desktop client and Rust connector from source:`}
                </p>

                <div className="border border-zinc-800 bg-[#09090b] flex items-stretch min-w-0">
                  <div className="flex-1 min-w-0 overflow-x-auto p-4">
                    <pre className="text-xs sm:text-[13px] font-mono text-zinc-100 leading-[1.7] whitespace-pre select-all">
                      {buildCommand}
                    </pre>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText("build-src", buildCommand)}
                    aria-label={isIt ? "Copia comandi di build" : "Copy build commands"}
                    className="shrink-0 min-h-[44px] min-w-[84px] px-4 border-l border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedId === "build-src" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-zinc-100" />
                        <span>{isIt ? "Copiato" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{isIt ? "Copia" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="border border-zinc-800 px-4 py-3 flex flex-col gap-1.5 text-xs text-zinc-400">
                  <span className="font-medium text-zinc-200">
                    {isIt ? "Compilazione opzionale chrono-connector" : "Optional chrono-connector build"}
                  </span>
                  <div className="overflow-x-auto">
                    <code className="font-mono text-zinc-100 whitespace-nowrap select-all">
                      cargo build --release --manifest-path tools/chrono-connector/Cargo.toml
                    </code>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
};
