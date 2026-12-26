"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  HardDrive,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { getClientPlatform } from "@/lib/desktop";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const RELEASE_VERSION = "2.1.0";
const RELEASE_TAG = `v${RELEASE_VERSION}`;
const RELEASE_BASE_URL = `https://github.com/cristianobleve/chrono/releases/download/${RELEASE_TAG}`;
const RELEASES_PAGE_URL = `https://github.com/cristianobleve/chrono/releases/tag/${RELEASE_TAG}`;

type PlatformTab = "windows" | "macos" | "linux";

interface ReleaseArtifact {
  id: string;
  filename: string;
  labelIt: string;
  labelEn: string;
  format: string;
  size: string;
  noteIt: string;
  noteEn: string;
  sha256: string;
}

const WINDOWS_ARTIFACTS: ReleaseArtifact[] = [
  {
    id: "win-setup",
    filename: "Chrono_2.1.0_x64-setup.exe",
    labelIt: "Installer",
    labelEn: "Installer",
    format: "NSIS .exe",
    size: "6.04 MB",
    noteIt: "Installazione per utente corrente con aggiornamenti automatici e collegamenti.",
    noteEn: "Per-user installation with automatic updates and desktop shortcuts.",
    sha256: "c068f800f45841ac6304e7db8481c58134866ad0788f71e62357a854300d8000",
  },
  {
    id: "win-portable",
    filename: "chrono_desktop.exe",
    labelIt: "Portatile",
    labelEn: "Portable",
    format: "Portable .exe",
    size: "17.8 MB",
    noteIt: "Binario singolo pronto all'esecuzione senza installazione.",
    noteEn: "Single standalone binary ready to run without installation.",
    sha256: "23a3a377006f2bfce6e9c65946e7ebfe7863f47dc81a34948b5c809e69fec630",
  },
  {
    id: "win-msi",
    filename: "Chrono_2.1.0_x64_en-US.msi",
    labelIt: "MSI Aziendale",
    labelEn: "Enterprise MSI",
    format: "Installer .msi",
    size: "8.88 MB",
    noteIt: "Pacchetto standard Windows Installer per distribuzioni gestite.",
    noteEn: "Standard Windows Installer package for managed deployments.",
    sha256: "a06f65bb71701b43dd3ce707aead29955aec8be2f24e901cc0b844be667f81fb",
  },
];

const WINGET_COMMAND = "winget install Cristiano.Chrono";
const BUILD_COMMANDS = [
  "git clone https://github.com/cristianobleve/chrono.git",
  "cd chrono",
  "npm install",
  "npm run desktop:build",
].join("\n");

export interface DownloadPortalProps {
  compact?: boolean;
}

export const DownloadPortal: React.FC<DownloadPortalProps> = () => {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [platform, setPlatform] = useState<PlatformTab>("windows");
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
      // Clipboard unavailable
    }
  };

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="download-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-32"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Sticky Header */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#71717a]">
              <span>{RELEASE_TAG}</span>
              <span>Tauri 2.12</span>
              <span>SQLite</span>
              <span>45 MB RAM</span>
            </div>

            <h1
              id="download-hero-title"
              className="font-heading text-[clamp(3rem,6vw,5.25rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#fafafa]"
            >
              Chrono Desktop
            </h1>

            <p className="text-base md:text-[17px] text-[#a1a1aa] leading-[1.6] max-w-[46ch]">
              {isIt
                ? "Client nativo per gestire progetti, issue, milestone e sessioni focus in locale su SQLite, con esportazione portabile e sincronizzazione opzionale verso il web."
                : "Native client to manage projects, issues, milestones, and focus sessions locally on SQLite, with portable export and optional cloud sync."}
            </p>

            <div
              role="note"
              className="p-5 rounded-[6px] bg-[#0d0d11] text-[13px] leading-[1.6] text-[#a1a1aa]"
            >
              <strong className="text-[#fafafa] font-semibold block mb-1">
                {isIt ? "Nota sulla firma Windows" : "Windows code-signing note"}
              </strong>
              {isIt
                ? `I pacchetti ${RELEASE_TAG} non includono ancora una firma Authenticode commerciale. Se Windows mostra SmartScreen seleziona Ulteriori informazioni > Esegui comunque, oppure installa tramite Winget e verifica l'hash SHA256.`
                : `${RELEASE_TAG} binaries do not yet include a commercial Authenticode signature. If Windows SmartScreen appears, choose More info > Run anyway, or install via Winget and verify the SHA256 checksum.`}
            </div>
          </div>

          {/* Right Platform Panels */}
          <div className="lg:col-span-7 flex flex-col gap-10">
            <div
              role="tablist"
              aria-label={isIt ? "Seleziona piattaforma" : "Select platform"}
              className="flex items-center gap-2 border-b border-[#222227]"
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
                      "min-h-[44px] px-4 text-sm font-medium border-b-2 -mb-px transition-colors duration-150 cursor-pointer",
                      active
                        ? "border-white text-[#fafafa]"
                        : "border-transparent text-[#a1a1aa] hover:text-[#fafafa]"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {platform === "windows" ? (
              <div className="flex flex-col gap-12">
                {/* Step 1: Winget */}
                <section className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                      {isIt ? "Installa da terminale con Winget" : "Install from terminal with Winget"}
                    </h2>
                    <span className="font-mono text-xs text-[#71717a]">
                      {isIt ? "Consigliato" : "Recommended"}
                    </span>
                  </div>

                  <p className="text-sm text-[#a1a1aa] leading-[1.6]">
                    {isIt
                      ? "Disponibile nel repository ufficiale Windows Package Manager con ID "
                      : "Available in the official Windows Package Manager repository under ID "}
                    <code className="font-mono text-[#fafafa]">Cristiano.Chrono</code>.
                  </p>

                  <div className="rounded-[6px] bg-[#0d0d11] px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Terminal className="w-4 h-4 text-[#71717a] shrink-0" />
                      <code className="text-sm font-mono text-[#fafafa] whitespace-nowrap overflow-x-auto select-all">
                        {WINGET_COMMAND}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText("winget", WINGET_COMMAND)}
                      className="min-h-[36px] px-3 rounded-[4px] bg-[#16161b] hover:bg-[#1f1f26] text-xs font-medium text-[#fafafa] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                    >
                      {copiedId === "winget" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{isIt ? "Copiato" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#a1a1aa]" />
                          <span>{isIt ? "Copia" : "Copy"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>

                {/* Step 2: Direct Binaries */}
                <section className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                      {isIt ? "Pacchetti diretti" : "Direct packages"}
                    </h2>
                    <a
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#a1a1aa] hover:text-[#fafafa] inline-flex items-center gap-1 transition-colors duration-150"
                    >
                      <span>GitHub Releases</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-col gap-3">
                    {WINDOWS_ARTIFACTS.map((item, idx) => (
                      <div
                        key={item.id}
                        className="p-5 rounded-[6px] bg-[#0d0d11] hover:bg-[#121217] transition-colors duration-150 flex flex-col gap-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="text-sm font-semibold text-[#fafafa]">
                                {isIt ? item.labelIt : item.labelEn}
                              </span>
                              <span className="font-mono text-xs text-[#a1a1aa]">
                                {item.format}
                              </span>
                              <span className="font-mono text-xs text-[#71717a]">
                                {item.size}
                              </span>
                            </div>
                            <p className="text-[13px] text-[#a1a1aa]">
                              {isIt ? item.noteIt : item.noteEn}
                            </p>
                          </div>

                          <a
                            href={`${RELEASE_BASE_URL}/${item.filename}`}
                            download={item.filename}
                            className={cn(
                              "min-h-[44px] px-4 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 self-start sm:self-auto",
                              idx === 0
                                ? "bg-white text-[#08080a] hover:bg-zinc-200"
                                : "border border-[#222227] hover:border-[#52525b] text-[#fafafa]"
                            )}
                          >
                            {idx === 1 ? (
                              <HardDrive className="w-3.5 h-3.5" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>{isIt ? "Scarica" : "Download"}</span>
                          </a>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-1 text-[11px] font-mono text-[#71717a]">
                          <span className="truncate">SHA256: {item.sha256}</span>
                          <button
                            type="button"
                            onClick={() => void copyText(item.id, item.sha256)}
                            className="text-[#a1a1aa] hover:text-[#fafafa] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors duration-150"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">{isIt ? "Copiato" : "Copied"}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>{isIt ? "Copia hash" : "Copy hash"}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Step 3: Integrity Verification */}
                <section className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                      {isIt ? "Verifica crittografica (PowerShell)" : "Checksum verification (PowerShell)"}
                    </h2>
                    <a
                      href={`${RELEASE_BASE_URL}/SHA256SUMS.txt`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-[#a1a1aa] hover:text-[#fafafa] inline-flex items-center gap-1.5 transition-colors duration-150"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>SHA256SUMS.txt</span>
                    </a>
                  </div>

                  <div className="rounded-[6px] bg-[#0d0d11] px-4 py-3 flex items-center justify-between gap-3">
                    <code className="text-xs font-mono text-[#a1a1aa] whitespace-nowrap overflow-x-auto select-all">
                      {`Get-FileHash .\\Chrono_${RELEASE_VERSION}_x64-setup.exe -Algorithm SHA256`}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          "ps-hash",
                          `Get-FileHash .\\Chrono_${RELEASE_VERSION}_x64-setup.exe -Algorithm SHA256`
                        )
                      }
                      className="min-h-[36px] px-3 rounded-[4px] bg-[#16161b] hover:bg-[#1f1f26] text-xs font-medium text-[#fafafa] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                    >
                      {copiedId === "ps-hash" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{isIt ? "Copiato" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#a1a1aa]" />
                          <span>{isIt ? "Copia" : "Copy"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>
              </div>
            ) : (
              <section className="flex flex-col gap-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                    {platform === "macos" ? "macOS (Apple Silicon / Intel)" : "Linux (AppImage / deb)"}
                  </h2>
                  <a
                    href={RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[#a1a1aa] hover:text-[#fafafa] inline-flex items-center gap-1 transition-colors duration-150"
                  >
                    <span>GitHub Releases</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <p className="text-sm text-[#a1a1aa] leading-[1.6]">
                  {isIt
                    ? `I binari precompilati della versione ${RELEASE_TAG} sono pubblicati per Windows x64. Su ${platform === "macos" ? "macOS" : "Linux"} puoi compilare il client Tauri 2 dal codice sorgente:`
                    : `Prebuilt binaries for ${RELEASE_TAG} target Windows x64. On ${platform === "macos" ? "macOS" : "Linux"}, build the Tauri 2 client directly from source:`}
                </p>

                <div className="rounded-[6px] bg-[#0d0d11] p-5 flex items-start justify-between gap-4">
                  <pre className="text-xs font-mono text-[#fafafa] leading-[1.7] overflow-x-auto select-all">
                    {BUILD_COMMANDS}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyText("build-src", BUILD_COMMANDS)}
                    className="min-h-[36px] px-3 rounded-[4px] bg-[#16161b] hover:bg-[#1f1f26] text-xs font-medium text-[#fafafa] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                  >
                    {copiedId === "build-src" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isIt ? "Copiato" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#a1a1aa]" />
                        <span>{isIt ? "Copia" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
};
