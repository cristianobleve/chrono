"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "@/i18n";
import { dispatchOpenCookiePreferences } from "@/lib/privacy/consent";
import { useOptionalCookieConsent } from "@/components/privacy/ConsentProvider";
import { cn } from "@/lib/utils";

export interface CookieSettingsTriggerProps {
  label?: string;
  variant?: "link" | "button" | "pill";
  tone?: "dark" | "light";
  showStatus?: boolean;
  className?: string;
}

export const CookieSettingsTrigger: React.FC<CookieSettingsTriggerProps> = ({
  label,
  variant = "link",
  tone = "dark",
  showStatus = false,
  className,
}) => {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const ctx = useOptionalCookieConsent();

  const resolvedLabel =
    label || (isIt ? "Gestisci cookie" : "Cookie preferences");

  const hasAnyOptional =
    ctx?.consent.hasResponded &&
    (ctx.consent.categories.preferences ||
      ctx.consent.categories.analytics ||
      ctx.consent.categories.third_party);

  const statusText = !ctx?.isHydrated
    ? null
    : !ctx.consent.hasResponded
      ? isIt
        ? "In attesa"
        : "Pending"
      : hasAnyOptional
        ? isIt
          ? "Personalizzati"
          : "Custom"
        : isIt
          ? "Solo necessari"
          : "Necessary";

  const handleClick = () => {
    if (ctx) {
      ctx.openPreferences();
    } else {
      dispatchOpenCookiePreferences();
    }
  };

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "min-h-[44px] sm:min-h-[38px] px-4 rounded-[8px] text-[12.5px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer hl-press",
          tone === "light"
            ? "bg-[#0a0a0a] hover:bg-neutral-800 text-white shadow-[var(--hl-lift)]"
            : "bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-zinc-500 text-zinc-100",
          className
        )}
      >
        <SlidersHorizontal
          className={cn(
            "w-3.5 h-3.5 shrink-0",
            tone === "light" ? "text-neutral-300" : "text-zinc-400"
          )}
          aria-hidden="true"
        />
        <span>{resolvedLabel}</span>
        {showStatus && statusText && (
          <span
            className={cn(
              "font-mono text-[11px]",
              tone === "light" ? "text-neutral-300" : "text-zinc-400"
            )}
          >
            {statusText}
          </span>
        )}
      </button>
    );
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "min-h-[44px] sm:min-h-[32px] px-3 rounded-[7px] border text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer hl-press",
          tone === "light"
            ? "bg-white hover:bg-neutral-50 border-black/[0.08] text-[#0a0a0a]"
            : "bg-[#17191f] hover:bg-[#1c1e25] border-[#262932] hover:border-[#323642] text-[#d4d8e0] hover:text-[#f1f3f5]",
          className
        )}
      >
        <SlidersHorizontal
          className={cn(
            "w-3 h-3 shrink-0",
            tone === "light" ? "text-neutral-500" : "text-[#9ea4b0]"
          )}
          aria-hidden="true"
        />
        <span>{resolvedLabel}</span>
        {showStatus && statusText && (
          <span
            className={cn(
              "font-mono text-[10.5px]",
              tone === "light" ? "text-neutral-500" : "text-[#9ea4b0]"
            )}
          >
            ({statusText})
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "min-h-[36px] text-left inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150",
        className
      )}
    >
      <span>{resolvedLabel}</span>
      {showStatus && statusText && (
        <span className="font-mono text-[11px] opacity-70">({statusText})</span>
      )}
    </button>
  );
};
