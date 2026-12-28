"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Copy, Download } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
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
  title: string;
  summary: string;
  detail: string;
  screenshot: string;
  screenshotAlt: string;
  href: string;
}

interface InstallerMode {
  id: string;
  title: string;
  subtitle: string;
  items: string[];
}

interface FaqItem {
  id: string;
  q: string;
  a: string;
}

interface DocItem {
  href: string;
  title: string;
  desc: string;
}

export function HomeLanding() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const router = useRouter();
  const [activeModuleId, setActiveModuleId] = useState<string>("projects");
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
      // Clipboard API unavailable in restricted context
    }
  };

  const modules: ProductModule[] = isIt
    ? [
        {
          id: "projects",
          title: "Progetti e Milestone",
          summary:
            "Copertine dedicate, avanzamento calcolato alla chiusura dei ticket e timeline sequenziali.",
          detail:
            "Coordina release, milestone e brief di progetto in un pannello unico sincronizzato con backlog e proprietà.",
          screenshot: "/screenshots/project-detail.webp",
          screenshotAlt: "Vista dettaglio progetto in Chrono con milestone e proprietà",
          href: "/product#projects",
        },
        {
          id: "backlog",
          title: "Backlog e Issue",
          summary:
            "Identificativi progressivi, stime, priorità, sub-task e pannelli laterali rapidi da tastiera.",
          detail:
            "Ordina per stato, responsabile o priorità con ricerca istantanea (Cmd/Ctrl+K) senza ricaricare la vista.",
          screenshot: "/screenshots/workbench-home.webp",
          screenshotAlt: "Vista principale workspace Chrono con lista progetti e stato",
          href: "/product#issues",
        },
        {
          id: "operations",
          title: "Costi, DDT e CRM Clienti",
          summary:
            "Anagrafiche aziendali e private con referenti collegati, registro costi ed esportazione PDF DDT.",
          detail:
            "Associa costi reali alle commesse, importa contatti da Fatture in Cloud e genera PDF DDT tramite ExtPackets.",
          screenshot: "/screenshots/clients-crm.webp",
          screenshotAlt: "Elenco clienti CRM in Chrono con dati fiscali e commesse collegate",
          href: "/product#operations",
        },
        {
          id: "nodes",
          title: "Nodes (25 connettori) e MCP (17 tool)",
          summary:
            "Builder visuale e JSON con OAuth 2.0 cifrato su Google, Vercel, GitHub, GitLab, Linear, Notion e Slack.",
          detail:
            "Costruisci flussi multi-step, scopri risorse da API senza copiare ID manuali e collega agenti tramite MCP stdio.",
          screenshot: "/screenshots/nodes-workflows.webp",
          screenshotAlt: "Workflow automatici Nodes in Chrono con nodi collegati",
          href: "/product#nodes",
        },
        {
          id: "traces",
          title: "Tracce live e Focus personale",
          summary:
            "Ispezione step-by-step delle run con ricerca per ID, affiancata a Eisenhower, abitudini e Pomodoro.",
          detail:
            "Controlla ogni chiamata esterna nelle tracce e gestisci sessioni di lavoro mirate collegate al singolo ticket.",
          screenshot: "/screenshots/nodes-traces.webp",
          screenshotAlt: "Pannello tracce di esecuzione step-by-step in Chrono Nodes",
          href: "/product#focus",
        },
      ]
    : [
        {
          id: "projects",
          title: "Projects and Milestones",
          summary:
            "Dedicated project covers, completion computed automatically on issue closure, and sequential timelines.",
          detail:
            "Coordinate releases, milestones, and project briefs in one pane synced directly with issue backlogs.",
          screenshot: "/screenshots/project-detail.webp",
          screenshotAlt: "Chrono project detail view with milestones and metadata",
          href: "/product#projects",
        },
        {
          id: "backlog",
          title: "Backlog and Issues",
          summary:
            "Sequential identifiers, estimates, priorities, subtasks, and fast keyboard-driven issue drawers.",
          detail:
            "Filter by status, owner, or priority with universal command menu search (Cmd/Ctrl+K) without page reloads.",
          screenshot: "/screenshots/workbench-home.webp",
          screenshotAlt: "Chrono main workspace view showing active projects",
          href: "/product#issues",
        },
        {
          id: "operations",
          title: "Costs, DDT and Clients CRM",
          summary:
            "Business and individual client directories with linked contacts, cost ledgers, and PDF DDT exports.",
          detail:
            "Attach material and service costs directly to projects, import records from Fatture in Cloud, and export DDT PDFs.",
          screenshot: "/screenshots/clients-crm.webp",
          screenshotAlt: "Chrono clients directory showing fiscal records and linked items",
          href: "/product#operations",
        },
        {
          id: "nodes",
          title: "Nodes (25 connectors) and MCP (17 tools)",
          summary:
            "Visual and JSON workflow builder with encrypted OAuth 2.0 for Google, Vercel, GitHub, GitLab, Linear, Notion, and Slack.",
          detail:
            "Chain multi-step automations with resource auto-discovery and connect external AI tools over stdio MCP.",
          screenshot: "/screenshots/nodes-workflows.webp",
          screenshotAlt: "Chrono Nodes automation workflows overview",
          href: "/product#nodes",
        },
        {
          id: "traces",
          title: "Execution Traces and Personal Focus",
          summary:
            "Step-by-step run inspection searchable by Run ID alongside Eisenhower, weekly habits, and Pomodoro.",
          detail:
            "Inspect external node responses in real time and keep daily focus blocks tied directly to open tickets.",
          screenshot: "/screenshots/nodes-traces.webp",
          screenshotAlt: "Chrono step-by-step run trace inspector",
          href: "/product#focus",
        },
      ];

  const activeModule = modules.find((m) => m.id === activeModuleId) || modules[0];

  const installerModes: InstallerMode[] = isIt
    ? [
        {
          id: "complete",
          title: "Installazione completa",
          subtitle: "Dashboard Desktop + Connector Locale",
          items: [
            "Client desktop Tauri 2 (chrono_desktop.exe) con archivio locale chrono.db",
            "Demone Rust chrono-connector.exe configurato su 127.0.0.1:4789",
            "Disinstallazione pulita registrata in Applicazioni Windows",
          ],
        },
        {
          id: "partial",
          title: "Installazione parziale",
          subtitle: "Solo Dashboard Standalone",
          items: [
            "Solo client desktop Tauri 2 pronto all'uso in modalita locale offline",
            "Nessun servizio o icona tray installata in background",
            "Possibilita di collegare il cloud o aggiungere il connector in seguito",
          ],
        },
      ]
    : [
        {
          id: "complete",
          title: "Complete installation",
          subtitle: "Desktop Dashboard + Local Connector",
          items: [
            "Tauri 2 desktop client (chrono_desktop.exe) with local chrono.db database",
            "Rust chrono-connector.exe service configured on 127.0.0.1:4789",
            "Clean Windows Apps & Features registration and uninstaller",
          ],
        },
        {
          id: "partial",
          title: "Partial installation",
          subtitle: "Standalone Dashboard only",
          items: [
            "Standalone Tauri 2 desktop client ready for immediate offline SQLite work",
            "Zero background services or system tray processes installed",
            "Optional cloud or connector linking anytime later in Settings",
          ],
        },
      ];

  const faqItems: FaqItem[] = isIt
    ? [
        {
          id: "offline",
          q: "Come funziona la modalita locale offline su SQLite?",
          a: "Chrono Desktop parte direttamente in locale senza account online obbligatorio. Progetti, ticket e configurazioni restano salvati in chrono.db sul dispositivo e possono essere esportati in JSON o sincronizzati su cloud quando lo decidi.",
        },
        {
          id: "oauth",
          q: "Come vengono gestiti i collegamenti OAuth nei flussi Nodes?",
          a: "Tutti i token OAuth di Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack e Fatture in Cloud sono cifrati lato server con AES-256-GCM e rinnovati automaticamente prima della scadenza, senza mai esporre segreti al browser.",
        },
        {
          id: "signature",
          q: "Qual e lo stato della firma sui pacchetti Windows?",
          a: "I binari della release v3.0.0 non includono ancora una firma Authenticode commerciale. Prima di eseguire l'installer puoi verificare l'integrita esatta del file confrontando lo SHA256 locale con SHA256SUMS.txt nella release GitHub.",
        },
        {
          id: "installer",
          q: "Posso installare Chrono senza il connettore Rust in background?",
          a: "Si. L'installer custom Chrono_3.0.0_x64-setup.exe consente di scegliere esplicitamente Installazione parziale (solo Dashboard) oppure Installazione completa (Dashboard + Connector).",
        },
      ]
    : [
        {
          id: "offline",
          q: "How does offline SQLite mode work?",
          a: "Chrono Desktop runs locally without requiring an online account. Projects, tickets, and settings remain stored in chrono.db on disk and can be exported to JSON or synced with cloud Postgres whenever you enable Cloud mode.",
        },
        {
          id: "oauth",
          q: "How are OAuth tokens stored for Nodes workflows?",
          a: "All OAuth tokens for Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack, and Fatture in Cloud are encrypted server-side using AES-256-GCM and refreshed automatically before expiry without exposing secrets to the browser.",
        },
        {
          id: "signature",
          q: "What is the signing status of Windows binaries?",
          a: "Release v3.0.0 binaries are published without a commercial Authenticode certificate. You can verify exact binary integrity by checking local SHA256 against the SHA256SUMS.txt manifest on GitHub Releases.",
        },
        {
          id: "installer",
          q: "Can I install Chrono Desktop without the background connector?",
          a: "Yes. The custom Chrono_3.0.0_x64-setup.exe wizard lets you choose Partial installation (Dashboard only) or Complete installation (Dashboard + Local Connector).",
        },
      ];

  const docLinks: DocItem[] = isIt
    ? [
        {
          href: "/product",
          title: "Prodotto",
          desc: "Specifiche complete di progetti, backlog, costi DDT, CRM, Nodes e focus.",
        },
        {
          href: "/method",
          title: "Metodo",
          desc: "Principi operativi dalla pianificazione al rilascio.",
        },
        {
          href: "/security",
          title: "Sicurezza",
          desc: "PostgreSQL RLS, cifratura segreti AES-256-GCM e isolamento locale.",
        },
        {
          href: "/resources",
          title: "Risorse e CLI",
          desc: "Comandi portabili, scorciatoie da tastiera e avvio server MCP.",
        },
        {
          href: "/download",
          title: "Download Desktop",
          desc: "Bundle Unico Windows x64, eseguibili standalone e verifica SHA256.",
        },
        {
          href: "/privacy",
          title: "Privacy e Cookie",
          desc: "Documento editoriale GDPR, registro chiavi e controlli consenso.",
        },
      ]
    : [
        {
          href: "/product",
          title: "Product",
          desc: "Full breakdown of projects, backlog, cost ledgers, CRM, Nodes, and focus.",
        },
        {
          href: "/method",
          title: "Method",
          desc: "Operating principles from milestone planning to delivery.",
        },
        {
          href: "/security",
          title: "Security",
          desc: "PostgreSQL RLS, AES-256-GCM secret encryption, and local isolation.",
        },
        {
          href: "/resources",
          title: "Resources & CLI",
          desc: "Portable CLI snippets, keyboard shortcuts, and stdio MCP guide.",
        },
        {
          href: "/download",
          title: "Desktop Download",
          desc: "Windows x64 Unified Bundle, standalone executables, and SHA256 check.",
        },
        {
          href: "/privacy",
          title: "Privacy & Cookies",
          desc: "Editorial GDPR policy, full key registry table, and consent controls.",
        },
      ];

  return (
    <MarketingChrome fullBleed>
      {/* 1. Hero with real Chrono interface screenshot */}
      <section aria-labelledby="hero-title" className="w-full border-b border-zinc-800 bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 pt-10 md:pt-16 pb-16 md:pb-24 flex flex-col gap-10 md:gap-12">
          <div className="flex flex-col gap-5 max-w-4xl min-w-0">
            <h1
              id="hero-title"
              className="rw-font-display text-[clamp(2.5rem,5.2vw,4.5rem)] font-semibold tracking-[-0.02em] leading-[1.08] text-zinc-50 text-balance"
            >
              {isIt
                ? "Gestisci progetti, issue e automazioni nello stesso workspace."
                : "Manage projects, issues, and workflow automation in one workspace."}
            </h1>

            <p className="text-base md:text-[18px] text-zinc-400 leading-[1.6] max-w-[60ch]">
              {isIt
                ? "Pianificazione, ticket, costi DDT e 25 connettori OAuth operativi nel browser o in locale su Windows senza dipendenze cloud obbligatorie."
                : "Planning, issue tracking, DDT cost ledgers, and 25 OAuth workflow connectors running smoothly in your browser or offline on Windows."}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-zinc-50 hover:bg-white px-5 text-sm font-semibold text-zinc-950 transition-colors duration-150"
              >
                <span>{isIt ? "Apri Dashboard" : "Open Dashboard"}</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/download"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-zinc-800 hover:border-zinc-600 bg-transparent px-5 text-sm font-medium text-zinc-100 transition-colors duration-150"
              >
                <Download className="w-4 h-4 text-zinc-400" />
                <span>{isIt ? "Scarica per Windows" : "Download for Windows"}</span>
              </Link>
            </div>
          </div>

          <div className="w-full border border-zinc-800 bg-[#09090b] overflow-hidden">
            <Image
              src="/screenshots/workbench-home.webp"
              alt={
                isIt
                  ? "Schermata reale dell'interfaccia Chrono con progetti, backlog e sidebar"
                  : "Chrono workbench interface showing projects, issue links, and sidebar"
              }
              width={1024}
              height={640}
              priority
              sizes="(max-width: 768px) 100vw, (max-width: 1440px) 92vw, 1312px"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </section>

      {/* 2. Modules Section (Flat index list + live preview screenshot) */}
      <section id="moduli" aria-labelledby="modules-title" className="w-full border-b border-zinc-800 bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 flex flex-col gap-12">
          <div className="flex flex-col gap-4 max-w-3xl min-w-0">
            <h2
              id="modules-title"
              className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.02em] leading-[1.1] text-zinc-50"
            >
              {isIt
                ? "Cinque aree integrate sopra un modello dati condiviso."
                : "Five integrated areas backed by one shared data model."}
            </h2>
            <p className="text-[15.5px] text-zinc-400 leading-[1.6] max-w-[58ch]">
              {isIt
                ? "Ogni vista lavora sugli stessi progetti e sulle stesse issue senza esportazioni manuali tra strumenti separati."
                : "Every view operates directly on the same projects and tickets without syncing spreadsheets between separate tools."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div
              role="tablist"
              aria-label={isIt ? "Moduli Chrono" : "Chrono modules"}
              className="lg:col-span-5 flex flex-col border-t border-zinc-800 min-w-0"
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
                      "w-full text-left py-5 pr-4 border-b border-zinc-800 flex flex-col gap-2 cursor-pointer transition-colors duration-150 border-l-2 pl-4",
                      selected
                        ? "border-l-zinc-100 text-zinc-50"
                        : "border-l-transparent text-zinc-400 hover:text-zinc-200 hover:border-l-zinc-700"
                    )}
                  >
                    <span className="rw-font-display text-[17px] font-semibold leading-[1.2] tracking-[-0.015em]">
                      {mod.title}
                    </span>
                    <span className="text-[14px] leading-[1.6] text-zinc-400">
                      {mod.summary}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              aria-labelledby={`module-tab-${activeModule.id}`}
              className="lg:col-span-7 flex flex-col gap-5 min-w-0"
            >
              <div className="border border-zinc-800 bg-[#09090b] overflow-hidden">
                <Image
                  src={activeModule.screenshot}
                  alt={activeModule.screenshotAlt}
                  width={1024}
                  height={640}
                  sizes="(max-width: 1024px) 100vw, 760px"
                  className="w-full h-auto block"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-t border-zinc-800 pt-5">
                <p className="text-[14.5px] leading-[1.6] text-zinc-300 max-w-[58ch]">
                  {activeModule.detail}
                </p>
                <Link
                  href={activeModule.href}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-100 hover:text-white shrink-0 transition-colors"
                >
                  <span>{isIt ? "Specifiche modulo" : "Module specs"}</span>
                  <ArrowUpRight className="w-4 h-4 text-zinc-400" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Offline / Local-First Section with crisp linear SVG diagram */}
      <section aria-labelledby="offline-title" className="w-full border-b border-zinc-800 bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 flex flex-col gap-12">
          <div className="flex flex-col gap-4 max-w-3xl min-w-0">
            <h2
              id="offline-title"
              className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.02em] leading-[1.1] text-zinc-50"
            >
              {isIt
                ? "Architettura locale indipendente, sync cloud quando serve."
                : "Independent local architecture, cloud sync only when you want it."}
            </h2>
            <p className="text-[15.5px] text-zinc-400 leading-[1.6] max-w-[58ch]">
              {isIt
                ? "Su desktop tutti i dati restano in SQLite locale. Il connettore Rust e il passaggio al database cloud sono opzionali e governati esplicitamente dalle impostazioni."
                : "On desktop, workspace state lives in local SQLite. Both the Rust background daemon and cloud Postgres sync stay optional and explicitly controlled."}
            </p>
          </div>

          {/* Desktop Horizontal Linear Architecture SVG */}
          <div className="w-full border-y border-zinc-800 py-8 md:py-10">
            <svg
              viewBox="0 0 960 150"
              fill="none"
              role="img"
              aria-label={
                isIt
                  ? "Diagramma flusso locale: Client Tauri verso SQLite locale, Demone Rust opzionale e Sync Cloud"
                  : "Local architecture flow: Tauri Client to Local SQLite, Optional Rust Daemon, and Cloud Sync"
              }
              className="hidden md:block w-full h-auto"
            >
              {/* Node 1: Client Tauri */}
              <rect x="2" y="26" width="196" height="96" stroke="#27272a" strokeWidth="1.25" fill="#09090b" />
              <text x="20" y="64" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                {isIt ? "Client Tauri" : "Tauri Client"}
              </text>
              <text x="20" y="92" fill="#a1a1aa" fontSize="12" fontFamily="monospace">
                chrono_desktop.exe
              </text>

              {/* Connector 1 -> 2 */}
              <line x1="198" y1="74" x2="246" y2="74" stroke="#71717a" strokeWidth="1.25" />
              <polyline points="240,69 246,74 240,79" stroke="#71717a" strokeWidth="1.25" fill="none" />

              {/* Node 2: SQLite locale */}
              <rect x="248" y="26" width="204" height="96" stroke="#52525b" strokeWidth="1.25" fill="#09090b" />
              <text x="266" y="64" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                {isIt ? "SQLite locale" : "Local SQLite"}
              </text>
              <text x="266" y="92" fill="#a1a1aa" fontSize="12" fontFamily="monospace">
                sqlite:chrono.db
              </text>

              {/* Connector 2 -> 3 (optional dashed) */}
              <line x1="452" y1="74" x2="500" y2="74" stroke="#71717a" strokeWidth="1.25" strokeDasharray="4 4" />
              <polyline points="494,69 500,74 494,79" stroke="#71717a" strokeWidth="1.25" fill="none" />

              {/* Node 3: Demone Rust opzionale */}
              <rect x="502" y="26" width="218" height="96" stroke="#27272a" strokeWidth="1.25" fill="#09090b" />
              <text x="520" y="64" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                {isIt ? "Demone Rust opzionale" : "Optional Rust Daemon"}
              </text>
              <text x="520" y="92" fill="#a1a1aa" fontSize="12" fontFamily="monospace">
                127.0.0.1:4789
              </text>

              {/* Connector 3 -> 4 */}
              <line x1="720" y1="74" x2="768" y2="74" stroke="#71717a" strokeWidth="1.25" strokeDasharray="4 4" />
              <polyline points="762,69 768,74 762,79" stroke="#71717a" strokeWidth="1.25" fill="none" />

              {/* Node 4: Sync Cloud */}
              <rect x="770" y="26" width="188" height="96" stroke="#27272a" strokeWidth="1.25" fill="#09090b" />
              <text x="788" y="64" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                Sync Cloud
              </text>
              <text x="788" y="92" fill="#a1a1aa" fontSize="12" fontFamily="monospace">
                PostgreSQL + RLS
              </text>
            </svg>

            {/* Mobile Vertical Linear SVG (< md) */}
            <svg
              viewBox="0 0 340 400"
              fill="none"
              role="img"
              aria-label={
                isIt
                  ? "Diagramma verticale locale: Client Tauri verso SQLite locale, Demone Rust opzionale e Sync Cloud"
                  : "Vertical local architecture flow: Tauri Client to Local SQLite, Optional Rust Daemon, and Cloud Sync"
              }
              className="md:hidden w-full max-w-[340px] h-auto"
            >
              <rect x="2" y="4" width="336" height="72" stroke="#27272a" strokeWidth="1.25" fill="#09090b" />
              <text x="18" y="34" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                {isIt ? "Client Tauri" : "Tauri Client"}
              </text>
              <text x="18" y="58" fill="#a1a1aa" fontSize="12" fontFamily="monospace">chrono_desktop.exe</text>

              <line x1="170" y1="76" x2="170" y2="108" stroke="#71717a" strokeWidth="1.25" />
              <polyline points="165,102 170,108 175,102" stroke="#71717a" strokeWidth="1.25" fill="none" />

              <rect x="2" y="110" width="336" height="72" stroke="#52525b" strokeWidth="1.25" fill="#09090b" />
              <text x="18" y="140" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                {isIt ? "SQLite locale" : "Local SQLite"}
              </text>
              <text x="18" y="164" fill="#a1a1aa" fontSize="12" fontFamily="monospace">sqlite:chrono.db</text>

              <line x1="170" y1="182" x2="170" y2="214" stroke="#71717a" strokeWidth="1.25" strokeDasharray="4 4" />
              <polyline points="165,208 170,214 175,208" stroke="#71717a" strokeWidth="1.25" fill="none" />

              <rect x="2" y="216" width="336" height="72" stroke="#27272a" strokeWidth="1.25" fill="#09090b" />
              <text x="18" y="246" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                {isIt ? "Demone Rust opzionale" : "Optional Rust Daemon"}
              </text>
              <text x="18" y="270" fill="#a1a1aa" fontSize="12" fontFamily="monospace">127.0.0.1:4789</text>

              <line x1="170" y1="288" x2="170" y2="320" stroke="#71717a" strokeWidth="1.25" strokeDasharray="4 4" />
              <polyline points="165,314 170,320 175,314" stroke="#71717a" strokeWidth="1.25" fill="none" />

              <rect x="2" y="322" width="336" height="72" stroke="#27272a" strokeWidth="1.25" fill="#09090b" />
              <text x="18" y="352" fill="#fafafa" fontSize="15" fontWeight="600" fontFamily="system-ui, sans-serif">
                Sync Cloud
              </text>
              <text x="18" y="376" fill="#a1a1aa" fontSize="12" fontFamily="monospace">PostgreSQL + RLS</text>
            </svg>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-14">
            <div className="flex flex-col gap-2 min-w-0">
              <h3 className="rw-font-display text-lg font-semibold text-zinc-100">
                {isIt ? "Lavoro offline autonomo" : "Autonomous offline operation"}
              </h3>
              <p className="text-[15px] leading-[1.6] text-zinc-400 max-w-[54ch]">
                {isIt
                  ? "Ogni modifica su progetti e backlog viene scritta in locale dentro chrono.db. Nessuna richiesta remota blocca l'avvio quando manca rete o account online."
                  : "Project and backlog updates write immediately to local chrono.db. Startup stays instant with zero blocking remote checks."}
              </p>
            </div>
            <div className="flex flex-col gap-2 min-w-0">
              <h3 className="rw-font-display text-lg font-semibold text-zinc-100">
                {isIt ? "Switch esplicito Locale vs Cloud" : "Explicit Local vs Cloud toggle"}
              </h3>
              <p className="text-[15px] leading-[1.6] text-zinc-400 max-w-[54ch]">
                {isIt
                  ? "In Impostazioni > Dati puoi collegare il database remoto, avviare Push/Pull manuali o instradare i media tramite chrono-connector con compressione WebP lossless."
                  : "Connect remote Postgres anytime in Settings > Data, run explicit Push or Pull syncs, or route media compression through chrono-connector."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Desktop Download Section (Raycast-inspired clean desktop distribution block) */}
      <section id="download" aria-labelledby="download-title" className="w-full border-b border-zinc-800 bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 flex flex-col gap-12">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between min-w-0">
            <div className="flex flex-col gap-4 max-w-2xl min-w-0">
              <h2
                id="download-title"
                className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.02em] leading-[1.1] text-zinc-50"
              >
                {isIt
                  ? "Chrono Desktop per Windows"
                  : "Chrono Desktop for Windows"}
              </h2>
              <p className="text-[15.5px] text-zinc-400 leading-[1.6] max-w-[56ch]">
                {isIt
                  ? "Un solo pacchetto eseguibile (Chrono_3.0.0_x64-setup.exe) per scegliere durante la configurazione tra suite completa o sola Dashboard locale."
                  : "One setup executable (Chrono_3.0.0_x64-setup.exe) letting you choose full stack or standalone local Dashboard during install."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href={RELEASE_SETUP_URL}
                download="Chrono_3.0.0_x64-setup.exe"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-zinc-50 hover:bg-white px-5 text-sm font-semibold text-zinc-950 transition-colors duration-150"
              >
                <Download className="w-4 h-4" />
                <span>{isIt ? "Scarica Installer v3.0.0" : "Download Installer v3.0.0"}</span>
              </a>
              <Link
                href="/download"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-zinc-800 hover:border-zinc-600 px-5 text-sm font-medium text-zinc-100 transition-colors duration-150"
              >
                <span>{isIt ? "Tutte le piattaforme" : "All platforms"}</span>
                <ArrowUpRight className="w-4 h-4 text-zinc-400" />
              </Link>
            </div>
          </div>

          {/* Two install modes separated purely by 1px border rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 border-y border-zinc-800">
            {installerModes.map((mode, idx) => (
              <article
                key={mode.id}
                className={cn(
                  "py-8 flex flex-col gap-5 min-w-0",
                  idx === 0 ? "md:pr-10 border-b md:border-b-0 md:border-r border-zinc-800" : "md:pl-10"
                )}
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <h3 className="rw-font-display text-lg font-semibold text-zinc-100">
                    {mode.title}
                  </h3>
                  <span className="text-xs font-mono text-zinc-400">{mode.subtitle}</span>
                </div>
                <ul className="flex flex-col gap-2.5 text-[14.5px] leading-[1.6] text-zinc-300">
                  {mode.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 min-w-0">
                      <Check className="w-4 h-4 text-zinc-400 shrink-0 mt-1" />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          {/* Portable non-truncating command blocks with dedicated Copy column */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
              <div className="flex flex-col gap-2 min-w-0">
                <span className="text-sm font-medium text-zinc-200">
                  {isIt ? "Verifica checksum SHA256 (PowerShell)" : "Verify SHA256 checksum (PowerShell)"}
                </span>
                <div className="border border-zinc-800 bg-[#09090b] flex items-stretch min-w-0">
                  <div className="flex-1 min-w-0 overflow-x-auto px-4 py-3 flex items-center">
                    <code className="font-mono text-xs sm:text-[13px] text-zinc-100 whitespace-nowrap select-all">
                      {HASH_CMD}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyCommand("hash", HASH_CMD)}
                    aria-label={isIt ? "Copia comando Get-FileHash" : "Copy Get-FileHash command"}
                    className="shrink-0 min-h-[44px] min-w-[84px] px-4 border-l border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedKey === "hash" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-zinc-100" />
                        <span>{isIt ? "Copiato" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{isIt ? "Copia" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 min-w-0">
                <div className="flex flex-col gap-2 min-w-0">
                  <span className="text-sm font-medium text-zinc-200">
                    {isIt ? "Pacchetto Winget (PR v3.0.0)" : "Winget package"}
                  </span>
                  <div className="border border-zinc-800 bg-[#09090b] flex items-stretch min-w-0">
                    <div className="flex-1 min-w-0 overflow-x-auto px-4 py-3 flex items-center">
                      <code className="font-mono text-xs text-zinc-100 whitespace-nowrap select-all">
                        {WINGET_CMD}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyCommand("winget", WINGET_CMD)}
                      aria-label={isIt ? "Copia comando Winget" : "Copy Winget command"}
                      className="shrink-0 min-h-[44px] min-w-[44px] px-3.5 border-l border-zinc-800 hover:bg-zinc-900 text-zinc-300 inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {copiedKey === "winget" ? (
                        <Check className="w-3.5 h-3.5 text-zinc-100" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 min-w-0">
                  <span className="text-sm font-medium text-zinc-200">
                    {isIt ? "Server MCP stdio e Connector" : "Stdio MCP and Connector"}
                  </span>
                  <div className="border border-zinc-800 bg-[#09090b] flex items-stretch min-w-0">
                    <div className="flex-1 min-w-0 overflow-x-auto px-4 py-3 flex items-center">
                      <code className="font-mono text-xs text-zinc-100 whitespace-nowrap select-all">
                        {MCP_CMD}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyCommand("mcp", MCP_CMD)}
                      aria-label={isIt ? "Copia comando MCP" : "Copy MCP command"}
                      className="shrink-0 min-h-[44px] min-w-[44px] px-3.5 border-l border-zinc-800 hover:bg-zinc-900 text-zinc-300 inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {copiedKey === "mcp" ? (
                        <Check className="w-3.5 h-3.5 text-zinc-100" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-zinc-800 pt-6 lg:pt-0 lg:pl-8 flex flex-col gap-3 min-w-0">
              <h3 className="text-sm font-semibold text-zinc-100">
                {isIt ? "Trasparenza firma e integrita release" : "Signing status and release integrity"}
              </h3>
              <p className="text-[14px] leading-[1.6] text-zinc-400">
                {isIt
                  ? "I binari Windows della release v3.0.0 sono distribuiti senza certificato Authenticode commerciale. Verifica sempre il file scaricato confrontando il comando Get-FileHash con i digest pubblicati in SHA256SUMS.txt."
                  : "Windows v3.0.0 installers ship without a commercial Authenticode certificate. Always confirm file integrity by matching Get-FileHash output against SHA256SUMS.txt on GitHub Releases."}
              </p>
              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-mono">
                <a
                  href="https://github.com/cristianobleve/chrono/releases/download/v3.0.0/SHA256SUMS.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center text-zinc-200 hover:underline"
                >
                  SHA256SUMS.txt
                </a>
                <span className="text-zinc-500">{CONNECTOR_CMD}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Full-width Flat Accordion FAQ Section */}
      <section aria-labelledby="faq-title" className="w-full border-b border-zinc-800 bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 flex flex-col gap-10">
          <div className="flex flex-col gap-3 max-w-2xl">
            <h2
              id="faq-title"
              className="rw-font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold tracking-[-0.02em] leading-[1.1] text-zinc-50"
            >
              {isIt ? "Domande frequenti" : "Frequently asked questions"}
            </h2>
            <p className="text-[15px] text-zinc-400 leading-[1.6]">
              {isIt
                ? "Dettagli tecnici su modalita locale SQLite, sicurezza OAuth e installer Windows."
                : "Technical details on local SQLite persistence, OAuth encryption, and Windows installer modes."}
            </p>
          </div>

          <div className="w-full border-t border-zinc-800">
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={item.id}
                  className="t-acc border-b border-zinc-800"
                  data-open={isOpen ? "true" : "false"}
                >
                  <h3>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="t-acc-head w-full min-h-[60px] py-5 flex items-center justify-between gap-6 text-left text-[15px] sm:text-base font-medium text-zinc-100 hover:text-white transition-colors duration-150 cursor-pointer"
                    >
                      <span className="min-w-0">{item.q}</span>
                      <span className="t-acc-chevron shrink-0 text-zinc-400" aria-hidden="true">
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
                      <p className="pb-6 text-[14.5px] leading-[1.65] text-zinc-400 max-w-[72ch]">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Separate Documentation & Reference Grid Section */}
      <section aria-labelledby="docs-title" className="w-full bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-24 flex flex-col gap-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h2
                id="docs-title"
                className="rw-font-display text-[clamp(1.6rem,2.8vw,2.25rem)] font-semibold tracking-[-0.02em] leading-[1.12] text-zinc-50"
              >
                {isIt ? "Documentazione e riferimenti" : "Documentation and guides"}
              </h2>
              <p className="text-[14.5px] text-zinc-400 leading-[1.6]">
                {isIt
                  ? "Approfondimenti diretti su architettura, privacy, sicurezza e strumenti CLI."
                  : "Direct links to architecture references, privacy policy, security, and CLI docs."}
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-zinc-50 hover:bg-white px-5 text-sm font-semibold text-zinc-950 transition-colors duration-150 self-start sm:self-auto"
            >
              <span>{isIt ? "Apri Dashboard" : "Open Dashboard"}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-zinc-800">
            {docLinks.map((doc) => (
              <Link
                key={doc.href}
                href={doc.href}
                className="border-r border-b border-zinc-800 p-6 flex flex-col justify-between gap-4 hover:bg-zinc-900/40 transition-colors duration-150 min-w-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="rw-font-display text-base font-semibold text-zinc-100">
                    {doc.title}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-zinc-500 shrink-0" />
                </div>
                <p className="text-[13.5px] leading-[1.6] text-zinc-400">{doc.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
