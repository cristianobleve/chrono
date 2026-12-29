"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLinearStore } from "@/store/useLinearStore";
import { useRouter } from "next/navigation";
import {
  X,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Palette,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { PriorityIcon } from "@/components/ui/PriorityIcon";
import { ProjectIconBadge } from "@/components/ui/ProjectIconBadge";
import { ProjectIconPicker } from "@/components/projects/ProjectIconPicker";
import { ProjectCoverPicker } from "@/components/projects/ProjectCoverPicker";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { Priority, ProjectStatus } from "@/types";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";

const DEFAULT_ICON_BG = "#18181b";
const DEFAULT_ICON_COLOR = "#f4f4f5";

const pad = (value: number) => String(value).padStart(2, "0");
const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

interface PortalDateButtonProps {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  lang: string;
}

const PortalDateButton: React.FC<PortalDateButtonProps> = ({
  value,
  onChange,
  placeholder,
  lang,
}) => {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({
    left: 16,
  });
  const [viewDate, setViewDate] = useState(() => {
    const parsed = value ? new Date(`${value}T12:00:00`) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (value) {
      const parsed = new Date(`${value}T12:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        setViewDate(parsed);
      }
    }
  }, [value]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 248;
    const popoverHeight = 290;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openAbove = spaceBelow < popoverHeight && spaceAbove > spaceBelow;
    const left = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - popoverWidth - 12)
    );
    setCoords({
      top: openAbove ? undefined : rect.bottom + 6,
      bottom: openAbove ? window.innerHeight - rect.top + 6 : undefined,
      left,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setOpen(false);
      }
    };
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey, true);
    };
  }, [open, updatePosition]);

  const monthDays = useMemo(() => {
    const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const dayNumber = index - startOffset + 1;
      return dayNumber > 0 && dayNumber <= daysInMonth
        ? new Date(viewDate.getFullYear(), viewDate.getMonth(), dayNumber)
        : null;
    });
  }, [viewDate]);

  const intlLocale = lang === "en" ? "en-US" : lang === "it" ? "it-IT" : lang;
  const displayLabel = value
    ? new Date(`${value}T12:00:00`).toLocaleDateString(intlLocale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : placeholder;

  const isIt = lang === "it";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "h-8 px-2.5 rounded-[8px] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30",
          open
            ? "bg-[#202227] border-white/25 text-white"
            : "bg-[#18191d] hover:bg-[#202227] border-white/10 hover:border-white/20",
          value ? "text-white" : "text-zinc-300 hover:text-white"
        )}
      >
        <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        <span>{displayLabel}</span>
      </button>

      {open &&
        mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords.left}px`,
              zIndex: 99999,
            }}
            className="w-[248px] rounded-[12px] border border-white/10 bg-[#18191c] p-2.5 shadow-[0_18px_42px_rgba(0,0,0,0.85)] animate-slide-up select-none"
          >
            <div className="flex items-center justify-between px-1 pb-2">
              <button
                type="button"
                aria-label={isIt ? "Mese precedente" : "Previous month"}
                onClick={() =>
                  setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))
                }
                className="rounded-[6px] p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-[11px] font-semibold capitalize text-white">
                {viewDate.toLocaleDateString(intlLocale, { month: "long", year: "numeric" })}
              </span>
              <button
                type="button"
                aria-label={isIt ? "Mese successivo" : "Next month"}
                onClick={() =>
                  setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))
                }
                className="rounded-[6px] p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 border-b border-white/[0.07] pb-1 text-center text-[10px] font-medium text-zinc-500">
              {(isIt ? ["L", "M", "M", "G", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"]).map(
                (day, index) => (
                  <span key={`${day}-${index}`}>{day}</span>
                )
              )}
            </div>

            <div className="grid grid-cols-7 gap-0.5 pt-1">
              {monthDays.map((date, index) => {
                if (!date) return <span key={`empty-${index}`} className="h-7" />;
                const key = toDateKey(date);
                const selected = value === key;
                const today = toDateKey(new Date()) === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange(key);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex h-7 items-center justify-center rounded-[6px] text-[11px] transition-colors cursor-pointer",
                      selected
                        ? "bg-white font-semibold text-zinc-950"
                        : "text-zinc-300 hover:bg-white/10 hover:text-white",
                      today && !selected && "border border-white/30 text-white"
                    )}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-white/[0.07] pt-2">
              <button
                type="button"
                onClick={() => {
                  onChange(toDateKey(new Date()));
                  setOpen(false);
                }}
                className="rounded-[6px] px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
              >
                {isIt ? "Oggi" : "Today"}
              </button>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="rounded-[6px] px-2 py-1 text-[11px] text-zinc-400 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
                >
                  {isIt ? "Rimuovi" : "Clear"}
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const NewProjectModal: React.FC = () => {
  const { t, lang, isIt, tr } = useTranslation();
  const {
    activeModal,
    setActiveModal,
    createProject,
    addToast,
    currentWorkspaceId,
    team,
    workspace,
  } = useLinearStore();
  const router = useRouter();

  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("Backlog");
  const [priority, setPriority] = useState<Priority>("none");
  const [targetDate, setTargetDate] = useState("");
  const [nameError, setNameError] = useState(false);

  const [icon, setIcon] = useState("");
  const [iconBg, setIconBg] = useState(DEFAULT_ICON_BG);
  const [iconColor, setIconColor] = useState(DEFAULT_ICON_COLOR);
  const [showIconPicker, setShowIconPicker] = useState(false);

  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverGradient, setCoverGradient] = useState<string | null>(null);
  const [showCoverPicker, setShowCoverPicker] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const resetForm = useCallback(() => {
    setName("");
    setSummary("");
    setDescription("");
    setStatus("Backlog");
    setPriority("none");
    setTargetDate("");
    setNameError(false);
    setIcon("");
    setIconBg(DEFAULT_ICON_BG);
    setIconColor(DEFAULT_ICON_COLOR);
    setCoverUrl(null);
    setCoverGradient(null);
    setShowIconPicker(false);
    setShowCoverPicker(false);
  }, []);

  const handleClose = useCallback(() => {
    resetForm();
    setActiveModal(null);
  }, [resetForm, setActiveModal]);

  useEffect(() => {
    if (activeModal !== "new_project") return;
    resetForm();
    const focusTimer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 30);
    return () => {
      clearTimeout(focusTimer);
    };
  }, [activeModal, resetForm]);

  useEffect(() => {
    if (activeModal !== "new_project") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !showIconPicker && !showCoverPicker) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        handleClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeModal, showIconPicker, showCoverPicker, handleClose]);

  if (activeModal !== "new_project") return null;

  const derivedInitial = name.trim() ? name.trim().charAt(0).toUpperCase() : "P";
  const effectiveIcon = icon || derivedInitial;

  const submitProject = () => {
    if (!name.trim()) {
      setNameError(true);
      nameInputRef.current?.focus();
      return;
    }
    if (!currentWorkspaceId) {
      addToast({
        title: tr("No workspace selected", "Workspace non selezionato"),
        description: tr(
          "Select or create an active workspace before creating a project.",
          "Seleziona o crea un workspace attivo prima di creare un progetto."
        ),
        type: "warning",
      });
      return;
    }

    const newProj = createProject({
      name: name.trim(),
      summary: summary.trim(),
      description: description.trim(),
      status,
      priority,
      icon: effectiveIcon,
      iconSymbol: effectiveIcon,
      iconBg,
      iconColor,
      coverUrl,
      coverGradient,
      workspaceId: currentWorkspaceId,
      targetDate: targetDate ? new Date(`${targetDate}T12:00:00`).toISOString() : undefined,
    });

    handleClose();
    router.push(`/project/${newProj.slug}`);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    submitProject();
  };

  const statusOptions: SelectOption[] = [
    { value: "Backlog", label: t.projects.backlog, icon: <StatusIcon status="backlog" /> },
    { value: "Planned", label: t.projects.planned, icon: <StatusIcon status="todo" /> },
    { value: "In Progress", label: t.projects.inProgress, icon: <StatusIcon status="in_progress" /> },
    { value: "Completed", label: t.projects.completed, icon: <StatusIcon status="done" /> },
    { value: "Canceled", label: t.projects.canceled, icon: <StatusIcon status="canceled" /> },
  ];

  const priorityOptions: SelectOption[] = [
    { value: "none", label: isIt ? "Nessuna priorità" : "No priority", icon: <PriorityIcon priority="none" /> },
    { value: "low", label: t.issues.low, icon: <PriorityIcon priority="low" /> },
    { value: "medium", label: t.issues.medium, icon: <PriorityIcon priority="medium" /> },
    { value: "high", label: t.issues.high, icon: <PriorityIcon priority="high" /> },
    { value: "urgent", label: t.issues.urgent, icon: <PriorityIcon priority="urgent" /> },
  ];

  const hasCover = Boolean(coverUrl || coverGradient);

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 animate-fade-in select-none"
        onClick={handleClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-project-modal-title"
          className="w-full max-w-[640px] bg-[#101013] border border-white/[0.1] squircle-shell shadow-[0_24px_64px_-16px_rgba(0,0,0,0.88)] overflow-hidden flex flex-col max-h-[90vh] t-modal-panel"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Unified Monochrome Header */}
          <div className="h-12 px-5 border-b border-white/[0.07] bg-[#101013] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-[5px] border border-white/[0.1] bg-white/[0.04] font-mono text-[10px] font-medium text-zinc-300 shrink-0">
                {team.key.substring(0, 3)}
              </span>
              <h2
                id="new-project-modal-title"
                className="text-[13px] font-medium text-zinc-100 tracking-[-0.01em] truncate"
              >
                {t.modals.newProjectTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleClose}
              aria-label={t.common.close}
              className="h-8 w-8 inline-flex items-center justify-center squircle-control text-zinc-400 hover:text-white hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 transition-colors duration-150 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Wrapping Scrollable Body & Unified Footer */}
          <form
            onSubmit={handleCreate}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                submitProject();
              }
            }}
            className="flex-1 min-h-0 flex flex-col bg-[#101013]"
          >
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6 flex flex-col gap-5">
              {/* Optional Cover Preview (Only shown when explicitly selected) */}
              {hasCover && (
                <div className="relative w-full h-28 rounded-[10px] overflow-hidden border border-white/[0.09] shrink-0 group">
                  {coverUrl ? (
                    <img
                      src={resolveClientMediaUrl(coverUrl) || coverUrl}
                      alt={tr("Project cover", "Copertina progetto")}
                      className="w-full h-full object-cover"
                    />
                  ) : coverGradient ? (
                    <div className="w-full h-full" style={{ background: coverGradient }} />
                  ) : null}

                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowCoverPicker(true)}
                      className="h-7 px-2.5 rounded-[7px] bg-black/75 hover:bg-black/90 border border-white/15 text-zinc-100 text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3 text-zinc-300" />
                      <span>{t.projectDetail.changeCover}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCoverUrl(null);
                        setCoverGradient(null);
                      }}
                      aria-label={isIt ? "Rimuovi copertina" : "Remove cover"}
                      className="h-7 w-7 rounded-[7px] bg-black/75 hover:bg-black/90 border border-white/15 text-zinc-300 hover:text-white inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {/* Project Icon & Title Identity */}
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowIconPicker(true)}
                  aria-label={t.modals.customizeIcon}
                  title={t.modals.customizeIcon}
                  className="shrink-0 rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <ProjectIconBadge
                    icon={effectiveIcon}
                    iconBg={iconBg}
                    iconColor={iconColor}
                    name={name || tr("Project", "Progetto")}
                    size="lg"
                    className="hover:border-white/25"
                  />
                </button>

                <div className="flex-1 min-w-0 flex flex-col gap-1.5 pt-0.5">
                  <label htmlFor="new-project-name" className="sr-only">
                    {t.modals.projectNamePlaceholder}
                  </label>
                  <input
                    id="new-project-name"
                    ref={nameInputRef}
                    type="text"
                    placeholder={t.modals.projectNamePlaceholder}
                    value={name}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setName(nextVal);
                      if (nameError && nextVal.trim()) setNameError(false);
                      if (!icon || icon.length <= 1) {
                        setIcon(nextVal.trim() ? nextVal.trim().charAt(0).toUpperCase() : "");
                      }
                    }}
                    className="w-full bg-transparent text-[20px] sm:text-[22px] font-semibold text-white placeholder:text-zinc-500 focus:outline-none tracking-[-0.025em] leading-tight"
                  />

                  <label htmlFor="new-project-summary" className="sr-only">
                    {t.modals.projectSummaryPlaceholder}
                  </label>
                  <input
                    id="new-project-summary"
                    type="text"
                    placeholder={t.modals.projectSummaryPlaceholder}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="w-full bg-transparent text-[13px] text-zinc-300 placeholder:text-zinc-500 focus:outline-none leading-snug"
                  />

                  {nameError && (
                    <p role="alert" className="text-[11px] text-red-400 pt-0.5">
                      {isIt ? "Inserisci il nome del progetto." : "Enter a project name."}
                    </p>
                  )}
                </div>
              </div>

              {/* Properties Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 pt-4 border-t border-white/[0.07]">
                <LinearSelect
                  options={statusOptions}
                  value={status}
                  onChange={(val) => setStatus(val as ProjectStatus)}
                  size="md"
                  triggerClassName="w-auto px-2.5 gap-1.5"
                />

                <LinearSelect
                  options={priorityOptions}
                  value={priority}
                  onChange={(val) => setPriority(val as Priority)}
                  size="md"
                  triggerClassName="w-auto px-2.5 gap-1.5"
                />

                <PortalDateButton
                  value={targetDate}
                  onChange={setTargetDate}
                  placeholder={t.modals.targetDateLabel}
                  lang={lang}
                />

                <button
                  type="button"
                  onClick={() => setShowIconPicker(true)}
                  aria-label={t.modals.customizeIcon}
                  title={t.modals.customizeIcon}
                  className="h-8 px-2.5 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 hover:border-white/20 text-zinc-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>{isIt ? "Icona" : "Icon"}</span>
                </button>

                {!hasCover && (
                  <button
                    type="button"
                    onClick={() => setShowCoverPicker(true)}
                    aria-label={t.projectDetail.changeCover}
                    title={t.projectDetail.changeCover}
                    className="h-8 px-2.5 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 hover:border-white/20 text-zinc-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>{isIt ? "Copertina" : "Cover"}</span>
                  </button>
                )}
              </div>

              {/* Description Field */}
              <div>
                <label htmlFor="new-project-description" className="sr-only">
                  {t.modals.projectDescriptionPlaceholder}
                </label>
                <div className="rounded-[10px] bg-white/[0.025] border border-white/[0.08] focus-within:border-white/25 transition-colors duration-150">
                  <textarea
                    id="new-project-description"
                    rows={4}
                    placeholder={t.modals.projectDescriptionPlaceholder}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full min-h-[112px] bg-transparent p-3.5 text-[13px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 resize-none focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Unified Monochrome Footer */}
            <div className="px-5 py-3.5 border-t border-white/[0.07] bg-[#101013] flex items-center justify-between gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-zinc-500 min-w-0">
                <span className="truncate max-w-[200px]">{workspace.name || team.name}</span>
                <span className="inline-flex items-center gap-1 text-zinc-500">
                  <kbd className="kbd-shortcut">Ctrl</kbd>
                  <kbd className="kbd-shortcut">↵</kbd>
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-9 px-3.5 squircle-control bg-transparent hover:bg-white/[0.06] text-zinc-400 hover:text-white text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="h-9 px-4 squircle-control bg-white hover:bg-zinc-200 disabled:opacity-35 disabled:hover:bg-white disabled:cursor-not-allowed text-[#09090b] text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 cursor-pointer"
                >
                  {t.modals.createProjectSubmit}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Project Icon Customizer Modal */}
      <ProjectIconPicker
        isOpen={showIconPicker}
        onClose={() => setShowIconPicker(false)}
        icon={icon}
        iconBg={iconBg}
        iconColor={iconColor}
        projectName={name || (isIt ? "Nuovo Progetto" : "New Project")}
        onSave={(customization) => {
          setIcon(customization.icon);
          setIconBg(customization.iconBg);
          setIconColor(customization.iconColor);
        }}
      />

      {/* Project Cover Picker Modal */}
      <ProjectCoverPicker
        isOpen={showCoverPicker}
        onClose={() => setShowCoverPicker(false)}
        currentCoverUrl={coverUrl}
        currentCoverGradient={coverGradient}
        onSave={(cover) => {
          setCoverUrl(cover.coverUrl);
          setCoverGradient(cover.coverGradient);
        }}
      />
    </>
  );
};
