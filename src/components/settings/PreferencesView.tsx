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
    { value: "agent", label: "Chrono Agent" },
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
    <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-10 text-ink select-none pb-24">
      <header className="flex flex-col gap-1 border-b border-white/10 pb-5">
        <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
          Preferenze
        </h1>
        <p className="text-xs text-zinc-400">
          Personalizza lingua, vista iniziale, calendario, notifiche e aspetto dell'interfaccia.
        </p>
      </header>

      {/* General Section */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-white">Esperienza e Navigazione</h2>

        <div className="rounded-[12px] bg-[#101014] border border-white/10 divide-y divide-white/10 text-xs">
          {/* Language */}
          <div className="p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-white">{t.preferences.languageLabel}</span>
              <span className="text-xs text-zinc-400">{t.preferences.languageDesc}</span>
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

          {/* Default home view */}
          <div className="p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-white">{t.preferences.defaultHomeView}</span>
              <span className="text-xs text-zinc-400">{t.preferences.defaultHomeViewDesc}</span>
            </div>
            <LinearSelect
              options={homeViewOptions}
              value={preferences.defaultHomeView}
              onChange={(val) => {
                updatePreferences({ defaultHomeView: val as "agent" | "projects" | "all_issues" | "my_issues" });
                addToast({ title: t.preferences.defaultHomeView, type: "info" });
              }}
              align="right"
            />
          </div>

          {/* First day of the week */}
          <div className="p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-white">{t.preferences.firstDayOfWeek}</span>
              <span className="text-xs text-zinc-400">{t.preferences.firstDayOfWeekDesc}</span>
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

          {/* Font size */}
          <div className="p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-white">{t.preferences.fontSize}</span>
              <span className="text-xs text-zinc-400">{t.preferences.fontSizeDesc}</span>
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

          {/* Pointer cursors */}
          <div className="p-4 md:px-5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-white">{t.preferences.usePointerCursors}</span>
              <span className="text-xs text-zinc-400">{t.preferences.usePointerCursorsDesc}</span>
            </div>
            <button
              onClick={handleTogglePointerCursors}
              type="button"
              role="switch"
              aria-checked={preferences.usePointerCursors}
              aria-label={t.preferences.usePointerCursors}
              className={cn(
                "w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5 cursor-pointer shrink-0",
                preferences.usePointerCursors ? "bg-white" : "bg-zinc-900 border border-white/10"
              )}
            >
              <div
                className={cn(
                  "w-5 h-5 rounded-full transition-transform duration-200",
                  preferences.usePointerCursors ? "translate-x-5 bg-zinc-950" : "translate-x-0 bg-white"
                )}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Notifications & Audio */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-white">Notifiche e Promemoria</h2>

        <div className="rounded-[12px] bg-[#101014] border border-white/10 p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-white">Avvisi di sistema e segnale acustico</span>
            <span className="text-xs text-zinc-400">
              Stato attuale:{" "}
              <span className="text-zinc-200 font-medium">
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

          <div className="flex items-center gap-2 shrink-0">
            {notifPermission !== "granted" && notifPermission !== "unsupported" && (
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="h-9 px-3.5 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Abilita notifiche</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTestNotification}
              className="h-9 px-3.5 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-zinc-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Test notifica e audio</span>
            </button>
          </div>
        </div>
      </section>

      {/* Onboarding Tour */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-white">Guida rapida</h2>
        <div className="rounded-[12px] bg-[#101014] border border-white/10 p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-white">Tour introduttivo</span>
            <span className="text-xs text-zinc-400">
              Ripercorri navigazione, viste operative e scorciatoie da tastiera (`Cmd/Ctrl+K`, `C`).
            </span>
          </div>
          <button
            type="button"
            onClick={() => startChronoTour({ force: true })}
            className="h-9 px-3.5 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-white font-medium text-xs transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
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
