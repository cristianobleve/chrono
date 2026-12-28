"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Download,
  FolderKanban,
  HardDrive,
  ListChecks,
  Receipt,
  Sparkles,
  Target,
  Workflow,
} from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function ProductContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const areas = isIt
    ? [
        {
          id: "projects",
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
          icon: ListChecks,
          title: "Backlog e Issue",
          tag: "Core",
          desc: "Trasforma richieste e anomalie in attività tracciabili con identificativi sequenziali, stime, priorità, sub-task e pannello laterale sincronizzato in tempo reale.",
          bullets: [
            "Stati, priorità e filtri personalizzabili per team e assegnatario",
            "Pannello laterale rapido senza ricaricare la vista attiva",
            "Cronologia immutabile delle modifiche su PostgreSQL Realtime",
          ],
        },
        {
          id: "operations",
          icon: Receipt,
          title: "Costi, DDT e CRM Clienti",
          tag: "Operations",
          desc: "Centralizza anagrafiche aziendali e private con ereditarietà gerarchica, gestisci voci di costo per progetto ed esporta Documenti di Trasporto in PDF.",
          bullets: [
            "Arricchimento anagrafico da VIES, GLEIF, Wikidata e Fatture in Cloud",
            "Registro costi di cantiere e materiali collegati ai progetti",
            "Esportazione PDF DDT asincrona tramite componenti ExtPackets",
          ],
        },
        {
          id: "nodes",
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
          icon: FolderKanban,
          title: "Projects and Milestones",
          tag: "Roadmap",
          desc: "Define objectives, assign owners, and track delivery with bespoke project covers, live completion rings, and sequential timelines.",
          bullets: [
            "Completion percentages recomputed automatically as issues close",
            "Target-date milestones paired with project status updates",
            "Nested expandable project tree inside the workspace sidebar",
          ],
        },
        {
          id: "issues",
          icon: ListChecks,
          title: "Backlog and Issues",
          tag: "Core",
          desc: "Turn requests and defects into assignable work with sequential identifiers, point estimates, priorities, subtasks, and real-time drawer edits.",
          bullets: [
            "Custom statuses, priorities, labels, and personal filters",
            "Rapid slide-over detail drawer without losing board context",
            "Immutable change history synced over PostgreSQL Realtime",
          ],
        },
        {
          id: "operations",
          icon: Receipt,
          title: "Costs, DDT and Clients CRM",
          tag: "Operations",
          desc: "Maintain company and individual client directories with corporate inheritance, track project costs, and export DDT PDFs asynchronously.",
          bullets: [
            "Registry and domain enrichment via VIES, GLEIF, Wikidata, and Fatture in Cloud",
            "Project-linked cost ledgers for materials and services",
            "Asynchronous DDT PDF generation powered by ExtPackets viewers",
          ],
        },
        {
          id: "nodes",
          icon: Workflow,
          title: "Nodes (25 connectors) and MCP (17 tools)",
          tag: "Automation",
          desc: "Build workflows in dual Visual and JSON editors with clickable variable chips, live execution traces, and an embedded stdio MCP server.",
          bullets: [
            "25 built-in connectors including Discord, Telegram, Slack, Gmail, SMTP, GitHub, and Stripe",
            "Custom REST tools plus HTML, Markdown, and MIME formatting",
            "17 native MCP tools for external AI agents over stdio",
          ],
        },
        {
          id: "focus",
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

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="product-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28"
      >
        <div className="flex flex-col gap-8 max-w-4xl min-w-0">
          <h1
            id="product-hero-title"
            className="rw-font-display text-[clamp(2.75rem,6vw,5.5rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#f1f3f5]"
          >
            {isIt ? "Tutto il lavoro operativo, connesso." : "All operational work, connected."}
          </h1>
          <p className="text-base md:text-[17px] leading-[1.6] text-[#9ea4b0] max-w-[60ch]">
            {isIt
              ? "Chrono v3.0.0 riunisce pianificazione tecnica, issue tracking, gestione clienti e costi, automazioni Nodes a 25 connettori, server MCP da 17 tool e client desktop offline su SQLite."
              : "Chrono v3.0.0 unifies engineering planning, issue tracking, client and cost operations, 25-connector Nodes workflows, 17 stdio MCP tools, and offline-first desktop storage."}
          </p>
        </div>
      </section>

      <section aria-labelledby="product-capabilities-title" className="w-full py-6 md:py-10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-12 lg:px-16">
          <div className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 sm:p-10 md:p-14 flex flex-col gap-12">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between min-w-0">
              <h2
                id="product-capabilities-title"
                className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#f1f3f5] max-w-[22ch]"
              >
                {isIt
                  ? "Sei moduli costruiti per lavorare insieme."
                  : "Six modules built to operate together."}
              </h2>
              <div className="flex items-center gap-3 shrink-0">
                <CalendarDays className="w-4 h-4 text-[#6c727f]" />
                <Sparkles className="w-4 h-4 text-[#6c727f]" />
                <span className="font-mono text-xs text-[#6c727f]">Chrono v3.0.0</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {areas.map((area) => {
                const Icon = area.icon;
                return (
                  <article
                    key={area.id}
                    id={area.id}
                    className="scroll-mt-28 rw-squircle-card p-6 md:p-8 flex flex-col justify-between gap-7 min-w-0"
                  >
                    <div className="flex flex-col gap-4 min-w-0">
                      <div className="flex items-center justify-between gap-3 min-w-0">
                        <span className="w-9 h-9 rw-squircle-badge bg-[#17191f] border border-[#262932] flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4 text-[#f1f3f5]" />
                        </span>
                        <span className="font-mono text-xs text-[#6c727f] shrink-0">
                          {area.tag}
                        </span>
                      </div>
                      <h3 className="rw-font-display text-xl md:text-2xl font-semibold tracking-[-0.025em] text-[#f1f3f5]">
                        {area.title}
                      </h3>
                      <p className="text-[15px] leading-[1.6] text-[#9ea4b0] max-w-[50ch]">
                        {area.desc}
                      </p>
                    </div>
                    <ul className="flex flex-col gap-2 text-sm text-[#f1f3f5]">
                      {area.bullets.map((b) => (
                        <li key={b} className="leading-[1.5]">
                          {b}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="product-cta-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 flex flex-col gap-8 md:flex-row md:items-end md:justify-between"
      >
        <div className="flex flex-col gap-3 min-w-0">
          <h2
            id="product-cta-title"
            className="rw-font-display text-[clamp(1.85rem,4vw,3.25rem)] font-bold tracking-[-0.04em] leading-[1.0] text-[#f1f3f5] max-w-[20ch]"
          >
            {isIt
              ? "Il contesto non dovrebbe vivere in cinque strumenti separati."
              : "Context should not live across five separate tools."}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control bg-[#f1f3f5] hover:bg-white px-6 text-sm font-semibold text-[#0c0d10] transition-colors duration-150"
          >
            <span>{isIt ? "Apri Dashboard" : "Open Dashboard"}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <Link
            href="/download"
            className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#242730] hover:border-[#323642] px-5 text-sm font-medium text-[#f1f3f5] transition-colors duration-150"
          >
            <Download className="h-4 w-4 text-[#9ea4b0]" />
            <span>{isIt ? "Scarica Bundle v3.0.0" : "Download Bundle v3.0.0"}</span>
          </Link>
        </div>
      </section>
    </MarketingChrome>
  );
}
