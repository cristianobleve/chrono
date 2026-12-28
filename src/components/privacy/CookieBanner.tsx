"use client";

import React, { useId } from "react";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "@/i18n";

export interface CookieBannerProps {
  onAcceptAll: () => void;
  onRejectNonEssential: () => void;
  onOpenPreferences: () => void;
}

export const CookieBanner: React.FC<CookieBannerProps> = ({
  onAcceptAll,
  onRejectNonEssential,
  onOpenPreferences,
}) => {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const headingId = useId();
  const descriptionId = useId();

  return (
    <section
      role="region"
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      className="rw-portal-surface fixed z-50 inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:left-5 sm:bottom-5 sm:w-[calc(100vw-2.5rem)] sm:max-w-[520px] rw-squircle-shell bg-[#14161c] border border-[#2b2f3c] p-4 sm:p-5 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.92)] motion-safe:rw-modal-surface"
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2
              id={headingId}
              className="rw-font-display text-[14px] font-semibold tracking-tight text-[#f1f3f5]"
            >
              {isIt ? "Preferenze su cookie e archiviazione" : "Cookie and storage preferences"}
            </h2>
            <Link
              href="/privacy"
              className="min-h-[36px] sm:min-h-[28px] px-1.5 inline-flex items-center text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] underline underline-offset-4 shrink-0 transition-colors"
            >
              {isIt ? "Informativa" : "Privacy"}
            </Link>
          </div>

          <p
            id={descriptionId}
            className="text-[12.5px] leading-[1.55] text-[#9ea4b0]"
          >
            {isIt
              ? "Chrono usa cookie e archiviazione locale necessari per sessione autenticata e workspace. Preferenze UI, diagnostica opzionale e anteprime Unsplash restano bloccate fino al tuo consenso."
              : "Chrono uses strictly necessary cookies and local storage for authenticated sessions and workspace operation. UI preferences, optional diagnostics, and Unsplash previews stay blocked until you consent."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-2">
          <button
            type="button"
            onClick={onOpenPreferences}
            className="min-h-[44px] sm:min-h-[36px] px-3 rw-squircle-control bg-transparent hover:bg-white/[0.06] border border-[#2b2f3c] hover:border-[#3c4252] text-[12px] font-medium text-[#d4d8e0] hover:text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#9ea4b0]" aria-hidden="true" />
            <span>{isIt ? "Gestisci preferenze" : "Manage preferences"}</span>
          </button>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <button
              type="button"
              onClick={onRejectNonEssential}
              className="min-h-[44px] sm:min-h-[36px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] hover:border-[#434857] text-[12px] font-medium text-[#f1f3f5] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {isIt ? "Solo necessari" : "Necessary only"}
            </button>

            <button
              type="button"
              onClick={onAcceptAll}
              className="min-h-[44px] sm:min-h-[36px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[12px] font-semibold text-[#0c0d10] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {isIt ? "Accetta tutto" : "Accept all"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
