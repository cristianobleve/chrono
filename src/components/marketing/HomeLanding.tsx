"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Download, Pause, Play } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import {
  HexCubeIcon,
  IsometricHeroStage,
  SpringCopyPill,
  type HeroCommandOption,
} from "@/components/marketing/HairlinePrimitives";
import { HairlineFigure, type HairlineFigureKind } from "@/components/marketing/HairlineFigure";
import { isDesktopApp } from "@/lib/desktop";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const WINGET_CMD = "winget install Cristiano.Chrono";
const MCP_CMD = "npm run mcp";
const CONNECTOR_CMD = "npx chrono-connector status";
const HASH_CMD = "Get-FileHash .\\Chrono_3.0.0_x64-setup.exe -Algorithm SHA256";
const RELEASE_SETUP_URL =
  "https://github.com/cristianobleve/chrono/releases/download/v3.0.0/Chrono_3.0.0_x64-setup.exe";

interface ProductModule {
  id: string;
  tabLabel: string;
  title: string;
  detail: string;
  screenshot: string;
  screenshotAlt: string;
  href: string;
}

interface FigureShowcaseItem {
  id: string;
  kind: HairlineFigureKind;
  title: string;
  caption: string;
  href: string;
}

interface InstallerTier {
  id: string;
  featured?: boolean;
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
  downloadName?: string;
  items: string[];
}

interface FaqItem {
  id: string;
  q: string;
  a: string;
}

export function HomeLanding() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const router = useRouter();
  const [activeModuleId, setActiveModuleId] = useState<string>("projects");
  const [intensity, setIntensity] = useState<number>(0.68);
  const [autoPlayFigures, setAutoPlayFigures] = useState<boolean>(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    if (isDesktopApp()) {
      router.replace("/issues");
    }
  }, [router]);

  const heroCommands: HeroCommandOption[] = [
    {
      id: "winget",
      manager: "winget",
      command: WINGET_CMD,
      ariaLabelIt: "Copia comando Winget",
      ariaLabelEn: "Copy Winget command",
    },
    {
      id: "mcp",
      manager: "npm",
      command: MCP_CMD,
      ariaLabelIt: "Copia comando server MCP",
      ariaLabelEn: "Copy MCP server command",
    },
    {
      id: "connector",
      manager: "npx",
      command: CONNECTOR_CMD,
      ariaLabelIt: "Copia comando connector",
      ariaLabelEn: "Copy connector command",
    },
    {
      id: "hash",
      manager: "Get-FileHash",
      command: HASH_CMD,
      ariaLabelIt: "Copia comando PowerShell Get-FileHash",
      ariaLabelEn: "Copy PowerShell Get-FileHash command",
    },
  ];

  const modules: ProductModule[] = isIt
    ? [
        {
          id: "projects",
          tabLabel: "Progetti",
          title: "Progetti e Milestone",
          detail:
            "Coordina release, milestone e anelli di avanzamento calcolati automaticamente alla chiusura delle issue.",
          screenshot: "/screenshots/project-detail.webp",
          screenshotAlt: "Vista dettaglio progetto in Chrono con milestone e proprieta",
          href: "/product#projects",
        },
        {
          id: "backlog",
          tabLabel: "Backlog",
          title: "Backlog e Issue",
          detail:
            "Identificativi progressivi, stime, sub-task e pannello laterale sincronizzato in tempo reale con Cmd/Ctrl+K.",
          screenshot: "/screenshots/workbench-home.webp",
          screenshotAlt: "Vista principale workspace Chrono con lista progetti e stato",
          href: "/product#issues",
        },
        {
          id: "operations",
          tabLabel: "Costi e CRM",
          title: "Costi, DDT e CRM Clienti",
          detail:
            "Anagrafiche aziendali con contatti, voci di costo legate alle commesse ed esportazione PDF DDT via ExtPackets.",
          screenshot: "/screenshots/clients-crm.webp",
          screenshotAlt: "Elenco clienti CRM in Chrono con dati fiscali e commesse collegate",
          href: "/product#operations",
        },
        {
          id: "nodes",
          tabLabel: "Nodes 25",
          title: "Nodes (25 connettori) e MCP (17 tool)",
          detail:
            "Builder visuale e JSON con OAuth 2.0 cifrato per Google, Vercel, GitHub, GitLab, Linear, Notion e Slack.",
          screenshot: "/screenshots/nodes-workflows.webp",
          screenshotAlt: "Workflow automatici Nodes in Chrono con nodi collegati",
          href: "/product#nodes",
        },
        {
          id: "traces",
          tabLabel: "Tracce",
          title: "Tracce live e Focus personale",
          detail:
            "Ispezione step-by-step delle esecuzioni ricercabile per Run ID, accanto a Eisenhower, abitudini e Pomodoro.",
          screenshot: "/screenshots/nodes-traces.webp",
          screenshotAlt: "Pannello tracce di esecuzione step-by-step in Chrono Nodes",
          href: "/product#focus",
        },
      ]
    : [
        {
          id: "projects",
          tabLabel: "Projects",
          title: "Projects and Milestones",
          detail:
            "Coordinate releases, milestones, and progress rings computed automatically when linked issues close.",
          screenshot: "/screenshots/project-detail.webp",
          screenshotAlt: "Chrono project detail view with milestones and metadata",
          href: "/product#projects",
        },
        {
          id: "backlog",
          tabLabel: "Backlog",
          title: "Backlog and Issues",
          detail:
            "Sequential IDs, estimates, subtasks, and real-time drawer edits searchable via universal Cmd/Ctrl+K.",
          screenshot: "/screenshots/workbench-home.webp",
          screenshotAlt: "Chrono main workspace view showing active projects",
          href: "/product#issues",
        },
        {
          id: "operations",
          tabLabel: "Costs & CRM",
          title: "Costs, DDT and Clients CRM",
          detail:
            "Business client records, project-linked cost ledgers, and async DDT PDF generation powered by ExtPackets.",
          screenshot: "/screenshots/clients-crm.webp",
          screenshotAlt: "Chrono clients directory showing fiscal records and linked items",
          href: "/product#operations",
        },
        {
          id: "nodes",
          tabLabel: "Nodes 25",
          title: "Nodes (25 connectors) and MCP (17 tools)",
          detail:
            "Visual and JSON workflow builder with encrypted OAuth 2.0 across Google, Vercel, GitHub, GitLab, Linear, Notion, and Slack.",
          screenshot: "/screenshots/nodes-workflows.webp",
          screenshotAlt: "Chrono Nodes automation workflows overview",
          href: "/product#nodes",
        },
        {
          id: "traces",
          tabLabel: "Traces",
          title: "Live Traces and Personal Focus",
          detail:
            "Step-by-step execution inspector searchable by Run ID alongside Eisenhower prioritization and Pomodoro blocks.",
          screenshot: "/screenshots/nodes-traces.webp",
          screenshotAlt: "Chrono step-by-step run trace inspector",
          href: "/product#focus",
        },
      ];

  const activeModule = modules.find((m) => m.id === activeModuleId) || modules[0];

  const figureCards: FigureShowcaseItem[] = isIt
    ? [
        {
          id: "branches",
          kind: "branches",
          title: "Progetti e Milestone",
          caption: "Alberi di consegna e avanzamento calcolato in tempo reale.",
          href: "/product#projects",
        },
        {
          id: "riffle",
          kind: "riffle",
          title: "Backlog e Priorita",
          caption: "Schede issue sfogliabili da tastiera con triage immediato.",
          href: "/product#issues",
        },
        {
          id: "relay",
          kind: "relay",
          title: "Nodes 25 & MCP",
          caption: "Flussi multi-step verso Google, Vercel, GitHub e SMTP.",
          href: "/product#nodes",
        },
        {
          id: "vault",
          kind: "vault",
          title: "PostgreSQL RLS & AES-256",
          caption: "Isolamento workspace per riga e token cifrati lato server.",
          href: "/security",
        },
        {
          id: "hub",
          kind: "hub",
          title: "SQLite locale & Connector",
          caption: "Archivio offline chrono.db con coda su 127.0.0.1:4789.",
          href: "/download",
        },
        {
          id: "terminal",
          kind: "terminal",
          title: "CLI, Winget & Tracce",
          caption: "Server MCP su stdio e diagnostica puntuale delle run.",
          href: "/resources",
        },
      ]
    : [
        {
          id: "branches",
          kind: "branches",
          title: "Projects & Milestones",
          caption: "Delivery trees with completion recalculated automatically.",
          href: "/product#projects",
        },
        {
          id: "riffle",
          kind: "riffle",
          title: "Backlog & Triage",
          caption: "Keyboard-driven issue cards ready for quick estimation.",
          href: "/product#issues",
        },
        {
          id: "relay",
          kind: "relay",
          title: "Nodes 25 & MCP",
          caption: "Multi-step chains across Google, Vercel, GitHub, and SMTP.",
          href: "/product#nodes",
        },
        {
          id: "vault",
          kind: "vault",
          title: "PostgreSQL RLS & AES-256",
          caption: "Row-level workspace boundaries and server-encrypted secrets.",
          href: "/security",
        },
        {
          id: "hub",
          kind: "hub",
          title: "Local SQLite & Connector",
          caption: "Offline chrono.db storage paired with 127.0.0.1:4789 queue.",
          href: "/download",
        },
        {
          id: "terminal",
          kind: "terminal",
          title: "CLI, Winget & Traces",
          caption: "Stdio MCP tooling and step-by-step run inspection.",
          href: "/resources",
        },
      ];

  const installerTiers: InstallerTier[] = isIt
    ? [
        {
          id: "complete",
          featured: true,
          title: "Installazione completa",
          subtitle: "Dashboard + Connector Locale",
          ctaLabel: "Scarica Bundle v3.0.0",
          href: RELEASE_SETUP_URL,
          downloadName: "Chrono_3.0.0_x64-setup.exe",
          items: [
            "Client desktop Tauri 2 (chrono_desktop.exe) su chrono.db",
            "Demone Rust chrono-connector.exe attivo su 127.0.0.1:4789",
            "Compressione WebP lossless e disinstallazione pulita Windows",
          ],
        },
        {
          id: "partial",
          featured: false,
          title: "Installazione parziale",
          subtitle: "Solo Dashboard Standalone",
          ctaLabel: "Vedi opzioni piattaforma",
          href: "/download",
          items: [
            "Solo client desktop pronto all'uso in modalita offline",
            "Nessun servizio o processo tray avviato in background",
            "Collegamento cloud o connector attivabile in seguito",
          ],
        },
      ]
    : [
        {
          id: "complete",
          featured: true,
          title: "Complete installation",
          subtitle: "Dashboard + Local Connector",
          ctaLabel: "Download Bundle v3.0.0",
          href: RELEASE_SETUP_URL,
          downloadName: "Chrono_3.0.0_x64-setup.exe",
          items: [
            "Tauri 2 desktop client (chrono_desktop.exe) on local chrono.db",
            "Rust chrono-connector.exe daemon running on 127.0.0.1:4789",
            "Lossless WebP uploads and clean Windows uninstaller",
          ],
        },
        {
          id: "partial",
          featured: false,
          title: "Partial installation",
          subtitle: "Standalone Dashboard only",
          ctaLabel: "View platform options",
          href: "/download",
          items: [
            "Standalone desktop client ready immediately offline",
            "Zero background services or tray daemons installed",
            "Connect Cloud Postgres or add connector anytime later",
          ],
        },
      ];

  const faqItems: FaqItem[] = isIt
    ? [
        {
          id: "offline",
          q: "Come funziona la modalita locale offline su SQLite?",
          a: "Chrono Desktop parte in locale senza richiedere un account cloud. Progetti, ticket e preferenze vengono salvati in chrono.db sul dispositivo e restano esportabili o sincronizzabili verso PostgreSQL in qualsiasi momento.",
        },
        {
          id: "oauth",
          q: "Come vengono protetti i collegamenti OAuth nei workflow Nodes?",
          a: "I token OAuth di Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack e Fatture in Cloud sono cifrati lato server con AES-256-GCM e rinnovati prima della scadenza.",
        },
        {
          id: "signature",
          q: "Qual e lo stato della firma sui pacchetti Windows v3.0.0?",
          a: "Gli eseguibili della release v3.0.0 non includono ancora un certificato Authenticode commerciale. Verifica sempre il digest locale con Get-FileHash confrontandolo con SHA256SUMS.txt.",
        },
        {
          id: "installer",
          q: "Posso scegliere durante il setup cosa installare?",
          a: "Si. L'installer custom Chrono_3.0.0_x64-setup.exe propone una scelta esplicita tra Installazione completa (Dashboard + Connector Locale) e Installazione parziale (solo Dashboard).",
        },
      ]
    : [
        {
          id: "offline",
          q: "How does offline SQLite persistence work?",
          a: "Chrono Desktop launches locally without forcing a cloud account. Projects, issues, and preferences live in chrono.db on disk and sync or export cleanly whenever you decide.",
        },
        {
          id: "oauth",
          q: "How are OAuth tokens stored for Nodes workflows?",
          a: "OAuth credentials for Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack, and Fatture in Cloud are encrypted server-side using AES-256-GCM and refreshed proactively.",
        },
        {
          id: "signature",
          q: "What is the signing status of Windows v3.0.0 packages?",
          a: "Release v3.0.0 binaries ship without a commercial Authenticode certificate. Confirm integrity locally using Get-FileHash against SHA256SUMS.txt on GitHub Releases.",
        },
        {
          id: "installer",
          q: "Can I choose components during Windows installation?",
          a: "Yes. Chrono_3.0.0_x64-setup.exe includes an explicit choice between Complete setup (Dashboard + Local Connector) and Partial setup (Dashboard only).",
        },
      ];

  return (
    <MarketingChrome fullBleed>
      {/* 1. Hairline Gallery Hero */}
      <section aria-labelledby="hero-title" className="w-full bg-white">
        <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 pt-[clamp(44px,8vh,84px)] pb-10 flex flex-col items-center text-center">
          <h1
            id="hero-title"
            style={{ "--i": 0 } as React.CSSProperties}
            className="hl-rise text-[clamp(1.9rem,4vw,2.75rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a] max-w-[19ch] text-balance"
          >
            {isIt
              ? "Progetti, issue e flussi che rispondono al tuo lavoro."
              : "Projects, issues, and workflows built to stay clear."}
          </h1>

          <p
            style={{ "--i": 1 } as React.CSSProperties}
            className="hl-rise mt-3 text-[15px] leading-[1.6] text-neutral-500 max-w-[44ch]"
          >
            {isIt
              ? "Pianificazione, backlog, costi DDT e 25 connettori OAuth. Nel browser su Cloud RLS o offline su Windows."
              : "Planning, issue tracking, DDT cost ledgers, and 25 OAuth connectors. Cloud Postgres or offline on Windows."}
          </p>

          <div
            style={{ "--i": 2 } as React.CSSProperties}
            className="hl-rise mt-7 w-full max-w-[600px] flex flex-wrap items-center justify-center gap-2.5"
          >
            <SpringCopyPill commands={heroCommands} isIt={isIt} />

            <a
              href="#self-host"
              className="h-[40px] px-4 rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13.5px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center gap-1.5 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              <span>{isIt ? "Crea la tua istanza" : "Deploy your instance"}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            </a>
          </div>

          <div
            style={{ "--i": 3 } as React.CSSProperties}
            className="hl-rise mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[13px] text-neutral-500"
          >
            <Link
              href="/download"
              className="hl-cube-link inline-flex items-center gap-2 py-1 hover:text-[#0a0a0a] transition-colors"
            >
              <HexCubeIcon />
              <span>
                {isIt
                  ? "Scarica Bundle Unico Windows v3.0.0"
                  : "Download Windows Unified Bundle v3.0.0"}
              </span>
            </Link>

            <Link
              href="/product#desktop"
              className="px-2.5 py-0.5 rounded-[6px] border border-dashed border-neutral-300 hover:border-emerald-600/50 text-[12px] text-neutral-500 hover:text-emerald-700 transition-colors"
            >
              {isIt ? "SQLite locale o Cloud RLS" : "Local SQLite or Cloud RLS"}
            </Link>
          </div>

          <div
            style={{ "--i": 4 } as React.CSSProperties}
            className="hl-rise mt-4 w-full"
          >
            <IsometricHeroStage
              intensity={intensity}
              label={
                isIt
                  ? "Livelli interattivi dell'architettura Chrono: muovi il puntatore"
                  : "Interactive Chrono layered architecture: move pointer across canvas"
              }
            />
          </div>
        </div>
      </section>

      {/* 2. Real Product Interface Switcher */}
      <section aria-labelledby="showcase-title" className="w-full bg-white">
        <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 border-t border-black/[0.08] py-16 md:py-20 flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="flex flex-col gap-2 min-w-0">
              <h2
                id="showcase-title"
                className="text-[clamp(1.4rem,2.8vw,1.75rem)] font-medium tracking-[-0.025em] leading-[1.2] text-[#0a0a0a]"
              >
                {isIt
                  ? "Un modello dati unico tra cinque viste operative."
                  : "One shared data model across five views."}
              </h2>
              <p className="text-[14px] text-neutral-500 max-w-[54ch] leading-[1.6]">
                {activeModule.detail}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={isIt ? "Viste Chrono" : "Chrono views"}
              className="inline-flex items-center gap-1 rounded-[10px] bg-neutral-100/90 border border-black/[0.06] p-1 overflow-x-auto max-w-full shrink-0"
            >
              {modules.map((mod) => {
                const selected = mod.id === activeModule.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    role="tab"
                    id={`module-tab-${mod.id}`}
                    aria-selected={selected}
                    onClick={() => setActiveModuleId(mod.id)}
                    className={cn(
                      "min-h-[34px] px-3 rounded-[7px] text-[12.5px] whitespace-nowrap cursor-pointer hl-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600",
                      selected
                        ? "bg-white text-[#0a0a0a] font-medium shadow-[var(--hl-card)]"
                        : "text-neutral-500 hover:text-[#0a0a0a]"
                    )}
                  >
                    {mod.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tabpanel"
            aria-labelledby={`module-tab-${activeModule.id}`}
            className="rounded-[14px] bg-[#0a0a0d] p-1 shadow-[var(--hl-lift-lg)] border border-black/[0.08] overflow-hidden"
          >
            <Image
              key={activeModule.id}
              src={activeModule.screenshot}
              alt={activeModule.screenshotAlt}
              width={2560}
              height={1600}
              unoptimized
              priority={activeModule.id === "projects"}
              sizes="(max-width: 768px) 100vw, 1024px"
              className="w-full h-auto block rounded-[10px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-[13px] text-neutral-500">
            <span>{activeModule.title}</span>
            <Link
              href={activeModule.href}
              className="inline-flex items-center gap-1 font-medium text-[#0a0a0a] hover:text-emerald-700 transition-colors"
            >
              <span>{isIt ? "Specifiche modulo" : "Module specifications"}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Tactile Interactive Hairline Bench (6 Live Modules) */}
      <section aria-labelledby="figures-title" className="w-full bg-white">
        <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 border-t border-black/[0.08] py-16 md:py-20 flex flex-col gap-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="flex flex-col gap-1.5 min-w-0">
              <h2
                id="figures-title"
                className="text-[clamp(1.4rem,2.8vw,1.75rem)] font-medium tracking-[-0.025em] leading-[1.2] text-[#0a0a0a]"
              >
                {isIt ? "Componenti interattivi del sistema." : "Interactive system components."}
              </h2>
              <p className="text-[14px] text-neutral-500 max-w-[50ch] leading-[1.6]">
                {isIt
                  ? "Passa il puntatore su ciascuna figura o regola la risposta cinetica."
                  : "Move your pointer across any figure or adjust live motion response."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <label className="inline-flex items-center gap-2.5 text-[12.5px] font-mono text-neutral-500 bg-neutral-50 border border-black/[0.07] rounded-[8px] px-3 h-[36px]">
                <span>{isIt ? "intensità" : "intensity"}</span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={intensity}
                  aria-label={isIt ? "Intensità movimento" : "Motion intensity"}
                  onChange={(e) => setIntensity(parseFloat(e.target.value))}
                  className="w-20 accent-[#0a0a0a] cursor-pointer"
                />
                <span className="tabular-nums text-[#0a0a0a] w-8 text-right">
                  {intensity.toFixed(2)}
                </span>
              </label>

              <button
                type="button"
                onClick={() => setAutoPlayFigures((p) => !p)}
                aria-pressed={autoPlayFigures}
                className={cn(
                  "h-[36px] px-3 rounded-[8px] border text-[12.5px] font-mono inline-flex items-center gap-1.5 cursor-pointer hl-press",
                  autoPlayFigures
                    ? "bg-[#0a0a0a] text-white border-[#0a0a0a]"
                    : "bg-white text-neutral-600 border-black/[0.08] hover:border-black/20"
                )}
              >
                {autoPlayFigures ? (
                  <Pause className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Play className="w-3 h-3 text-emerald-600" />
                )}
                <span>{isIt ? (autoPlayFigures ? "attivo" : "riproduci") : autoPlayFigures ? "pause" : "play"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {figureCards.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group block focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 rounded-[14px]"
              >
                <HairlineFigure
                  kind={item.kind}
                  variant="light"
                  intensity={intensity}
                  play={autoPlayFigures}
                  showReadout
                  label={item.title}
                  caption={item.title}
                  className="h-full"
                />
                <p className="mt-2.5 px-1 text-[13px] leading-[1.55] text-neutral-500 group-hover:text-[#0a0a0a] transition-colors">
                  {item.caption}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Modular Bundle Tiers + Minimal FAQ */}
      <section aria-labelledby="bundle-title" className="w-full bg-white">
        <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 border-t border-black/[0.08] py-16 md:py-24 flex flex-col gap-12">
          <div className="max-w-[760px] mx-auto w-full flex flex-col gap-2 text-center items-center">
            <h2
              id="bundle-title"
              className="text-[clamp(1.4rem,2.8vw,1.75rem)] font-medium tracking-[-0.025em] leading-[1.2] text-[#0a0a0a]"
            >
              {isIt ? "Bundle Unico per Windows x64" : "Unified Bundle for Windows x64"}
            </h2>
            <p className="text-[14.5px] text-neutral-500 max-w-[48ch] leading-[1.6]">
              {isIt
                ? "Un solo installer custom Chrono_3.0.0_x64-setup.exe con scelta esplicita tra configurazione completa o solo Dashboard locale."
                : "One custom Chrono_3.0.0_x64-setup.exe setup wizard letting you pick Complete mode or standalone Dashboard."}
            </p>
          </div>

          <div className="max-w-[760px] mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-4">
            {installerTiers.map((tier) => (
              <article
                key={tier.id}
                className={cn(
                  "p-6 flex flex-col justify-between gap-6",
                  tier.featured ? "hl-tier-featured" : "hl-card"
                )}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[17px] font-medium tracking-[-0.015em] text-[#0a0a0a]">
                      {tier.title}
                    </h3>
                    <span className="font-mono text-[11px] text-emerald-700">v3.0.0</span>
                  </div>
                  <p className="text-[13px] font-mono text-neutral-500">{tier.subtitle}</p>
                  <ul className="flex flex-col gap-2 text-[13.5px] leading-[1.55] text-neutral-600">
                    {tier.items.map((row) => (
                      <li key={row} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{row}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {tier.downloadName ? (
                  <a
                    href={tier.href}
                    download={tier.downloadName}
                    className="h-[38px] rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13.5px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center justify-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{tier.ctaLabel}</span>
                  </a>
                ) : (
                  <Link
                    href={tier.href}
                    className="h-[38px] rounded-[9px] border border-neutral-200 hover:border-[#0a0a0a] bg-white text-[#0a0a0a] text-[13.5px] font-medium hl-press inline-flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                  >
                    <span>{tier.ctaLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500" />
                  </Link>
                )}
              </article>
            ))}
          </div>

          {/* Self-Host Your Own Instance */}
          <div
            id="self-host"
            className="scroll-mt-24 pt-6 flex flex-col gap-6"
          >
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div className="flex flex-col gap-1.5 min-w-0">
                <h2 className="text-[clamp(1.35rem,2.5vw,1.65rem)] font-medium tracking-[-0.025em] leading-[1.2] text-[#0a0a0a]">
                  {isIt
                    ? "Distribuisci la tua istanza Chrono indipendente."
                    : "Deploy your own independent Chrono instance."}
                </h2>
                <p className="text-[14px] text-neutral-500 max-w-[60ch] leading-[1.6]">
                  {isIt
                    ? "Nessun endpoint condiviso predefinito. Avvia Chrono in locale su SQLite oppure collega la tua istanza Web e Supabase in tre passaggi."
                    : "Zero hardcoded shared endpoints. Run Chrono offline on local SQLite or wire your own Web and Supabase deployment in three steps."}
                </p>
              </div>

              <a
                href="https://github.com/cristianobleve/chrono"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-10 md:h-[36px] px-4 rounded-[8px] border border-neutral-200 hover:border-[#0a0a0a] bg-white text-[#0a0a0a] text-[13px] font-medium inline-flex items-center gap-1.5 shrink-0 self-start md:self-auto"
              >
                <span>{isIt ? "Repository GitHub" : "GitHub Repository"}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <article className="hl-card p-5 flex flex-col gap-3 min-w-0">
                <span className="font-mono text-[11px] text-emerald-700">01</span>
                <h3 className="text-[15px] font-medium text-[#0a0a0a]">
                  {isIt ? "Clona e applica lo schema SQL" : "Clone and push SQL migrations"}
                </h3>
                <p className="text-[13px] leading-[1.6] text-neutral-500">
                  {isIt
                    ? "Crea un progetto Supabase dedicato, copia .env.example in .env.local e applica tutte le migrazioni da supabase/migrations."
                    : "Create a dedicated Supabase project, copy .env.example to .env.local, and push all schemas from supabase/migrations."}
                </p>
                <pre className="mt-auto rounded-[8px] bg-neutral-100 border border-black/[0.06] px-3 py-2 text-[11.5px] font-mono text-[#0a0a0a] whitespace-pre-wrap break-all">
                  {`git clone https://github.com/cristianobleve/chrono.git\nnpx supabase db push`}
                </pre>
              </article>

              <article className="hl-card p-5 flex flex-col gap-3 min-w-0">
                <span className="font-mono text-[11px] text-emerald-700">02</span>
                <h3 className="text-[15px] font-medium text-[#0a0a0a]">
                  {isIt ? "Configura Web, API e R2 Storage" : "Configure Web, APIs, and R2 Storage"}
                </h3>
                <p className="text-[13px] leading-[1.6] text-neutral-500">
                  {isIt
                    ? "Pubblica su Vercel o Node e apri /setup direttamente dall'istanza per collegare Supabase, Cloudflare R2, SMTP e provider OAuth."
                    : "Deploy to Vercel or Node, then open /setup directly on your deployed site to configure Supabase, Cloudflare R2, SMTP, and OAuth."}
                </p>
                <Link
                  href="/setup"
                  className="mt-auto min-h-10 md:h-[34px] px-3 rounded-[8px] border border-neutral-200 hover:border-[#0a0a0a] bg-white text-[#0a0a0a] text-[12px] font-mono inline-flex items-center justify-between gap-2"
                >
                  <span>/setup - /api/public-config</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                </Link>
              </article>

              <article className="hl-card p-5 flex flex-col gap-3 min-w-0">
                <span className="font-mono text-[11px] text-emerald-700">03</span>
                <h3 className="text-[15px] font-medium text-[#0a0a0a]">
                  {isIt ? "Collega Desktop o Connector" : "Connect Desktop or Connector"}
                </h3>
                <p className="text-[13px] leading-[1.6] text-neutral-500">
                  {isIt
                    ? "Chrono Desktop si avvia su SQLite locale. Nella procedura iniziale puoi inserire l'URL della tua istanza o le credenziali Supabase."
                    : "Chrono Desktop boots on local SQLite. Use the built-in setup wizard to link your instance URL or direct Supabase credentials."}
                </p>
                <Link
                  href="/download"
                  className="mt-auto min-h-10 md:h-[34px] px-3 rounded-[8px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isIt ? "Scarica client neutro v3.0.0" : "Download neutral client v3.0.0"}</span>
                </Link>
              </article>
            </div>
          </div>

          {/* Transparent Checksum + FAQ */}
          <div className="max-w-[760px] mx-auto w-full flex flex-col gap-6 pt-4">
            <div className="border-t border-black/[0.08]">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={item.id}
                    className="t-acc border-b border-black/[0.08]"
                    data-open={isOpen ? "true" : "false"}
                  >
                    <h3>
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="t-acc-head w-full min-h-[54px] py-4 flex items-center justify-between gap-4 text-left text-[14.5px] font-medium text-[#0a0a0a] hover:text-neutral-600 transition-colors cursor-pointer"
                      >
                        <span>{item.q}</span>
                        <span
                          className={cn(
                            "t-acc-chevron shrink-0",
                            isOpen ? "text-emerald-600" : "text-neutral-400"
                          )}
                          aria-hidden="true"
                        >
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path
                              d="M4 6.5L8 10.5L12 6.5"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </button>
                    </h3>
                    <div className="t-acc-panel">
                      <div className="t-acc-panel-inner">
                        <p className="pb-5 text-[14px] leading-[1.65] text-neutral-600 max-w-[65ch]">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px] font-mono text-neutral-500">
              <span>{WINGET_CMD}</span>
              <a
                href="https://github.com/cristianobleve/chrono/releases/download/v3.0.0/SHA256SUMS.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:underline"
              >
                SHA256SUMS.txt
              </a>
            </div>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
