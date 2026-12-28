"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Database, Fingerprint, HardDrive, Lock, RefreshCw } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function SecurityContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const safeguards = isIt
    ? [
        {
          icon: Fingerprint,
          title: "Autenticazione e RBAC",
          text: "Accesso tramite Supabase Auth (email, password, Google OAuth, Passkeys) con controllo ruoli per workspace (owner, admin, member, guest).",
        },
        {
          icon: Database,
          title: "Isolamento PostgreSQL RLS",
          text: "Ogni query applica policy Row Level Security direttamente nel database PostgreSQL, impedendo letture o scritture fuori dal proprio workspace.",
        },
        {
          icon: Lock,
          title: "Segreti e SMTP cifrati lato server",
          text: "Chiavi di integrazione Nodes (NODES_ENCRYPTION_KEY) e configurazioni SMTP custom TLS/STARTTLS restano cifrate lato server e mai esposte al client.",
        },
        {
          icon: HardDrive,
          title: "Modalità offline locale su chrono.db",
          text: "Su Chrono Desktop il database SQLite resta sul dispositivo e il demone chrono-connector opera esclusivamente su 127.0.0.1:4789.",
        },
        {
          icon: RefreshCw,
          title: "Sincronizzazione deterministica",
          text: "Aggiornamenti in tempo reale via WebSocket in cloud e code offline locali con deduplicazione delle patch quando si usa il connector Rust.",
        },
      ]
    : [
        {
          icon: Fingerprint,
          title: "Authentication and RBAC",
          text: "Sign-in through Supabase Auth (email, password, Google OAuth, Passkeys) paired with per-workspace role checks (owner, admin, member, guest).",
        },
        {
          icon: Database,
          title: "PostgreSQL RLS isolation",
          text: "Every query enforces Row Level Security policies inside PostgreSQL, preventing cross-tenant reads or mutations across workspaces.",
        },
        {
          icon: Lock,
          title: "Server-side encrypted secrets and SMTP",
          text: "Nodes integration secrets (NODES_ENCRYPTION_KEY) and custom TLS/STARTTLS SMTP credentials remain encrypted server-side and never leak to browsers.",
        },
        {
          icon: HardDrive,
          title: "Local offline mode on chrono.db",
          text: "On Chrono Desktop, SQLite persistence stays on your machine while chrono-connector binds strictly to 127.0.0.1:4789.",
        },
        {
          icon: RefreshCw,
          title: "Deterministic synchronization",
          text: "Real-time updates over WebSockets in cloud mode and disk-backed patch coalescing when routing through the local Rust connector.",
        },
      ];

  const practices = isIt
    ? [
        "Nessuna chiave service_role o segreto amministrativo viene mai incluso nel bundle client.",
        "I pacchetti Windows v3.0.0 sono verificabili tramite SHA256SUMS.txt prima dell'esecuzione.",
        "L'esportazione .chrono.json esclude per impostazione predefinita chiavi API sensibili.",
        "Lo stato della connessione Supabase e SQLite è sempre ispezionabile in Impostazioni > Dati e Backup.",
      ]
    : [
        "No service_role tokens or administrative secrets are ever shipped in client bundles.",
        "Windows v3.0.0 binaries are verifiable against SHA256SUMS.txt before execution.",
        "Portable .chrono.json exports exclude sensitive API keys by default.",
        "Supabase and local SQLite sync status remain directly inspectable in Settings > Data and Backup.",
      ];

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="security-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28"
      >
        <div className="flex flex-col gap-8 max-w-4xl min-w-0">
          <h1
            id="security-hero-title"
            className="rw-font-display text-[clamp(2.5rem,5vw,4.25rem)] font-semibold tracking-[-0.02em] leading-[1.08] text-zinc-50"
          >
            {isIt
              ? "Il lavoro resta sotto il controllo del tuo team."
              : "Your work stays under your team's control."}
          </h1>
          <p className="text-base md:text-[17px] leading-[1.6] text-[#9ea4b0] max-w-[60ch]">
            {isIt
              ? "Chrono combina isolamento PostgreSQL RLS nel cloud, cifratura lato server per SMTP e Nodes, e persistenza locale su SQLite per lavorare offline senza trasmettere dati non richiesti."
              : "Chrono combines PostgreSQL RLS isolation in the cloud, server-side encryption for SMTP and Nodes secrets, and local SQLite persistence for offline desktop work without unsolicited telemetry."}
          </p>
        </div>
      </section>

      <section aria-labelledby="safeguards-title" className="w-full py-6 md:py-10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-12 lg:px-16">
          <div className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 sm:p-10 md:p-14 flex flex-col gap-12">
            <h2
              id="safeguards-title"
              className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#f1f3f5] max-w-[22ch]"
            >
              {isIt ? "Controlli verificabili a ogni livello." : "Verifiable safeguards across every layer."}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {safeguards.map((s) => {
                const Icon = s.icon;
                return (
                  <article key={s.title} className="rw-squircle-card p-6 md:p-7 flex flex-col gap-5 min-w-0">
                    <span className="w-9 h-9 rw-squircle-badge bg-[#17191f] border border-[#262932] flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-[#f1f3f5]" />
                    </span>
                    <div className="flex flex-col gap-2.5 min-w-0">
                      <h3 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                        {s.title}
                      </h3>
                      <p className="text-[14.5px] leading-[1.6] text-[#9ea4b0]">{s.text}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="security-practices-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start"
      >
        <div className="lg:col-span-5 min-w-0">
          <h2
            id="security-practices-title"
            className="rw-font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold tracking-[-0.035em] leading-[1.05] text-[#f1f3f5]"
          >
            {isIt
              ? "Garanzie trasparenti per uso cloud e locale."
              : "Transparent guarantees for cloud and local mode."}
          </h2>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-8 min-w-0">
          <ul className="flex flex-col gap-4 text-[15px] text-[#f1f3f5]">
            {practices.map((item) => (
              <li key={item} className="rw-squircle-tray p-4 flex items-start gap-3 min-w-0">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#9ea4b0]" />
                <span className="min-w-0">{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/settings/database"
              className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control bg-[#f1f3f5] hover:bg-white px-6 text-sm font-semibold text-[#0c0d10] transition-colors duration-150"
            >
              <span>{isIt ? "Stato Database e Sync" : "Database and Sync Status"}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#242730] px-5 text-sm font-medium text-[#f1f3f5] transition-colors duration-150"
            >
              <span>{isIt ? "Informativa Privacy" : "Privacy Policy"}</span>
            </Link>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
