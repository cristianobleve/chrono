"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Database,
  Fingerprint,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { HairlineFigure } from "@/components/marketing/HairlineFigure";
import { TreeRail } from "@/components/marketing/HairlinePrimitives";
import { useTranslation } from "@/i18n";

export function SecurityContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [activeId, setActiveId] = useState("architecture");

  const safeguards = isIt
    ? [
        {
          icon: Fingerprint,
          title: "Autenticazione e RBAC",
          text: "Accesso tramite Supabase Auth (email, password, Google OAuth, Passkeys) con controllo ruoli per workspace.",
        },
        {
          icon: Database,
          title: "Isolamento PostgreSQL RLS",
          text: "Ogni query applica policy Row Level Security direttamente nel database PostgreSQL tra workspace diversi.",
        },
        {
          icon: Lock,
          title: "Segreti e OAuth AES-256-GCM",
          text: "Token OAuth dei connettori e credenziali SMTP TLS/STARTTLS restano cifrati lato server e mai esposti al client.",
        },
        {
          icon: HardDrive,
          title: "Modalita offline su chrono.db",
          text: "Su Chrono Desktop il database SQLite resta sul dispositivo mentre chrono-connector risponde solo su 127.0.0.1:4789.",
        },
        {
          icon: RefreshCw,
          title: "Sync deterministico",
          text: "Aggiornamenti in tempo reale via WebSocket in cloud e code offline locali con deduplicazione tramite connector Rust.",
        },
        {
          icon: ShieldCheck,
          title: "Verifica SHA256SUMS.txt",
          text: "Tutti i binari Windows v3.0.0 pubblicati su GitHub Releases includono impronte SHA256 verificabili prima dell'avvio.",
        },
      ]
    : [
        {
          icon: Fingerprint,
          title: "Authentication and RBAC",
          text: "Sign-in via Supabase Auth (email, password, Google OAuth, Passkeys) paired with per-workspace role checks.",
        },
        {
          icon: Database,
          title: "PostgreSQL RLS isolation",
          text: "Every query enforces Row Level Security inside PostgreSQL, preventing cross-tenant access across workspaces.",
        },
        {
          icon: Lock,
          title: "AES-256-GCM OAuth and SMTP",
          text: "Connector OAuth tokens and TLS/STARTTLS SMTP secrets stay encrypted server-side and never leak to browsers.",
        },
        {
          icon: HardDrive,
          title: "Local offline chrono.db",
          text: "On Chrono Desktop, SQLite persistence stays on disk while chrono-connector binds exclusively to 127.0.0.1:4789.",
        },
        {
          icon: RefreshCw,
          title: "Deterministic sync",
          text: "WebSocket updates in cloud mode and disk-backed patch coalescing through the local Rust connector.",
        },
        {
          icon: ShieldCheck,
          title: "SHA256SUMS.txt integrity",
          text: "Every Windows v3.0.0 binary on GitHub Releases ships alongside verifiable SHA256 checksums.",
        },
      ];

  const practices = isIt
    ? [
        "Nessuna chiave service_role o segreto amministrativo viene mai incluso nel bundle client.",
        "I pacchetti Windows v3.0.0 sono verificabili tramite SHA256SUMS.txt prima dell'esecuzione.",
        "L'esportazione .chrono.json esclude per impostazione predefinita chiavi API sensibili.",
        "Lo stato della connessione Supabase e SQLite e sempre ispezionabile in Impostazioni > Dati e Backup.",
      ]
    : [
        "No service_role tokens or administrative secrets are ever shipped in client bundles.",
        "Windows v3.0.0 binaries are verifiable against SHA256SUMS.txt before execution.",
        "Portable .chrono.json exports exclude sensitive API keys by default.",
        "Supabase and local SQLite sync status remain directly inspectable in Settings > Data and Backup.",
      ];

  const railItems = [
    { id: "architecture", label: isIt ? "Architettura" : "Architecture" },
    { id: "safeguards", label: isIt ? "Controlli" : "Safeguards" },
    { id: "guarantees", label: isIt ? "Garanzie" : "Guarantees" },
  ];

  return (
    <MarketingChrome fullBleed>
      <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block sticky top-[78px]">
          <TreeRail
            items={railItems}
            activeId={activeId}
            onSelect={setActiveId}
            title={isIt ? "Sicurezza" : "Security"}
          />
        </aside>

        <div className="flex flex-col gap-14 min-w-0">
          <section
            id="architecture"
            onMouseEnter={() => setActiveId("architecture")}
            className="scroll-mt-24 grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          >
            <div className="md:col-span-7 flex flex-col gap-4 min-w-0">
              <h1 className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]">
                {isIt
                  ? "Il lavoro resta sotto il controllo del tuo team."
                  : "Your work stays under your team's control."}
              </h1>
              <p className="hl-rise text-[15px] leading-[1.6] text-neutral-500 max-w-[52ch]" style={{ "--i": 1 } as React.CSSProperties}>
                {isIt
                  ? "Chrono combina isolamento PostgreSQL RLS nel cloud, cifratura AES-256-GCM lato server e persistenza locale su SQLite."
                  : "Chrono combines PostgreSQL RLS cloud isolation, AES-256-GCM server encryption, and local SQLite persistence."}
              </p>
              <div className="hl-rise flex flex-wrap items-center gap-2.5 pt-2" style={{ "--i": 2 } as React.CSSProperties}>
                <Link
                  href="/privacy"
                  className="h-[38px] px-4 rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13.5px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center gap-1.5"
                >
                  <span>{isIt ? "Informativa Privacy e GDPR" : "Privacy & GDPR Policy"}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                </Link>
                <Link
                  href="/download#sha256"
                  className="h-[38px] px-4 rounded-[9px] border border-black/[0.09] hover:border-[#0a0a0a] bg-white text-[#0a0a0a] text-[13.5px] font-medium hl-press inline-flex items-center"
                >
                  <span>{isIt ? "Verifica checksum" : "Verify checksums"}</span>
                </Link>
              </div>
            </div>

            <div className="md:col-span-5 min-w-0">
              <HairlineFigure
                kind="vault"
                variant="light"
                showReadout
                label={isIt ? "Vault cifrato interattivo" : "Interactive encrypted vault figure"}
                caption={isIt ? "Ruota il quadrante del vault per sbloccare" : "Turn the vault dial to unlock"}
              />
            </div>
          </section>

          <section
            id="safeguards"
            onMouseEnter={() => setActiveId("safeguards")}
            className="scroll-mt-24 border-t border-black/[0.08] pt-12 flex flex-col gap-6"
          >
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
              {isIt ? "Controlli verificabili a ogni livello." : "Verifiable safeguards across every layer."}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {safeguards.map((s) => {
                const Icon = s.icon;
                return (
                  <article key={s.title} className="hl-card p-5 flex flex-col gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-emerald-600 shrink-0" />
                    <h3 className="text-[15px] font-medium text-[#0a0a0a]">{s.title}</h3>
                    <p className="text-[13.5px] leading-[1.55] text-neutral-500">{s.text}</p>
                  </article>
                );
              })}
            </div>
          </section>

          <section
            id="guarantees"
            onMouseEnter={() => setActiveId("guarantees")}
            className="scroll-mt-24 border-t border-black/[0.08] pt-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-start"
          >
            <div className="md:col-span-5 min-w-0">
              <HairlineFigure
                kind="padlock"
                variant="light"
                showReadout
                label={isIt ? "Lucchetto interattivo accesso locale" : "Interactive local access lock"}
                caption={isIt ? "Accesso locale protetto su dispositivo" : "Protected local device boundary"}
              />
            </div>

            <div className="md:col-span-7 flex flex-col gap-6 min-w-0">
              <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                {isIt
                  ? "Garanzie trasparenti per uso cloud e locale."
                  : "Transparent guarantees for cloud and local mode."}
              </h2>
              <ul className="border-t border-black/[0.08] text-[14px] text-neutral-700">
                {practices.map((item) => (
                  <li
                    key={item}
                    className="py-3.5 border-b border-black/[0.08] flex items-start gap-2.5 min-w-0"
                  >
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="leading-[1.55]">{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/settings/database"
                className="h-[38px] px-4 rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13.5px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center gap-1.5 self-start"
              >
                <span>{isIt ? "Stato Database e Sync" : "Database & Sync Status"}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </MarketingChrome>
  );
}
