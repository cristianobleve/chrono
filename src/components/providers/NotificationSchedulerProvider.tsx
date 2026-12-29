"use client";

import React, { useEffect, useRef } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation, getLocalizedPriorityMeta } from "@/i18n";
import {
  sendDesktopNotification,
  playNotificationChime,
} from "@/lib/notificationService";

export const NotificationSchedulerProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { lang, tr, tf } = useTranslation();
  const issues = useLinearStore((s) => s.issues);
  const addToast = useLinearStore((s) => s.addToast);
  const setSelectedIssueId = useLinearStore((s) => s.setSelectedIssueId);
  const notifiedRemindersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    // Check every 30 seconds for due reminders and notifications
    const interval = setInterval(() => {
      if (typeof window === "undefined") return;

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];
      const currentTimeStr = now.toTimeString().slice(0, 5); // "HH:MM"
      const priorityMeta = getLocalizedPriorityMeta(lang);

      issues.forEach((issue) => {
        // Skip completed or canceled issues
        if (issue.status === "done" || issue.status === "canceled") return;

        // 1. Check Reminder Date & Time
        if (issue.reminderDate) {
          const reminderKey = `reminder-${issue.id}-${issue.reminderDate}-${issue.reminderTime || "09:00"}`;
          if (notifiedRemindersRef.current.has(reminderKey)) return;

          // Check if due
          const isToday = issue.reminderDate === todayStr;
          const isPastDate = issue.reminderDate < todayStr;
          const isTimeDue = !issue.reminderTime || issue.reminderTime <= currentTimeStr;

          if (isPastDate || (isToday && isTimeDue)) {
            notifiedRemindersRef.current.add(reminderKey);

            // Trigger sound
            playNotificationChime();

            const priorityLabel = priorityMeta[issue.priority]?.label || issue.priority.toUpperCase();
            const reminderTitle = tf("Reminder: {id}", "Promemoria: {id}", {
              id: issue.identifier,
            });

            // Trigger Desktop OS Notification
            sendDesktopNotification(reminderTitle, {
              body: `${issue.title}\n${tf("Priority: {priority}", "Priorità: {priority}", {
                priority: priorityLabel,
              })}`,
              onClick: () => {
                setSelectedIssueId(issue.id);
              },
            });

            // Trigger In-App Toast
            addToast({
              title: reminderTitle,
              description: issue.title,
              actionLabel: tr("Open Issue", "Apri Issue"),
              actionHref: `/issues`,
              type: "warning",
            });
          }
        }

        // 2. Check Due Date & Time expiration
        if (issue.dueDate) {
          const dueKey = `due-${issue.id}-${issue.dueDate}-${issue.dueTime || "18:00"}`;
          if (notifiedRemindersRef.current.has(dueKey)) return;

          const isToday = issue.dueDate === todayStr;
          const isTimeDue = issue.dueTime && issue.dueTime <= currentTimeStr;

          if (isToday && isTimeDue) {
            notifiedRemindersRef.current.add(dueKey);

            playNotificationChime();

            sendDesktopNotification(
              tf("Due now: {id}", "Scadenza raggiunta: {id}", { id: issue.identifier }),
              {
                body: tf('Task "{title}" is due now.', 'La task "{title}" è in scadenza adesso.', {
                  title: issue.title,
                }),
                onClick: () => {
                  setSelectedIssueId(issue.id);
                },
              }
            );

            addToast({
              title: tf("Task Due: {id}", "Scadenza Task: {id}", { id: issue.identifier }),
              description: tf('"{title}" is due now.', '"{title}" scade adesso.', {
                title: issue.title,
              }),
              actionLabel: tr("View Task", "Vedi Task"),
              actionHref: `/issues`,
              type: "warning",
            });
          }
        }
      });
    }, 30000);

    return () => clearInterval(interval);
  }, [issues, addToast, setSelectedIssueId, lang, tr, tf]);

  return <>{children}</>;
};
