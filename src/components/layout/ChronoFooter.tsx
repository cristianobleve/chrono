"use client";

import React from "react";
import Link from "next/link";
import { CookieSettingsTrigger } from "@/components/privacy/CookieSettingsTrigger";
import { useTranslation } from "@/i18n";

export const ChronoFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="w-full bg-[#090a0d] border-t border-white/[0.07] py-4 px-4 sm:px-6 md:px-10 select-none shrink-0 text-xs text-zinc-500 mt-auto">
      <div className="w-full max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <Link
          href="/settings/database"
          className="inline-flex items-center gap-2 squircle-badge px-2.5 py-1 bg-[#121216] border border-white/[0.07] hover:border-white/[0.16] hover:text-white transition-colors group"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="font-medium text-zinc-300 group-hover:text-white text-[11px]">
            {t.nav.allSystemsOperational}
          </span>
        </Link>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-zinc-500">
          <Link href="/pomodoro" className="hover:text-white transition-colors">
            {t.nav.pomodoro}
          </Link>
          <Link href="/agent" className="hover:text-white transition-colors">
            Chrono Agent
          </Link>
          <Link href="/projects" className="hover:text-white transition-colors">
            {t.projects.title}
          </Link>
          <Link href="/settings/preferences" className="hover:text-white transition-colors">
            {t.preferences.title}
          </Link>
          <CookieSettingsTrigger
            variant="link"
            className="text-[11px] text-zinc-500 hover:text-white transition-colors"
          />
          <span>{t.footer.copyright}</span>
        </div>
      </div>
    </footer>
  );
};
