"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  HardDrive,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { isDesktopApp } from "@/lib/desktop";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const PHYSICAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const WINGET_CMD = "winget install Cristiano.Chrono";
const CONNECTOR_CMD = "node C:/Users/bleve/.gemini/tools/chrono/chrono.mjs init";
const MCP_CMD = "npm run mcp";
const HASH_CMD = "Get-FileHash .\\Chrono_3.0.0_x64-setup.exe -Algorithm SHA256";

interface ProductModule {
  id: string;
  title: string;
  summary: string;
  detail: string;
  tag: string;
  href: string;
}

interface OfflineLayer {
  id: string;
  title: string;
  spec: string;
  desc: string;
}

interface InstallerMode {
  id: string;
  title: string;
  badge: string;
  summary: string;
  components: string[];
}

interface DocRouteLink {
  href: string;
  title: string;
  desc: string;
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
  const prefersReducedMotion = useReducedMotion();

  const [activeModule, setActiveModule] = useState<string>("projects");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (isDesktopApp()) {
      router.replace("/issues");
    }
  }, [router]);

  const copyCommand = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      // Clipboard unavailable in restricted browser contexts
    }
  };

  const productModules: ProductModule[] = isIt
    ? [
        {
          id: "projects",
          title: "Progetti e Milestone",
          summary:
            "Copertine dedicate, stati condivisi, anelli di avanzamento calcolati e timeline sequenziali per ogni iniziativa.",
          detail:
            "Raggruppa issue, obiettivi di consegna e aggiornamenti operativi in una vista unica. La percentuale di avanzamento si aggiorna automaticamente alla chiusura di ciascuna attività.",
          tag: "Roadmap",
          href: "/product#projects",
        },
        {
          id: "backlog",
          title: "Backlog e Issue",
          summary:
            "Identificativi sequenziali, stime, priorità, sub-task e pannello laterale sincronizzati su PostgreSQL Realtime.",
          detail:
            "Filtra per assegnatario, stato o etichetta senza ricaricare la pagina. La Command Palette da tastiera e lo storico immutabile mantengono il contesto vicino alle decisioni.",
          tag: "Core",
          href: "/product#issues",
        },
        {
          id: "operations",
          title: "Costi, DDT e CRM Clienti",
          summary:
            "Anagrafiche clienti aziendali e privati, registro costi per progetto ed esportazione PDF dei Documenti di Trasporto.",
          detail:
            "Gestisci contatti e inherit aziendale, importa dati da registri e Fatture in Cloud, associa materiali ai progetti ed esporta DDT tramite ExtPackets asincrono.",
          tag: "Operations",
          href: "/product#operations",
        },
        {
          id: "nodes",
          title: "Nodes (25 connettori) e MCP (17 tool)",
          summary:
            "Workflow builder visuale e JSON con 25 plugin nativi, variabili dinamiche e server Model Context Protocol su stdio.",
          detail:
            "Collega Discord, Telegram, Slack, Gmail, SMTP TLS/STARTTLS, GitHub, GitLab, Vercel, Supabase, Stripe, Aruba SDI e tool REST custom con tracce step-by-step e 17 tool MCP.",
          tag: "25 + 17",
          href: "/product#nodes",
        },
        {
          id: "focus",
          title: "Focus Personale",
          summary:
            "Matrice di Eisenhower a quattro quadranti, tracciamento abitudini settimanali e timer Pomodoro legato ai ticket.",
          detail:
            "Separa le urgenze dal lavoro strategico e registra sessioni di concentrazione direttamente sull'issue attiva, senza cambiare applicazione.",
          tag: "Focus",
          href: "/product#focus",
        },
      ]
    : [
        {
          id: "projects",
          title: "Projects and Milestones",
          summary:
            "Custom project covers, shared statuses, live completion rings, and sequential timelines for every initiative.",
          detail:
            "Group issues, delivery milestones, and status updates inside a single workbench view. Completion percentage recomputes automatically as tasks close.",
          tag: "Roadmap",
          href: "/product#projects",
        },
        {
          id: "backlog",
          title: "Backlog and Issues",
          summary:
            "Sequential identifiers, estimates, priorities, subtasks, and a rapid slide-over drawer synced over PostgreSQL Realtime.",
          detail:
            "Filter by assignee, status, or label without page reloads. Global keyboard shortcuts and immutable activity logs keep context attached to every change.",
          tag: "Core",
          href: "/product#issues",
        },
        {
          id: "operations",
          title: "Costs, DDT and Clients CRM",
          summary:
            "Company and individual client records, per-project cost ledgers, and asynchronous DDT PDF document generation.",
          detail:
            "Maintain corporate hierarchies, enrich domains and VAT records, import from Fatture in Cloud, track project costs, and export DDT PDFs with ExtPackets.",
          tag: "Operations",
          href: "/product#operations",
        },
        {
          id: "nodes",
          title: "Nodes (25 connectors) and MCP (17 tools)",
          summary:
            "Dual Visual and JSON workflow builder with 25 built-in plugins, variable chips, and a stdio Model Context Protocol server.",
          detail:
            "Connect Discord, Telegram, Slack, Gmail, encrypted custom SMTP, GitHub, GitLab, Vercel, Supabase, Stripe, Aruba SDI, and custom REST tools alongside 17 MCP tools.",
          tag: "25 + 17",
          href: "/product#nodes",
        },
        {
          id: "focus",
          title: "Personal Focus",
          summary:
            "Four-quadrant Eisenhower matrix, weekly habit tracking, and a Pomodoro timer linked directly to active issues.",
          detail:
            "Separate urgent interruptions from planned engineering work and log focus sessions straight onto the active ticket without leaving your workspace.",
          tag: "Focus",
          href: "/product#focus",
        },
      ];

  const offlineLayers: OfflineLayer[] = isIt
    ? [
        {
          id: "sqlite",
          title: "Database SQLite locale (chrono.db)",
          spec: "sqlite:chrono.db",
          desc: "Chrono Desktop si avvia subito offline senza account online obbligatorio. Progetti, issue, configurazioni e preferenze vengono salvati sul dispositivo tramite coda asincrona su chrono.db.",
        },
        {
          id: "switch",
          title: "Switch esplicito Locale vs Cloud",
          spec: "Local / Cloud",
          desc: "Da Impostazioni > Dati e Backup puoi collegare un server Chrono o un progetto Supabase in qualsiasi momento, eseguire Pull o Push dello stato ed esportare archivi portabili .chrono.json.",
        },
        {
          id: "connector",
          title: "Demone chrono-connector (127.0.0.1:4789)",
          spec: "127.0.0.1:4789",
          desc: "Servizio locale in puro Rust con coda offline persistente, deduplicazione delle patch e compressione immagini WebP lossless con upload diretto al bucket chrono-media.",
        },
      ]
    : [
        {
          id: "sqlite",
          title: "Local SQLite Storage (chrono.db)",
          spec: "sqlite:chrono.db",
          desc: "Chrono Desktop starts offline immediately without requiring a cloud account. Projects, issues, and preferences persist locally through an asynchronous queue in chrono.db.",
        },
        {
          id: "switch",
          title: "Explicit Local vs Cloud Switching",
          spec: "Local / Cloud",
          desc: "Switch anytime in Settings > Data and Backup to link a Chrono server or Supabase project, run explicit Pull or Push sync, and export portable .chrono.json archives.",
        },
        {
          id: "connector",
          title: "chrono-connector Daemon (127.0.0.1:4789)",
          spec: "127.0.0.1:4789",
          desc: "Pure-Rust local tray daemon handling disk-backed offline queues, patch coalescing, and lossless WebP image processing directly to the chrono-media bucket.",
        },
      ];

  const installerModes: InstallerMode[] = isIt
    ? [
        {
          id: "complete",
          title: "Installazione completa",
          badge: "Dashboard + Connector",
          summary:
            "Installa il client desktop Chrono e il demone locale chrono-connector configurato su 127.0.0.1:4789 per sync locale e upload WebP.",
          components: [
            "Client desktop Tauri 2 (chrono_desktop.exe)",
            "Database SQLite locale chrono.db preinizializzato",
            "Demone Rust chrono-connector.exe con servizio tray opzionale",
          ],
        },
        {
          id: "partial",
          title: "Installazione parziale",
          badge: "Solo Dashboard",
          summary:
            "Installa unicamente il client desktop Chrono per lavorare in autonomia su SQLite locale o collegarti direttamente al web cloud.",
          components: [
            "Client desktop Tauri 2 (chrono_desktop.exe)",
            "Database SQLite locale chrono.db senza processi in background",
            "Collegamento opzionale successivo al cloud o al connector",
          ],
        },
      ]
    : [
        {
          id: "complete",
          title: "Complete installation",
          badge: "Dashboard + Connector",
          summary:
            "Installs the Chrono desktop client together with the local chrono-connector daemon bound to 127.0.0.1:4789 for local sync and WebP media uploads.",
          components: [
            "Tauri 2 desktop client (chrono_desktop.exe)",
            "Pre-initialized local SQLite database (chrono.db)",
            "Rust chrono-connector.exe daemon with optional tray autostart",
          ],
        },
        {
          id: "partial",
          title: "Partial installation",
          badge: "Dashboard only",
          summary:
            "Installs only the standalone Chrono desktop client for offline-first SQLite work or direct cloud connection with zero background services.",
          components: [
            "Tauri 2 desktop client (chrono_desktop.exe)",
            "Local SQLite database (chrono.db) with zero extra tray daemons",
            "Optional cloud or connector linking anytime later",
          ],
        },
      ];

  const docRoutes: DocRouteLink[] = isIt
    ? [
        {
          href: "/product",
          title: "Prodotto",
          desc: "Panoramica di progetti, backlog, costi DDT, CRM clienti, Nodes e focus.",
        },
        {
          href: "/method",
          title: "Metodo",
          desc: "Principi operativi dalla pianificazione all'esecuzione automatica.",
        },
        {
          href: "/security",
          title: "Sicurezza",
          desc: "Supabase Auth, policy PostgreSQL RLS, cifratura SMTP e isolamento locale.",
        },
        {
          href: "/resources",
          title: "Risorse",
          desc: "Scorciatoie da tastiera, riferimenti CLI e configurazione rapida MCP.",
        },
        {
          href: "/privacy",
          title: "Privacy",
          desc: "Trattamento dati, storage locale SQLite e gestione preferenze consenso.",
        },
        {
          href: "/terms",
          title: "Termini",
          desc: "Licenza MIT, distribuzione pacchetti desktop e condizioni di utilizzo.",
        },
      ]
    : [
        {
          href: "/product",
          title: "Product",
          desc: "Overview of projects, backlog, cost ledgers, clients CRM, Nodes, and focus.",
        },
        {
          href: "/method",
          title: "Method",
          desc: "Operating principles from milestone planning to automated execution.",
        },
        {
          href: "/security",
          title: "Security",
          desc: "Supabase Auth, PostgreSQL RLS policies, SMTP encryption, and local isolation.",
        },
        {
          href: "/resources",
          title: "Resources",
          desc: "Keyboard shortcuts, CLI workflows, and quick MCP setup guide.",
        },
        {
          href: "/privacy",
          title: "Privacy",
          desc: "Data handling, local SQLite storage, and consent preference controls.",
        },
        {
          href: "/terms",
          title: "Terms",
          desc: "MIT license terms, desktop binaries, and service conditions.",
        },
      ];

  const faqItems: FaqItem[] = isIt
    ? [
        {
          id: "offline",
          q: "Come funziona la modalità locale offline su SQLite?",
          a: "Su Chrono Desktop puoi lavorare senza connessione e senza account online. Tutti i dati vengono scritti in locale su chrono.db e puoi esportare in ogni momento un archivio .chrono.json o attivare lo switch Cloud dalle impostazioni.",
        },
        {
          id: "rls",
          q: "Come viene garantito l'isolamento dei dati tra workspace?",
          a: "Nella modalità cloud ogni workspace è separato a livello di database PostgreSQL tramite Row Level Security (RLS) e ruoli RBAC (owner, admin, member, guest). Le credenziali SMTP e le chiavi dei nodi sono cifrate lato server.",
        },
        {
          id: "installer",
          q: "Qual è la differenza tra Installazione completa e Solo Dashboard nel Bundle Unico?",
          a: "L'installer guidato Chrono_3.0.0_x64-setup.exe consente di scegliere se installare sia l'app desktop che il connettore Rust chrono-connector.exe (127.0.0.1:4789), oppure solo il client desktop standalone.",
        },
        {
          id: "mcp",
          q: "Come si collegano gli agenti AI tramite MCP e chrono-connector?",
          a: "Il server MCP integrato (npm run mcp) espone 17 tool su stdio per Claude Desktop, Cursor e client compatibili. Per sincronizzazioni ad alta frequenza e upload WebP senza consumare banda serverless si usa chrono.mjs attraverso 127.0.0.1:4789.",
        },
      ]
    : [
        {
          id: "offline",
          q: "How does local offline mode on SQLite work?",
          a: "Chrono Desktop runs offline without requiring an online account. All workspace state is persisted locally in chrono.db, and you can export portable .chrono.json backups or switch to Cloud mode anytime in Settings.",
        },
        {
          id: "rls",
          q: "How are workspaces isolated from each other?",
          a: "In cloud mode, every workspace boundary is enforced inside PostgreSQL using Row Level Security (RLS) policies and RBAC roles (owner, admin, member, guest). Node secrets and custom SMTP credentials remain encrypted server-side.",
        },
        {
          id: "installer",
          q: "What is the difference between Complete and Dashboard-only in the Unified Bundle?",
          a: "The Chrono_3.0.0_x64-setup.exe custom installer lets you install both the Chrono desktop client and the local Rust chrono-connector.exe daemon (127.0.0.1:4789), or install only the standalone desktop client.",
        },
        {
          id: "mcp",
          q: "How do AI agents integrate via MCP and chrono-connector?",
          a: "The embedded MCP server (npm run mcp) exposes 17 stdio tools for Claude Desktop, Cursor, and compatible clients. For high-frequency sync and lossless WebP uploads without Vercel traffic, chrono.mjs routes through 127.0.0.1:4789.",
        },
      ];

  return (
    <MarketingChrome fullBleed>
      {/* 1. Hero Section */}
      <section
        aria-labelledby="hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 min-h-[calc(100vh-5rem)] flex flex-col justify-between pt-12 pb-16 md:pt-20 md:pb-24"
      >
        <div className="max-w-5xl pt-2 md:pt-6 min-w-0">
          <h1
            id="hero-title"
            className="rw-font-display text-[clamp(3rem,7vw,6.25rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#f1f3f5] text-left text-balance"
          >
            <motion.span
              className="block"
              initial={prefersReducedMotion ? false : { y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.55, ease: PHYSICAL_EASE }}
            >
              {isIt
                ? "Il sistema rigoroso per progetti, issue e workflow."
                : "The disciplined system for projects, issues, and workflows."}
            </motion.span>
          </h1>
        </div>

        <div className="w-full flex flex-col gap-10 mt-14 md:mt-20">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <p className="text-base md:text-[17px] text-[#9ea4b0] leading-[1.6] max-w-[60ch] min-w-0">
              {isIt
                ? "Progetti, milestone, backlog, costi DDT, CRM clienti, 25 connettori Nodes e focus personale in un unico spazio operativo. Online su PostgreSQL RLS e offline su Windows con SQLite locale."
                : "Projects, milestones, backlogs, cost ledgers, clients CRM, 25 Nodes connectors, and personal focus inside one workspace. Online on PostgreSQL RLS and offline on Windows with local SQLite."}
            </p>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control bg-[#f1f3f5] hover:bg-white px-6 text-sm font-semibold text-[#0c0d10] transition-colors duration-150"
              >
                <span>{isIt ? "Apri Dashboard" : "Open Dashboard"}</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/download"
                className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control border border-[#262932] bg-[#1c1e25] hover:bg-[#242730] hover:border-[#323642] px-5 text-sm font-medium text-[#f1f3f5] transition-colors duration-150"
              >
                <Download className="w-4 h-4 text-[#9ea4b0]" />
                <span>
                  {isIt ? "Scarica Bundle Unico v3.0.0" : "Download Unified Bundle v3.0.0"}
                </span>
              </Link>
            </div>
          </div>

          <dl className="rw-squircle-tray p-5 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-[13px]">
            <div className="flex flex-col gap-1 min-w-0">
              <dt className="text-xs text-[#6c727f]">{isIt ? "Versione" : "Version"}</dt>
              <dd className="font-mono tabular-nums text-[#f1f3f5]">3.0.0</dd>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <dt className="text-xs text-[#6c727f]">{isIt ? "Piattaforme" : "Platforms"}</dt>
              <dd className="text-[#f1f3f5]">Web, Windows x64</dd>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <dt className="text-xs text-[#6c727f]">Storage</dt>
              <dd className="text-[#f1f3f5]">
                {isIt ? "PostgreSQL RLS, SQLite Locale" : "PostgreSQL RLS, Local SQLite"}
              </dd>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <dt className="text-xs text-[#6c727f]">Connector</dt>
              <dd className="font-mono tabular-nums text-[#f1f3f5]">127.0.0.1:4789</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 2. Prodotto (Interactive Index / Asymmetric 4 / 8 Layout) */}
      <section id="prodotto" aria-labelledby="prodotto-title" className="w-full py-20 md:py-32">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4 lg:sticky lg:top-28 lg:self-start flex flex-col gap-5 min-w-0">
            <h2
              id="prodotto-title"
              className="rw-font-display text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#f1f3f5]"
            >
              {isIt
                ? "Cinque aree operative, una sola fonte di verità."
                : "Five operational modules, one source of truth."}
            </h2>
            <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[38ch]">
              {isIt
                ? "Seleziona un modulo per ispezionare come progetti, backlog, costi, automazioni e focus condividono lo stesso modello dati."
                : "Select a module to inspect how projects, issues, costs, automation, and focus share a single underlying data model."}
            </p>
            <div className="pt-1">
              <Link
                href="/product"
                className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#f1f3f5] hover:text-white transition-colors duration-150"
              >
                <span>{isIt ? "Esplora tutte le specifiche" : "Explore full specifications"}</span>
                <ArrowUpRight className="w-4 h-4 text-[#9ea4b0]" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col gap-2.5 min-w-0">
            {productModules.map((mod) => {
              const isSelected = activeModule === mod.id;
              return (
                <article
                  key={mod.id}
                  className={cn(
                    "t-acc rw-squircle-shell border transition-colors duration-150",
                    isSelected
                      ? "bg-[#1c1e25] border-[#323642]"
                      : "bg-[#121317] border-[#20222b] hover:bg-[#17191f] hover:border-[#262932]"
                  )}
                  data-open={isSelected ? "true" : "false"}
                >
                  <button
                    type="button"
                    onClick={() => setActiveModule(mod.id)}
                    aria-expanded={isSelected}
                    className="w-full min-h-[64px] p-6 md:p-7 text-left grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start cursor-pointer"
                  >
                    <div className="md:col-span-5 flex items-baseline justify-between gap-3 min-w-0">
                      <h3 className="rw-font-display text-lg md:text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5] min-w-0">
                        {mod.title}
                      </h3>
                      <span className="font-mono text-xs text-[#6c727f] shrink-0">{mod.tag}</span>
                    </div>

                    <div className="md:col-span-7 min-w-0">
                      <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[58ch]">
                        {mod.summary}
                      </p>
                    </div>
                  </button>

                  <div className="t-acc-panel">
                    <div className="t-acc-panel-inner">
                      <div className="px-6 pb-6 md:px-7 md:pb-7 md:grid md:grid-cols-12 md:gap-8">
                        <div className="hidden md:block md:col-span-5" />
                        <div className="md:col-span-7 flex flex-col gap-3 min-w-0">
                          <p className="text-sm text-[#f1f3f5] leading-[1.65] max-w-[58ch]">
                            {mod.detail}
                          </p>
                          <Link
                            href={mod.href}
                            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150 self-start"
                          >
                            <span>{isIt ? "Dettagli modulo" : "Module details"}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Modalita Locale e Offline (Workbench Sheet Band) */}
      <section aria-labelledby="offline-title" className="w-full py-12 md:py-20">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-12 lg:px-16">
          <div className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 sm:p-10 md:p-14 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
            <div className="lg:col-span-5 flex flex-col justify-between gap-8 min-w-0">
              <div className="flex flex-col gap-5 min-w-0">
                <h2
                  id="offline-title"
                  className="rw-font-display text-[clamp(2rem,3.8vw,3.125rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#f1f3f5]"
                >
                  {isIt
                    ? "Modalità locale offline su SQLite e Connector Rust."
                    : "Offline-first local SQLite mode and Rust Connector."}
                </h2>
                <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[46ch]">
                  {isIt
                    ? "Lavora su Windows senza dipendere dalla rete. Chrono salva i dati in locale su chrono.db, mantiene esplicito il passaggio verso il cloud e delega al demone chrono-connector coda offline e compressione WebP."
                    : "Work on Windows without network dependencies. Chrono stores workspace data locally in chrono.db, keeps cloud linking explicit, and delegates offline queueing and WebP compression to chrono-connector."}
                </p>
              </div>

              <dl className="rw-squircle-tray p-5 flex flex-col gap-4 text-xs">
                <div className="flex flex-col gap-1 min-w-0">
                  <dt className="text-[#6c727f]">{isIt ? "Persistenza desktop" : "Desktop storage"}</dt>
                  <dd className="font-mono text-[#f1f3f5]">sqlite:chrono.db</dd>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <dt className="text-[#6c727f]">
                    {isIt ? "Endpoint locale Rust" : "Local Rust endpoint"}
                  </dt>
                  <dd className="font-mono text-[#f1f3f5]">http://127.0.0.1:4789</dd>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <dt className="text-[#6c727f]">{isIt ? "Pipeline media" : "Media pipeline"}</dt>
                  <dd className="text-[#f1f3f5]">
                    {isIt
                      ? "Conversione WebP lossless verso bucket chrono-media"
                      : "Lossless WebP conversion straight to chrono-media bucket"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
              {offlineLayers.map((layer) => (
                <article
                  key={layer.id}
                  className="rw-squircle-card p-6 md:p-7 flex flex-col gap-3 min-w-0"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between min-w-0">
                    <h3 className="rw-font-display text-lg font-semibold tracking-[-0.02em] text-[#f1f3f5] min-w-0">
                      {layer.title}
                    </h3>
                    <span className="font-mono text-xs text-[#9ea4b0] shrink-0">{layer.spec}</span>
                  </div>
                  <p className="text-[14.5px] text-[#9ea4b0] leading-[1.6] max-w-[60ch]">
                    {layer.desc}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Download Bundle Unico & Installer Custom (v3.0.0) */}
      <section id="bundle-v3" aria-labelledby="bundle-title" className="w-full py-20 md:py-32">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 flex flex-col gap-12">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-4 min-w-0">
              <h2
                id="bundle-title"
                className="rw-font-display text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#f1f3f5] max-w-[22ch]"
              >
                {isIt
                  ? "Bundle Unico v3.0.0 e installer modulare."
                  : "Unified Bundle v3.0.0 and custom installer."}
              </h2>
              <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[60ch]">
                {isIt
                  ? "Un singolo eseguibile Windows firmato localmente (Chrono_3.0.0_x64-setup.exe) per scegliere in fase di installazione tra ambiente completo o sola Dashboard."
                  : "A single Windows installer (Chrono_3.0.0_x64-setup.exe) letting you choose between the complete environment or the standalone Dashboard during setup."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/download"
                className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control bg-[#f1f3f5] hover:bg-white px-5 text-sm font-semibold text-[#0c0d10] transition-colors duration-150"
              >
                <Download className="w-4 h-4" />
                <span>{isIt ? "Pagina Download" : "Download Page"}</span>
              </Link>
              <Link
                href="/installer"
                className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#242730] hover:border-[#323642] px-5 text-sm font-medium text-[#f1f3f5] transition-colors duration-150"
              >
                <HardDrive className="w-4 h-4 text-[#9ea4b0]" />
                <span>{isIt ? "Guida Installer" : "Installer Guide"}</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {installerModes.map((mode) => (
              <article
                key={mode.id}
                className="lg:col-span-6 rw-squircle-card p-6 md:p-8 flex flex-col justify-between gap-6 min-w-0"
              >
                <div className="flex flex-col gap-3 min-w-0">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between min-w-0">
                    <h3 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5] min-w-0">
                      {mode.title}
                    </h3>
                    <span className="font-mono text-xs px-2.5 py-1 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[#f1f3f5] shrink-0 self-start sm:self-auto">
                      {mode.badge}
                    </span>
                  </div>
                  <p className="text-[14.5px] text-[#9ea4b0] leading-[1.6]">{mode.summary}</p>
                </div>

                <ul className="flex flex-col gap-2 text-sm text-[#f1f3f5]">
                  {mode.components.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 min-w-0">
                      <Check className="w-4 h-4 text-[#9ea4b0] shrink-0 mt-1" />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Winget Copy Block */}
            <div className="lg:col-span-7 rw-squircle-tray p-5 md:p-6 flex flex-col gap-3 min-w-0">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between min-w-0">
                <span className="text-sm font-medium text-[#f1f3f5]">
                  {isIt ? "Installazione rapida con Winget" : "Quick install with Winget"}
                </span>
                <span className="font-mono text-xs text-[#6c727f]">Chrono_3.0.0_x64-setup.exe</span>
              </div>

              <div className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-4 py-2.5 flex items-center justify-between gap-3 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Terminal className="w-4 h-4 text-[#6c727f] shrink-0" />
                  <code className="font-mono text-xs sm:text-sm text-[#f1f3f5] overflow-x-auto whitespace-nowrap select-all">
                    {WINGET_CMD}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => void copyCommand("winget", WINGET_CMD)}
                  aria-label={isIt ? "Copia comando winget" : "Copy winget command"}
                  className="min-h-[44px] min-w-[44px] px-3 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-xs font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors duration-150"
                >
                  {copiedKey === "winget" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isIt ? "Copiato" : "Copied"}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#9ea4b0]" />
                      <span>{isIt ? "Copia" : "Copy"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* SHA256 Verification Summary */}
            <div className="lg:col-span-5 rw-squircle-tray p-5 md:p-6 flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-center justify-between gap-3 min-w-0">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-[#f1f3f5] min-w-0">
                  <ShieldCheck className="w-4 h-4 text-[#9ea4b0] shrink-0" />
                  <span className="truncate">
                    {isIt ? "Verifica SHA256 release" : "Release SHA256 verification"}
                  </span>
                </span>
                <Link
                  href="/download#sha256"
                  className="font-mono text-xs text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150 shrink-0"
                >
                  SHA256SUMS.txt
                </Link>
              </div>

              <div className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-3.5 py-2 flex items-center justify-between gap-2 min-w-0">
                <code className="font-mono text-xs text-[#9ea4b0] overflow-x-auto whitespace-nowrap select-all">
                  {HASH_CMD}
                </code>
                <button
                  type="button"
                  onClick={() => void copyCommand("hash", HASH_CMD)}
                  aria-label={isIt ? "Copia comando verifica SHA256" : "Copy SHA256 check command"}
                  className="min-h-[44px] min-w-[44px] px-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#262932] text-xs text-[#f1f3f5] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors duration-150"
                >
                  {copiedKey === "hash" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#9ea4b0]" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Documentazione Essenziale & FAQ */}
      <section aria-labelledby="docs-faq-title" className="w-full py-20 md:py-32">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16">
          {/* Left: Essential Docs & Quick MCP / Connector CLI Reference */}
          <div className="lg:col-span-5 flex flex-col gap-10 min-w-0">
            <div className="flex flex-col gap-4 min-w-0">
              <h2
                id="docs-faq-title"
                className="rw-font-display text-[clamp(1.85rem,3.2vw,2.75rem)] font-semibold tracking-[-0.035em] leading-[1.05] text-[#f1f3f5]"
              >
                {isIt ? "Documentazione essenziale" : "Essential documentation"}
              </h2>
              <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[46ch]">
                {isIt
                  ? "Riferimenti operativi per architettura, sicurezza RLS, MCP su stdio e sincronizzazione locale."
                  : "Operational guides for architecture, RLS isolation, stdio MCP tools, and local sync."}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {docRoutes.map((doc) => (
                <Link
                  key={doc.href}
                  href={doc.href}
                  className="rw-squircle-tray p-4 min-h-[44px] flex flex-col gap-1 hover:bg-[#1c1e25] hover:border-[#323642] transition-colors duration-150 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-sm font-semibold text-[#f1f3f5]">{doc.title}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#6c727f] shrink-0" />
                  </div>
                  <span className="text-xs text-[#9ea4b0] leading-[1.5]">{doc.desc}</span>
                </Link>
              ))}
            </div>

            <div className="rw-squircle-card p-5 flex flex-col gap-4 min-w-0">
              <h3 className="rw-font-display text-base font-semibold text-[#f1f3f5]">
                {isIt ? "Avvio rapido MCP e Connector CLI" : "Quick MCP and Connector CLI setup"}
              </h3>

              <div className="flex flex-col gap-2 min-w-0">
                <span className="text-xs text-[#6c727f]">
                  {isIt ? "Inizializza progetto con chrono.mjs" : "Initialize project with chrono.mjs"}
                </span>
                <div className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                  <code className="font-mono text-xs text-[#f1f3f5] overflow-x-auto whitespace-nowrap select-all">
                    {CONNECTOR_CMD}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyCommand("connector-cli", CONNECTOR_CMD)}
                    aria-label={isIt ? "Copia comando chrono.mjs" : "Copy chrono.mjs command"}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rw-squircle-control hover:bg-[#1c1e25] text-[#9ea4b0] hover:text-[#f1f3f5] shrink-0 cursor-pointer transition-colors duration-150"
                  >
                    {copiedKey === "connector-cli" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 min-w-0">
                <span className="text-xs text-[#6c727f]">
                  {isIt ? "Server MCP stdio (17 tool)" : "Stdio MCP server (17 tools)"}
                </span>
                <div className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                  <code className="font-mono text-xs text-[#f1f3f5] overflow-x-auto whitespace-nowrap select-all">
                    {MCP_CMD}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyCommand("mcp-cmd", MCP_CMD)}
                    aria-label={isIt ? "Copia comando MCP" : "Copy MCP command"}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rw-squircle-control hover:bg-[#1c1e25] text-[#9ea4b0] hover:text-[#f1f3f5] shrink-0 cursor-pointer transition-colors duration-150"
                  >
                    {copiedKey === "mcp-cmd" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Accessible Accordion FAQ */}
          <div className="lg:col-span-7 flex flex-col gap-8 min-w-0">
            <div className="flex flex-col gap-4 min-w-0">
              <h2
                id="faq-title"
                className="rw-font-display text-[clamp(1.85rem,3.2vw,2.75rem)] font-semibold tracking-[-0.035em] leading-[1.05] text-[#f1f3f5]"
              >
                {isIt ? "Domande frequenti" : "Frequently asked questions"}
              </h2>
              <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[54ch]">
                {isIt
                  ? "Risposte tecniche su modalità offline locale, sicurezza database, installer custom e integrazione MCP."
                  : "Technical answers on offline SQLite mode, database security, custom installer modes, and MCP integration."}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "t-acc rw-squircle-shell border transition-colors duration-150",
                      isOpen
                        ? "bg-[#1c1e25] border-[#323642]"
                        : "bg-[#17191f] border-[#20222b] hover:border-[#262932]"
                    )}
                    data-open={isOpen ? "true" : "false"}
                  >
                    <h3>
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="t-acc-head w-full min-h-[56px] px-6 py-4 flex items-center justify-between gap-4 text-left text-[15px] font-medium text-[#f1f3f5] hover:text-white transition-colors duration-150 cursor-pointer"
                      >
                        <span className="min-w-0">{item.q}</span>
                        <span className="t-acc-chevron shrink-0 text-[#9ea4b0]" aria-hidden="true">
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
                        <p className="px-6 pb-5 text-sm leading-[1.65] text-[#9ea4b0] max-w-[62ch]">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 md:p-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between min-w-0">
              <div className="flex flex-col gap-1.5 min-w-0">
                <h3 className="rw-font-display text-lg font-semibold text-[#f1f3f5]">
                  {isIt
                    ? "Avvia il workspace o installa il client v3.0.0"
                    : "Launch your workspace or install client v3.0.0"}
                </h3>
                <p className="text-sm text-[#9ea4b0] max-w-[46ch]">
                  {isIt
                    ? "Passa dal web cloud al desktop offline con la stessa struttura operativa."
                    : "Move between cloud web and offline desktop with one shared workspace structure."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control bg-[#f1f3f5] hover:bg-white px-5 text-sm font-semibold text-[#0c0d10] transition-colors duration-150"
                >
                  <span>{isIt ? "Apri Dashboard" : "Open Dashboard"}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
