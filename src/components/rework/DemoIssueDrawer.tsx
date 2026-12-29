"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  FileSearch,
  Film,
  Image as ImageIcon,
  MessageSquare,
  Music,
  Paperclip,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { IssueAttachment, IssuePriority, IssueStatus } from "@/types";
import type { DemoIssue, DemoProject, DemoUser } from "./demoData";
import {
  CompactDropdown,
  IssueStatusGlyph,
  PriorityGlyph,
  useReworkMeta,
} from "./SaaSPrimitives";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import type { AdaptiveMediaMode } from "@/components/extpackets/AdaptiveMediaModal";
import { useTranslation } from "@/i18n";

const AdaptiveMediaModal = dynamic(
  () => import("@/components/extpackets/AdaptiveMediaModal").then((m) => m.AdaptiveMediaModal),
  { ssr: false }
);

const ExtUploaderSurface = dynamic(
  () => import("@/components/extpackets/ExtPacketsViewers").then((m) => m.ExtUploaderSurface),
  { ssr: false }
);

interface DemoIssueDrawerProps {
  issue: DemoIssue | null;
  projects: DemoProject[];
  users: DemoUser[];
  onClose: () => void;
  onUpdate: (issueId: string, patch: Partial<DemoIssue>) => void;
  onAddComment: (issueId: string, body: string) => void;
}

export const DemoIssueDrawer: React.FC<DemoIssueDrawerProps> = ({
  issue,
  projects,
  users,
  onClose,
  onUpdate,
  onAddComment,
}) => {
  const { tr, tf, translateTerm } = useTranslation();
  const { issueStatusMeta, priorityMeta } = useReworkMeta();
  const [commentText, setCommentText] = useState("");
  const [showUploader, setShowUploader] = useState(false);
  const [viewerState, setViewerState] = useState<{
    open: boolean;
    mode: AdaptiveMediaMode;
    src: string | null;
    title: string;
  }>({ open: false, mode: "pdf_visualizer", src: null, title: "" });

  const statusOptions = useMemo(
    () =>
      (["backlog", "todo", "in_progress", "done", "canceled"] as const).map((s) => ({
        value: s,
        label: issueStatusMeta[s].label,
        icon: <IssueStatusGlyph status={s} />,
      })),
    [issueStatusMeta]
  );

  const priorityOptions = useMemo(
    () =>
      (["urgent", "high", "medium", "low", "none"] as const).map((p) => ({
        value: p,
        label: priorityMeta[p].label,
        icon: <PriorityGlyph priority={p} />,
      })),
    [priorityMeta]
  );

  const assigneeOptions = useMemo(
    () => [
      { value: "none", label: tr("Unassigned", "Non assegnata") },
      ...users.map((u) => ({ value: u.id, label: u.name, hint: u.initials })),
    ],
    [tr, users]
  );

  const projectOptions = useMemo(
    () => [
      { value: "none", label: tr("No project", "Nessun progetto") },
      ...projects.map((p) => ({
        value: p.id,
        label: p.name,
        hint: p.identifier,
        icon: (
          <ProjectSquircleBadge
            iconKey={p.iconKey}
            icon={p.icon}
            iconBg={p.iconBg}
            iconColor={p.iconColor}
            size="xs"
          />
        ),
      })),
    ],
    [tr, projects]
  );

  if (!issue) return null;

  const attachments = issue.attachments || [];

  const inferMediaKind = (att: IssueAttachment): "pdf" | "video" | "audio" | "image" => {
    const mime = (att.mimeType || "").toLowerCase();
    const url = (att.url || "").toLowerCase();
    const name = (att.name || "").toLowerCase();
    if (mime.includes("pdf") || url.endsWith(".pdf") || name.endsWith(".pdf")) return "pdf";
    if (mime.startsWith("video/") || /\.(mp4|webm|mov|m3u8)(\?|$)/.test(url)) return "video";
    if (mime.startsWith("audio/") || /\.(mp3|wav|m4a|ogg)(\?|$)/.test(url)) return "audio";
    return "image";
  };

  const openAttachmentAdaptive = async (att: IssueAttachment) => {
    const kind = inferMediaKind(att);
    if (kind === "image") {
      const images = attachments
        .filter((a) => inferMediaKind(a) === "image")
        .map((a) => ({ src: a.url, caption: a.name, alt: a.name, type: "image" as const }));
      const idx = Math.max(
        0,
        images.findIndex((item) => item.src === att.url)
      );
      const { openExtLightboxGallery } = await import("@/components/extpackets/ExtPacketsViewers");
      await openExtLightboxGallery(
        images.length > 0 ? images : [{ src: att.url, caption: att.name, type: "image" }],
        idx
      );
      return;
    }

    setViewerState({
      open: true,
      mode: kind === "pdf" ? "pdf_visualizer" : kind === "video" ? "video" : "audio",
      src: att.url,
      title: att.name,
    });
  };

  const currentProject = projects.find((p) => p.id === issue.projectId);

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(issue.id, commentText.trim());
    setCommentText("");
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-label={tf("Details for {id}", "Dettagli {id}", { id: issue.identifier })}
        className="relative z-10 w-full max-w-[460px] h-full bg-[#121317] border-l border-[#262932] shadow-2xl flex flex-col"
      >
        <div className="px-5 pt-4 pb-2 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[12px] text-[#9ea4b0]">
            {currentProject && (
              <>
                <span className="inline-flex items-center gap-1.5 text-[#d4d8e0]">
                  <ProjectSquircleBadge
                    iconKey={currentProject.iconKey}
                    icon={currentProject.icon}
                    iconBg={currentProject.iconBg}
                    iconColor={currentProject.iconColor}
                    size="xs"
                  />
                  <span>{currentProject.name}</span>
                </span>
                <span>/</span>
              </>
            )}
            <span className="font-mono text-[#f1f3f5]">{issue.identifier}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Close details", "Chiudi dettagli")}
            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto chrono-rework-scroll p-5 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="rw-font-display text-[17px] font-semibold leading-snug text-[#f1f3f5]">
              {issue.title}
            </h2>
            <p className="text-[13px] leading-relaxed text-[#9ea4b0]">
              {issue.description}
            </p>
          </div>

          <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-y-2.5 text-[12.5px]">
            <span className="text-[#6c727f]">{tr("Status", "Stato")}</span>
            <CompactDropdown
              size="md"
              options={statusOptions}
              value={issue.status}
              onChange={(v) => onUpdate(issue.id, { status: v as IssueStatus })}
              fullWidth
            />

            <span className="text-[#6c727f]">{tr("Priority", "Priorità")}</span>
            <CompactDropdown
              size="md"
              options={priorityOptions}
              value={issue.priority}
              onChange={(v) => onUpdate(issue.id, { priority: v as IssuePriority })}
              fullWidth
            />

            <span className="text-[#6c727f]">{tr("Assignee", "Assegnatario")}</span>
            <CompactDropdown
              size="md"
              options={assigneeOptions}
              value={issue.assigneeId || "none"}
              onChange={(v) => onUpdate(issue.id, { assigneeId: v === "none" ? null : v })}
              fullWidth
            />

            <span className="text-[#6c727f]">{tr("Project", "Progetto")}</span>
            <CompactDropdown
              size="md"
              options={projectOptions}
              value={issue.projectId || "none"}
              onChange={(v) => onUpdate(issue.id, { projectId: v === "none" ? null : v })}
              fullWidth
            />
          </div>

          {/* Adaptive ExtPackets Attachments Section */}
          <div className="pt-2 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-medium text-[#6c727f]">
                <Paperclip className="w-3.5 h-3.5" />
                <span>{tf("Attachments ({count})", "Allegati ({count})", { count: attachments.length })}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowUploader((v) => !v)}
                className="h-[24px] px-2.5 rw-squircle-control border border-[#2c303b] bg-[#17191f] hover:border-[#414757] text-[11px] text-[#f1f3f5] cursor-pointer"
              >
                {showUploader ? tr("Close upload", "Chiudi upload") : tr("+ Attach file", "+ Allega file")}
              </button>
            </div>

            {showUploader && (
              <div className="p-2 rw-squircle-tray bg-[#17191f] border border-[#262932]">
                <ExtUploaderSurface
                  onUploaded={(res) => {
                    const nextItem: IssueAttachment = {
                      id: `att-${Date.now()}`,
                      name: res.filename,
                      url: res.url,
                      mimeType: res.mimeType,
                      size: res.size,
                      createdAt: new Date().toISOString(),
                    };
                    onUpdate(issue.id, {
                      attachments: [...attachments, nextItem],
                    });
                    setShowUploader(false);
                  }}
                />
              </div>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {attachments.map((att) => {
                  const k = inferMediaKind(att);
                  return (
                    <div
                      key={att.id}
                      className="px-2.5 py-2 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3c4152] flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => void openAttachmentAdaptive(att)}
                        className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                      >
                        {k === "pdf" ? (
                          <FileSearch className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        ) : k === "video" ? (
                          <Film className="w-3.5 h-3.5 text-[#d4d8e0] shrink-0" />
                        ) : k === "audio" ? (
                          <Music className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        )}
                        <span className="text-[12px] text-[#f1f3f5] truncate">{att.name}</span>
                      </button>

                      <button
                        type="button"
                        aria-label={tf("Remove {name}", "Rimuovi {name}", { name: att.name })}
                        onClick={() =>
                          onUpdate(issue.id, {
                            attachments: attachments.filter((a) => a.id !== att.id),
                          })
                        }
                        className="w-6 h-6 rw-squircle-control text-[#6c727f] hover:text-rose-400 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#6c727f]">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{tf("Activity ({count})", "Attività ({count})", { count: issue.comments.length })}</span>
            </div>

            {issue.comments.map((c) => (
              <div key={c.id} className="p-3 rw-squircle-card flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#f1f3f5]">{c.authorName}</span>
                  <span className="text-[#6c727f]">{translateTerm(c.createdAt)}</span>
                </div>
                <p className="text-[12.5px] text-[#d4d8e0] leading-relaxed">{c.body}</p>
              </div>
            ))}

            <form onSubmit={submitComment} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={tr("Write an update...", "Scrivi un aggiornamento...")}
                className="flex-1 h-[32px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-35 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Send className="w-3 h-3" />
                <span>{tr("Send", "Invia")}</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {viewerState.open && (
        <AdaptiveMediaModal
          open={viewerState.open}
          mode={viewerState.mode}
          src={viewerState.src}
          title={viewerState.title}
          onClose={() => setViewerState((prev) => ({ ...prev, open: false }))}
        />
      )}
    </div>
  );
};
