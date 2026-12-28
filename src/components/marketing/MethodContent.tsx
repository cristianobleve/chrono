"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Compass, Eye, Route } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function MethodContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const principles = isIt
    ? [
        {
          number: "01",
          title: "Rendi visibile lo stato reale",
          text: "Ogni progetto espone anelli di avanzamento calcolati automaticamente alla chiusura delle issue, mettendo subito in chiaro ciò che avanza e ciò che richiede decisioni.",
        },
        {
          number: "02",
          title: "Mantieni contesto, costi e clienti insieme",
          text: "Issue, milestone, righe costo DDT, anagrafiche clienti e allegati restano collegati allo stesso progetto, eliminando dispersione tra fogli e chat esterne.",
        },
        {
          number: "03",
          title: "Esegui e automatizza senza attrito",
          text: "Dal focus quotidiano con Eisenhower e Pomodoro fino ai workflow Nodes a 25 connettori e ai 17 tool MCP, il passaggio tra lavoro manuale e automazione resta deterministico.",
        },
      ]
    : [
        {
          number: "01",
          title: "Keep real delivery visible",
          text: "Each project computes completion rings directly from closed issues, highlighting forward motion and blocked decisions without manual status reports.",
        },
        {
          number: "02",
          title: "Keep context, costs, and clients unified",
          text: "Issues, milestones, DDT cost entries, client records, and files remain attached to the project they belong to rather than scattering across spreadsheets.",
        },
        {
          number: "03",
          title: "Execute and automate deterministically",
          text: "From personal Eisenhower and Pomodoro focus blocks to 25-connector Nodes workflows and 17 MCP tools, handoffs between manual work and automation stay explicit.",
        },
      ];

  const questions = isIt
    ? [
        {
          icon: Compass,
          title: "Dove stiamo andando?",
          text: "Progetti, milestone e timeline collegano l'obiettivo di consegna alle singole attività assegnate.",
        },
        {
          icon: Eye,
          title: "Cosa richiede attenzione oggi?",
          text: "Inbox, viste personali, priorità e Matrice di Eisenhower aiutano ogni operatore a partire dalla priorità reale.",
        },
        {
          icon: Route,
          title: "Come si chiude il ciclo?",
          text: "Workflow Nodes, tracce di esecuzione X/Y, sincronizzazione locale su chrono.db e connector 127.0.0.1:4789 rendono ripetibile ogni rilascio.",
        },
      ]
    : [
        {
          icon: Compass,
          title: "Where are we heading?",
          text: "Projects, milestones, and timelines connect delivery targets directly to assigned engineering tasks.",
        },
        {
          icon: Eye,
          title: "What needs attention today?",
          text: "Inbox notifications, personal views, priorities, and the Eisenhower matrix surface the next critical action.",
        },
        {
          icon: Route,
          title: "How do we close the loop?",
          text: "Nodes workflows, X/Y execution traces, local chrono.db persistence, and the 127.0.0.1:4789 connector make delivery repeatable.",
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="method-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28"
      >
        <div className="flex flex-col gap-8 max-w-4xl min-w-0">
          <h1
            id="method-hero-title"
            className="rw-font-display text-[clamp(2.5rem,5vw,4.25rem)] font-semibold tracking-[-0.02em] leading-[1.08] text-zinc-50"
          >
            {isIt
              ? "Meno coordinamento superfluo. Più esecuzione leggibile."
              : "Less coordination overhead. More legible execution."}
          </h1>
          <p className="text-base md:text-[17px] leading-[1.6] text-[#9ea4b0] max-w-[60ch]">
            {isIt
              ? "Chrono non impone rituali rigidi e non sostituisce il giudizio tecnico del team. Offre una struttura unica per sapere dove si trova ogni progetto, quali costi o deliverable sono associati e cosa può partire dopo."
              : "Chrono does not enforce rigid ceremonies or replace engineering judgment. It provides one structure to see where every project stands, what costs or deliverables belong to it, and what ships next."}
          </p>
        </div>
      </section>

      <section aria-labelledby="principles-title" className="w-full py-6 md:py-10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-12 lg:px-16">
          <div className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 sm:p-10 md:p-14 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
            <div className="lg:col-span-4 min-w-0">
              <h2
                id="principles-title"
                className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#f1f3f5]"
              >
                {isIt
                  ? "La chiarezza è una disciplina operativa."
                  : "Clarity is an operational discipline."}
              </h2>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-5 min-w-0">
              {principles.map((p) => (
                <article
                  key={p.number}
                  className="rw-squircle-card p-6 md:p-7 grid grid-cols-1 sm:grid-cols-12 gap-4 items-baseline min-w-0"
                >
                  <span className="sm:col-span-2 font-mono text-xs tabular-nums text-[#6c727f]">
                    {p.number}
                  </span>
                  <div className="sm:col-span-10 flex flex-col gap-2.5 min-w-0">
                    <h3 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                      {p.title}
                    </h3>
                    <p className="text-[15px] leading-[1.6] text-[#9ea4b0] max-w-[54ch]">
                      {p.text}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="method-tools-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 flex flex-col gap-12"
      >
        <h2
          id="method-tools-title"
          className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#f1f3f5] max-w-[22ch]"
        >
          {isIt ? "Ogni vista risponde a una domanda precisa." : "Every view answers one direct question."}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {questions.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rw-squircle-tray p-7 flex flex-col gap-5 min-w-0">
                <span className="w-9 h-9 rw-squircle-badge bg-[#1c1e25] border border-[#262932] flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-[#f1f3f5]" />
                </span>
                <div className="flex flex-col gap-2.5 min-w-0">
                  <h3 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                    {item.title}
                  </h3>
                  <p className="text-[14.5px] leading-[1.6] text-[#9ea4b0]">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-12 lg:px-16 pb-20 md:pb-28">
        <div className="rw-squircle-tray p-6 sm:p-10 md:p-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-5 min-w-0">
            <h2 className="rw-font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-semibold tracking-[-0.02em] leading-[1.1] text-zinc-50 max-w-[22ch]">
              {isIt
                ? "Un sistema coerente tra web cloud e desktop offline."
                : "One coherent system across cloud web and offline desktop."}
            </h2>
            <div className="flex flex-wrap gap-6 text-sm text-[#9ea4b0]">
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-[#f1f3f5]" />
                {isIt ? "Per singoli operatori e team" : "For solo operators and teams"}
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-[#f1f3f5]" />
                {isIt ? "Modalità locale SQLite o Cloud RLS" : "Local SQLite or Cloud RLS"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rw-squircle-control bg-[#f1f3f5] hover:bg-white px-6 text-sm font-semibold text-[#0c0d10] transition-colors duration-150"
            >
              <span>{isIt ? "Apri Dashboard" : "Open Dashboard"}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
