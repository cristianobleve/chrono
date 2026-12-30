"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Download,
  FolderKanban,
  HardDrive,
  ListChecks,
  Receipt,
  Target,
  Workflow,
} from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { HairlineFigure, type HairlineFigureKind } from "@/components/marketing/HairlineFigure";
import { TreeRail } from "@/components/marketing/HairlinePrimitives";
import { useTranslation } from "@/i18n";

interface ProductArea {
  id: string;
  figure: HairlineFigureKind;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  tag: string;
  desc: string;
  bullets: string[];
}

export function ProductContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [activeId, setActiveId] = useState("overview");

  const areas: ProductArea[] = isIt
    ? [
        {
          id: "projects",
          figure: "branches",
          icon: FolderKanban,
          title: "Progetti e Milestone",
          tag: "Roadmap",
          desc: "Definisci obiettivi, assegna responsabili e monitora l'avanzamento reale con copertine dedicate, anelli percentuali automatici e timeline sequenziali.",
          bullets: [
            "Anelli di completamento calcolati alla chiusura delle issue",
            "Milestone con date obiettivo e storico aggiornamenti",
            "Albero progetti espandibile nella sidebar di lavoro",
          ],
        },
        {
          id: "issues",
          figure: "riffle",
          icon: ListChecks,
          title: "Backlog e Issue",
          tag: "Core",
          desc: "Trasforma richieste e anomalie in attivita tracciabili con identificativi sequenziali, stime, priorita, sub-task e pannello laterale sincronizzato.",
          bullets: [
            "Stati, priorita e filtri personalizzabili per team e assegnatario",
            "Pannello laterale rapido senza ricaricare la vista attiva",
            "Cronologia delle modifiche su PostgreSQL Realtime",
          ],
        },
        {
          id: "operations",
          figure: "cabinet",
          icon: Receipt,
          title: "Costi, DDT e CRM Clienti",
          tag: "Operations",
          desc: "Centralizza anagrafiche aziendali e private con referenti collegati, gestisci voci di costo per progetto ed esporta Documenti di Trasporto in PDF.",
          bullets: [
            "Arricchimento anagrafico da VIES, GLEIF, Wikidata e Fatture in Cloud",
            "Registro costi di cantiere e materiali collegati ai progetti",
            "Esportazione PDF DDT asincrona tramite componenti ExtPackets",
          ],
        },
        {
          id: "nodes",
          figure: "relay",
          icon: Workflow,
          title: "Nodes (25 connettori) e MCP (17 tool)",
          tag: "Automation",
          desc: "Progetta flussi automatici nel builder visuale e JSON con chip di variabili cliccabili, esecuzioni tracciate e server Model Context Protocol su stdio.",
          bullets: [
            "25 plugin nativi tra cui Discord, Telegram, Slack, Gmail, SMTP, GitHub e Stripe",
            "Tool REST personalizzabili e formattazione HTML, Markdown e MIME",
            "17 tool MCP nativi per interagire con workspace, issue e milestone",
          ],
        },
        {
          id: "focus",
          figure: "settle",
          icon: Target,
          title: "Focus Personale",
          tag: "Focus",
          desc: "Integra la Matrice di Eisenhower, il tracciamento delle abitudini settimanali e sessioni Pomodoro collegate alle singole issue.",
          bullets: [
            "Matrice a quattro quadranti per distinguere urgenza e impatto",
            "Habit tracker settimanale condiviso nello stesso spazio operativo",
            "Timer Pomodoro associabile direttamente al ticket attivo",
          ],
        },
        {
          id: "desktop",
          figure: "hub",
          icon: HardDrive,
          title: "Desktop Offline e Connector Rust",
          tag: "v3.0.0",
          desc: "Lavora su Windows anche senza rete grazie al database SQLite locale chrono.db, con passaggio esplicito al cloud e demone Rust chrono-connector.",
          bullets: [
            "Database SQLite locale su dispositivo senza account obbligatorio",
            "Demone tray 127.0.0.1:4789 con coda offline e WebP lossless",
            "Bundle Unico v3.0.0 con installazione Completa o Solo Dashboard",
          ],
        },
      ]
    : [
        {
          id: "projects",
          figure: "branches",
          icon: FolderKanban,
          title: "Projects and Milestones",
          tag: "Roadmap",
          desc: "Define objectives, assign owners, and track delivery with dedicated project covers, live completion rings, and sequential timelines.",
          bullets: [
            "Completion percentages recomputed automatically as issues close",
            "Target-date milestones paired with project status updates",
            "Nested expandable project tree inside the workspace sidebar",
          ],
        },
        {
          id: "issues",
          figure: "riffle",
          icon: ListChecks,
          title: "Backlog and Issues",
          tag: "Core",
          desc: "Turn requests and defects into assignable work with sequential identifiers, estimates, priorities, subtasks, and real-time drawer edits.",
          bullets: [
            "Custom statuses, priorities, labels, and personal filters",
            "Rapid slide-over detail drawer without losing board context",
            "Change history synced over PostgreSQL Realtime",
          ],
        },
        {
          id: "operations",
          figure: "cabinet",
          icon: Receipt,
          title: "Costs, DDT and Clients CRM",
          tag: "Operations",
          desc: "Maintain business and individual client directories with linked contacts, track project costs, and export DDT PDFs asynchronously.",
          bullets: [
            "Registry and domain enrichment via VIES, GLEIF, Wikidata, and Fatture in Cloud",
            "Project-linked cost ledgers for materials and services",
            "Asynchronous DDT PDF generation powered by ExtPackets viewers",
          ],
        },
        {
          id: "nodes",
          figure: "relay",
          icon: Workflow,
          title: "Nodes (25 connectors) and MCP (17 tools)",
          tag: "Automation",
          desc: "Build workflows in dual Visual and JSON editors with clickable variable chips, live execution traces, and an embedded stdio MCP server.",
          bullets: [
            "25 built-in connectors including Discord, Telegram, Slack, Gmail, SMTP, GitHub, and Stripe",
            "Custom REST tools plus HTML, Markdown, and MIME formatting",
            "17 native MCP tools for external AI agents over stdio",
          ],
        } as ProductArea,
        {
          id: "focus",
          figure: "settle",
          icon: Target,
          title: "Personal Focus",
          tag: "Focus",
          desc: "Keep your Eisenhower matrix, weekly habit tracking, and ticket-linked Pomodoro sessions inside the same operational workspace.",
          bullets: [
            "Four-quadrant Eisenhower prioritization beside your backlog",
            "Weekly engineering routine and habit continuity tracking",
            "Pomodoro focus blocks tied directly to active issues",
          ],
        },
        {
          id: "desktop",
          figure: "hub",
          icon: HardDrive,
          title: "Offline Desktop and Rust Connector",
          tag: "v3.0.0",
          desc: "Run Windows desktop offline on local SQLite (chrono.db) with explicit Local-to-Cloud switching and the chrono-connector daemon.",
          bullets: [
            "On-device SQLite persistence with zero mandatory cloud login",
            "Local 127.0.0.1:4789 tray daemon for offline queues and WebP uploads",
            "Unified v3.0.0 installer supporting Complete or Dashboard-only mode",
          ],
        },
      ];

  const railItems = [
    { id: "overview", label: isIt ? "Panoramica" : "Overview" },
    ...areas.map((a) => ({ id: a.id, label: a.title })),
    { id: "builder", label: isIt ? "Builder Nodes" : "Nodes Builder" },
  ];

  return (
    <MarketingChrome fullBleed>
      <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block sticky top-[78px]">
          <TreeRail
            items={railItems}
            activeId={activeId}
            onSelect={setActiveId}
            title={isIt ? "Moduli" : "Modules"}
          />
        </aside>

        <div className="flex flex-col gap-14 min-w-0">
          {/* Header Split */}
          <section id="overview" className="scroll-mt-20 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7 flex flex-col gap-4 min-w-0">
              <h1 className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]">
                {isIt ? "Tutto il lavoro operativo, connesso." : "All operational work, connected."}
              </h1>
              <p className="hl-rise text-[15px] leading-[1.6] text-neutral-500 max-w-[50ch]" style={{ "--i": 1 } as React.CSSProperties}>
                {isIt
                  ? "Chrono v3.0.0 riunisce pianificazione tecnica, backlog issue, clienti e costi, automazioni Nodes a 25 connettori, 17 tool MCP e desktop offline SQLite."
                  : "Chrono v3.0.0 unifies engineering planning, issue backlogs, clients and costs, 25-connector Nodes automation, 17 MCP tools, and offline SQLite desktop."}
              </p>
              <div className="hl-rise flex flex-wrap items-center gap-2.5 pt-2" style={{ "--i": 2 } as React.CSSProperties}>
                <Link
                  href="/#self-host"
                  className="h-[38px] px-4 rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13.5px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center gap-1.5"
                >
                  <span>{isIt ? "Crea la tua istanza" : "Deploy your instance"}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                </Link>
                <Link
                  href="/download"
                  className="h-[38px] px-4 rounded-[9px] border border-black/[0.09] hover:border-[#0a0a0a] bg-white text-[#0a0a0a] text-[13.5px] font-medium hl-press inline-flex items-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isIt ? "Bundle v3.0.0" : "Bundle v3.0.0"}</span>
                </Link>
              </div>
            </div>

            <div className="md:col-span-5 min-w-0">
              <HairlineFigure
                kind="exploded"
                variant="light"
                play
                showReadout
                label={isIt ? "Architettura a strati di Chrono" : "Chrono layered architecture"}
                caption={isIt ? "Strati desktop, locale e cloud" : "Desktop, local, and cloud layers"}
              />
            </div>
          </section>

          {/* Six Modules */}
          <div className="border-t border-black/[0.08] flex flex-col">
            {areas.map((area) => {
              const Icon = area.icon;
              return (
                <section
                  key={area.id}
                  id={area.id}
                  onMouseEnter={() => setActiveId(area.id)}
                  className="scroll-mt-24 py-10 border-b border-black/[0.08] grid grid-cols-1 md:grid-cols-12 gap-7 items-center min-w-0"
                >
                  <div className="md:col-span-7 flex flex-col gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 text-xs font-mono text-neutral-500">
                      <Icon className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{area.tag}</span>
                    </div>
                    <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                      {area.title}
                    </h2>
                    <p className="text-[14.5px] leading-[1.6] text-neutral-600 max-w-[52ch]">
                      {area.desc}
                    </p>
                    <ul className="flex flex-col gap-1.5 pt-1 text-[13.5px] text-neutral-700">
                      {area.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="md:col-span-5 min-w-0">
                    <HairlineFigure
                      kind={area.figure}
                      variant="light"
                      showReadout
                      label={area.title}
                      caption={area.title}
                    />
                  </div>
                </section>
              );
            })}
          </div>

          {/* Nodes Builder Real Frame */}
          <section id="builder" className="scroll-mt-24 flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                  {isIt ? "Editor visuale dei flussi Nodes" : "Visual Nodes workflow builder"}
                </h2>
                <p className="text-[14px] text-neutral-500 pt-1">
                  {isIt
                    ? "Collegamenti OAuth cifrati, trigger webhook ed esecuzioni ispezionabili."
                    : "Encrypted OAuth connections, webhook triggers, and step-by-step traces."}
                </p>
              </div>
              <Link
                href="/resources"
                className="text-[13px] font-medium text-[#0a0a0a] hover:text-emerald-700 inline-flex items-center gap-1"
              >
                <span>{isIt ? "Guide e CLI" : "Guides & CLI"}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
              </Link>
            </div>

            <div className="rounded-[14px] bg-[#0a0a0d] p-1 shadow-[var(--hl-lift-lg)] border border-black/[0.08] overflow-hidden">
              <Image
                src="/screenshots/nodes-builder.webp"
                alt={isIt ? "Editor visuale flussi Nodes in Chrono" : "Chrono Nodes workflow editor"}
                width={2560}
                height={1600}
                unoptimized
                sizes="(max-width: 1024px) 100vw, 800px"
                className="w-full h-auto block rounded-[10px]"
              />
            </div>
          </section>
        </div>
      </div>
    </MarketingChrome>
  );
}
