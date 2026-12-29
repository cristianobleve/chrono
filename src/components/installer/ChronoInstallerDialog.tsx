"use client";

import React, { useState, useEffect, useMemo } from "react";
import { ChronoLogo } from "@/components/ui/ChronoLogo";
import { cn } from "@/lib/utils";
import { Check, Folder, ArrowLeft, Download } from "lucide-react";
import { getClientPlatform } from "@/lib/desktop";
import { useTranslation } from "@/i18n";

export type PackageType = "win-setup" | "win-portable" | "mac-arm64" | "mac-x64";
export type WindowsInstallMode = "full" | "dashboard_only";

interface ChronoInstallerDialogProps {
  onClose?: () => void;
  isStandaloneWindow?: boolean;
}

const RELEASE_VERSION = "3.0.0";
const RELEASE_BASE_URL = `https://github.com/cristianobleve/chrono/releases/download/v${RELEASE_VERSION}`;

export const ChronoInstallerDialog: React.FC<ChronoInstallerDialogProps> = ({
  onClose,
  isStandaloneWindow = false,
}) => {
  const { tr, tf } = useTranslation();

  const installSteps = useMemo(
    () => [
      tr("Stopping active processes", "Arresto processi attivi"),
      tr("Extracting selected binaries", "Estrazione binari selezionati"),
      tr("Verifying SHA256 integrity", "Verifica integrita SHA256"),
      tr("Initializing local configuration", "Inizializzazione configurazione locale"),
      tr("Registering Windows entries and shortcuts", "Registrazione Windows e collegamenti"),
    ],
    [tr]
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [platform, setPlatform] = useState<"windows" | "macos">("windows");
  const [packageType, setPackageType] = useState<PackageType>("win-setup");
  const [installMode, setInstallMode] = useState<WindowsInstallMode>("full");

  const [installPath, setInstallPath] = useState("%LOCALAPPDATA%\\Programs\\Chrono");
  const [createDesktopShortcut, setCreateDesktopShortcut] = useState(true);
  const [createStartMenuShortcut, setCreateStartMenuShortcut] = useState(true);
  const [autostartDashboard, setAutostartDashboard] = useState(false);
  const [autostartConnector, setAutostartConnector] = useState(true);
  const [offlineDefault, setOfflineDefault] = useState(true);

  const [progress, setProgress] = useState(0);
  const [activeTaskIndex, setActiveTaskIndex] = useState(0);

  useEffect(() => {
    const clientOs = getClientPlatform();
    if (clientOs === "macos") {
      setPlatform("macos");
      setPackageType("mac-arm64");
      setInstallPath("/Applications/Chrono.app");
    } else {
      setPlatform("windows");
      setPackageType("win-setup");
      setInstallPath("%LOCALAPPDATA%\\Programs\\Chrono");
    }
  }, []);

  const handlePlatformChange = (nextPlatform: "windows" | "macos") => {
    setPlatform(nextPlatform);
    if (nextPlatform === "windows") {
      setPackageType("win-setup");
      setInstallPath("%LOCALAPPDATA%\\Programs\\Chrono");
    } else {
      setPackageType("mac-arm64");
      setInstallPath("/Applications/Chrono.app");
    }
  };

  const handleSelectMode = (nextMode: WindowsInstallMode) => {
    setInstallMode(nextMode);
    if (nextMode === "dashboard_only") {
      setAutostartConnector(false);
    } else {
      setAutostartConnector(true);
    }
  };

  const startSimulation = (pkg: PackageType) => {
    setStep(4);
    setProgress(12);
    setActiveTaskIndex(0);

    let current = 12;
    const timer = setInterval(() => {
      current += 22;
      if (current >= 100) {
        clearInterval(timer);
        setProgress(100);
        setActiveTaskIndex(installSteps.length);
        setTimeout(() => {
          setStep(5);
        }, 420);
        return;
      }
      setProgress(current);
      const idx = Math.min(
        installSteps.length - 1,
        Math.floor((current / 100) * installSteps.length)
      );
      setActiveTaskIndex(idx);
    }, 340);

    void pkg;
  };

  const handleNext = () => {
    if (step === 1) {
      if (packageType === "win-setup") {
        setStep(2);
      } else {
        startSimulation(packageType);
      }
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      startSimulation(packageType);
    }
  };

  const resolveDownloadInfo = () => {
    if (packageType === "win-setup") {
      return {
        filename: `Chrono_${RELEASE_VERSION}_x64-setup.exe`,
        url: `${RELEASE_BASE_URL}/Chrono_${RELEASE_VERSION}_x64-setup.exe`,
      };
    }
    if (packageType === "win-portable") {
      return {
        filename: "chrono_desktop.exe",
        url: `${RELEASE_BASE_URL}/chrono_desktop.exe`,
      };
    }
    if (packageType === "mac-arm64") {
      return {
        filename: `Chrono_${RELEASE_VERSION}_aarch64.dmg`,
        url: `${RELEASE_BASE_URL}/Chrono_${RELEASE_VERSION}_aarch64.dmg`,
      };
    }
    return {
      filename: `Chrono_${RELEASE_VERSION}_x64.dmg`,
      url: `${RELEASE_BASE_URL}/Chrono_${RELEASE_VERSION}_x64.dmg`,
    };
  };

  const handleDownload = () => {
    const info = resolveDownloadInfo();
    if (typeof window !== "undefined") {
      const link = document.createElement("a");
      link.href = info.url;
      link.setAttribute("download", info.filename);
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    if (onClose) onClose();
  };

  const railSteps =
    packageType === "win-setup"
      ? [
          tr("Overview", "Panoramica"),
          tr("Components", "Componenti"),
          tr("Destination", "Destinazione"),
          tr("Installation", "Installazione"),
          tr("Download", "Download"),
        ]
      : [
          tr("Overview", "Panoramica"),
          tr("Preparation", "Preparazione"),
          tr("Download", "Download"),
        ];

  const mappedRailIndex =
    packageType === "win-setup"
      ? step
      : step === 1
      ? 1
      : step === 4
      ? 2
      : 3;

  return (
    <div
      className={cn(
        "w-full max-w-[780px] rounded-[16px] bg-[#090a0d] border border-[#262932] text-[#f1f3f5] shadow-2xl overflow-hidden flex flex-col select-none",
        isStandaloneWindow ? "h-screen max-w-none rounded-none border-0" : "my-auto"
      )}
    >
      <div
        data-tauri-drag-region
        className="h-11 px-4 flex items-center justify-between bg-[#090a0d]"
      >
        <div className="flex items-center gap-2.5">
          <ChronoLogo size={16} glow={false} />
          <span className="text-[13px] font-semibold tracking-tight text-[#f1f3f5]">
            Chrono
          </span>
          <span className="text-[11px] font-mono text-[#6c727f]">{RELEASE_VERSION}</span>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-7 rounded-[7px] text-[#9ea4b0] hover:text-[#f1f3f5] hover:bg-[#1c1e25] flex items-center justify-center transition-colors cursor-pointer"
            aria-label={tr("Close window", "Chiudi finestra")}
          >
            <span className="text-sm font-light leading-none">×</span>
          </button>
        )}
      </div>

      <div className="px-3 pb-3 flex-1 grid grid-cols-1 md:grid-cols-[180px_1fr] gap-3 min-h-[430px]">
        <aside className="hidden md:flex flex-col justify-between px-1 py-2">
          <div className="flex flex-col gap-1">
            {railSteps.map((label, idx) => {
              const num = idx + 1;
              const isActive = mappedRailIndex === num;
              const isDone = mappedRailIndex > num;
              return (
                <div
                  key={idx}
                  className={cn(
                    "flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium transition-colors",
                    isActive
                      ? "bg-[#17191f] text-[#f1f3f5]"
                      : isDone
                      ? "text-[#9ea4b0]"
                      : "text-[#6c727f]"
                  )}
                >
                  <span
                    className={cn(
                      "w-[18px] h-[18px] rounded-[6px] border text-[10.5px] font-mono flex items-center justify-center shrink-0",
                      isActive
                        ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#090a0d] font-bold"
                        : isDone
                        ? "bg-[#1c1e25] border-[#323642] text-emerald-300"
                        : "bg-[#17191f] border-[#262932] text-[#6c727f]"
                    )}
                  >
                    {isDone ? "OK" : num}
                  </span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>

          <div className="p-2.5 rounded-[10px] bg-[#121317] border border-[#262932] flex flex-col gap-1.5">
            <span className="text-[11px] text-[#6c727f]">{tr("Distribution", "Distribuzione")}</span>
            <span className="text-[11px] font-mono text-[#9ea4b0]">
              {platform === "windows" ? "Windows x64" : "macOS"}
            </span>
          </div>
        </aside>

        <div className="rounded-[14px] bg-[#121317] border border-[#262932] p-6 flex flex-col justify-between gap-5">
          <div className="flex-1 flex flex-col gap-4">
            {step === 1 && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#f1f3f5] tracking-tight">
                      {tf("Select Chrono {version} package", "Seleziona pacchetto Chrono {version}", {
                        version: RELEASE_VERSION,
                      })}
                    </h2>
                    <p className="text-[12.5px] text-[#9ea4b0] mt-1">
                      {tr(
                        "Interactive preview of the desktop installation flow.",
                        "Anteprima interattiva del flusso di installazione desktop."
                      )}
                    </p>
                  </div>

                  <div className="flex items-center rounded-[9px] border border-[#262932] bg-[#17191f] p-0.5 text-xs font-medium self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handlePlatformChange("windows")}
                      className={cn(
                        "min-h-[34px] px-3 rounded-[7px] transition-colors cursor-pointer",
                        platform === "windows"
                          ? "bg-[#f1f3f5] text-[#090a0d] font-semibold"
                          : "text-[#9ea4b0] hover:text-[#f1f3f5]"
                      )}
                    >
                      Windows
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlatformChange("macos")}
                      className={cn(
                        "min-h-[34px] px-3 rounded-[7px] transition-colors cursor-pointer",
                        platform === "macos"
                          ? "bg-[#f1f3f5] text-[#090a0d] font-semibold"
                          : "text-[#9ea4b0] hover:text-[#f1f3f5]"
                      )}
                    >
                      macOS
                    </button>
                  </div>
                </div>

                {platform === "windows" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPackageType("win-setup")}
                      className={cn(
                        "p-4 rounded-[12px] text-left transition-colors border flex flex-col justify-between gap-3 cursor-pointer",
                        packageType === "win-setup"
                          ? "bg-[#1c1e25] border-[#f1f3f5]"
                          : "bg-[#17191f] border-[#262932] hover:border-[#323642]"
                      )}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#f1f3f5]">
                            {tr("Unified Installer", "Installer Unico")}
                          </span>
                          <span className="text-[11px] font-mono text-[#9ea4b0]">
                            x64-setup.exe
                          </span>
                        </div>
                        <p className="text-xs text-[#9ea4b0] leading-relaxed">
                          {tr(
                            "Modular setup to install Dashboard and Local Connector or Dashboard only.",
                            "Configurazione modulare per installare Dashboard e Connector Locale oppure solo Dashboard."
                          )}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-[#6c727f]">
                        {tr("Winget and built-in uninstaller", "Winget e disinstallazione integrata")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPackageType("win-portable")}
                      className={cn(
                        "p-4 rounded-[12px] text-left transition-colors border flex flex-col justify-between gap-3 cursor-pointer",
                        packageType === "win-portable"
                          ? "bg-[#1c1e25] border-[#f1f3f5]"
                          : "bg-[#17191f] border-[#262932] hover:border-[#323642]"
                      )}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#f1f3f5]">
                            {tr("Standalone Portable", "Portatile Standalone")}
                          </span>
                          <span className="text-[11px] font-mono text-[#9ea4b0]">
                            chrono_desktop.exe
                          </span>
                        </div>
                        <p className="text-xs text-[#9ea4b0] leading-relaxed">
                          {tr(
                            "Single executable ready to run without modifying the Windows registry.",
                            "Eseguibile singolo pronto all'avvio senza scrittura sul registro di Windows."
                          )}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-[#6c727f]">
                        {tr("Built-in local SQLite", "SQLite locale integrato")}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPackageType("mac-arm64")}
                      className={cn(
                        "p-4 rounded-[12px] text-left transition-colors border flex flex-col justify-between gap-3 cursor-pointer",
                        packageType === "mac-arm64"
                          ? "bg-[#1c1e25] border-[#f1f3f5]"
                          : "bg-[#17191f] border-[#262932] hover:border-[#323642]"
                      )}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#f1f3f5]">
                            Apple Silicon
                          </span>
                          <span className="text-[11px] font-mono text-[#9ea4b0]">
                            aarch64 .dmg
                          </span>
                        </div>
                        <p className="text-xs text-[#9ea4b0] leading-relaxed">
                          {tr(
                            "Native ARM64 build for M-series Macs.",
                            "Compilazione nativa ARM64 per Mac con chip serie M."
                          )}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-[#6c727f]">
                        {tr("macOS 10.15 or later", "macOS 10.15 o successivo")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPackageType("mac-x64")}
                      className={cn(
                        "p-4 rounded-[12px] text-left transition-colors border flex flex-col justify-between gap-3 cursor-pointer",
                        packageType === "mac-x64"
                          ? "bg-[#1c1e25] border-[#f1f3f5]"
                          : "bg-[#17191f] border-[#262932] hover:border-[#323642]"
                      )}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#f1f3f5]">
                            Intel Mac
                          </span>
                          <span className="text-[11px] font-mono text-[#9ea4b0]">
                            x64 .dmg
                          </span>
                        </div>
                        <p className="text-xs text-[#9ea4b0] leading-relaxed">
                          {tr(
                            "Universal package compatible with x86_64 architecture.",
                            "Pacchetto universale compatibile con architettura x86_64."
                          )}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-[#6c727f]">
                        {tr("macOS 10.15 or later", "macOS 10.15 o successivo")}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#f1f3f5] tracking-tight">
                    {tr("Custom installation", "Installazione personalizzata")}
                  </h2>
                  <p className="text-[12.5px] text-[#9ea4b0] mt-1">
                    {tr(
                      "Choose the components to install on Windows.",
                      "Scegli i componenti da installare sul sistema Windows."
                    )}
                  </p>
                </div>

                <div
                  className="flex flex-col gap-2.5"
                  role="radiogroup"
                  aria-label={tr("Components", "Componenti")}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={installMode === "full"}
                    onClick={() => handleSelectMode("full")}
                    className={cn(
                      "p-4 rounded-[12px] text-left border transition-colors cursor-pointer flex flex-col gap-2",
                      installMode === "full"
                        ? "bg-[#1c1e25] border-[#f1f3f5]"
                        : "bg-[#17191f] border-[#262932] hover:border-[#323642]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#f1f3f5]">
                        {tr(
                          "Full installation (Dashboard + Local Connector)",
                          "Installazione completa (Dashboard + Connector Locale)"
                        )}
                      </span>
                      <span className="text-[11px] font-mono text-[#9ea4b0]">21.4 MB</span>
                    </div>
                    <p className="text-xs text-[#9ea4b0] leading-relaxed">
                      {tr(
                        "Installs chrono_desktop.exe (Tauri 2 client with offline SQLite) and chrono-connector.exe (tray daemon on 127.0.0.1:4789 for offline queue, WebP, and agent sync).",
                        "Installa chrono_desktop.exe (client Tauri 2 con SQLite offline) e chrono-connector.exe (demone tray su 127.0.0.1:4789 per coda offline, WebP e sync agenti)."
                      )}
                    </p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={installMode === "dashboard_only"}
                    onClick={() => handleSelectMode("dashboard_only")}
                    className={cn(
                      "p-4 rounded-[12px] text-left border transition-colors cursor-pointer flex flex-col gap-2",
                      installMode === "dashboard_only"
                        ? "bg-[#1c1e25] border-[#f1f3f5]"
                        : "bg-[#17191f] border-[#262932] hover:border-[#323642]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#f1f3f5]">
                        {tr(
                          "Partial installation (Dashboard only)",
                          "Installazione parziale (solo Dashboard)"
                        )}
                      </span>
                      <span className="text-[11px] font-mono text-[#9ea4b0]">18.6 MB</span>
                    </div>
                    <p className="text-xs text-[#9ea4b0] leading-relaxed">
                      {tr(
                        "Installs only chrono_desktop.exe for standalone use with local SQLite or cloud workspace, without background connector service.",
                        "Installa solo chrono_desktop.exe per uso autonomo con SQLite locale o cloud workspace, senza servizio connector in background."
                      )}
                    </p>
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#f1f3f5] tracking-tight">
                    {tr("Destination and services", "Destinazione e servizi")}
                  </h2>
                  <p className="text-[12.5px] text-[#9ea4b0] mt-1">
                    {tr(
                      "Local path, system shortcuts, and automatic startup.",
                      "Percorso locale, collegamenti di sistema e avvio automatico."
                    )}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="preview-path" className="text-xs text-[#9ea4b0]">
                    {tr("Destination folder", "Cartella di destinazione")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="preview-path"
                      type="text"
                      value={installPath}
                      onChange={(e) => setInstallPath(e.target.value)}
                      className="flex-1 h-10 px-3 rounded-[9px] bg-[#17191f] border border-[#262932] text-xs text-[#f1f3f5] font-mono focus:outline-none focus:border-[#f1f3f5]"
                    />
                    <span className="h-10 px-3 rounded-[9px] border border-[#262932] bg-[#17191f] text-xs text-[#9ea4b0] inline-flex items-center gap-1.5">
                      <Folder size={13} />
                      <span>{tr("Browse", "Sfoglia")}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 text-xs">
                  <label className="flex items-center gap-2.5 p-2 rounded-[8px] bg-[#17191f] cursor-pointer text-[#f1f3f5]">
                    <input
                      type="checkbox"
                      checked={createDesktopShortcut}
                      onChange={(e) => setCreateDesktopShortcut(e.target.checked)}
                      className="accent-[#f1f3f5] cursor-pointer"
                    />
                    <span>
                      {tr(
                        "Create Desktop shortcut (Chrono.lnk)",
                        "Crea collegamento sul Desktop (Chrono.lnk)"
                      )}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-[8px] bg-[#17191f] cursor-pointer text-[#f1f3f5]">
                    <input
                      type="checkbox"
                      checked={createStartMenuShortcut}
                      onChange={(e) => setCreateStartMenuShortcut(e.target.checked)}
                      className="accent-[#f1f3f5] cursor-pointer"
                    />
                    <span>{tr("Add to Start Menu", "Aggiungi al Menu Start")}</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-[8px] bg-[#17191f] cursor-pointer text-[#f1f3f5]">
                    <input
                      type="checkbox"
                      checked={autostartDashboard}
                      onChange={(e) => setAutostartDashboard(e.target.checked)}
                      className="accent-[#f1f3f5] cursor-pointer"
                    />
                    <span>{tr("Launch Dashboard with Windows", "Avvia Dashboard con Windows")}</span>
                  </label>

                  <label
                    className={cn(
                      "flex items-center gap-2.5 p-2 rounded-[8px] bg-[#17191f] text-[#f1f3f5]",
                      installMode !== "full" ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                    )}
                  >
                    <input
                      type="checkbox"
                      disabled={installMode !== "full"}
                      checked={installMode === "full" && autostartConnector}
                      onChange={(e) => setAutostartConnector(e.target.checked)}
                      className="accent-[#f1f3f5]"
                    />
                    <span>
                      {tr(
                        "Launch Local Connector at sign-in",
                        "Avvia Connector Locale all'accesso"
                      )}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-[8px] bg-[#17191f] cursor-pointer text-[#f1f3f5]">
                    <input
                      type="checkbox"
                      checked={offlineDefault}
                      onChange={(e) => setOfflineDefault(e.target.checked)}
                      className="accent-[#f1f3f5] cursor-pointer"
                    />
                    <span>
                      {tr(
                        "Default startup in Offline Local Mode",
                        "Avvio predefinito in Modalita Locale Offline"
                      )}
                    </span>
                  </label>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#f1f3f5] tracking-tight">
                    {tf("Preparing package {version}", "Preparazione pacchetto {version}", {
                      version: RELEASE_VERSION,
                    })}
                  </h2>
                  <p className="text-[12.5px] text-[#9ea4b0] mt-1">
                    {tr(
                      "Simulation of the sequence executed by the native Windows installer.",
                      "Simulazione della sequenza eseguita dall'installer nativo su Windows."
                    )}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9ea4b0]">
                      {installSteps[Math.min(activeTaskIndex, installSteps.length - 1)]}
                    </span>
                    <span className="font-mono text-[#f1f3f5]">{progress}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#1c1e25] overflow-hidden">
                    <div
                      className="h-full bg-[#f1f3f5] transition-all duration-200 rounded-full"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  {installSteps.map((label, idx) => {
                    const done = activeTaskIndex > idx || progress === 100;
                    const active = activeTaskIndex === idx && progress < 100;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "px-3 py-2 rounded-[8px] text-xs flex items-center justify-between",
                          active
                            ? "bg-[#1c1e25] text-[#f1f3f5]"
                            : "bg-[#17191f] text-[#9ea4b0]"
                        )}
                      >
                        <span>{label}</span>
                        <span className={cn("font-mono text-[11px]", done && "text-emerald-300")}>
                          {done
                            ? tr("Completed", "Completato")
                            : active
                            ? tr("In progress", "In corso")
                            : tr("Pending", "In attesa")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="flex flex-col items-start justify-center gap-4 py-4">
                <div className="w-10 h-10 rounded-[10px] bg-[#17191f] border border-[#323642] flex items-center justify-center text-emerald-300">
                  <Check size={18} strokeWidth={2.2} />
                </div>

                <div className="flex flex-col gap-1">
                  <h2 className="text-lg font-semibold text-[#f1f3f5] tracking-tight">
                    {tf("Chrono {version} ready to download", "Chrono {version} pronto al download", {
                      version: RELEASE_VERSION,
                    })}
                  </h2>
                  <p className="text-[12.5px] text-[#9ea4b0] max-w-md leading-relaxed">
                    {packageType === "win-setup"
                      ? tf("Unified Windows package with {mode} option.", "Pacchetto Windows unico con scelta {mode}.", {
                          mode:
                            installMode === "full"
                              ? tr("Full (Dashboard + Local Connector)", "Completa (Dashboard + Connector Locale)")
                              : tr("Partial (Dashboard only)", "Parziale (solo Dashboard)"),
                        })
                      : packageType === "win-portable"
                      ? tr(
                          "Single portable executable ready for immediate launch.",
                          "Eseguibile portatile singolo pronto per l'avvio immediato."
                        )
                      : tr(
                          "macOS disk image ready to copy to Applications.",
                          "Immagine disco macOS pronta per il trasferimento in Applicazioni."
                        )}
                  </p>
                </div>

                <div className="w-full p-3 rounded-[10px] bg-[#17191f] border border-[#262932] text-[11px] font-mono text-[#9ea4b0] break-all">
                  {resolveDownloadInfo().url}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <div>
              {step > 1 && step < 4 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  className="min-h-[40px] px-3.5 rounded-[9px] border border-[#262932] bg-[#17191f] hover:bg-[#1c1e25] text-[#f1f3f5] transition-colors inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium"
                >
                  <ArrowLeft size={13} />
                  <span>{tr("Back", "Indietro")}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {step < 5 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={step === 4}
                  className={cn(
                    "min-h-[40px] px-5 rounded-[9px] font-semibold text-xs transition-colors cursor-pointer",
                    step === 4
                      ? "bg-[#1c1e25] text-[#6c727f] cursor-not-allowed"
                      : "bg-[#f1f3f5] text-[#090a0d] hover:bg-white"
                  )}
                >
                  {step === 3 ? tr("Start simulation", "Avvia simulazione") : tr("Next", "Avanti")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="min-h-[40px] px-5 rounded-[9px] bg-[#f1f3f5] text-[#090a0d] font-semibold text-xs hover:bg-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download size={14} />
                  <span>
                    {tf("Download {file}", "Scarica {file}", {
                      file: resolveDownloadInfo().filename,
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
