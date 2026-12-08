"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  Package,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { getClientPlatform } from "@/lib/desktop";
import { cn } from "@/lib/utils";

const RELEASE_VERSION = "2.0.0";
const RELEASE_TAG = `v${RELEASE_VERSION}`;
const RELEASE_BASE_URL = `https://github.com/cristianobleve/chrono/releases/download/${RELEASE_TAG}`;
const RELEASES_PAGE_URL = `https://github.com/cristianobleve/chrono/releases/tag/${RELEASE_TAG}`;

interface ReleaseArtifact {
  id: string;
  filename: string;
  label: string;
  format: string;
  size: string;
  description: string;
  sha256: string;
  recommended?: boolean;
}

const WINDOWS_ARTIFACTS: ReleaseArtifact[] = [
  {
    id: "win-setup",
    filename: "Chrono_2.0.0_x64-setup.exe",
    label: "Installer Windows",
    format: "NSIS (.exe)",
    size: "6.00 MB",
    description: "Installazione per utente corrente con aggiornamenti automatici, collegamenti e avvio rapido.",
    sha256: "48d799954840c9b6e0c2641a638a10f06287ccc071993039e5954ada68b01c7e",
    recommended: true,
  },
  {
    id: "win-portable",
    filename: "chrono_desktop.exe",
    label: "Eseguibile Portatile",
    format: "Portable (.exe)",
    size: "17.7 MB",
    description: "Binario singolo pronto all'esecuzione senza installazione e senza privilegi di amministratore.",
    sha256: "95e82d56ca6415af31b010f370eb9fa3706cc36e61e18abdaf4224681e93f0df",
  },
  {
    id: "win-msi",
    filename: "Chrono_2.0.0_x64_en-US.msi",
    label: "Pacchetto Aziendale",
    format: "Windows Installer (.msi)",
    size: "8.84 MB",
    description: "Distribuzione gestita tramite Group Policy, Intune o script di provisioning.",
    sha256: "b2c03dd5aca47145bf231718e91c6bcb64bcc4a9a7da5c898c1318d2171708bb",
  },
];

const WINGET_COMMAND = "winget install CristianoBleve.Chrono";
const BUILD_SOURCE_COMMANDS = [
  "git clone https://github.com/cristianobleve/chrono.git",
  "cd chrono",
  "npm install",
  "npm run desktop:build",
].join("\n");

export interface DownloadPortalProps {
  compact?: boolean;
}

export const DownloadPortal: React.FC<DownloadPortalProps> = ({ compact = false }) => {
  const [selectedPlatform, setSelectedPlatform] = useState<"windows" | "unix">("windows");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const os = getClientPlatform();
    if (os === "macos" || os === "linux") {
      setSelectedPlatform("unix");
    }
  }, []);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const primaryArtifact = WINDOWS_ARTIFACTS[0];
  const portableArtifact = WINDOWS_ARTIFACTS[1];

  return (
    <div className={cn("w-full max-w-5xl mx-auto text-left flex flex-col gap-10", compact ? "p-6" : "px-4 sm:px-6 pt-12 sm:pt-14 pb-20")}>
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/[0.08] pb-8">
        <div className="flex flex-col gap-3 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <span className="squircle-badge bg-[#16161b] border border-white/[0.1] px-2.5 py-1 text-[11px] font-mono text-zinc-300">
              {RELEASE_TAG}
            </span>
            <span className="text-xs text-zinc-500">
              Runtime Tauri 2.12 · SQLite locale · WebView2
            </span>
          </div>
          <h1 className="font-heading text-[clamp(1.85rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em] text-white leading-[1.08]">
            Scarica Chrono Desktop
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
            Client standalone con archivio locale SQLite, system tray, notifiche di sistema e sincronizzazione facoltativa verso la tua istanza Chrono web.
          </p>
        </div>

        {/* Platform Switcher Tray */}
        <div className="squircle-tray p-1 inline-flex items-center gap-1 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setSelectedPlatform("windows")}
            className={cn(
              "h-9 px-3.5 squircle-control text-xs font-medium transition-colors cursor-pointer",
              selectedPlatform === "windows"
                ? "bg-white text-zinc-950"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
            )}
          >
            Windows x64
          </button>
          <button
            type="button"
            onClick={() => setSelectedPlatform("unix")}
            className={cn(
              "h-9 px-3.5 squircle-control text-xs font-medium transition-colors cursor-pointer",
              selectedPlatform === "unix"
                ? "bg-white text-zinc-950"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
            )}
          >
            macOS / Linux
          </button>
        </div>
      </header>

      {/* Primary Download Surface */}
      {selectedPlatform === "windows" ? (
        <section aria-label="Download per Windows" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Primary Installer & Portable Card */}
          <div className="lg:col-span-7 squircle-card p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Windows 10 e Windows 11 (64-bit)
                </h2>
                <span className="squircle-badge bg-[#1a1a20] border border-white/[0.08] px-2 py-0.5 text-[11px] font-mono text-zinc-300">
                  x86_64
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-lg">
                Usa l'installer NSIS per aggiornamenti automatici e integrazione con il menu Start, oppure scarica l'eseguibile portatile singolo per avviarlo da qualsiasi cartella.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`${RELEASE_BASE_URL}/${primaryArtifact.filename}`}
                download={primaryArtifact.filename}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 squircle-control bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Scarica Installer ({primaryArtifact.size})</span>
              </a>

              <a
                href={`${RELEASE_BASE_URL}/${portableArtifact.filename}`}
                download={portableArtifact.filename}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 squircle-control bg-[#18181e] border border-white/[0.12] text-zinc-100 hover:bg-[#202028] hover:border-white/[0.2] text-xs font-medium transition-colors"
              >
                <HardDrive className="w-4 h-4 text-zinc-400" />
                <span>Scarica Portatile ({portableArtifact.size})</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.07] text-[11px] text-zinc-500">
              <span>File: {primaryArtifact.filename}</span>
              <a
                href={RELEASES_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white transition-colors"
              >
                <span>Note di rilascio su GitHub</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Winget Package Manager Card */}
          <div className="lg:col-span-5 squircle-card p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-zinc-300">
                <Terminal className="w-4 h-4 text-zinc-400" />
                <h2 className="text-sm font-semibold text-white tracking-tight">
                  Installa via Winget
                </h2>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Disponibile nel repository ufficiale Windows Package Manager. Esegui il comando da PowerShell o Windows Terminal.
              </p>
            </div>

            <div className="squircle-tray p-2.5 flex items-center justify-between gap-2">
              <code className="text-[11px] sm:text-xs font-mono text-zinc-100 whitespace-nowrap overflow-x-auto select-all px-1">
                {WINGET_COMMAND}
              </code>
              <button
                type="button"
                onClick={() => void copyText("winget", WINGET_COMMAND)}
                className="h-8 px-2.5 squircle-control bg-[#1d1d24] border border-white/[0.08] hover:border-white/[0.18] text-xs text-zinc-200 hover:text-white inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                aria-label="Copia comando winget"
              >
                {copiedId === "winget" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copiato</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Copia</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-2 border-t border-white/[0.07]">
              <span>ID pacchetto: CristianoBleve.Chrono</span>
              <Link
                href="/settings/database"
                className="text-zinc-300 hover:text-white transition-colors"
              >
                Importa dati web
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section aria-label="Compilazione per macOS e Linux" className="squircle-card p-6 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-base font-semibold text-white tracking-tight">
                macOS e Linux (Compilazione da sorgente)
              </h2>
              <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
                I binari firmati della release {RELEASE_TAG} sono pubblicati per Windows x64. Su macOS (Apple Silicon o Intel) e Linux puoi compilare il pacchetto nativo Tauri 2 direttamente dal repository.
              </p>
            </div>
            <a
              href={RELEASES_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-10 px-4 squircle-control bg-[#18181e] border border-white/[0.12] text-xs font-medium text-white hover:bg-[#202028] transition-colors shrink-0 self-start"
            >
              <span>Controlla GitHub Releases</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="squircle-tray p-4 flex items-start justify-between gap-4">
            <pre className="text-xs font-mono text-zinc-200 leading-relaxed overflow-x-auto select-all">
              {BUILD_SOURCE_COMMANDS}
            </pre>
            <button
              type="button"
              onClick={() => void copyText("unix-build", BUILD_SOURCE_COMMANDS)}
              className="h-8 px-2.5 squircle-control bg-[#1d1d24] border border-white/[0.08] hover:border-white/[0.18] text-xs text-zinc-200 hover:text-white inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              {copiedId === "unix-build" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copiato</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Copia</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* All Artifacts & SHA256 Verification Table */}
      <section aria-label="Pacchetti e verifica SHA256" className="squircle-card overflow-hidden">
        <div className="px-6 py-4 bg-[#141418] border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-zinc-300" />
            <h2 className="text-sm font-semibold text-white tracking-tight">
              Tutti i pacchetti e verifica SHA256
            </h2>
          </div>
          <a
            href={`${RELEASE_BASE_URL}/SHA256SUMS.txt`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-mono text-zinc-400 hover:text-white transition-colors inline-flex items-center gap-1.5"
          >
            <span>SHA256SUMS.txt</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {WINDOWS_ARTIFACTS.map((item) => (
            <div
              key={item.id}
              className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Package className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="text-xs font-semibold text-white">
                    {item.label}
                  </span>
                  <span className="squircle-badge bg-[#1a1a20] border border-white/[0.08] px-2 py-0.5 text-[10px] font-mono text-zinc-300">
                    {item.format}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {item.size}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">{item.description}</p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] font-mono text-zinc-500 truncate max-w-[260px] sm:max-w-md">
                    SHA256: {item.sha256}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(item.id, item.sha256)}
                    className="text-[11px] text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                    aria-label={`Copia SHA256 di ${item.filename}`}
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId === item.id ? "Copiato" : "Copia hash"}</span>
                  </button>
                </div>
              </div>

              <a
                href={`${RELEASE_BASE_URL}/${item.filename}`}
                download={item.filename}
                className="inline-flex items-center justify-center gap-2 h-9 px-3.5 squircle-control bg-[#18181e] border border-white/[0.1] hover:bg-white hover:text-zinc-950 text-xs font-medium text-zinc-200 transition-colors shrink-0 self-start md:self-auto"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{item.filename}</span>
              </a>
            </div>
          ))}
        </div>

        <div className="px-6 py-3.5 bg-[#121216] border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span>Verifica in PowerShell:</span>
          <code className="font-mono text-zinc-300 select-all">
            Get-FileHash .\Chrono_2.0.0_x64-setup.exe -Algorithm SHA256
          </code>
        </div>
      </section>

      {/* Migration & Requirements Footer Note */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="squircle-card p-5 flex flex-col gap-1.5">
          <h3 className="font-semibold text-white">Requisiti di sistema</h3>
          <p className="text-zinc-400 leading-relaxed">
            Windows 10 (versione 1809 o successiva) o Windows 11 x64 con Microsoft Edge WebView2 Runtime (preinstallato su Windows 11). Circa 45 MB di RAM a riposo.
          </p>
        </div>

        <div className="squircle-card p-5 flex flex-col gap-1.5">
          <h3 className="font-semibold text-white">Trasferimento dati da Web a Desktop</h3>
          <p className="text-zinc-400 leading-relaxed">
            Puoi usare l'app desktop offline fin dal primo avvio, oppure esportare il workspace in <code className="font-mono text-zinc-200">.chrono.json</code> da Impostazioni &gt; Database e importarlo direttamente nella versione standalone.
          </p>
        </div>
      </section>
    </div>
  );
};
