"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  isDesktopApp,
  isAutostartEnabled,
  setAutostartEnabled,
  sendDesktopNotification,
  checkDesktopUpdate,
  downloadAndInstallDesktopUpdate,
  getDesktopRuntimeInfo,
  checkLocalConnector,
  startLocalConnector,
  stopLocalConnector,
  openLocalConnectorUi,
  type DesktopRuntimeInfo,
  type DesktopUpdateInfo,
  type LocalConnectorHealth,
} from "@/lib/desktop";
import { cn } from "@/lib/utils";
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  Monitor,
  Play,
  RefreshCw,
  Square,
} from "lucide-react";
import { useTranslation } from "@/i18n";

export interface DesktopSettingsSectionProps {
  onNotify?: (msg: string) => void;
  onConnectorStateChange?: () => void;
}

export const DesktopSettingsSection: React.FC<DesktopSettingsSectionProps> = ({
  onNotify,
  onConnectorStateChange,
}) => {
  const { tr, tf } = useTranslation();
  const [isDesktop, setIsDesktop] = useState(false);
  const [autostart, setAutostart] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<DesktopUpdateInfo | null>(null);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [runtimeInfo, setRuntimeInfo] = useState<DesktopRuntimeInfo | null>(null);
  const [connectorHealth, setConnectorHealth] = useState<LocalConnectorHealth | null>(null);
  const [connectorBusy, setConnectorBusy] = useState(false);
  const [connectorMsg, setConnectorMsg] = useState<string | null>(null);

  const refreshDesktopState = useCallback(async () => {
    if (!isDesktopApp()) return;
    const [rt, health, auto] = await Promise.all([
      getDesktopRuntimeInfo(),
      checkLocalConnector(),
      isAutostartEnabled(),
    ]);
    setRuntimeInfo(rt);
    setConnectorHealth(health);
    setAutostart(auto);
  }, []);

  useEffect(() => {
    const desktopDetected = isDesktopApp();
    setIsDesktop(desktopDetected);
    if (desktopDetected) {
      void refreshDesktopState();
    }
  }, [refreshDesktopState]);

  const handleToggleAutostart = async () => {
    const nextState = !autostart;
    const result = await setAutostartEnabled(nextState);
    setAutostart(result);
    onNotify?.(
      result
        ? tr("Autostart enabled.", "Avvio automatico abilitato.")
        : tr("Autostart disabled.", "Avvio automatico disabilitato.")
    );
  };

  const handleStartConnector = async () => {
    setConnectorBusy(true);
    setConnectorMsg(null);
    try {
      const res = await startLocalConnector();
      if (!res.ok) {
        setConnectorMsg(res.error || tr("Failed to start connector.", "Avvio connettore non riuscito."));
        return;
      }
      setTimeout(() => {
        void refreshDesktopState();
        onConnectorStateChange?.();
      }, 650);
      onNotify?.(tr("Chrono Connector started in background.", "Chrono Connector avviato in background."));
    } finally {
      setConnectorBusy(false);
    }
  };

  const handleStopConnector = async () => {
    setConnectorBusy(true);
    setConnectorMsg(null);
    try {
      await stopLocalConnector();
      setTimeout(() => {
        void refreshDesktopState();
        onConnectorStateChange?.();
      }, 400);
      onNotify?.(tr("Chrono Connector stopped.", "Chrono Connector arrestato."));
    } finally {
      setConnectorBusy(false);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatusText(null);
    try {
      const info = await checkDesktopUpdate();
      setUpdateInfo(info);
      if (!info.available) {
        setUpdateStatusText(
          tr("The application is up to date.", "L'applicazione e aggiornata all'ultima versione disponibile.")
        );
      }
    } catch {
      setUpdateStatusText(
        tr("Unable to check for updates right now.", "Impossibile verificare gli aggiornamenti al momento.")
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallUpdate = async () => {
    setInstallingUpdate(true);
    try {
      await downloadAndInstallDesktopUpdate();
    } catch {
      setUpdateStatusText(
        tr("Error while installing the update.", "Errore durante l'installazione dell'aggiornamento.")
      );
      setInstallingUpdate(false);
    }
  };

  const handleTestNotification = async () => {
    await sendDesktopNotification(
      "Chrono Desktop",
      tr("System notifications are configured properly.", "Le notifiche di sistema sono configurate correttamente.")
    );
    onNotify?.(tr("Desktop notification sent.", "Notifica desktop inviata."));
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[#f1f3f5]">
        <Monitor className="w-4 h-4 text-[#9ea4b0]" />
        <h2 className="rw-font-display text-[14px] font-semibold tracking-tight">
          {tr("Windows Desktop Application", "Applicazione Desktop Windows")}
        </h2>
      </div>

      <div className="rw-squircle-card p-5 flex flex-col gap-4 text-[12.5px]">
        {isDesktop ? (
          <>
            {/* Runtime & Bundle Info */}
            <div className="rw-squircle-tray p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-semibold text-[#f1f3f5]">
                  {tr("Bundle and Local Connector", "Pacchetto e Connettore Locale")}
                </span>
                <span className="text-[11.5px] font-mono text-[#9ea4b0] truncate">
                  {tf("Version {version} - {mode} mode", "Versione {version} - Modalita {mode}", {
                    version: runtimeInfo?.appVersion || "3.0.0",
                    mode:
                      runtimeInfo?.installMode === "full"
                        ? tr("Full (App + Connector)", "Completa (App + Connector)")
                        : tr("Dashboard Only", "Solo Dashboard"),
                  })}
                </span>
                <span className="text-[11.5px] text-[#6c727f]">
                  {!runtimeInfo?.connectorInstalled
                    ? tr(
                        "Local connector is not installed in this setup.",
                        "Connettore locale non installato in questa configurazione."
                      )
                    : connectorHealth?.reachable
                      ? tf("Running on 127.0.0.1:4789 ({mode}{queue})", "Attivo su 127.0.0.1:4789 ({mode}{queue})", {
                          mode: connectorHealth.offlineMode
                            ? tr("Local offline mode", "Modalita locale offline")
                            : tr("Cloud sync active", "Sync Cloud attivo"),
                          queue:
                            typeof connectorHealth.queuePending === "number"
                              ? tf(", queue {count}", ", coda {count}", {
                                  count: connectorHealth.queuePending,
                                })
                              : "",
                        })
                      : tr("Connector installed but stopped.", "Connettore installato ma fermo.")}
                </span>
                {connectorMsg && (
                  <span className="text-[11.5px] text-amber-300">{connectorMsg}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {runtimeInfo?.connectorInstalled &&
                  (connectorHealth?.reachable ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          openLocalConnectorUi(runtimeInfo?.connectorUrl || "http://127.0.0.1:4789")
                        }
                        className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#242730] hover:bg-[#2d313d] border border-[#323642] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{tr("Open panel (/ui)", "Apri pannello (/ui)")}</span>
                      </button>
                      <button
                        type="button"
                        disabled={connectorBusy}
                        onClick={() => void handleStopConnector()}
                        className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Square className="w-3 h-3" />
                        <span>{tr("Stop", "Ferma")}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={connectorBusy}
                      onClick={() => void handleStartConnector()}
                      className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {connectorBusy ? tr("Starting...", "Avvio...") : tr("Start Connector", "Avvia Connector")}
                      </span>
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => void refreshDesktopState()}
                  className="min-h-10 md:min-h-[30px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                  aria-label={tr("Refresh connector status", "Aggiorna stato connettore")}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tr("Refresh", "Aggiorna")}</span>
                </button>
              </div>
            </div>

            {/* Autostart */}
            <div className="px-3 py-2.5 rw-squircle-control hover:bg-white/[0.03] flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-medium text-[#f1f3f5]">{tr("Launch with Windows", "Avvio con Windows")}</span>
                <span className="text-[11.5px] text-[#9ea4b0]">
                  {tr(
                    "Launch Chrono automatically when you sign in to Windows.",
                    "Avvia Chrono automaticamente all'accesso a Windows."
                  )}
                </span>
              </div>

              <button
                onClick={handleToggleAutostart}
                type="button"
                role="switch"
                aria-checked={autostart}
                aria-label={tr("Launch with Windows", "Avvio con Windows")}
                className={cn(
                  "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                  autostart ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                )}
              >
                <span
                  className={cn(
                    "w-4 h-4 rounded-full transition-transform",
                    autostart ? "translate-x-4 bg-[#0c0d10]" : "translate-x-0 bg-[#9ea4b0]"
                  )}
                />
              </button>
            </div>

            {/* Tray and Notifications */}
            <div className="px-3 py-2.5 rw-squircle-control hover:bg-white/[0.03] flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-medium text-[#f1f3f5]">
                  {tr("System Tray", "Area di notifica (System Tray)")}
                </span>
                <span className="text-[11.5px] text-[#9ea4b0]">
                  {tr(
                    "Closing the window keeps Chrono active in the system tray.",
                    "La chiusura della finestra mantiene Chrono attivo nella barra di sistema."
                  )}
                </span>
              </div>

              <button
                onClick={handleTestNotification}
                type="button"
                className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control border border-[#323642] bg-[#17191f] hover:bg-[#242730] text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start md:self-auto"
              >
                <Bell className="w-3.5 h-3.5 text-[#9ea4b0]" />
                <span>{tr("Test notification", "Test notifica")}</span>
              </button>
            </div>

            {/* Auto-updater */}
            <div className="px-3 py-2.5 rw-squircle-control hover:bg-white/[0.03] flex flex-col gap-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-medium text-[#f1f3f5]">
                    {tr("Automatic updates", "Aggiornamenti automatici")}
                  </span>
                  <span className="text-[11.5px] text-[#9ea4b0]">
                    {tr(
                      "Check for new releases without re-downloading the installer.",
                      "Verifica la presenza di nuove release senza riscaricare l'installer."
                    )}
                  </span>
                </div>

                <button
                  onClick={handleCheckUpdate}
                  disabled={checkingUpdate || installingUpdate}
                  type="button"
                  className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control border border-[#323642] bg-[#17191f] hover:bg-[#242730] text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0 self-start md:self-auto"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5 text-[#9ea4b0]", checkingUpdate && "animate-spin")} />
                  <span>
                    {checkingUpdate ? tr("Checking...", "Controllo...") : tr("Check for updates", "Verifica aggiornamenti")}
                  </span>
                </button>
              </div>

              {updateInfo?.available && (
                <div className="rw-squircle-tray p-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-[#f1f3f5] font-medium truncate">
                      {tf("New version available: {version}", "Nuova versione disponibile: {version}", {
                        version: updateInfo.version ?? "",
                      })}
                    </span>
                  </div>

                  <button
                    onClick={handleInstallUpdate}
                    disabled={installingUpdate}
                    type="button"
                    className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {installingUpdate
                      ? tr("Installing...", "Installazione...")
                      : tr("Install and restart", "Installa e riavvia")}
                  </button>
                </div>
              )}

              {updateStatusText && !updateInfo?.available && (
                <span className="text-[11.5px] text-[#9ea4b0]">{updateStatusText}</span>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-semibold text-[#f1f3f5]">
                {tr("Browser access detected", "Accesso da browser rilevato")}
              </span>
              <span className="text-[11.5px] text-[#9ea4b0]">
                {tr(
                  "The standalone desktop version includes a local SQLite database, tray icon, offline mode, and built-in updates.",
                  "La versione desktop standalone include database SQLite locale, tray icon, modalita offline e aggiornamenti autonomi."
                )}
              </span>
            </div>
            <Link
              href="/download"
              className="min-h-10 md:min-h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold text-[12px] inline-flex items-center justify-center shrink-0 self-start md:self-auto"
            >
              {tr("Download Desktop 3.0.0", "Scarica Desktop 3.0.0")}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};
