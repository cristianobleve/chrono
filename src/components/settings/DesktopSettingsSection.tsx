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

export interface DesktopSettingsSectionProps {
  onNotify?: (msg: string) => void;
  onConnectorStateChange?: () => void;
}

export const DesktopSettingsSection: React.FC<DesktopSettingsSectionProps> = ({
  onNotify,
  onConnectorStateChange,
}) => {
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
    onNotify?.(result ? "Avvio automatico abilitato." : "Avvio automatico disabilitato.");
  };

  const handleStartConnector = async () => {
    setConnectorBusy(true);
    setConnectorMsg(null);
    try {
      const res = await startLocalConnector();
      if (!res.ok) {
        setConnectorMsg(res.error || "Avvio connettore non riuscito.");
        return;
      }
      setTimeout(() => {
        void refreshDesktopState();
        onConnectorStateChange?.();
      }, 650);
      onNotify?.("Chrono Connector avviato in background.");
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
      onNotify?.("Chrono Connector arrestato.");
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
        setUpdateStatusText("L'applicazione e aggiornata all'ultima versione disponibile.");
      }
    } catch {
      setUpdateStatusText("Impossibile verificare gli aggiornamenti al momento.");
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallUpdate = async () => {
    setInstallingUpdate(true);
    try {
      await downloadAndInstallDesktopUpdate();
    } catch {
      setUpdateStatusText("Errore durante l'installazione dell'aggiornamento.");
      setInstallingUpdate(false);
    }
  };

  const handleTestNotification = async () => {
    await sendDesktopNotification(
      "Chrono Desktop",
      "Le notifiche di sistema sono configurate correttamente."
    );
    onNotify?.("Notifica desktop inviata.");
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[#f1f3f5]">
        <Monitor className="w-4 h-4 text-[#9ea4b0]" />
        <h2 className="rw-font-display text-[14px] font-semibold tracking-tight">
          Applicazione Desktop Windows
        </h2>
      </div>

      <div className="rw-squircle-card p-5 flex flex-col gap-4 text-[12.5px]">
        {isDesktop ? (
          <>
            {/* Runtime & Bundle Info */}
            <div className="rw-squircle-tray p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-semibold text-[#f1f3f5]">
                  Pacchetto e Connettore Locale
                </span>
                <span className="text-[11.5px] font-mono text-[#9ea4b0] truncate">
                  Versione {runtimeInfo?.appVersion || "3.0.0"} - Modalita{" "}
                  {runtimeInfo?.installMode === "full"
                    ? "Completa (App + Connector)"
                    : "Solo Dashboard"}
                </span>
                <span className="text-[11.5px] text-[#6c727f]">
                  {!runtimeInfo?.connectorInstalled
                    ? "Connettore locale non installato in questa configurazione."
                    : connectorHealth?.reachable
                      ? `Attivo su 127.0.0.1:4789 (${
                          connectorHealth.offlineMode ? "Modalita locale offline" : "Sync Cloud attivo"
                        }${
                          typeof connectorHealth.queuePending === "number"
                            ? `, coda ${connectorHealth.queuePending}`
                            : ""
                        })`
                      : "Connettore installato ma fermo."}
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
                        <span>Apri pannello (/ui)</span>
                      </button>
                      <button
                        type="button"
                        disabled={connectorBusy}
                        onClick={() => void handleStopConnector()}
                        className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Square className="w-3 h-3" />
                        <span>Ferma</span>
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
                      <span>{connectorBusy ? "Avvio..." : "Avvia Connector"}</span>
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => void refreshDesktopState()}
                  className="min-h-10 md:min-h-[30px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                  aria-label="Aggiorna stato connettore"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Aggiorna</span>
                </button>
              </div>
            </div>

            {/* Autostart */}
            <div className="px-3 py-2.5 rw-squircle-control hover:bg-white/[0.03] flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-medium text-[#f1f3f5]">Avvio con Windows</span>
                <span className="text-[11.5px] text-[#9ea4b0]">
                  Avvia Chrono automaticamente all&apos;accesso a Windows.
                </span>
              </div>

              <button
                onClick={handleToggleAutostart}
                type="button"
                role="switch"
                aria-checked={autostart}
                aria-label="Avvio con Windows"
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
                <span className="font-medium text-[#f1f3f5]">Area di notifica (System Tray)</span>
                <span className="text-[11.5px] text-[#9ea4b0]">
                  La chiusura della finestra mantiene Chrono attivo nella barra di sistema.
                </span>
              </div>

              <button
                onClick={handleTestNotification}
                type="button"
                className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control border border-[#323642] bg-[#17191f] hover:bg-[#242730] text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start md:self-auto"
              >
                <Bell className="w-3.5 h-3.5 text-[#9ea4b0]" />
                <span>Test notifica</span>
              </button>
            </div>

            {/* Auto-updater */}
            <div className="px-3 py-2.5 rw-squircle-control hover:bg-white/[0.03] flex flex-col gap-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-medium text-[#f1f3f5]">Aggiornamenti automatici</span>
                  <span className="text-[11.5px] text-[#9ea4b0]">
                    Verifica la presenza di nuove release senza riscaricare l&apos;installer.
                  </span>
                </div>

                <button
                  onClick={handleCheckUpdate}
                  disabled={checkingUpdate || installingUpdate}
                  type="button"
                  className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control border border-[#323642] bg-[#17191f] hover:bg-[#242730] text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0 self-start md:self-auto"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5 text-[#9ea4b0]", checkingUpdate && "animate-spin")} />
                  <span>{checkingUpdate ? "Controllo..." : "Verifica aggiornamenti"}</span>
                </button>
              </div>

              {updateInfo?.available && (
                <div className="rw-squircle-tray p-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-[#f1f3f5] font-medium truncate">
                      Nuova versione disponibile: {updateInfo.version}
                    </span>
                  </div>

                  <button
                    onClick={handleInstallUpdate}
                    disabled={installingUpdate}
                    type="button"
                    className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {installingUpdate ? "Installazione..." : "Installa e riavvia"}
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
              <span className="font-semibold text-[#f1f3f5]">Accesso da browser rilevato</span>
              <span className="text-[11.5px] text-[#9ea4b0]">
                La versione desktop standalone include database SQLite locale, tray icon, modalita offline e aggiornamenti autonomi.
              </span>
            </div>
            <Link
              href="/download"
              className="min-h-10 md:min-h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold text-[12px] inline-flex items-center justify-center shrink-0 self-start md:self-auto"
            >
              Scarica Desktop 3.0.0
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};
