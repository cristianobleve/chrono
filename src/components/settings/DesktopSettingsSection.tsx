"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  isDesktopApp,
  isAutostartEnabled,
  setAutostartEnabled,
  isDesktopAutoUpdateCheckEnabled,
  setDesktopAutoUpdateCheckEnabled,
  sendDesktopNotification,
  checkDesktopUpdate,
  downloadAndInstallDesktopUpdate,
  getDesktopRuntimeInfo,
  type DesktopRuntimeInfo,
  type DesktopUpdateInfo,
} from "@/lib/desktop";
import { cn } from "@/lib/utils";
import {
  Bell,
  CheckCircle2,
  Monitor,
  RefreshCw,
} from "lucide-react";
import { useTranslation } from "@/i18n";

export interface DesktopSettingsSectionProps {
  onNotify?: (msg: string) => void;
  onOpenInstanceWizard?: () => void;
}

export const DesktopSettingsSection: React.FC<DesktopSettingsSectionProps> = ({
  onNotify,
  onOpenInstanceWizard,
}) => {
  const { tr, tf } = useTranslation();
  const [isDesktop, setIsDesktop] = useState(false);
  const [autostart, setAutostart] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<DesktopUpdateInfo | null>(null);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [installProgress, setInstallProgress] = useState<number | null>(null);
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(true);
  const [runtimeInfo, setRuntimeInfo] = useState<DesktopRuntimeInfo | null>(null);

  const refreshDesktopState = useCallback(async () => {
    if (!isDesktopApp()) return;
    const [rt, auto] = await Promise.all([
      getDesktopRuntimeInfo(),
      isAutostartEnabled(),
    ]);
    setRuntimeInfo(rt);
    setAutostart(auto);
    setAutoCheckUpdates(isDesktopAutoUpdateCheckEnabled());
  }, []);

  useEffect(() => {
    const desktopDetected = isDesktopApp();
    setIsDesktop(desktopDetected);
    if (desktopDetected) {
      void refreshDesktopState();
      void checkDesktopUpdate().then((info) => {
        if (info.available) {
          setUpdateInfo(info);
        }
      });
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

  const handleToggleAutoCheckUpdates = () => {
    const nextState = !autoCheckUpdates;
    setDesktopAutoUpdateCheckEnabled(nextState);
    setAutoCheckUpdates(nextState);
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatusText(null);
    try {
      const info = await checkDesktopUpdate();
      setUpdateInfo(info);
      if (info.error) {
        setUpdateStatusText(info.error);
      } else if (!info.available) {
        setUpdateStatusText(
          tr("The application is up to date.", "L'applicazione è aggiornata all'ultima versione disponibile.")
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
    setInstallProgress(0);
    setUpdateStatusText(null);
    try {
      const installed = await downloadAndInstallDesktopUpdate((pct) => {
        setInstallProgress(pct);
      });
      if (!installed) {
        setUpdateStatusText(
          tr("No installable update package found.", "Nessun pacchetto di aggiornamento installabile trovato.")
        );
        setInstallingUpdate(false);
        setInstallProgress(null);
      }
    } catch {
      setUpdateStatusText(
        tr("Error while installing the update.", "Errore durante l'installazione dell'aggiornamento.")
      );
      setInstallingUpdate(false);
      setInstallProgress(null);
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
            {/* Runtime Info */}
            <div className="rw-squircle-tray p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-semibold text-[#f1f3f5]">
                  {tr("Desktop Runtime", "Runtime Desktop")}
                </span>
                <span className="text-[11.5px] font-mono text-[#9ea4b0] truncate">
                  {tf("Version {version} - Standalone Desktop", "Versione {version} - Desktop Standalone", {
                    version: runtimeInfo?.appVersion || "3.0.0",
                  })}
                </span>
                <span className="text-[11.5px] text-[#6c727f]">
                  {tr(
                    "Runs independently with Cloud sync or local SQLite database.",
                    "Opera in modo autonomo con sync Cloud o database SQLite locale."
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onOpenInstanceWizard && (
                  <button
                    type="button"
                    onClick={onOpenInstanceWizard}
                    className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{tr("Instance setup wizard", "Configura istanza")}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void refreshDesktopState()}
                  className="min-h-10 md:min-h-[30px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                  aria-label={tr("Refresh desktop status", "Aggiorna stato desktop")}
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
                      "Verify signed desktop releases directly from GitHub Releases.",
                      "Verifica le release desktop firmate direttamente da GitHub Releases."
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-start md:self-auto">
                  <button
                    onClick={handleToggleAutoCheckUpdates}
                    type="button"
                    role="switch"
                    aria-checked={autoCheckUpdates}
                    aria-label={tr("Check updates on startup", "Controlla aggiornamenti all'avvio")}
                    title={tr("Check on startup", "Controlla all'avvio")}
                    className={cn(
                      "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                      autoCheckUpdates ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                    )}
                  >
                    <span
                      className={cn(
                        "w-4 h-4 rounded-full transition-transform",
                        autoCheckUpdates ? "translate-x-4 bg-[#0c0d10]" : "translate-x-0 bg-[#9ea4b0]"
                      )}
                    />
                  </button>

                  <button
                    onClick={handleCheckUpdate}
                    disabled={checkingUpdate || installingUpdate}
                    type="button"
                    className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control border border-[#323642] bg-[#17191f] hover:bg-[#242730] text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={cn("w-3.5 h-3.5 text-[#9ea4b0]", checkingUpdate && "animate-spin")} />
                    <span>
                      {checkingUpdate ? tr("Checking...", "Controllo...") : tr("Check for updates", "Verifica aggiornamenti")}
                    </span>
                  </button>
                </div>
              </div>

              {updateInfo?.available && (
                <div className="rw-squircle-tray p-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-[#f1f3f5] font-medium truncate">
                        {tf("New version available: {version}", "Nuova versione disponibile: {version}", {
                          version: updateInfo.version ?? "",
                        })}
                      </span>
                    </div>
                    {updateInfo.body && (
                      <p className="text-[11.5px] text-[#9ea4b0] line-clamp-2 pl-6">
                        {updateInfo.body}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={handleInstallUpdate}
                    disabled={installingUpdate}
                    type="button"
                    className="min-h-10 md:min-h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold disabled:opacity-50 cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    {installingUpdate
                      ? installProgress !== null
                        ? tf("Downloading {pct}%...", "Download {pct}%...", { pct: installProgress })
                        : tr("Installing...", "Installazione...")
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
