"use client";

import React, { useState, useEffect, useMemo } from "react";
import { IssueRecurrence } from "@/types";
import {
  Calendar,
  Clock,
  Repeat,
  Bell,
  Check,
  X,
  Sparkles,
  Volume2,
  CalendarDays,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { cn } from "@/lib/utils";
import { CronJobBuilder } from "./CronJobBuilder";
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendDesktopNotification,
  playNotificationChime,
  NotificationPermissionState,
} from "@/lib/notificationService";
import { useLinearStore } from "@/store/useLinearStore";
import { DateTimePicker } from "@/components/ui/DateTimePicker";
import { useTranslation } from "@/i18n";

interface RecurrenceReminderPickerProps {
  dueDate: string | null;
  dueTime?: string | null;
  reminderDate?: string | null;
  reminderTime?: string | null;
  recurrence?: IssueRecurrence;
  recurrenceDays?: number[];
  cronExpression?: string | null;
  cronHumanReadable?: string | null;
  onChange: (data: {
    dueDate: string | null;
    dueTime?: string | null;
    reminderDate?: string | null;
    reminderTime?: string | null;
    recurrence?: IssueRecurrence;
    recurrenceDays?: number[];
    cronExpression?: string | null;
    cronHumanReadable?: string | null;
  }) => void;
}

export const RecurrenceReminderPicker: React.FC<RecurrenceReminderPickerProps> = ({
  dueDate,
  dueTime = "",
  reminderDate = "",
  reminderTime = "",
  recurrence = "none",
  recurrenceDays = [],
  cronExpression = null,
  cronHumanReadable = null,
  onChange,
}) => {
  const { t, isIt, tr } = useTranslation();
  const preferences = useLinearStore((s) => s.preferences);
  const isSundayFirst = preferences?.firstDayOfWeek === "sunday";

  const weekdays = useMemo(() => {
    const localized = isIt
      ? [
          { day: 0, label: "D", full: "Dom" },
          { day: 1, label: "L", full: "Lun" },
          { day: 2, label: "M", full: "Mar" },
          { day: 3, label: "M", full: "Mer" },
          { day: 4, label: "G", full: "Gio" },
          { day: 5, label: "V", full: "Ven" },
          { day: 6, label: "S", full: "Sab" },
        ]
      : [
          { day: 0, label: "S", full: "Sun" },
          { day: 1, label: "M", full: "Mon" },
          { day: 2, label: "T", full: "Tue" },
          { day: 3, label: "W", full: "Wed" },
          { day: 4, label: "T", full: "Thu" },
          { day: 5, label: "F", full: "Fri" },
          { day: 6, label: "S", full: "Sat" },
        ];
    if (isSundayFirst) return localized;
    return [...localized.slice(1), localized[0]];
  }, [isSundayFirst, isIt]);

  const [selectedDueDate, setSelectedDueDate] = useState<string>(dueDate || "");
  const [selectedDueTime, setSelectedDueTime] = useState<string>(dueTime || "");
  const [selectedReminderDate, setSelectedReminderDate] = useState<string>(reminderDate || "");
  const [selectedReminderTime, setSelectedReminderTime] = useState<string>(reminderTime || "");
  const [selectedRecurrence, setSelectedRecurrence] = useState<IssueRecurrence>(recurrence || "none");
  const [selectedDays, setSelectedDays] = useState<number[]>(recurrenceDays || []);
  const [currentCron, setCurrentCron] = useState<string>(cronExpression || "0 9 * * 1-5");
  const [currentCronText, setCurrentCronText] = useState<string>(
    cronHumanReadable || tr("Weekdays at 09:00", "Giorni lavorativi alle 09:00")
  );

  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>("default");
  const addToast = useLinearStore((s) => s.addToast);

  useEffect(() => {
    setNotifPermission(getNotificationPermissionStatus());
  }, []);

  const handleRequestPermission = async () => {
    const res = await requestNotificationPermission();
    setNotifPermission(res);
    if (res === "granted") {
      playNotificationChime();
      sendDesktopNotification(tr("Chrono Notifications Enabled", "Notifiche Chrono Attivate"), {
        body: tr(
          "You will receive desktop sound alerts for your issue deadlines and reminders.",
          "Riceverai avvisi desktop sonori per scadenze e promemoria delle tue issue."
        ),
      });
      addToast({
        title: tr("Desktop Notifications Enabled", "Notifiche Desktop Abilitate"),
        description: tr(
          "You will receive sound alerts and system popups for deadlines",
          "Riceverai avvisi sonori e popup di sistema per le tue scadenze"
        ),
        type: "success",
      });
    } else if (res === "denied") {
      addToast({
        title: tr("Notification Permission Denied", "Permesso Notifiche Rifiutato"),
        description: tr(
          "Enable notifications from your browser settings (lock icon)",
          "Abilita le notifiche dalle impostazioni del browser (icona del lucchetto)"
        ),
        type: "warning",
      });
    }
  };

  const handleTestNotification = () => {
    playNotificationChime();
    sendDesktopNotification(tr("Chrono Notification Test", "Test Notifica Chrono"), {
      body: tr(
        "The Chrono notification engine is active and working.",
        "Il motore di notifica di Chrono è perfettamente attivo e funzionante."
      ),
    });
    addToast({
      title: tr("Notification Sent", "Notifica Inviata"),
      description: tr(
        "Audio chime played and desktop alert displayed",
        "Audio chime riprodotto e popup desktop mostrato"
      ),
      type: "info",
    });
  };

  // Quick Preset Helper for Due Date
  const applyQuickDueDate = (offsetDays: number, timeStr: string = "18:00") => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const dateStr = d.toISOString().split("T")[0];

    setSelectedDueDate(dateStr);
    setSelectedDueTime(timeStr);

    onChange({
      dueDate: dateStr,
      dueTime: timeStr,
      reminderDate: selectedReminderDate,
      reminderTime: selectedReminderTime,
      recurrence: selectedRecurrence,
      recurrenceDays: selectedDays,
      cronExpression: currentCron,
      cronHumanReadable: currentCronText,
    });
  };

  // Quick Preset Helper for Reminder
  const applyQuickReminder = (offsetHours: number) => {
    const d = new Date();
    d.setHours(d.getHours() + offsetHours);
    const dateStr = d.toISOString().split("T")[0];
    const timeStr = d.toTimeString().slice(0, 5);

    setSelectedReminderDate(dateStr);
    setSelectedReminderTime(timeStr);

    onChange({
      dueDate: selectedDueDate,
      dueTime: selectedDueTime,
      reminderDate: dateStr,
      reminderTime: timeStr,
      recurrence: selectedRecurrence,
      recurrenceDays: selectedDays,
      cronExpression: currentCron,
      cronHumanReadable: currentCronText,
    });
  };

  const clearDueDate = () => {
    setSelectedDueDate("");
    setSelectedDueTime("");
    onChange({
      dueDate: null,
      dueTime: null,
      reminderDate: selectedReminderDate,
      reminderTime: selectedReminderTime,
      recurrence: selectedRecurrence,
      recurrenceDays: selectedDays,
      cronExpression: currentCron,
      cronHumanReadable: currentCronText,
    });
  };

  const clearReminder = () => {
    setSelectedReminderDate("");
    setSelectedReminderTime("");
    onChange({
      dueDate: selectedDueDate,
      dueTime: selectedDueTime,
      reminderDate: null,
      reminderTime: null,
      recurrence: selectedRecurrence,
      recurrenceDays: selectedDays,
      cronExpression: currentCron,
      cronHumanReadable: currentCronText,
    });
  };

  const handleToggleDay = (day: number) => {
    const updated = selectedDays.includes(day)
      ? selectedDays.filter((d) => d !== day)
      : [...selectedDays, day];
    setSelectedDays(updated);
    onChange({
      dueDate: selectedDueDate || null,
      dueTime: selectedDueTime || null,
      reminderDate: selectedReminderDate || null,
      reminderTime: selectedReminderTime || null,
      recurrence: selectedRecurrence,
      recurrenceDays: updated,
      cronExpression: currentCron,
      cronHumanReadable: currentCronText,
    });
  };

  const recurrenceOptions: SelectOption[] = [
    { value: "none", label: t.issueDrawer.noRecurrence },
    { value: "daily", label: t.issueDrawer.daily },
    { value: "weekly", label: t.issueDrawer.weeklyChosen },
    { value: "monthly", label: t.issueDrawer.monthly },
    { value: "custom", label: t.issueDrawer.customCron },
  ];

  return (
    <div className="flex flex-col gap-4 text-xs select-none">
      {/* Notification Status */}
      <div className="flex items-center justify-between gap-2 p-2 rounded-[6px] bg-zinc-900 border border-white/5">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
          <span className="text-[11px] font-medium text-zinc-400">
            {notifPermission === "granted"
              ? tr("Notifications enabled", "Notifiche attive")
              : notifPermission === "denied"
              ? tr("Notifications blocked", "Notifiche bloccate")
              : tr("Notifications not enabled", "Notifiche non abilitate")}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {notifPermission === "granted" ? (
            <button
              type="button"
              onClick={handleTestNotification}
              className="flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-zinc-800 text-zinc-400 hover:text-white transition-colors text-[10px] cursor-pointer"
              title={tr("Test notification sound", "Test suono di notifica")}
            >
              <Volume2 className="w-3 h-3" />
              <span>{tr("Test", "Test")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestPermission}
              className="flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-white/10 hover:bg-white/20 text-white transition-colors text-[10px] font-semibold cursor-pointer"
            >
              <Bell className="w-3 h-3" />
              <span>{tr("Enable", "Abilita")}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* ========================================================================= */}
        {/* 1. DUE DATE & TIME */}
        {/* ========================================================================= */}
        <div className="flex flex-col gap-2.5 p-3 rounded-[8px] bg-zinc-900/60 border border-white/10">
          <div className="flex items-center justify-between text-white font-semibold">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>{t.issueDrawer.dueDate}</span>
            </div>
            {selectedDueDate && (
              <button
                type="button"
                onClick={clearDueDate}
                className="text-[10px] text-zinc-500 hover:text-rose-400 transition-colors flex items-center gap-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{t.issueDrawer.remove}</span>
              </button>
            )}
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => applyQuickDueDate(0, "18:00")}
              className="px-2 py-0.5 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/5 transition-colors cursor-pointer"
            >
              {t.issueDrawer.today}
            </button>
            <button
              type="button"
              onClick={() => applyQuickDueDate(1, "18:00")}
              className="px-2 py-0.5 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/5 transition-colors cursor-pointer"
            >
              {t.issueDrawer.tomorrow}
            </button>
            <button
              type="button"
              onClick={() => applyQuickDueDate(7, "18:00")}
              className="px-2 py-0.5 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/5 transition-colors cursor-pointer"
            >
              {t.issueDrawer.plusWeek}
            </button>
          </div>

          {/* Clean styled input row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono text-zinc-500">{tr("Date", "Giorno")}</span>
              <DateTimePicker
                mode="date"
                value={selectedDueDate}
                onChange={(value) => {
                  setSelectedDueDate(value);
                  onChange({
                    dueDate: value || null,
                    dueTime: selectedDueTime,
                    reminderDate: selectedReminderDate,
                    reminderTime: selectedReminderTime,
                    recurrence: selectedRecurrence,
                    recurrenceDays: selectedDays,
                    cronExpression: currentCron,
                    cronHumanReadable: currentCronText,
                  });
                }}
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono text-zinc-500">{tr("Time", "Orario")}</span>
              <DateTimePicker
                mode="time"
                value={selectedDueTime}
                onChange={(value) => {
                  setSelectedDueTime(value);
                  onChange({
                    dueDate: selectedDueDate,
                    dueTime: value,
                    reminderDate: selectedReminderDate,
                    reminderTime: selectedReminderTime,
                    recurrence: selectedRecurrence,
                    recurrenceDays: selectedDays,
                    cronExpression: currentCron,
                    cronHumanReadable: currentCronText,
                  });
                }}
              />
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. REMINDER & ALERT */}
        {/* ========================================================================= */}
        <div className="flex flex-col gap-2.5 p-3 rounded-[8px] bg-zinc-900/60 border border-white/10">
          <div className="flex items-center justify-between text-white font-semibold">
            <div className="flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-zinc-400" />
              <span>{t.issueDrawer.reminder}</span>
            </div>
            {selectedReminderDate && (
              <button
                type="button"
                onClick={clearReminder}
                className="text-[10px] text-zinc-500 hover:text-rose-400 transition-colors flex items-center gap-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{t.issueDrawer.remove}</span>
              </button>
            )}
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => applyQuickReminder(1)}
              className="px-2 py-0.5 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/5 transition-colors cursor-pointer"
            >
              {tr("In 1 hour", "Tra 1 ora")}
            </button>
            <button
              type="button"
              onClick={() => applyQuickReminder(3)}
              className="px-2 py-0.5 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/5 transition-colors cursor-pointer"
            >
              {tr("In 3 hours", "Tra 3 ore")}
            </button>
            <button
              type="button"
              onClick={() => applyQuickReminder(24)}
              className="px-2 py-0.5 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/5 transition-colors cursor-pointer"
            >
              {t.issueDrawer.tomorrow}
            </button>
          </div>

          {/* Clean styled input row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono text-zinc-500">{tr("Alert Date", "Data Avviso")}</span>
              <DateTimePicker
                mode="date"
                value={selectedReminderDate}
                accent="amber"
                onChange={(value) => {
                  setSelectedReminderDate(value);
                  onChange({
                    dueDate: selectedDueDate,
                    dueTime: selectedDueTime,
                    reminderDate: value || null,
                    reminderTime: selectedReminderTime,
                    recurrence: selectedRecurrence,
                    recurrenceDays: selectedDays,
                    cronExpression: currentCron,
                    cronHumanReadable: currentCronText,
                  });
                }}
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono text-zinc-500">{tr("Alert Time", "Orario Avviso")}</span>
              <DateTimePicker
                mode="time"
                value={selectedReminderTime}
                accent="amber"
                onChange={(value) => {
                  setSelectedReminderTime(value);
                  onChange({
                    dueDate: selectedDueDate,
                    dueTime: selectedDueTime,
                    reminderDate: selectedReminderDate,
                    reminderTime: value,
                    recurrence: selectedRecurrence,
                    recurrenceDays: selectedDays,
                    cronExpression: currentCron,
                    cronHumanReadable: currentCronText,
                  });
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. RECURRENCE & CRON JOB CONVERTER */}
      {/* ========================================================================= */}
      <div className="flex flex-col gap-3 p-3.5 rounded-[12px] bg-zinc-950 border border-white/10">
        <div className="flex items-center justify-between text-white font-semibold">
          <div className="flex items-center gap-2">
            <Repeat className="w-3.5 h-3.5 text-zinc-400" />
            <span>{tr("Automatic Task Recurrence", "Ripetitività Automatica Task")}</span>
          </div>

          {selectedRecurrence === "custom" && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-white border border-white/20 font-bold">
              {tr("Cron Engine Active", "Cron Engine Attivo")}
            </span>
          )}
        </div>

        <LinearSelect
          options={recurrenceOptions}
          value={selectedRecurrence}
          onChange={(val) => {
            const nextRec = val as IssueRecurrence;
            setSelectedRecurrence(nextRec);
            onChange({
              dueDate: selectedDueDate,
              dueTime: selectedDueTime,
              reminderDate: selectedReminderDate,
              reminderTime: selectedReminderTime,
              recurrence: nextRec,
              recurrenceDays: selectedDays,
              cronExpression: currentCron,
              cronHumanReadable: currentCronText,
            });
          }}
          triggerClassName="w-full justify-between py-2 px-3 bg-zinc-900 border-white/10 text-xs text-white"
        />

        {/* Weekday Selection Pills if Weekly */}
        {selectedRecurrence === "weekly" && (
          <div className="flex flex-col gap-2 p-3 rounded-[10px] bg-zinc-900/60 border border-white/5">
            <span className="text-[10px] font-mono text-zinc-400 uppercase">
              {tr("Weekly Repeat Days", "Giorni di Ripetizione Settimanale")}
            </span>
            <div className="flex items-center justify-between gap-1.5">
              {weekdays.map((wd) => {
                const isSelected = selectedDays.includes(wd.day);
                return (
                  <button
                    key={wd.day}
                    type="button"
                    onClick={() => handleToggleDay(wd.day)}
                    className={cn(
                      "flex-1 h-8 rounded-[8px] font-bold text-xs flex items-center justify-center transition-all cursor-pointer",
                      isSelected
                        ? "bg-white text-zinc-950 font-bold shadow-sm"
                        : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-white/5"
                    )}
                    title={wd.full}
                  >
                    {wd.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* CRON JOB BUILDER & CONVERTER if "custom" */}
        {selectedRecurrence === "custom" && (
          <div className="mt-1">
            <CronJobBuilder
              initialCron={currentCron}
              onChange={(newCron, newHuman) => {
                setCurrentCron(newCron);
                setCurrentCronText(newHuman);
                onChange({
                  dueDate: selectedDueDate,
                  dueTime: selectedDueTime,
                  reminderDate: selectedReminderDate,
                  reminderTime: selectedReminderTime,
                  recurrence: "custom",
                  recurrenceDays: selectedDays,
                  cronExpression: newCron,
                  cronHumanReadable: newHuman,
                });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
