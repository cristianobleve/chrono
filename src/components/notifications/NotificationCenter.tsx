"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  Check,
  Loader2,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { apiFetch, getCloudConfig, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { useLinearStore } from "@/store/useLinearStore";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import type { TranslationDictionary } from "@/i18n";

interface NotificationMetadata {
  invitation_id?: string;
  workspace_id?: string;
  role?: string;
  token?: string;
}

interface NotificationItem {
  id: string;
  type?: string;
  title: string;
  body?: string | null;
  href?: string | null;
  metadata?: NotificationMetadata | null;
  read_at?: string | null;
  created_at: string;
}

function formatRelativeTime(
  dateString: string,
  t: TranslationDictionary["notifications"],
  isIt: boolean
): string {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMin < 1) return t.justNow;
    if (diffMin < 60) return `${diffMin}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays === 1) return t.yesterday;
    if (diffDays < 7) return `${diffDays}d`;
    return date.toLocaleDateString(isIt ? "it-IT" : "en-US", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return dateString;
  }
}

function formatDueDateLabel(
  dueDate: string,
  todayStr: string,
  isIt: boolean
): { label: string; isOverdue: boolean } {
  if (dueDate < todayStr) {
    return { label: isIt ? "Scaduta" : "Overdue", isOverdue: true };
  }
  if (dueDate === todayStr) {
    return { label: isIt ? "Oggi" : "Today", isOverdue: false };
  }
  return { label: dueDate, isOverdue: false };
}

export function NotificationCenter() {
  const { t, tr, isIt } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const issues = useLinearStore((s) => s.issues);
  const currentWorkspaceId = useLinearStore((s) => s.currentWorkspaceId);
  const setSelectedIssueId = useLinearStore((s) => s.setSelectedIssueId);
  const pullFromSupabase = useLinearStore((s) => s.pullFromSupabase);
  const addToast = useLinearStore((s) => s.addToast);

  const todayStr = new Date().toISOString().split("T")[0];

  const dueReminders = useMemo(() => {
    return issues
      .filter((issue) => {
        if (currentWorkspaceId && issue.workspaceId !== currentWorkspaceId) return false;
        if (issue.status === "done" || issue.status === "canceled") return false;
        const dueHit = Boolean(issue.dueDate && issue.dueDate <= todayStr);
        const reminderHit = Boolean(issue.reminderDate && issue.reminderDate <= todayStr);
        return dueHit || reminderHit;
      })
      .sort((a, b) => (a.dueDate || a.reminderDate || "").localeCompare(b.dueDate || b.reminderDate || ""))
      .slice(0, 4);
  }, [issues, currentWorkspaceId, todayStr]);

  const load = async () => {
    try {
      if (getCloudConfig().mode === "local" || !hasRemoteApiBackend()) {
        setItems([]);
        setUnread(0);
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const response = await apiFetch("/api/notifications", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      setItems(data.notifications || []);
      setUnread(data.unread || 0);
    } catch (err) {
      console.error("[Notifications] Load error:", err);
    }
  };

  useEffect(() => {
    void load();

    const handleRealtime = () => {
      void load();
    };

    window.addEventListener("chrono:notifications-changed", handleRealtime);
    window.addEventListener("chrono:invitations-changed", handleRealtime);
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        void load();
      }
    }, 60000);

    return () => {
      window.removeEventListener("chrono:notifications-changed", handleRealtime);
      window.removeEventListener("chrono:invitations-changed", handleRealtime);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const markSingleRead = async (item: NotificationItem) => {
    if (item.read_at) return;
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry
      )
    );
    setUnread((u) => Math.max(0, u - 1));

    if (getCloudConfig().mode === "local" || !hasRemoteApiBackend()) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    await apiFetch("/api/notifications", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ id: item.id }),
    });
  };

  const markAllRead = async () => {
    if (getCloudConfig().mode === "local" || !hasRemoteApiBackend()) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    await apiFetch("/api/notifications", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ all: true }),
    });
    setItems((current) =>
      current.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() }))
    );
    setUnread(0);
  };

  const handleInviteAction = async (item: NotificationItem, action: "accept" | "reject") => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return;

    setActionLoadingId(item.id);
    try {
      const payload: {
        action: "accept" | "reject";
        token?: string;
        invitation_id?: string;
      } = {
        action,
      };
      if (item.metadata?.token) {
        payload.token = item.metadata.token;
      } else if (item.metadata?.invitation_id) {
        payload.invitation_id = item.metadata.invitation_id;
      } else if (item.href?.startsWith("/invite/")) {
        payload.token = item.href.replace("/invite/", "");
      }

      const res = await apiFetch("/api/workspace/invites", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: tr("Action failed", "Azione non riuscita"),
          description: data.error || tr("Unable to process invitation.", "Impossibile elaborare l'invito."),
          type: "error",
        });
        return;
      }

      addToast({
        title:
          action === "accept"
            ? tr("Invitation accepted", "Invito accettato")
            : tr("Invitation declined", "Invito rifiutato"),
        description:
          action === "accept"
            ? tr("The workspace has been added to your account.", "Il workspace e stato aggiunto al tuo account.")
            : tr("The invitation has been removed.", "L'invito e stato rimosso."),
        type: "success",
      });

      setItems((current) =>
        current.map((it) =>
          it.id === item.id ? { ...it, read_at: new Date().toISOString() } : it
        )
      );
      setUnread((u) => Math.max(0, u - 1));

      if (action === "accept") {
        await pullFromSupabase();
      }
    } catch (err) {
      addToast({
        title: tr("Connection error", "Errore di connessione"),
        description: err instanceof Error ? err.message : tr("Please try again shortly.", "Riprova tra poco."),
        type: "error",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredItems = tab === "unread" ? items.filter((it) => !it.read_at) : items;
  const showDueSection = tab === "all" && dueReminders.length > 0;
  const hasAnyContent = filteredItems.length > 0 || showDueSection;

  return (
    <div className="relative" ref={ref}>
      {/* Bell Trigger */}
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void load();
        }}
        className={cn(
          "relative flex h-8 w-8 items-center justify-center rounded-[7px] border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400",
          open
            ? "border-white/20 bg-white/10 text-white"
            : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.06] hover:text-white"
        )}
        title={t.notifications.title}
        aria-label={t.notifications.title}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="chrono-notifications-popover"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-[#08080a] font-mono tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* Popover Panel */}
      {open && (
        <div
          id="chrono-notifications-popover"
          role="dialog"
          aria-label={tr("Notification center", "Centro notifiche")}
          className="t-menu-dropdown absolute right-0 top-[calc(100%+10px)] z-[100] w-[min(calc(100vw-2rem),400px)] overflow-hidden rounded-[12px] border border-white/[0.12] bg-[#101014] text-white shadow-[0_20px_50px_rgba(0,0,0,0.85)] select-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3 bg-[#101014]">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-white">{t.notifications.title}</span>
              <div className="flex items-center gap-0.5 bg-[#08080a] p-0.5 rounded-[7px] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setTab("all")}
                  className={cn(
                    "px-2.5 py-1 text-[11px] rounded-[5px] transition-colors cursor-pointer",
                    tab === "all"
                      ? "bg-white/[0.1] text-white font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {t.notifications.all}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("unread")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-[5px] transition-colors cursor-pointer",
                    tab === "unread"
                      ? "bg-white/[0.1] text-white font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  <span>{t.notifications.unread}</span>
                  {unread > 0 && (
                    <span className="text-[10px] font-mono tabular-nums text-zinc-300">
                      {unread}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {unread > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{tr("Mark read", "Segna lette")}</span>
              </button>
            )}
          </div>

          {/* Content List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-white/[0.07]">
            {!hasAnyContent ? (
              <div className="px-5 py-6 text-left flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <p className="text-xs font-medium text-white">
                    {tab === "unread"
                      ? tr("No unread notifications", "Nessuna notifica non letta")
                      : tr("No recent notifications", "Nessuna notifica recente")}
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed max-w-[44ch]">
                    {tab === "unread"
                      ? tr("You have read all workspace alerts.", "Hai letto tutti gli avvisi del workspace.")
                      : tr(
                          "Workspace invitations, mentions, and upcoming due dates appear here as soon as they arrive.",
                          "Inviti al workspace, menzioni e scadenze imminenti compaiono qui appena disponibili."
                        )}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href="/inbox"
                    onClick={() => setOpen(false)}
                    className="px-3 py-1.5 rounded-[7px] bg-[#18191e] hover:bg-[#22242b] border border-white/10 text-[11px] font-medium text-zinc-200 hover:text-white transition-colors"
                  >
                    {tr("Open inbox", "Apri scadenze")}
                  </Link>
                  <Link
                    href="/settings/preferences"
                    onClick={() => setOpen(false)}
                    className="px-3 py-1.5 rounded-[7px] border border-transparent hover:border-white/10 text-[11px] font-medium text-zinc-400 hover:text-white transition-colors"
                  >
                    {tr("Alert settings", "Configura avvisi")}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {filteredItems.map((item) => {
                  const isInvite = item.type === "workspace_invitation" && !item.read_at;
                  const isLoadingThis = actionLoadingId === item.id;
                  const isUnread = !item.read_at;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!isInvite && item.href) {
                          void markSingleRead(item);
                          setOpen(false);
                          router.push(item.href);
                        }
                      }}
                      className={cn(
                        "px-4 py-3.5 transition-colors",
                        !isInvite && item.href && "cursor-pointer",
                        isUnread
                          ? "bg-white/[0.03] hover:bg-white/[0.05]"
                          : "hover:bg-white/[0.025]"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-white/10 bg-[#08080a] text-zinc-300">
                          {item.type === "workspace_invitation" ? (
                            <UserPlus className="w-3.5 h-3.5" />
                          ) : (
                            <Bell className="w-3.5 h-3.5" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isUnread && (
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-white shrink-0"
                                  aria-label={tr("Unread", "Non letta")}
                                />
                              )}
                              <p className="text-xs font-medium text-white truncate">
                                {item.title}
                              </p>
                            </div>
                            <time className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0">
                              {formatRelativeTime(item.created_at, t.notifications, isIt)}
                            </time>
                          </div>

                          {item.body && (
                            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                              {item.body}
                            </p>
                          )}

                          {isInvite && (
                            <div className="mt-3 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isLoadingThis}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleInviteAction(item, "accept");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-[7px] bg-white px-3 py-1.5 text-xs font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                {isLoadingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>{t.notifications.accept}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isLoadingThis}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleInviteAction(item, "reject");
                                }}
                                className="rounded-[7px] border border-white/10 bg-[#18191e] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-[#22242b] transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                {t.notifications.decline}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {showDueSection && (
                  <div className="bg-[#0c0d10]">
                    <div className="px-4 py-2 flex items-center justify-between border-b border-white/[0.06]">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                        <CalendarClock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{tr("Due dates and reminders", "Scadenze e promemoria")}</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                        {dueReminders.length}
                      </span>
                    </div>

                    <div className="divide-y divide-white/[0.05]">
                      {dueReminders.map((issue) => {
                        const dateRef = issue.dueDate || issue.reminderDate || todayStr;
                        const { label, isOverdue } = formatDueDateLabel(dateRef, todayStr, isIt);
                        return (
                          <button
                            key={issue.id}
                            type="button"
                            onClick={() => {
                              setSelectedIssueId(issue.id);
                              setOpen(false);
                            }}
                            className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <StatusIcon status={issue.status} />
                              <span className="font-mono text-[10px] text-zinc-500 shrink-0">
                                {issue.identifier}
                              </span>
                              <span className="text-xs text-zinc-200 truncate">
                                {issue.title}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "text-[11px] font-mono tabular-nums shrink-0",
                                isOverdue ? "text-amber-300" : "text-zinc-400"
                              )}
                            >
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-white/[0.08] bg-[#0c0d10] px-4 py-2.5 flex items-center justify-between text-[11px]">
            <Link
              href="/settings/preferences"
              onClick={() => setOpen(false)}
              className="text-zinc-400 hover:text-white transition-colors"
            >
              {tr("Notification preferences", "Preferenze avvisi")}
            </Link>
            <Link
              href="/settings/members"
              onClick={() => setOpen(false)}
              className="text-zinc-400 hover:text-white transition-colors"
            >
              {tr("Manage members", "Gestisci collaboratori")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
