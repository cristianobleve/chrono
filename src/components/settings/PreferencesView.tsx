"use client";

import React, { useEffect, useState } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { useTranslation, SupportedLanguage } from "@/i18n";
import { cn } from "@/lib/utils";
import { isDesktopApp } from "@/lib/desktop";
import { DesktopSettingsSection } from "./DesktopSettingsSection";
import { startChronoTour } from "@/lib/onboarding/chronoTour";
import {
  getNotificationPermissionStatus,
  playNotificationChime,
  requestNotificationPermission,
  sendDesktopNotification,
  type NotificationPermissionState,
} from "@/lib/notificationService";
import { Bell, Volume2 } from "lucide-react";

export const PreferencesView: React.FC = () => {
  const { preferences, updatePreferences, addToast } = useLinearStore();
  const { t, lang, setLanguage, languages } = useTranslation();
  const [desktopMode, setDesktopMode] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>("default");

  useEffect(() => {
    setDesktopMode(isDesktopApp());
    setNotifPermission(getNotificationPermissionStatus());
  }, []);

  const handleTogglePointerCursors = () => {
    updatePreferences({ usePointerCursors: !preferences.usePointerCursors });
    addToast({
      title: t.preferences.usePointerCursors,
      description: !preferences.usePointerCursors ? "Attivato" : "Disattivato",
      type: "info",
    });
  };

  const handleRequestNotifications = async () => {
    const nextPerm = await requestNotificationPermission();
    setNotifPermission(nextPerm);
    if (nextPerm === "granted") {
      playNotificationChime();
      await sendDesktopNotification("Notifiche Chrono attivate", {
        body: "Riceverai promemoria per scadenze, issue e timer Pomodoro.",
      });
      addToast({
        title: "Notifiche attive",
        description: "I promemoria di sistema sono abilitati.",
        type: "success",
      });
    } else {
      addToast({
        title: "Permesso non concesso",
        description: "Abilita le notifiche dalle impostazioni del browser per ricevere i promemoria.",
        type: "warning",
      });
    }
  };

  const handleTestNotification = async () => {
    playNotificationChime();
    await sendDesktopNotification("Test notifica Chrono", {
      body: "Audio e avvisi di sistema funzionano correttamente.",
    });
    addToast({
      title: "Notifica inviata",
      description: "Segnale acustico e notifica attivati.",
      type: "info",
    });
  };

  const languageOptions: SelectOption[] = languages.map((l) => ({
    value: l.code,
    label: l.nativeName,
  }));

  const homeViewOptions: SelectOption[] = [
    { value: "projects", label: t.projects.title },
    { value: "all_issues", label: t.issues.title },
    { value: "my_issues", label: t.nav.myIssues },
  ];

  const firstDayOptions: SelectOption[] = [
    { value: "monday", label: t.preferences.options.monday },
    { value: "sunday", label: t.preferences.options.sunday },
  ];

  const fontSizeOptions: SelectOption[] = [
    { value: "default", label: t.preferences.options.fontDefault },
    { value: "small", label: t.preferences.options.fontSmall },
    { value: "large", label: t.preferences.options.fontLarge },
  ];

  return (
    <div className="flex-1 p-5 md:p-8 w-full max-w-4xl flex flex-col gap-8 text-[#f1f3f5] select-none pb-24">
      <header className="flex flex-col gap-1 pb-2">
        <h1 className="rw-font-display text-xl md:text-2xl font-semibold text-[#f1f3f5] tracking-tight">
          Preferenze
        </h1>
        <p className="text-[12.5px] text-[#9ea4b0]">
          Personalizza lingua, vista iniziale, calendario, notifiche e aspetto dell&apos;interfaccia.
        </p>
      </header>

      {/* General Section */}
      <section className="flex flex-col gap-3">
        <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5]">
          Esperienza e Navigazione
        </h2>

        <div className="rw-squircle-card p-3 flex flex-col gap-1 text-[12.5px]">
          <div className="p-3 rw-squircle-control hover:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-medium text-[#f1f3f5]">{t.preferences.languageLabel}</span>
              <span className="text-[11.5px] text-[#9ea4b0]">{t.preferences.languageDesc}</span>
            </div>
            <LinearSelect
              options={languageOptions}
              value={lang}
              onChange={(val) => {
                setLanguage(val as SupportedLanguage);
                addToast({ title: t.preferences.languageUpdatedToast, type: "info" });
              }}
              searchable={false}
              align="right"
            />
          </div>

          <div className="p-3 rw-squircle-control hover:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-medium text-[#f1f3f5]">{t.preferences.defaultHomeView}</span>
              <span className="text-[11.5px] text-[#9ea4b0]">{t.preferences.defaultHomeViewDesc}</span>
            </div>
            <LinearSelect
              options={homeViewOptions}
              value={preferences.defaultHomeView === "agent" ? "projects" : preferences.defaultHomeView}
              onChange={(val) => {
                updatePreferences({ defaultHomeView: val as "projects" | "all_issues" | "my_issues" });
                addToast({ title: t.preferences.defaultHomeView, type: "info" });
              }}
              align="right"
            />
          </div>

          <div className="p-3 rw-squircle-control hover:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-medium text-[#f1f3f5]">{t.preferences.firstDayOfWeek}</span>
              <span className="text-[11.5px] text-[#9ea4b0]">{t.preferences.firstDayOfWeekDesc}</span>
            </div>
            <LinearSelect
              options={firstDayOptions}
              value={preferences.firstDayOfWeek}
              onChange={(val) => {
                updatePreferences({ firstDayOfWeek: val as "sunday" | "monday" });
                addToast({ title: t.preferences.firstDayOfWeek, type: "info" });
              }}
              align="right"
            />
          </div>

          <div className="p-3 rw-squircle-control hover:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-medium text-[#f1f3f5]">{t.preferences.fontSize}</span>
              <span className="text-[11.5px] text-[#9ea4b0]">{t.preferences.fontSizeDesc}</span>
            </div>
            <LinearSelect
              options={fontSizeOptions}
              value={preferences.fontSize}
              onChange={(val) => {
                updatePreferences({ fontSize: val as "default" | "small" | "large" });
                addToast({ title: t.preferences.fontSize, type: "info" });
              }}
              align="right"
            />
          </div>

          <div className="p-3 rw-squircle-control hover:bg-white/[0.03] flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-medium text-[#f1f3f5]">{t.preferences.usePointerCursors}</span>
              <span className="text-[11.5px] text-[#9ea4b0]">{t.preferences.usePointerCursorsDesc}</span>
            </div>
            <button
              onClick={handleTogglePointerCursors}
              type="button"
              role="switch"
              aria-checked={preferences.usePointerCursors}
              aria-label={t.preferences.usePointerCursors}
              className={cn(
                "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                preferences.usePointerCursors ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
              )}
            >
              <span
                className={cn(
                  "w-4 h-4 rounded-full transition-transform",
                  preferences.usePointerCursors ? "translate-x-4 bg-[#0c0d10]" : "translate-x-0 bg-[#9ea4b0]"
                )}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Notifications & Audio */}
      <section className="flex flex-col gap-3">
        <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5]">
          Notifiche e Promemoria
        </h2>

        <div className="rw-squircle-tray p-4 md:px-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between text-[12.5px]">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-medium text-[#f1f3f5]">Avvisi di sistema e segnale acustico</span>
            <span className="text-[11.5px] text-[#9ea4b0]">
              Stato attuale:{" "}
              <span className="text-[#f1f3f5] font-medium">
                {notifPermission === "granted"
                  ? "Abilitate"
                  : notifPermission === "denied"
                    ? "Bloccate dal browser"
                    : notifPermission === "unsupported"
                      ? "Non supportate in questo browser"
                      : "Da autorizzare"}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notifPermission !== "granted" && notifPermission !== "unsupported" && (
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="min-h-10 md:min-h-[34px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold text-[12px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Abilita notifiche</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTestNotification}
              className="min-h-10 md:min-h-[34px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-[#d4d8e0] hover:text-[#f1f3f5] font-medium text-[12px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#9ea4b0]" />
              <span>Test notifica e audio</span>
            </button>
          </div>
        </div>
      </section>

      {/* Onboarding Tour */}
      <section className="flex flex-col gap-3">
        <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5]">
          Guida rapida
        </h2>
        <div className="rw-squircle-tray p-4 md:px-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between text-[12.5px]">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-medium text-[#f1f3f5]">Tour introduttivo</span>
            <span className="text-[11.5px] text-[#9ea4b0]">
              Ripercorri navigazione, viste operative e scorciatoie da tastiera (Cmd/Ctrl+K, C).
            </span>
          </div>
          <button
            type="button"
            onClick={() => startChronoTour({ force: true })}
            className="min-h-10 md:min-h-[34px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-[#f1f3f5] font-medium text-[12px] transition-colors cursor-pointer shrink-0 self-start md:self-auto"
          >
            Avvia tour
          </button>
        </div>
      </section>

      {/* Desktop App Configuration shown only inside Tauri Desktop */}
      {desktopMode && <DesktopSettingsSection />}
    </div>
  );
};
