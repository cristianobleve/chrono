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
      className="fixed z-50 inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:left-5 sm:bottom-5 sm:w-[calc(100vw-2.5rem)] sm:max-w-[500px] rounded-[6px] bg-[#09090b] border border-zinc-800 p-4 sm:p-5 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.92)]"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2
              id={headingId}
              className="rw-font-display text-[14px] font-semibold tracking-[-0.015em] text-zinc-100"
            >
              {isIt ? "Preferenze su cookie e archiviazione" : "Cookie and storage preferences"}
            </h2>
            <Link
              href="/privacy"
              className="min-h-[36px] sm:min-h-[28px] px-1 inline-flex items-center text-[12px] text-zinc-400 hover:text-zinc-100 underline underline-offset-4 shrink-0 transition-colors"
            >
              {isIt ? "Informativa" : "Privacy"}
            </Link>
          </div>

          <p
            id={descriptionId}
            className="text-[12.5px] leading-[1.6] text-zinc-400"
          >
            {isIt
              ? "Chrono usa cookie e archiviazione locale necessari per autenticazione e workspace. Preferenze UI, diagnostica opzionale e risorse esterne restano bloccate fino al consenso."
              : "Chrono uses strictly necessary cookies and local storage for authentication and workspace state. UI preferences, optional telemetry, and external assets stay blocked until authorized."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-2">
          <button
            type="button"
            onClick={onOpenPreferences}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] bg-transparent hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-[12px] font-medium text-zinc-300 hover:text-zinc-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
            <span>{isIt ? "Gestisci preferenze" : "Manage preferences"}</span>
          </button>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <button
              type="button"
              onClick={onRejectNonEssential}
              className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-[4px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[12px] font-medium text-zinc-100 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {isIt ? "Solo necessari" : "Necessary only"}
            </button>

            <button
              type="button"
              onClick={onAcceptAll}
              className="min-h-[44px] sm:min-h-[36px] px-4 rounded-[4px] bg-zinc-50 hover:bg-white text-[12px] font-semibold text-zinc-950 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {isIt ? "Accetta tutto" : "Accept all"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
