"use client";

import Link from "next/link";
import { useTranslation } from "@/i18n";

export default function NotFoundPage() {
  const { tr } = useTranslation();

  return (
    <main className="chrono-rework-shell min-h-screen bg-[#090a0d] text-[#f1f3f5] flex items-center justify-center p-6">
      <section className="w-full max-w-md rw-squircle-card bg-[#121317] p-7 flex flex-col gap-4 text-left">
        <span className="font-mono text-[12px] text-[#6c727f]">404</span>
        <h1 className="rw-font-display text-2xl font-semibold tracking-tight text-[#f1f3f5]">
          {tr("Page not found", "Pagina non trovata")}
        </h1>
        <p className="text-[13px] text-[#9ea4b0] leading-relaxed">
          {tr(
            "The requested resource does not exist or you do not have access at this path.",
            "La risorsa richiesta non esiste oppure non hai accesso con il percorso specificato."
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <Link
            href="/projects"
            className="min-h-[40px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center transition-colors"
          >
            {tr("Go to projects", "Vai ai progetti")}
          </Link>
          <Link
            href="/"
            className="min-h-[40px] px-4 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#1c1e25] text-[#d4d8e0] hover:text-white text-[12.5px] font-medium inline-flex items-center transition-colors"
          >
            {tr("Back to home", "Torna alla home")}
          </Link>
        </div>
      </section>
    </main>
  );
}
