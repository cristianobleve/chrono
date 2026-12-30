"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import type {
  IssuePriority,
  IssueStatus,
  ProjectStatus,
  UserAvailabilityStatus,
} from "@/types";
import { cn } from "@/lib/utils";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { getLocalAvatar } from "@/lib/storage";
import {
  useTranslation,
  getLocalizedAvailabilityMeta,
  getLocalizedIssueStatusMeta,
  getLocalizedPriorityMeta,
  getLocalizedProjectStatusMeta,
} from "@/i18n";

export const ISSUE_STATUS_META = getLocalizedIssueStatusMeta("en");

export const PROJECT_STATUS_META = getLocalizedProjectStatusMeta("en");

export const PRIORITY_META = getLocalizedPriorityMeta("en");

export function useReworkMeta() {
  const { lang } = useTranslation();
  return {
    lang,
    issueStatusMeta: getLocalizedIssueStatusMeta(lang),
    projectStatusMeta: getLocalizedProjectStatusMeta(lang),
    priorityMeta: getLocalizedPriorityMeta(lang),
    availabilityMeta: getLocalizedAvailabilityMeta(lang),
  };
}

export const IssueStatusGlyph: React.FC<{ status: IssueStatus; className?: string }> = ({
  status,
  className,
}) => {
  if (status === "done") {
    return (
      <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" fill="#10b981" />
        <path
          d="M5.2 8.2L7.1 10.1L10.9 6.1"
          fill="none"
          stroke="#0c0d10"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (status === "in_progress") {
    return (
      <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
        <circle cx="8" cy="8" r="6" fill="none" stroke="#e5b54f" strokeWidth="1.5" />
        <path d="M8 3.2A4.8 4.8 0 0 1 12.8 8A4.8 4.8 0 0 1 8 12.8Z" fill="#e5b54f" />
      </svg>
    );
  }

  if (status === "backlog") {
    return (
      <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
        <circle
          cx="8"
          cy="8"
          r="5.75"
          fill="none"
          stroke="#689ff2"
          strokeWidth="1.4"
          strokeDasharray="2.2 2.2"
        />
      </svg>
    );
  }

  if (status === "canceled") {
    return (
      <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
        <circle cx="8" cy="8" r="5.75" fill="none" stroke="#6c727f" strokeWidth="1.4" />
        <path d="M5.8 5.8L10.2 10.2M10.2 5.8L5.8 10.2" stroke="#6c727f" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
      <circle cx="8" cy="8" r="5.75" fill="none" stroke="#9ea4b0" strokeWidth="1.5" />
    </svg>
  );
};

export const PriorityGlyph: React.FC<{ priority: IssuePriority; className?: string }> = ({
  priority,
  className,
}) => {
  if (priority === "urgent") {
    return (
      <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" rx="3.5" fill="#ef6461" />
        <path d="M8 4.8V8.8" stroke="#0c0d10" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="8" cy="11.2" r="0.9" fill="#0c0d10" />
      </svg>
    );
  }

  if (priority === "none") {
    return (
      <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
        <path d="M3.5 8H6M7 8H9.5M10.5 8H13" stroke="#5e6573" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  const activeBars = priority === "high" ? 3 : priority === "medium" ? 2 : 1;
  const color = PRIORITY_META[priority].color;

  return (
    <svg viewBox="0 0 16 16" className={cn("w-3.5 h-3.5 shrink-0", className)} aria-hidden="true">
      <rect x="2.5" y="9.5" width="2.3" height="4" rx="0.7" fill={activeBars >= 1 ? color : "#373b46"} />
      <rect x="6.8" y="6.5" width="2.3" height="7" rx="0.7" fill={activeBars >= 2 ? color : "#373b46"} />
      <rect x="11.1" y="3.5" width="2.3" height="10" rx="0.7" fill={activeBars >= 3 ? color : "#373b46"} />
    </svg>
  );
};

export interface CompactOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  hint?: string;
}

export interface CompactDropdownProps {
  options: CompactOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  align?: "left" | "right";
  size?: "sm" | "md" | "lg";
  triggerClassName?: string;
  fullWidth?: boolean;
  showChevron?: boolean;
  iconOnly?: boolean;
  ariaLabel?: string;
}

export const CompactDropdown: React.FC<CompactDropdownProps> = ({
  options,
  value,
  onChange,
  placeholder,
  align = "left",
  size = "sm",
  triggerClassName,
  fullWidth = false,
  showChevron = true,
  iconOnly = false,
  ariaLabel,
}) => {
  const { tr } = useTranslation();
  const effectivePlaceholder = placeholder ?? tr("Select", "Seleziona");
  const reactId = useId();
  const safeToken = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const popoverId = `rw-pop-${safeToken}`;
  const anchorName = `--rw-anchor-${safeToken}`;

  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = menuRef.current;
    if (!el) return;

    const handleToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      const isOpen = toggleEvent.newState === "open";
      setOpen(isOpen);

      if (
        isOpen &&
        triggerRef.current &&
        typeof CSS !== "undefined" &&
        !CSS.supports?.("position-area", "block-end")
      ) {
        const rect = triggerRef.current.getBoundingClientRect();
        const maxAllowed = Math.max(200, window.innerWidth - 24);
        const width = Math.min(Math.max(rect.width, 200), maxAllowed);
        const estHeight = Math.min(272, options.length * 36 + 16);
        const left =
          align === "right"
            ? Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
            : Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
        const fitsBelow = rect.bottom + 6 + estHeight <= window.innerHeight - 12;
        const top = fitsBelow
          ? rect.bottom + 6
          : Math.max(12, rect.top - 6 - estHeight);

        el.style.setProperty("--rw-pop-top", `${Math.round(top)}px`);
        el.style.setProperty("--rw-pop-left", `${Math.round(left)}px`);
        el.style.setProperty("--rw-pop-minw", `${Math.round(width)}px`);
        el.style.setProperty("--rw-pop-maxw", `${Math.round(width)}px`);
      }
    };

    el.addEventListener("toggle", handleToggle);
    return () => el.removeEventListener("toggle", handleToggle);
  }, [align, options.length]);

  const current = options.find((o) => o.value === value);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-rw-opt]")
    );
    if (buttons.length === 0) return;
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      buttons[(idx + 1) % buttons.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      buttons[(idx - 1 + buttons.length) % buttons.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      buttons[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      buttons[buttons.length - 1]?.focus();
    }
  };

  const sizeTriggerCls =
    size === "lg"
      ? "min-h-[2.625rem] px-3.5 py-2 text-[0.84375rem]"
      : size === "md"
        ? "min-h-[2.375rem] px-3 py-1.5 text-[0.8125rem]"
        : "min-h-[1.875rem] px-2.5 py-1 text-[0.75rem]";

  const sizeOptionCls =
    size === "sm"
      ? "min-h-[1.875rem] px-2.5 py-1.5 text-[0.75rem]"
      : "min-h-[2.25rem] px-3 py-2 text-[0.8125rem]";

  const anchorStyle = { anchorName } as React.CSSProperties;
  const popoverStyle = { positionAnchor: anchorName } as React.CSSProperties;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={popoverId}
        popoverTargetAction="toggle"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ariaLabel || (iconOnly && current ? current.label : undefined)}
        title={iconOnly && current ? current.label : undefined}
        style={anchorStyle}
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn(
          "rw-squircle-control border text-[var(--rw-text-primary)] inline-flex items-center justify-between gap-2 transition-colors cursor-pointer select-none",
          sizeTriggerCls,
          open
            ? "bg-[#242730] border-[#3a3e4d]"
            : "bg-[#1c1e25] border-[#262932] hover:bg-[#242730] hover:border-[#323642]",
          fullWidth && "w-full",
          triggerClassName
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {current?.icon}
          {!iconOnly && (
            <span className="truncate">{current ? current.label : effectivePlaceholder}</span>
          )}
        </span>
        {showChevron && !iconOnly && (
          <ChevronDown
            className={cn(
              "w-3.5 h-3.5 text-[#6c727f] shrink-0 transition-transform duration-150",
              open && "rotate-180 text-[#f1f3f5]"
            )}
          />
        )}
      </button>

      <div
        ref={menuRef}
        id={popoverId}
        popover="auto"
        data-align={align}
        data-match-width={fullWidth ? "true" : undefined}
        style={popoverStyle}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleMenuKeyDown}
        className="rw-portal-surface rw-anchor-popover rw-squircle-tray p-1.5 gap-0.5 overflow-y-auto overflow-x-hidden chrono-rework-scroll"
      >
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              data-rw-opt="true"
              title={opt.label}
              onClick={() => {
                onChange(opt.value);
                (menuRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null)?.hidePopover?.();
              }}
              className={cn(
                "w-full min-w-0 max-w-full rw-squircle-control text-left flex items-center justify-between gap-2 cursor-pointer transition-colors",
                sizeOptionCls,
                selected
                  ? "bg-[#2a2d38] text-[#f1f3f5] font-medium"
                  : "text-[#9ea4b0] hover:bg-[#242730] hover:text-[#f1f3f5]"
              )}
            >
              <span className="inline-flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                {opt.icon}
                <span className="truncate">{opt.label}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                {opt.hint && (
                  <span className="text-[0.65rem] font-mono text-[#6c727f]">{opt.hint}</span>
                )}
                {selected && <Check className="w-3.5 h-3.5 text-[#f1f3f5]" />}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
};

export interface RwNativeDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  maxWidth?: string;
  alignTop?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const RwNativeDialog: React.FC<RwNativeDialogProps> = ({
  open,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  maxWidth = "38rem",
  alignTop = false,
  className,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        try {
          dialog.showModal();
          const focusTarget =
            dialog.querySelector<HTMLElement>(
              "[data-autofocus]:not([disabled]), [autofocus]:not([disabled])"
            ) ||
            dialog.querySelector<HTMLElement>(
              'input:not([type="hidden"]):not([type="file"]):not([disabled]), textarea:not([disabled])'
            );
          if (focusTarget) {
            focusTarget.focus({ preventScroll: true });
          }
        } catch {
          // Fallback if browser fails re-entrant showModal
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) {
      dialog.setAttribute("closedby", "any");
      return;
    }

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pointerDownOutsideRef.current = e.target === dialog && isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pointerDownOutsideRef.current && e.target === dialog && isOutside(e)) {
        dialog.close();
      }
      pointerDownOutsideRef.current = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const dialogStyle = {
    "--rw-dialog-maxw": maxWidth,
    ...(alignTop ? { marginTop: "min(12vh, 6rem)" } : {}),
  } as React.CSSProperties;

  return (
    <dialog
      ref={dialogRef}
      style={dialogStyle}
      aria-labelledby={ariaLabelledBy}
      aria-label={!ariaLabelledBy ? ariaLabel : undefined}
      onCancel={(e) => {
        // Native file inputs dispatch bubbling `cancel` events when dismissed; only close when this <dialog> is cancelled.
        if (e.target !== dialogRef.current) return;
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        if (e.target !== dialogRef.current) return;
        onClose();
      }}
      className={cn(
        "rw-native-dialog w-full rw-squircle-shell border border-[#2b2f3c] bg-[#14161c] text-[#f1f3f5] shadow-[0_32px_88px_-16px_rgba(0,0,0,0.92)] rw-modal-surface",
        className
      )}
    >
      {children}
    </dialog>
  );
};

export interface ConfirmDestructiveDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  itemName?: string;
  itemMeta?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export const ConfirmDestructiveDialog: React.FC<ConfirmDestructiveDialogProps> = ({
  open,
  title,
  description,
  itemName,
  itemMeta,
  confirmLabel,
  cancelLabel,
  busy = false,
  onCancel,
  onConfirm,
}) => {
  const { tr } = useTranslation();
  const headingId = useId();
  const resolvedConfirm = confirmLabel ?? tr("Delete permanently", "Elimina definitivamente");
  const resolvedCancel = cancelLabel ?? tr("Cancel", "Annulla");

  return (
    <RwNativeDialog
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      ariaLabelledBy={headingId}
      maxWidth="28rem"
      className="p-5 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h3
          id={headingId}
          className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]"
        >
          {title}
        </h3>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          aria-label={tr("Close", "Chiudi")}
          className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] disabled:opacity-40 text-[#9ea4b0] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {itemName && (
        <div className="px-3 py-2.5 rw-squircle-control bg-[#101217] border border-[#232630] flex flex-col gap-0.5 min-w-0">
          <span className="text-[13px] font-medium text-[#f1f3f5] truncate">
            {itemName}
          </span>
          {itemMeta && (
            <span className="text-[11px] font-mono text-[#7c8290] truncate">
              {itemMeta}
            </span>
          )}
        </div>
      )}

      <div className="text-[12.5px] text-[#9ea4b0] leading-relaxed">{description}</div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          data-autofocus
          disabled={busy}
          onClick={onCancel}
          className="h-[34px] px-3.5 rw-squircle-control border border-[#262932] bg-[#17191f] hover:border-[#3a3e4d] disabled:opacity-45 text-[12px] font-medium text-[#d4d8e0] hover:text-white cursor-pointer"
        >
          {resolvedCancel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onConfirm()}
          className="h-[34px] px-4 rw-squircle-control bg-rose-600 hover:bg-rose-500 disabled:opacity-55 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{busy ? tr("Deleting...", "Eliminazione...") : resolvedConfirm}</span>
        </button>
      </div>
    </RwNativeDialog>
  );
};

export const KbdHint: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <kbd
    className={cn(
      "inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rw-squircle-badge-sm border border-[#2a2d37] bg-[#17191f] text-[10px] font-mono text-[#9ea4b0]",
      className
    )}
  >
    {children}
  </kbd>
);

const FALLBACK_COVERS = [
  "/demo-covers/chrono.jpg",
  "/demo-covers/everything.jpg",
  "/demo-covers/verdant.jpg",
  "/demo-covers/keystone.jpg",
  "/demo-covers/impianto.jpg",
] as const;

export function resolveProjectCover(coverUrl?: string | null, seed?: string): string {
  const resolved = resolveClientMediaUrl(coverUrl);
  if (resolved) return resolved;
  const s = seed || "chrono";
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_COVERS[hash % FALLBACK_COVERS.length];
}

export function getInitials(name?: string | null, fallback = "U"): string {
  const clean = (name || "").trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export const RwUserAvatar: React.FC<{
  name?: string | null;
  avatarUrl?: string | null;
  initials?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}> = ({ name, avatarUrl, initials, size = "sm", className }) => {
  const [imgError, setImgError] = useState(false);
  const [localDataUrl, setLocalDataUrl] = useState<string | null>(null);

  useEffect(() => {
    setImgError(false);
    if (!avatarUrl?.startsWith("local-avatar:")) {
      setLocalDataUrl(null);
      return;
    }
    const accountId = avatarUrl.replace("local-avatar:", "");
    try {
      const cached = localStorage.getItem(`chrono_avatar_${accountId}`);
      if (cached) {
        setLocalDataUrl(cached);
        return;
      }
    } catch {}

    let cancelled = false;
    void getLocalAvatar(accountId)
      .then((val) => {
        if (!cancelled) setLocalDataUrl(val);
      })
      .catch(() => {
        if (!cancelled) setLocalDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [avatarUrl]);

  const rawSource = avatarUrl?.startsWith("local-avatar:") ? localDataUrl : avatarUrl;
  const resolved = rawSource ? resolveClientMediaUrl(rawSource) || rawSource : null;
  const label = initials || getInitials(name);
  const sizeCls =
    size === "xs"
      ? "w-4 h-4 text-[8.5px]"
      : size === "sm"
        ? "w-5 h-5 text-[9.5px]"
        : size === "md"
          ? "w-7 h-7 text-[11px]"
          : "w-11 h-11 text-[14px]";

  return (
    <span
      className={cn(
        "rw-squircle-badge-sm bg-[#242730] border border-[#323642] flex items-center justify-center font-medium text-[#e4e6eb] shrink-0 overflow-hidden select-none",
        sizeCls,
        className
      )}
      title={name || undefined}
    >
      {resolved && !imgError ? (
        <img
          src={resolved}
          alt={name || ""}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        label
      )}
    </span>
  );
};

export const AVAILABILITY_META = getLocalizedAvailabilityMeta("en");

export const UserPresenceDot: React.FC<{
  status?: UserAvailabilityStatus | null;
  className?: string;
  withLabel?: boolean;
}> = ({ status = "online", className, withLabel = false }) => {
  const { availabilityMeta } = useReworkMeta();
  const meta = availabilityMeta[status || "online"] || availabilityMeta.online;
  return (
    <span className={cn("inline-flex items-center gap-1.5 shrink-0", className)}>
      <span
        aria-hidden="true"
        className={cn("w-2 h-2 rounded-full shrink-0", meta.dotClass)}
      />
      {withLabel && <span className="text-[12px] text-[#d4d8e0]">{meta.label}</span>}
    </span>
  );
};

export function getCompletionColor(percent: number): string {
  const safe = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  if (safe >= 100) return "#3b82f6";
  if (safe >= 75) return "#38bdf8";
  if (safe >= 50) return "#22c55e";
  if (safe >= 25) return "#f97316";
  return "#ef4444";
}

export const CompletionRing: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}> = ({ percent, size = 16, strokeWidth = 2.2, className }) => {
  const { tf } = useTranslation();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const color = getCompletionColor(clamped);
  const trackStroke = clamped === 0 ? "rgba(239, 68, 68, 0.36)" : "rgba(255, 255, 255, 0.14)";

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={cn("shrink-0 -rotate-90", className)}
      role="img"
      aria-label={tf("{pct}% completed", "{pct}% completato", { pct: Math.round(clamped) })}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={trackStroke}
        strokeWidth={strokeWidth}
      />
      {clamped > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset,stroke] duration-200 ease-out motion-reduce:transition-none"
        />
      )}
    </svg>
  );
};

export interface RunProgressIndicatorProps {
  status: "pending" | "running" | "success" | "failed" | "skipped";
  passedCount: number;
  totalCount: number;
  showCount?: boolean;
  className?: string;
}

export const RunProgressIndicator: React.FC<RunProgressIndicatorProps> = ({
  status,
  passedCount,
  totalCount,
  showCount = true,
  className,
}) => {
  const { tf } = useTranslation();
  const safeTotal = Math.max(1, totalCount);
  const safePassed = Math.min(safeTotal, Math.max(0, passedCount));
  const isRunning = status === "running" || status === "pending";
  const isFailed = status === "failed";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[11px] leading-none shrink-0",
        isRunning ? "text-amber-300" : isFailed ? "text-rose-300" : "text-emerald-300",
        className
      )}
      aria-label={
        isRunning
          ? tf("Running {passed} of {total}", "In esecuzione {passed} su {total}", { passed: safePassed, total: safeTotal })
          : isFailed
            ? tf("Failed ({passed} of {total} completed)", "Fallita ({passed} su {total} completati)", { passed: safePassed, total: safeTotal })
            : tf("Completed ({passed} of {total})", "Completata ({passed} su {total})", { passed: safePassed, total: safeTotal })
      }
    >
      {isRunning ? (
        <svg
          viewBox="0 0 16 16"
          className="w-3.5 h-3.5 shrink-0 animate-spin motion-reduce:animate-none text-amber-400"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="6"
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="2"
          />
          <path
            d="M8 2a6 6 0 0 1 6 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ) : isFailed ? (
        <svg
          viewBox="0 0 16 16"
          className="w-3.5 h-3.5 shrink-0 text-rose-400"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M5.75 5.75 10.25 10.25M10.25 5.75 5.75 10.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg
          viewBox="0 0 16 16"
          className="w-3.5 h-3.5 shrink-0 text-emerald-400"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M5.3 8.1 7.1 9.9 10.8 6.1"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {showCount && (
        <span className="tabular-nums">
          {safePassed}/{safeTotal}
        </span>
      )}
    </span>
  );
};

export interface PlaneTabItem {
  id: string;
  label: string;
  count?: number | string;
  indicator?: React.ReactNode;
}

export interface PlaneSectionHeadingTabsProps {
  icon?: React.ReactNode;
  title: string;
  tabs: PlaneTabItem[];
  activeTab: string;
  onChangeTab: (tabId: string) => void;
  rightActions?: React.ReactNode;
  className?: string;
}

export const PlaneSectionHeadingTabs: React.FC<PlaneSectionHeadingTabsProps> = ({
  icon,
  title,
  tabs,
  activeTab,
  onChangeTab,
  rightActions,
  className,
}) => {
  const reactId = useId();
  const safeToken = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const headingId = `rw-plane-heading-${safeToken}`;
  const anchorName = `--rw-tab-anchor-${safeToken}`;

  const tablistRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mountedRef = useRef(false);
  const [scrollEdges, setScrollEdges] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  tabRefs.current.length = tabs.length;

  useEffect(() => {
    const list = tablistRef.current;
    if (!list) return;

    const updateEdges = () => {
      const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth);
      setScrollEdges({
        left: list.scrollLeft > 4,
        right: maxScroll > 4 && list.scrollLeft < maxScroll - 4,
      });
    };

    updateEdges();
    list.addEventListener("scroll", updateEdges, { passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateEdges);
      observer.observe(list);
    } else {
      window.addEventListener("resize", updateEdges);
    }

    return () => {
      list.removeEventListener("scroll", updateEdges);
      observer?.disconnect();
      window.removeEventListener("resize", updateEdges);
    };
  }, [tabs]);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const list = tablistRef.current;
    if (!list) return;
    const idx = tabs.findIndex((t) => t.id === activeTab);
    if (idx < 0) return;
    const tabEl = tabRefs.current[idx];
    if (!tabEl) return;

    const pad = 16;
    const tabLeft = tabEl.offsetLeft;
    const tabRight = tabLeft + tabEl.offsetWidth;
    const viewLeft = list.scrollLeft;
    const viewRight = viewLeft + list.clientWidth;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";

    if (tabLeft < viewLeft + pad) {
      list.scrollTo({ left: Math.max(0, tabLeft - pad), behavior });
    } else if (tabRight > viewRight - pad) {
      list.scrollTo({ left: tabRight - list.clientWidth + pad, behavior });
    }
  }, [activeTab, tabs]);

  const activeIdx = tabs.findIndex((t) => t.id === activeTab);
  const focusAnchorIdx = activeIdx >= 0 ? activeIdx : 0;

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (tabs.length === 0) return;
    const isRtl =
      typeof window !== "undefined" &&
      getComputedStyle(e.currentTarget).direction === "rtl";
    const nextKey = isRtl ? "ArrowLeft" : "ArrowRight";
    const prevKey = isRtl ? "ArrowRight" : "ArrowLeft";

    let nextIndex: number | null = null;
    if (e.key === nextKey) {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === prevKey) {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) return;
    e.preventDefault();
    const targetTab = tabs[nextIndex];
    if (!targetTab) return;
    tabRefs.current[nextIndex]?.focus();
    if (targetTab.id !== activeTab) {
      onChangeTab(targetTab.id);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5",
        className
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3 min-w-0 flex-1 basis-auto",
          rightActions && tabs.length > 0 && "min-w-[min(100%,18rem)]"
        )}
      >
        <div className="flex items-center gap-2 min-w-0 max-w-[13rem] sm:max-w-[17rem] shrink-0">
          {icon && (
            <span
              className="inline-flex items-center justify-center shrink-0 text-[#9ea4b0]"
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          <h2
            id={headingId}
            className="rw-font-display text-[16px] sm:text-[17px] font-semibold tracking-tight text-[#f1f3f5] truncate"
          >
            {title}
          </h2>
        </div>

        {tabs.length > 0 && (
          <>
            <span aria-hidden="true" className="w-px h-4 bg-[#262932] shrink-0" />
            <div className="relative min-w-0 flex-1">
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[var(--rw-bg-canvas,#121317)] via-[var(--rw-bg-canvas,#121317)]/85 to-transparent transition-opacity duration-150 motion-reduce:transition-none",
                  scrollEdges.left ? "opacity-100" : "opacity-0"
                )}
              />
              <div
                ref={tablistRef}
                role="tablist"
                aria-labelledby={headingId}
                style={
                  {
                    "--rw-tab-anchor": anchorName,
                    positionAnchor: anchorName,
                  } as React.CSSProperties
                }
                className="rw-plane-tablist flex items-center gap-5 min-w-0 w-full overflow-x-auto chrono-rework-scroll pr-4"
              >
                {tabs.map((tab, idx) => {
                  const isSelected = tab.id === activeTab;
                  const hasCount =
                    tab.count !== undefined &&
                    tab.count !== null &&
                    tab.count !== "";

                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      tabIndex={idx === focusAnchorIdx ? 0 : -1}
                      style={
                        isSelected
                          ? ({ anchorName } as React.CSSProperties)
                          : undefined
                      }
                      onClick={() => {
                        if (tab.id !== activeTab) {
                          onChangeTab(tab.id);
                        }
                      }}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={cn(
                        "inline-flex items-center gap-1.5 pt-1.5 pb-2 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer select-none transition-colors duration-150",
                        isSelected
                          ? "text-[#f1f3f5]"
                          : "text-[#8b919e] hover:text-[#d4d8e0]"
                      )}
                    >
                      {tab.indicator && (
                        <span
                          className="inline-flex items-center shrink-0"
                          aria-hidden="true"
                        >
                          {tab.indicator}
                        </span>
                      )}
                      <span>{tab.label}</span>
                      {hasCount && (
                        <span className="font-mono text-[11px] text-[#7c8290] tabular-nums">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[var(--rw-bg-canvas,#121317)] via-[var(--rw-bg-canvas,#121317)]/85 to-transparent transition-opacity duration-150 motion-reduce:transition-none",
                  scrollEdges.right ? "opacity-100" : "opacity-0"
                )}
              />
            </div>
          </>
        )}
      </div>

      {rightActions && (
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          {rightActions}
        </div>
      )}
    </div>
  );
};

export const TabPanelTransition: React.FC<{
  tabKey: string;
  children: React.ReactNode;
  className?: string;
}> = ({ tabKey, children, className }) => (
  <div key={tabKey} className={cn("rw-tab-panel-anim", className)}>
    {children}
  </div>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({
  className,
}) => (
  <div
    aria-hidden="true"
    className={cn("t-skel-surface rw-squircle-control", className)}
  />
);

export const SkeletonCardGrid: React.FC<{
  count?: number;
  className?: string;
}> = ({ count = 6, className }) => {
  const { tr } = useTranslation();
  const safeCount = Math.max(1, Math.min(24, count));
  return (
    <div
      aria-busy="true"
      aria-label={tr("Loading content", "Caricamento contenuti")}
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
        className
      )}
    >
      {Array.from({ length: safeCount }).map((_, idx) => (
        <div
          key={idx}
          aria-hidden="true"
          className="rw-squircle-tray bg-[#17191f] border border-[#262932] p-4 flex flex-col gap-3 pointer-events-none"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <SkeletonBlock className="w-7 h-7 rw-squircle-badge-sm shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                <SkeletonBlock className="h-3.5 w-3/4" />
                <SkeletonBlock className="h-2.5 w-1/2" />
              </div>
            </div>
            <SkeletonBlock className="w-12 h-5 rw-squircle-badge-sm shrink-0" />
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <SkeletonBlock className="h-3 w-full" />
            <SkeletonBlock className="h-3 w-5/6" />
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            <SkeletonBlock className="h-4 w-20" />
            <SkeletonBlock className="h-5 w-5 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
};
