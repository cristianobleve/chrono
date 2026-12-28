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
  showStatus?: boolean;
  className?: string;
}

export const CookieSettingsTrigger: React.FC<CookieSettingsTriggerProps> = ({
  label,
  variant = "link",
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
          "min-h-[44px] sm:min-h-[38px] px-4 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] hover:border-[#434857] text-[12.5px] font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors",
          className
        )}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" aria-hidden="true" />
        <span>{resolvedLabel}</span>
        {showStatus && statusText && (
          <span className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#121317] border border-[#262932] font-mono text-[10.5px] text-[#9ea4b0]">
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
          "min-h-[44px] sm:min-h-[32px] px-3 rw-squircle-badge bg-[#17191f] hover:bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[11.5px] font-medium text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
          className
        )}
      >
        <SlidersHorizontal className="w-3 h-3 text-[#9ea4b0] shrink-0" aria-hidden="true" />
        <span>{resolvedLabel}</span>
        {showStatus && statusText && (
          <span className="font-mono text-[10.5px] text-[#9ea4b0]">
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
        "min-h-[44px] text-left inline-flex items-center gap-1.5 text-inherit hover:text-[#f1f3f5] cursor-pointer transition-colors duration-150",
        className
      )}
    >
      <span>{resolvedLabel}</span>
      {showStatus && statusText && (
        <span className="font-mono text-[10.5px] text-[#9ea4b0]">
          ({statusText})
        </span>
      )}
    </button>
  );
};
