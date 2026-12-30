"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import Link from "next/link";
import {
  X,
  Trash2,
  Copy,
  Check,
  Calendar,
  Clock,
  Tag,
  Plus,
  Box,
  ArrowRight,
  UserX,
  Bell,
  Volume2,
  ExternalLink,
  GitFork,
  Paperclip,
  MessageSquare,
  Link2,
  Ban,
  GitPullRequest,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { DateTimePicker } from "@/components/ui/DateTimePicker";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { PriorityIcon } from "@/components/ui/PriorityIcon";
import { InternalIdBadge } from "@/components/ui/InternalIdBadge";
import { MarkdownContent } from "@/components/ui/MarkdownContent";
import {
  IssueStatus,
  IssuePriority,
  IssueRecurrence,
  IssueAttachment,
} from "@/types";
import { CronJobBuilder } from "@/components/issues/CronJobBuilder";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { uploadMediaFile } from "@/lib/storage";
import { ConfirmDestructiveDialog } from "@/components/rework/SaaSPrimitives";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { cn } from "@/lib/utils";
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendDesktopNotification,
  playNotificationChime,
  NotificationPermissionState,
} from "@/lib/notificationService";
import { useTranslation } from "@/i18n";

function sanitizeSafeUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed;
  if (trimmed.startsWith("data:image/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

function isImageAttachment(att: IssueAttachment): boolean {
  if (att.mimeType?.startsWith("image/")) return true;
  return /\.(webp|avif|png|jpe?g|gif|svg)(\?.*)?$/i.test(att.url || att.name || "");
}

function formatAttachmentSize(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const IssueDetailDrawer: React.FC = () => {
  const {
    selectedIssueId,
    setSelectedIssueId,
    issues,
    projects,
    accounts,
    currentUser,
    preferences,
    issueComments,
    updateIssue,
    createIssue,
    deleteIssue,
    addIssueComment,
    deleteIssueComment,
    toggleIssueBlockedBy,
    addToast,
    timelineEvents,
  } = useLinearStore();

  const { t, isIt, tr, tf, formatDate, formatTime } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [descMode, setDescMode] = useState<"write" | "preview">("write");
  const [newLabelInput, setNewLabelInput] = useState("");
  const [showAddLabel, setShowAddLabel] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>("default");
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [showSubtaskInput, setShowSubtaskInput] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentAttachments, setCommentAttachments] = useState<IssueAttachment[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [uploadingCommentAttachment, setUploadingCommentAttachment] = useState(false);
  const [showLinkAttachmentInput, setShowLinkAttachmentInput] = useState(false);
  const [linkAttachmentName, setLinkAttachmentName] = useState("");
  const [linkAttachmentUrl, setLinkAttachmentUrl] = useState("");
  const [prUrlDraft, setPrUrlDraft] = useState("");
  const attachmentFileRef = useRef<HTMLInputElement | null>(null);
  const commentFileRef = useRef<HTMLInputElement | null>(null);

  const issue = issues.find((i) => i.id === selectedIssueId || i.identifier === selectedIssueId);

  useEffect(() => {
    setNotifPermission(getNotificationPermissionStatus());
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selectedIssueId) {
        setSelectedIssueId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIssueId, setSelectedIssueId]);

  const isSundayFirst = preferences?.firstDayOfWeek === "sunday";
  const weekdays = useMemo(() => {
    const names = isIt
      ? ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"]
      : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const labels = isIt
      ? ["D", "L", "M", "M", "G", "V", "S"]
      : ["S", "M", "T", "W", "T", "F", "S"];
    const order = isSundayFirst ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
    return order.map((d) => ({ day: d, label: labels[d], full: names[d] }));
  }, [isSundayFirst, isIt]);

  useEffect(() => {
    setPrUrlDraft(issue?.prUrl || "");
  }, [issue?.id, issue?.prUrl]);

  useEffect(() => {
    setCommentDraft("");
    setCommentAttachments([]);
    setShowLinkAttachmentInput(false);
    setLinkAttachmentName("");
    setLinkAttachmentUrl("");
  }, [issue?.id]);

  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "issue" }
    | { kind: "comment"; id: string; body: string }
    | null
  >(null);

  const commentsForIssue = useMemo(() => {
    if (!issue) return [];
    return (issueComments || [])
      .filter((c) => c.issueId === issue.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [issueComments, issue]);

  const blockingIssues = useMemo(() => {
    if (!issue) return [];
    return issues.filter((other) => (other.blockedByIds || []).includes(issue.id));
  }, [issues, issue]);

  const blockerOptions: SelectOption[] = useMemo(() => {
    if (!issue) return [{ value: "none", label: tr("Select blocker...", "Seleziona blocker...") }];
    const existingIds = new Set([issue.id, ...(issue.blockedByIds || [])]);
    const candidates = issues.filter(
      (i) =>
        !existingIds.has(i.id) &&
        (!issue.workspaceId || !i.workspaceId || i.workspaceId === issue.workspaceId)
    );
    return [
      { value: "none", label: tr("Add dependency...", "Aggiungi dipendenza...") },
      ...candidates.map((cand) => ({
        value: cand.id,
        label: `${cand.identifier} - ${cand.title}`,
        icon: <StatusIcon status={cand.status} />,
      })),
    ];
  }, [issues, issue, tr]);

  if (!issue) return null;

  const uploadAttachmentList = async (files: FileList | null): Promise<IssueAttachment[]> => {
    if (!files || files.length === 0) return [];
    const uploaded: IssueAttachment[] = [];
    for (const file of Array.from(files)) {
      const result = await uploadMediaFile(file, { kind: "attachment" });
      uploaded.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: result.filename || file.name,
        url: result.url,
        mimeType: result.mimeType || file.type,
        size: result.size || file.size,
        createdAt: new Date().toISOString(),
      });
    }
    return uploaded;
  };

  const handleUploadAttachments = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingAttachment(true);
    try {
      const uploaded = await uploadAttachmentList(files);
      if (uploaded.length > 0) {
        const nextAttachments = [...(issue.attachments || []), ...uploaded];
        updateIssue(issue.id, { attachments: nextAttachments });
        addToast({
          title:
            uploaded.length === 1
              ? tr("Attachment uploaded", "Allegato caricato")
              : tf("{{count}} attachments uploaded", "{{count}} allegati caricati", {
                  count: uploaded.length,
                }),
          type: "success",
        });
      }
    } catch (err) {
      addToast({
        title: tr("Attachment upload failed", "Caricamento allegato non riuscito"),
        description:
          err instanceof Error
            ? err.message
            : tr("Check that the file is a valid image", "Verifica che il file sia un'immagine valida"),
        type: "error",
      });
    } finally {
      setUploadingAttachment(false);
      e.target.value = "";
    }
  };

  const handleAddLinkAttachment = () => {
    const safeUrl = sanitizeSafeUrl(linkAttachmentUrl);
    if (!safeUrl) {
      addToast({
        title: tr("Invalid URL", "URL non valido"),
        description: tr(
          "Enter a complete URL starting with https:// or http://",
          "Inserisci un collegamento completo che inizia con https:// o http://"
        ),
        type: "warning",
      });
      return;
    }
    const label = linkAttachmentName.trim() || safeUrl.replace(/^https?:\/\//i, "").slice(0, 48);
    const nextAttachment: IssueAttachment = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: label,
      url: safeUrl,
      mimeType: "text/uri-list",
      createdAt: new Date().toISOString(),
    };
    updateIssue(issue.id, {
      attachments: [...(issue.attachments || []), nextAttachment],
    });
    setLinkAttachmentName("");
    setLinkAttachmentUrl("");
    setShowLinkAttachmentInput(false);
    addToast({ title: tr("Link attached", "Link allegato"), type: "success" });
  };

  const handleRemoveAttachment = (attId: string) => {
    updateIssue(issue.id, {
      attachments: (issue.attachments || []).filter((a) => a.id !== attId),
    });
  };

  const handleUploadCommentAttachments = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingCommentAttachment(true);
    try {
      const uploaded = await uploadAttachmentList(files);
      if (uploaded.length > 0) {
        setCommentAttachments((prev) => [...prev, ...uploaded]);
      }
    } catch (err) {
      addToast({
        title: tr("Comment attachment failed", "Allegato commento non riuscito"),
        description:
          err instanceof Error ? err.message : tr("Unsupported file format", "Formato non supportato"),
        type: "error",
      });
    } finally {
      setUploadingCommentAttachment(false);
      e.target.value = "";
    }
  };

  const handleSubmitComment = () => {
    const cleanBody = commentDraft.trim();
    if (!cleanBody && commentAttachments.length === 0) return;
    const created = addIssueComment(issue.id, cleanBody, commentAttachments);
    if (created) {
      setCommentDraft("");
      setCommentAttachments([]);
    }
  };

  const handleSavePrUrl = () => {
    const trimmed = prUrlDraft.trim();
    if (!trimmed) {
      if (issue.prUrl) {
        updateIssue(issue.id, { prUrl: null });
      }
      return;
    }
    const safeUrl = sanitizeSafeUrl(trimmed);
    if (!safeUrl) {
      addToast({
        title: tr("Invalid PR link", "Link PR non valido"),
        description: tr(
          "Use a complete URL starting with https:// or http://",
          "Usa un URL completo con prefisso https:// o http://"
        ),
        type: "warning",
      });
      setPrUrlDraft(issue.prUrl || "");
      return;
    }
    if (safeUrl !== issue.prUrl) {
      updateIssue(issue.id, { prUrl: safeUrl });
    }
  };

  const statusOptions: SelectOption[] = [
    { value: "backlog", label: t.issueDrawer.statusBacklog, icon: <StatusIcon status="backlog" /> },
    { value: "todo", label: t.issueDrawer.statusTodo, icon: <StatusIcon status="todo" /> },
    { value: "in_progress", label: t.issueDrawer.statusInProgress, icon: <StatusIcon status="in_progress" /> },
    { value: "done", label: t.issueDrawer.statusDone, icon: <StatusIcon status="done" /> },
    { value: "canceled", label: t.issueDrawer.statusCanceled, icon: <StatusIcon status="canceled" /> },
  ];

  const priorityOptions: SelectOption[] = [
    { value: "urgent", label: t.issueDrawer.priorityUrgent, icon: <PriorityIcon priority="urgent" /> },
    { value: "high", label: t.issueDrawer.priorityHigh, icon: <PriorityIcon priority="high" /> },
    { value: "medium", label: t.issueDrawer.priorityMedium, icon: <PriorityIcon priority="medium" /> },
    { value: "low", label: t.issueDrawer.priorityLow, icon: <PriorityIcon priority="low" /> },
    { value: "none", label: t.issueDrawer.priorityNone, icon: <PriorityIcon priority="none" /> },
  ];

  const projectOptions: SelectOption[] = [
    {
      value: "none",
      label: t.issueDrawer.noProject,
      icon: <Box className="w-3.5 h-3.5 text-zinc-400" />,
    },
    ...projects.map((p) => ({
      value: p.id,
      label: p.name,
      icon: <Box className="w-3.5 h-3.5 text-zinc-300" />,
    })),
  ];

  const estimateOptions: SelectOption[] = [
    { value: "none", label: t.issueDrawer.noEstimate },
    { value: "1", label: `1 ${t.issueDrawer.estimatePoint}` },
    { value: "2", label: `2 ${t.issueDrawer.estimatePoints}` },
    { value: "3", label: `3 ${t.issueDrawer.estimatePoints}` },
    { value: "5", label: `5 ${t.issueDrawer.estimatePoints}` },
    { value: "8", label: `8 ${t.issueDrawer.estimatePoints}` },
  ];

  const assigneeOptions: SelectOption[] = [
    {
      value: "unassigned",
      label: t.issueDrawer.unassigned,
      icon: <UserX className="w-3.5 h-3.5 text-zinc-400" />,
    },
    ...accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      icon: (
        <UserAvatar
          name={acc.name}
          avatarUrl={acc.avatarUrl}
          size="xs"
          className="w-3.5 h-3.5 rounded-[4px] text-[8px]"
        />
      ),
    })),
  ];

  const recurrenceOptions: SelectOption[] = [
    { value: "none", label: t.issueDrawer.noRecurrence },
    { value: "daily", label: t.issueDrawer.daily },
    { value: "weekly", label: t.issueDrawer.weeklyChosen },
    { value: "monthly", label: t.issueDrawer.monthly },
    { value: "custom", label: t.issueDrawer.customCron },
  ];

  const handleCopyId = () => {
    navigator.clipboard.writeText(issue.identifier);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    addToast({
      title: tr("Identifier copied to clipboard", "Identificatore copiato negli appunti"),
      type: "info",
    });
  };

  const handleAddLabel = () => {
    if (!newLabelInput.trim()) return;
    const currentLabels = issue.labels || [];
    if (!currentLabels.includes(newLabelInput.trim())) {
      updateIssue(issue.id, { labels: [...currentLabels, newLabelInput.trim()] });
    }
    setNewLabelInput("");
    setShowAddLabel(false);
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    const currentLabels = issue.labels || [];
    updateIssue(issue.id, { labels: currentLabels.filter((l) => l !== labelToRemove) });
  };

  const handleDelete = () => {
    deleteIssue(issue.id);
    setSelectedIssueId(null);
  };

  const handleRequestPermission = async () => {
    const res = await requestNotificationPermission();
    setNotifPermission(res);
    if (res === "granted") {
      playNotificationChime();
      sendDesktopNotification(tr("Notifications enabled", "Notifiche attivate"), {
        body: tr(
          "You will receive desktop alerts for deadlines and reminders.",
          "Riceverai avvisi desktop per scadenze e promemoria."
        ),
      });
      addToast({
        title: tr("Desktop notifications enabled", "Notifiche desktop abilitate"),
        type: "success",
      });
    } else if (res === "denied") {
      addToast({
        title: tr("Notification permission denied", "Permesso notifiche rifiutato"),
        description: tr(
          "Enable notifications from your browser settings.",
          "Abilita le notifiche dalle impostazioni del browser."
        ),
        type: "warning",
      });
    }
  };

  const handleTestNotification = () => {
    playNotificationChime();
    sendDesktopNotification(tr("Notification test", "Test notifica"), {
      body: tr(
        "Audio chime and desktop alerts are active.",
        "Avviso sonoro e notifica desktop attivi."
      ),
    });
    addToast({
      title: tr("Audio chime played", "Audio chime riprodotto"),
      type: "info",
    });
  };

  const applyQuickDueDate = (offsetDays: number, timeStr: string = "18:00") => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const dateStr = d.toISOString().split("T")[0];
    updateIssue(issue.id, {
      dueDate: dateStr,
      dueTime: timeStr,
    });
  };

  const applyQuickReminder = (offsetHours: number) => {
    const d = new Date();
    d.setHours(d.getHours() + offsetHours);
    const dateStr = d.toISOString().split("T")[0];
    const timeStr = d.toTimeString().slice(0, 5);
    updateIssue(issue.id, {
      reminderDate: dateStr,
      reminderTime: timeStr,
    });
  };

  const handleToggleRecurrenceDay = (day: number) => {
    const cur = issue.recurrenceDays || [];
    const next = cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day];
    updateIssue(issue.id, {
      recurrenceDays: next,
    });
  };

  const issueEvents = (timelineEvents || []).filter(
    (e) => e.entityId === issue.id || e.entityIdentifier === issue.identifier
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[4px] animate-fade-in select-none">
      {/* Click outside backdrop */}
      <div
        className="flex-1 h-full cursor-pointer"
        onClick={() => setSelectedIssueId(null)}
      />

      {/* Slide-over Drawer Panel: Linear/Plane wide 2-column layout */}
      <aside className="w-full max-w-4xl xl:max-w-5xl 2xl:max-w-6xl h-full bg-[#0c0d0e] border-l border-white/10 shadow-[0_0_60px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden animate-slide-up text-xs z-50">
        {/* Drawer Header */}
        <header className="h-14 px-6 border-b border-white/10 flex items-center justify-between bg-[#0c0d0e] shrink-0">
          <div className="flex items-center gap-2.5">
            <InternalIdBadge
              id={issue.identifier}
              internalId={issue.internalId || issue.id}
              size="sm"
            />
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-300 font-medium text-xs truncate max-w-[280px]">
              {issue.project ? issue.project.name : "Workspace"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleCopyId}
              className="px-2.5 py-1.5 rounded-[6px] text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer flex items-center gap-1.5"
              title={t.issueDrawer.copyId}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="text-xs">{copied ? t.issueDrawer.copied : t.issueDrawer.copyId}</span>
            </button>

            <button
              type="button"
              onClick={() => setPendingDelete({ kind: "issue" })}
              aria-label={tr("Move to Trash", "Sposta nel Cestino")}
              title={tr("Move to Trash", "Sposta nel Cestino")}
              className="p-1.5 rounded-[6px] text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              onClick={() => setSelectedIssueId(null)}
              className="p-1.5 rounded-[6px] text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 2-Column Responsive Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT COLUMN: Main Issue Content (Title, Description, Activity) */}
          <div className="flex-1 min-w-0 overflow-y-auto p-6 lg:p-8 flex flex-col gap-8">
            {/* Title */}
            <div className="flex flex-col gap-1">
              <input
                type="text"
                value={issue.title}
                onChange={(e) => updateIssue(issue.id, { title: e.target.value })}
                placeholder={t.modals.issueTitlePlaceholder}
                className="w-full bg-transparent text-2xl font-bold font-heading text-white placeholder:text-zinc-600 focus:outline-none border-b border-transparent focus:border-white/15 pb-2 transition-colors select-text tracking-tight"
              />
            </div>

            {/* Description Section with Write / Preview Tabs */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  {t.issueDrawer.description}
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-[6px] bg-zinc-900 border border-white/10 text-[11px]">
                  <button
                    onClick={() => setDescMode("write")}
                    className={cn(
                      "px-2.5 py-1 rounded-[4px] font-medium transition-colors cursor-pointer",
                      descMode === "write"
                        ? "bg-white/10 text-white shadow-sm"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    {t.issueDrawer.writeTab}
                  </button>
                  <button
                    onClick={() => setDescMode("preview")}
                    className={cn(
                      "px-2.5 py-1 rounded-[4px] font-medium transition-colors cursor-pointer",
                      descMode === "preview"
                        ? "bg-white/10 text-white shadow-sm"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    {t.issueDrawer.previewTab}
                  </button>
                </div>
              </div>

              {descMode === "write" ? (
                <textarea
                  value={issue.description || ""}
                  onChange={(e) => updateIssue(issue.id, { description: e.target.value })}
                  placeholder={t.modals.issueDescriptionPlaceholder}
                  rows={10}
                  className="w-full min-h-[220px] p-4 rounded-[8px] bg-white/[0.02] border border-white/10 focus:border-white/20 text-white text-sm leading-relaxed resize-y focus:outline-none select-text placeholder:text-zinc-600 font-sans"
                />
              ) : (
                <div className="p-4 rounded-[8px] bg-white/[0.02] border border-white/10 min-h-[220px] text-sm text-zinc-200 leading-relaxed overflow-y-auto">
                  {issue.description ? (
                    <MarkdownContent content={issue.description} />
                  ) : (
                    <span className="text-zinc-600 italic">{t.issueDrawer.noDescription}</span>
                  )}
                </div>
              )}
            </div>

            {/* Sub-issues Section */}
            {(() => {
              const subIssues = issues.filter((i) => i.parentIssueId === issue.id);
              const handleCreateSubtask = () => {
                if (!newSubtaskTitle.trim()) return;
                createIssue({
                  title: newSubtaskTitle.trim(),
                  parentIssueId: issue.id,
                  teamId: issue.teamId,
                  workspaceId: issue.workspaceId,
                  projectId: issue.projectId,
                  priority: "none",
                  status: "todo",
                });
                setNewSubtaskTitle("");
                setShowSubtaskInput(false);
              };

              return (
                <div className="flex flex-col gap-3 pt-6 border-t border-white/5">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <GitFork className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{tr("Sub-issues", "Sub-issue")}</span>
                      {subIssues.length > 0 && (
                        <span className="text-[10px] font-mono text-zinc-600">
                          {subIssues.length}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSubtaskInput((v) => !v)}
                      className="text-zinc-400 hover:text-white text-xs flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{t.issueDrawer.addLabel}</span>
                    </button>
                  </div>

                  {showSubtaskInput && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); handleCreateSubtask(); }
                          if (e.key === "Escape") { setShowSubtaskInput(false); setNewSubtaskTitle(""); }
                        }}
                        placeholder={tr("Sub-issue title...", "Titolo sub-issue...")}
                        autoFocus
                        className="flex-1 px-2.5 py-1 rounded-[6px] bg-zinc-900 border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
                      />
                      <button
                        type="button"
                        onClick={handleCreateSubtask}
                        disabled={!newSubtaskTitle.trim()}
                        className="px-2.5 py-1 rounded-[6px] bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        {t.common.create}
                      </button>
                    </div>
                  )}

                  {subIssues.length > 0 ? (
                    <div className="flex flex-col divide-y divide-white/5 rounded-[8px] border border-white/10 overflow-hidden">
                      {subIssues.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedIssueId(sub.id)}
                          className="flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-zinc-900/60 transition-colors group"
                        >
                          <StatusIcon status={sub.status} />
                          <span className="font-mono text-[10px] text-zinc-600 shrink-0">
                            {sub.identifier}
                          </span>
                          <span className="text-xs text-zinc-200 truncate flex-1">
                            {sub.title}
                          </span>
                          <span
                            className={cn(
                              "text-[10px] font-mono shrink-0",
                              sub.status === "done" ? "text-emerald-500" : "text-zinc-600"
                            )}
                          >
                            {sub.status === "done"
                              ? t.issueDrawer.statusDone
                              : sub.status === "in_progress"
                                ? t.issueDrawer.statusInProgress
                                : ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : !showSubtaskInput && (
                    <p className="text-xs text-zinc-600 italic">
                      {tr("No linked sub-issues.", "Nessuna sub-issue collegata.")}
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Attachments Section */}
            <div className="flex flex-col gap-3 pt-6 border-t border-white/5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <div className="flex items-center gap-2">
                  <Paperclip className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{tr("Attachments", "Allegati")}</span>
                  {(issue.attachments || []).length > 0 && (
                    <span className="text-[10px] font-mono text-zinc-500">
                      {(issue.attachments || []).length}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 normal-case tracking-normal font-medium">
                  <input
                    ref={attachmentFileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadAttachments}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAttachment}
                    onClick={() => attachmentFileRef.current?.click()}
                    className="text-zinc-400 hover:text-white text-xs flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {uploadingAttachment ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImageIcon className="w-3 h-3" />
                    )}
                    <span>
                      {uploadingAttachment
                        ? tr("Uploading...", "Caricamento...")
                        : tr("Upload image", "Carica immagine")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLinkAttachmentInput((v) => !v)}
                    className="text-zinc-400 hover:text-white text-xs flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{tr("Add link", "Aggiungi link")}</span>
                  </button>
                </div>
              </div>

              {showLinkAttachmentInput && (
                <div className="p-3 rounded-[8px] bg-white/[0.02] border border-white/10 flex flex-col gap-2">
                  <input
                    type="text"
                    value={linkAttachmentName}
                    onChange={(e) => setLinkAttachmentName(e.target.value)}
                    placeholder={tr("Document or resource name (optional)", "Nome documento o risorsa (opzionale)")}
                    className="w-full px-2.5 py-1.5 rounded-[6px] bg-zinc-900 border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={linkAttachmentUrl}
                      onChange={(e) => setLinkAttachmentUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddLinkAttachment();
                        }
                      }}
                      placeholder="https://..."
                      className="flex-1 px-2.5 py-1.5 rounded-[6px] bg-zinc-900 border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
                    />
                    <button
                      type="button"
                      onClick={handleAddLinkAttachment}
                      className="px-3 py-1.5 rounded-[6px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {tr("Attach", "Allega")}
                    </button>
                  </div>
                </div>
              )}

              {(issue.attachments || []).length === 0 ? (
                <p className="text-xs text-zinc-600">
                  {tr(
                    "No attachments yet. Upload a screenshot or link an external document.",
                    "Nessun allegato presente. Carica uno screenshot o collega un documento esterno."
                  )}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(issue.attachments || []).map((att) => {
                    const resolvedUrl = resolveClientMediaUrl(att.url) || sanitizeSafeUrl(att.url);
                    const isImg = isImageAttachment(att);
                    const sizeLabel = formatAttachmentSize(att.size);
                    return (
                      <div
                        key={att.id}
                        className="p-2.5 rounded-[8px] bg-white/[0.02] border border-white/10 flex items-center gap-3 group"
                      >
                        {isImg && resolvedUrl ? (
                          <a
                            href={resolvedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-12 h-10 rounded-[6px] overflow-hidden border border-white/10 bg-zinc-900 shrink-0 block"
                          >
                            <img
                              src={resolvedUrl}
                              alt={att.name}
                              className="w-full h-full object-cover"
                            />
                          </a>
                        ) : (
                          <div className="w-10 h-10 rounded-[6px] border border-white/10 bg-zinc-900 flex items-center justify-center text-zinc-400 shrink-0">
                            <Link2 className="w-4 h-4" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1 flex flex-col">
                          {resolvedUrl ? (
                            <a
                              href={resolvedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-zinc-200 hover:text-white truncate flex items-center gap-1"
                            >
                              <span className="truncate">{att.name}</span>
                              <ExternalLink className="w-3 h-3 text-zinc-500 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-xs font-medium text-zinc-200 truncate">{att.name}</span>
                          )}
                          <span className="text-[10px] font-mono text-zinc-500 truncate">
                            {sizeLabel || tr("External link", "Link esterno")}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.id)}
                          className="p-1.5 rounded-[6px] text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                          title={tr("Remove attachment", "Rimuovi allegato")}
                          aria-label={tf("Remove {{name}}", "Rimuovi {{name}}", { name: att.name })}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Comments Thread Section */}
            <div className="flex flex-col gap-3 pt-6 border-t border-white/5">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{tr("Comments", "Commenti")}</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">
                  {commentsForIssue.length}{" "}
                  {commentsForIssue.length === 1
                    ? tr("comment", "commento")
                    : tr("comments", "commenti")}
                </span>
              </div>

              {commentsForIssue.length > 0 && (
                <div className="space-y-2.5">
                  {commentsForIssue.map((comment) => {
                    const authorAcc = accounts.find((a) => a.id === comment.authorId);
                    const authorDisplay =
                      comment.authorName || authorAcc?.name || tr("User", "Utente");
                    return (
                      <div
                        key={comment.id}
                        className="p-3.5 rounded-[8px] bg-white/[0.02] border border-white/10 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <UserAvatar
                              name={authorDisplay}
                              avatarUrl={authorAcc?.avatarUrl}
                              size="xs"
                              className="w-5 h-5 rounded-[5px] text-[9px]"
                            />
                            <span className="text-xs font-semibold text-white truncate">
                              {authorDisplay}
                            </span>
                            {comment.source === "agent" && (
                              <span className="px-1.5 py-0.5 rounded bg-zinc-800 border border-white/10 text-[9px] font-mono text-zinc-300 uppercase">
                                Agent
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className="text-[10px] font-mono text-zinc-500"
                              title={`${formatDate(comment.createdAt)} ${formatTime(comment.createdAt)}`}
                            >
                              {formatDate(comment.createdAt, {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: "comment",
                                  id: comment.id,
                                  body: comment.body || "",
                                })
                              }
                              className="p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title={tr("Delete comment", "Elimina commento")}
                              aria-label={tr("Delete comment", "Elimina commento")}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {comment.body && (
                          <div className="text-xs text-zinc-200 leading-relaxed select-text">
                            <MarkdownContent content={comment.body} />
                          </div>
                        )}

                        {comment.attachments && comment.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {comment.attachments.map((att) => {
                              const resolvedUrl = resolveClientMediaUrl(att.url) || sanitizeSafeUrl(att.url);
                              if (!resolvedUrl) return null;
                              if (isImageAttachment(att)) {
                                return (
                                  <a
                                    key={att.id}
                                    href={resolvedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block rounded-[6px] overflow-hidden border border-white/10 bg-zinc-900 max-w-[180px]"
                                  >
                                    <img
                                      src={resolvedUrl}
                                      alt={att.name}
                                      className="max-h-28 w-auto object-cover"
                                    />
                                  </a>
                                );
                              }
                              return (
                                <a
                                  key={att.id}
                                  href={resolvedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-zinc-900 border border-white/10 text-[11px] text-zinc-300 hover:text-white"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span className="truncate max-w-[180px]">{att.name}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Comment Composer */}
              <div className="p-3 rounded-[8px] bg-white/[0.02] border border-white/10 flex flex-col gap-2.5">
                <textarea
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      handleSubmitComment();
                    }
                  }}
                  placeholder={tr("Write a comment in Markdown...", "Scrivi un commento in Markdown...")}
                  rows={3}
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 leading-relaxed resize-y focus:outline-none select-text"
                />

                {commentAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {commentAttachments.map((att) => {
                      const resolvedUrl = resolveClientMediaUrl(att.url) || att.url;
                      return (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-2 px-2 py-1 rounded-[6px] bg-zinc-900 border border-white/10 text-[11px] text-zinc-300"
                        >
                          {isImageAttachment(att) && resolvedUrl && (
                            <img
                              src={resolvedUrl}
                              alt={att.name}
                              className="w-5 h-5 rounded object-cover"
                            />
                          )}
                          <span className="truncate max-w-[140px]">{att.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCommentAttachments((prev) => prev.filter((item) => item.id !== att.id))
                            }
                            className="text-zinc-500 hover:text-white cursor-pointer"
                            aria-label={tf("Remove {{name}}", "Rimuovi {{name}}", { name: att.name })}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                  <div className="flex items-center gap-3">
                    <input
                      ref={commentFileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleUploadCommentAttachments}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingCommentAttachment}
                      onClick={() => commentFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {uploadingCommentAttachment ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Paperclip className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingCommentAttachment
                          ? tr("Uploading...", "Caricamento...")
                          : tr("Attach image", "Allega immagine")}
                      </span>
                    </button>
                    <span className="hidden sm:inline text-[10px] text-zinc-600">
                      {tr("Ctrl+Enter to send", "Ctrl+Invio per inviare")}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!commentDraft.trim() && commentAttachments.length === 0}
                    onClick={handleSubmitComment}
                    className="px-3 py-1.5 rounded-[6px] bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {tr("Post comment", "Invia commento")}
                  </button>
                </div>
              </div>
            </div>

            {/* Timeline / Activity Section */}
            <div className="flex flex-col gap-3 pt-6 border-t border-white/5">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{t.issueDrawer.changeHistory}</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">
                  {issueEvents.length} {issueEvents.length === 1 ? t.issueDrawer.event : t.issueDrawer.events}
                </span>
              </div>

              {issueEvents.length === 0 ? (
                <div className="p-4 rounded-[8px] bg-white/[0.02] border border-white/5 text-center text-xs text-zinc-500">
                  {t.issueDrawer.noChanges}
                </div>
              ) : (
                <div className="space-y-2">
                  {issueEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="p-3 rounded-[8px] bg-white/[0.02] border border-white/5 flex flex-col gap-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-zinc-800 text-white border border-white/10 flex items-center justify-center text-[10px] font-bold">
                            {evt.authorName.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-white text-xs">{evt.authorName}</span>
                        </div>
                        <span
                          className="text-[10px] font-mono text-zinc-500"
                          title={`${formatDate(evt.timestamp)} ${formatTime(evt.timestamp)}`}
                        >
                          {formatTime(evt.timestamp, { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-300 leading-relaxed">{evt.description}</p>

                      {evt.diff && evt.diff.length > 0 && (
                        <div className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-500 pt-0.5 flex-wrap">
                          {evt.diff.map((d, i) => (
                            <span key={i} className="flex items-center gap-1 bg-white/[0.03] px-2 py-0.5 rounded border border-white/5">
                              <span>{d.label || d.field}:</span>
                              <span className="line-through text-zinc-500">{String(d.oldValue)}</span>
                              <ArrowRight className="w-2.5 h-2.5 text-zinc-400" />
                              <span className="text-white font-medium">{String(d.newValue)}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Properties, Labels, and Scheduling Sidebar */}
          <div className="w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#090a0b] flex flex-col overflow-y-auto p-5 gap-6 select-none">
            {/* Core Properties */}
            <div className="flex flex-col gap-3">
              <span className="text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                {t.issueDrawer.properties}
              </span>

              <div className="flex flex-col gap-2.5">
                {/* Status */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-400 w-24 shrink-0 font-medium">{t.issueDrawer.status}</span>
                  <div className="flex-1 min-w-0">
                    <LinearSelect
                      options={statusOptions}
                      value={issue.status}
                      onChange={(val) => updateIssue(issue.id, { status: val as IssueStatus })}
                      fullWidth
                      size="sm"
                    />
                  </div>
                </div>

                {/* Priority */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-400 w-24 shrink-0 font-medium">{t.issueDrawer.priority}</span>
                  <div className="flex-1 min-w-0">
                    <LinearSelect
                      options={priorityOptions}
                      value={issue.priority}
                      onChange={(val) => updateIssue(issue.id, { priority: val as IssuePriority })}
                      fullWidth
                      size="sm"
                    />
                  </div>
                </div>

                {/* Assignee */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 w-24 shrink-0">
                    <span className="text-xs text-zinc-400 font-medium">{t.issueDrawer.assignee}</span>
                    {issue.assigneeId && issue.assigneeId !== "unassigned" && (
                      <Link
                        href={`/u/@${accounts.find((a) => a.id === issue.assigneeId)?.username || issue.assigneeId}`}
                        className="text-zinc-500 hover:text-white transition-colors"
                        title={tr("View member profile", "Vedi profilo membro")}
                      >
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <LinearSelect
                      options={assigneeOptions}
                      value={issue.assigneeId || "unassigned"}
                      onChange={(val) => {
                        const assignedAcc = accounts.find((a) => a.id === val);
                        updateIssue(issue.id, {
                          assigneeId: val === "unassigned" ? null : val,
                          assignee:
                            val === "unassigned"
                              ? null
                              : assignedAcc
                              ? {
                                  id: assignedAcc.id,
                                  name: assignedAcc.name,
                                  email: assignedAcc.email,
                                  username: assignedAcc.username,
                                  avatarUrl: assignedAcc.avatarUrl || undefined,
                                }
                              : currentUser,
                        });
                      }}
                      fullWidth
                      size="sm"
                    />
                  </div>
                </div>

                {/* Project */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-400 w-24 shrink-0 font-medium">{t.issueDrawer.project}</span>
                  <div className="flex-1 min-w-0">
                    <LinearSelect
                      options={projectOptions}
                      value={issue.projectId || "none"}
                      onChange={(val) => {
                        const proj = projects.find((p) => p.id === val);
                        updateIssue(issue.id, {
                          projectId: val === "none" ? null : val,
                          project: proj || null,
                        });
                      }}
                      fullWidth
                      size="sm"
                    />
                  </div>
                </div>

                {/* Estimate */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-400 w-24 shrink-0 font-medium">{t.issueDrawer.estimate}</span>
                  <div className="flex-1 min-w-0">
                    <LinearSelect
                      options={estimateOptions}
                      value={issue.estimate ? String(issue.estimate) : "none"}
                      onChange={(val) =>
                        updateIssue(issue.id, {
                          estimate: val === "none" ? undefined : parseInt(val, 10),
                        })
                      }
                      fullWidth
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Parent Issue (shown when this issue has a parent) */}
            {issue.parentIssueId && (() => {
              const parent = issues.find((i) => i.id === issue.parentIssueId);
              if (!parent) return null;
              return (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-400 w-24 shrink-0 font-medium">
                    {tr("Parent", "Parent")}
                  </span>
                  <div className="flex-1 min-w-0 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedIssueId(parent.id)}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-[6px] bg-zinc-900 border border-white/10 hover:border-white/25 text-xs text-zinc-300 transition-colors cursor-pointer truncate min-w-0 flex-1"
                    >
                      <GitFork className="w-3 h-3 text-zinc-500 shrink-0" />
                      <span className="font-mono text-[10px] text-zinc-500 shrink-0">{parent.identifier}</span>
                      <span className="truncate">{parent.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateIssue(issue.id, { parentIssueId: null })}
                      className="p-1 text-zinc-600 hover:text-zinc-300 transition-colors cursor-pointer shrink-0"
                      title={tr("Unlink from parent", "Scollega dal parent")}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Git PR / Commit Link */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
                <span className="flex items-center gap-1.5">
                  <GitPullRequest className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{tr("PR / Commit Link", "Link PR / Commit")}</span>
                </span>
                {sanitizeSafeUrl(issue.prUrl) && (
                  <a
                    href={sanitizeSafeUrl(issue.prUrl) || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-zinc-300 hover:text-white inline-flex items-center gap-1"
                  >
                    <span>{t.common.open}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={prUrlDraft}
                onChange={(e) => setPrUrlDraft(e.target.value)}
                onBlur={handleSavePrUrl}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSavePrUrl();
                  }
                }}
                placeholder="https://github.com/..."
                className="w-full px-2.5 py-1.5 rounded-[6px] bg-zinc-900 border border-white/10 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/30 select-text"
              />
            </div>

            {/* Separator */}
            <div className="h-px bg-white/5" />

            {/* Dependencies: Blocked by / Blocks */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                <div className="flex items-center gap-1.5">
                  <Ban className="w-3 h-3 text-zinc-400" />
                  <span>{tr("Dependencies", "Dipendenze")}</span>
                </div>
                {(issue.blockedByIds || []).length > 0 && (
                  <span className="font-mono text-zinc-500">{(issue.blockedByIds || []).length}</span>
                )}
              </div>

              {(issue.blockedByIds || []).length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] text-zinc-400">{tr("Blocked by", "Bloccata da")}</span>
                  {(issue.blockedByIds || []).map((blockerId) => {
                    const blocker = issues.find((i) => i.id === blockerId);
                    if (!blocker) return null;
                    const resolvedDone = blocker.status === "done" || blocker.status === "canceled";
                    return (
                      <div
                        key={blocker.id}
                        className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-[6px] bg-zinc-900 border border-white/10 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedIssueId(blocker.id)}
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left text-zinc-200 hover:text-white cursor-pointer"
                        >
                          <StatusIcon status={blocker.status} />
                          <span className="font-mono text-[10px] text-zinc-500 shrink-0">
                            {blocker.identifier}
                          </span>
                          <span className={cn("truncate", resolvedDone && "line-through text-zinc-500")}>
                            {blocker.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleIssueBlockedBy(issue.id, blocker.id)}
                          className="p-0.5 text-zinc-500 hover:text-white cursor-pointer shrink-0"
                          title={tr("Remove dependency", "Rimuovi dipendenza")}
                          aria-label={tf("Remove {{id}}", "Rimuovi {{id}}", { id: blocker.identifier })}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <LinearSelect
                options={blockerOptions}
                value="none"
                onChange={(val) => {
                  if (val !== "none") {
                    toggleIssueBlockedBy(issue.id, val);
                  }
                }}
                fullWidth
                size="sm"
              />

              {blockingIssues.length > 0 && (
                <div className="flex flex-col gap-1.5 pt-1">
                  <span className="text-[11px] text-zinc-400">{tr("Blocks", "Blocca")}</span>
                  {blockingIssues.map((blocked) => (
                    <button
                      key={blocked.id}
                      type="button"
                      onClick={() => setSelectedIssueId(blocked.id)}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-[6px] bg-zinc-900/60 border border-white/10 hover:border-white/25 text-xs text-zinc-300 text-left cursor-pointer"
                    >
                      <StatusIcon status={blocked.status} />
                      <span className="font-mono text-[10px] text-zinc-500 shrink-0">
                        {blocked.identifier}
                      </span>
                      <span className="truncate flex-1">{blocked.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Separator */}
            <div className="h-px bg-white/5" />

            {/* Labels Manager */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                <div className="flex items-center gap-1.5">
                  <Tag className="w-3 h-3 text-zinc-400" />
                  <span>{t.issueDrawer.labels}</span>
                </div>
                <button
                  onClick={() => setShowAddLabel(!showAddLabel)}
                  className="text-zinc-400 hover:text-white text-xs flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>{t.issueDrawer.addLabel}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(issue.labels || []).length === 0 && !showAddLabel && (
                  <span className="text-xs text-zinc-600 italic">{t.issueDrawer.noLabels}</span>
                )}
                {(issue.labels || []).map((lbl, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[5px] bg-zinc-900 border border-white/10 text-zinc-300 text-xs"
                  >
                    <span>{lbl}</span>
                    <button
                      onClick={() => handleRemoveLabel(lbl)}
                      className="text-zinc-500 hover:text-white ml-0.5 cursor-pointer"
                      title={tr("Remove label", "Rimuovi etichetta")}
                    >
                      ×
                    </button>
                  </span>
                ))}

                {showAddLabel && (
                  <div className="flex items-center gap-1.5 w-full pt-1">
                    <input
                      type="text"
                      value={newLabelInput}
                      onChange={(e) => setNewLabelInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddLabel();
                        }
                      }}
                      placeholder={t.issueDrawer.newTag}
                      autoFocus
                      className="flex-1 px-2.5 py-1 rounded-[6px] bg-zinc-900 border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
                    />
                    <button
                      onClick={handleAddLabel}
                      className="px-2.5 py-1 rounded-[6px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {t.common.save}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Separator */}
            <div className="h-px bg-white/5" />

            {/* Scheduling, Due Date & Recurrence Section */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-zinc-400" />
                  <span>{t.issueDrawer.planning}</span>
                </div>

                {notifPermission === "granted" ? (
                  <button
                    type="button"
                    onClick={handleTestNotification}
                    className="text-zinc-500 hover:text-white transition-colors cursor-pointer p-0.5"
                    title={tr("Test notification sound", "Test audio notifica")}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestPermission}
                    className="text-zinc-400 hover:text-white text-[10px] flex items-center gap-1 cursor-pointer transition-colors"
                    title={tr("Enable desktop notifications", "Abilita notifiche desktop")}
                  >
                    <Bell className="w-3 h-3" />
                    <span>{t.issueDrawer.enableAlerts}</span>
                  </button>
                )}
              </div>

              {/* Due Date & Time */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="font-medium">{t.issueDrawer.dueDate}</span>
                  {issue.dueDate && (
                    <button
                      type="button"
                      onClick={() => updateIssue(issue.id, { dueDate: null, dueTime: null })}
                      className="text-[10px] text-zinc-500 hover:text-rose-400 transition-colors flex items-center gap-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>{t.issueDrawer.remove}</span>
                    </button>
                  )}
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyQuickDueDate(0, "18:00")}
                    className="px-2 py-0.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    {t.issueDrawer.today}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickDueDate(1, "18:00")}
                    className="px-2 py-0.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    {t.issueDrawer.tomorrow}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickDueDate(7, "18:00")}
                    className="px-2 py-0.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    {t.issueDrawer.plusWeek}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <DateTimePicker mode="date" value={issue.dueDate || ""} onChange={(value) => updateIssue(issue.id, { dueDate: value || null })} />
                  <DateTimePicker mode="time" value={issue.dueTime || ""} onChange={(value) => updateIssue(issue.id, { dueTime: value || null })} />
                </div>
              </div>

              {/* Reminder Date & Time */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="font-medium">{t.issueDrawer.reminder}</span>
                  {issue.reminderDate && (
                    <button
                      type="button"
                      onClick={() => updateIssue(issue.id, { reminderDate: null, reminderTime: null })}
                      className="text-[10px] text-zinc-500 hover:text-rose-400 transition-colors flex items-center gap-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>{t.issueDrawer.remove}</span>
                    </button>
                  )}
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyQuickReminder(1)}
                    className="px-2 py-0.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    {t.issueDrawer.plusHour}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickReminder(3)}
                    className="px-2 py-0.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    {t.issueDrawer.plusThreeHours}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickReminder(24)}
                    className="px-2 py-0.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    {t.issueDrawer.tomorrow}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <DateTimePicker mode="date" value={issue.reminderDate || ""} accent="amber" onChange={(value) => updateIssue(issue.id, { reminderDate: value || null })} />
                  <DateTimePicker mode="time" value={issue.reminderTime || ""} accent="amber" onChange={(value) => updateIssue(issue.id, { reminderTime: value || null })} />
                </div>
              </div>

              {/* Recurrence & Cron */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="font-medium">{t.issueDrawer.recurrence}</span>
                  {issue.cronExpression && (
                    <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-white/10">
                      {issue.cronExpression}
                    </span>
                  )}
                </div>

                <LinearSelect
                  options={recurrenceOptions}
                  value={issue.recurrence || "none"}
                  onChange={(val) => {
                    const nextRec = val as IssueRecurrence;
                    updateIssue(issue.id, { recurrence: nextRec });
                  }}
                  fullWidth
                  size="sm"
                />

                {issue.recurrence === "weekly" && (
                  <div className="flex items-center justify-between gap-1 pt-1">
                    {weekdays.map((wd) => {
                      const isSelected = (issue.recurrenceDays || []).includes(wd.day);
                      return (
                        <button
                          key={wd.day}
                          type="button"
                          onClick={() => handleToggleRecurrenceDay(wd.day)}
                          className={cn(
                            "flex-1 h-7 rounded-[4px] text-xs font-medium flex items-center justify-center transition-colors cursor-pointer",
                            isSelected
                              ? "bg-white text-zinc-950 font-bold"
                              : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-white/5"
                          )}
                          title={wd.full}
                        >
                          {wd.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {issue.recurrence === "custom" && (
                  <div className="pt-2">
                    <CronJobBuilder
                      initialCron={issue.cronExpression}
                      onChange={(cron, human) => {
                        updateIssue(issue.id, {
                          cronExpression: cron,
                          cronHumanReadable: human,
                        });
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <ConfirmDestructiveDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === "issue"
            ? tr("Delete this issue?", "Eliminare questa issue?")
            : tr("Delete this comment?", "Eliminare questo commento?")
        }
        itemName={
          pendingDelete?.kind === "issue"
            ? `${issue.identifier} - ${issue.title}`
            : pendingDelete?.kind === "comment"
              ? pendingDelete.body.slice(0, 80) || tr("Comment", "Commento")
              : undefined
        }
        description={
          pendingDelete?.kind === "issue"
            ? tr(
                "The issue will be moved to Trash.",
                "L'issue verrà spostata nel Cestino."
              )
            : tr(
                "This comment will be removed permanently.",
                "Questo commento verrà eliminato definitivamente."
              )
        }
        confirmLabel={
          pendingDelete?.kind === "issue"
            ? tr("Move to Trash", "Sposta nel Cestino")
            : tr("Delete comment", "Elimina commento")
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === "issue") {
            handleDelete();
          } else {
            deleteIssueComment(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};
