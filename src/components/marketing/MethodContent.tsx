"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Check, Compass, Eye, Route } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { HairlineFigure } from "@/components/marketing/HairlineFigure";
import { TreeRail } from "@/components/marketing/HairlinePrimitives";
import { useTranslation } from "@/i18n";

export function MethodContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [activeId, setActiveId] = useState("principles");

  const principles = isIt
    ? [
        {
          id: "p1",
          number: "01",
          title: "Rendi visibile lo stato reale",
          text: "Ogni progetto espone anelli di avanzamento calcolati automaticamente alla chiusura delle issue, mettendo subito in chiaro cio che avanza e cio che richiede decisioni.",
        },
        {
          id: "p2",
          number: "02",
          title: "Mantieni contesto, costi e clienti insieme",
          text: "Issue, milestone, righe costo DDT, anagrafiche clienti e allegati restano collegati allo stesso progetto, eliminando dispersione tra fogli e chat esterne.",
        },
        {
          id: "p3",
          number: "03",
          title: "Esegui e automatizza senza attrito",
          text: "Dal focus quotidiano con Eisenhower e Pomodoro fino ai workflow Nodes a 25 connettori e ai 17 tool MCP, il passaggio tra lavoro manuale e automazione resta deterministico.",
        },
      ]
    : [
        {
          id: "p1",
          number: "01",
          title: "Keep real delivery visible",
          text: "Each project computes completion rings directly from closed issues, highlighting forward motion and blocked decisions without manual status reports.",
        },
        {
          id: "p2",
          number: "02",
          title: "Keep context, costs, and clients unified",
          text: "Issues, milestones, DDT cost entries, client records, and files remain attached to the project they belong to rather than scattering across spreadsheets.",
        },
        {
          id: "p3",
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
          text: "Progetti, milestone e timeline collegano l'obiettivo di consegna alle singole attivita assegnate.",
        },
        {
          icon: Eye,
          title: "Cosa richiede attenzione oggi?",
          text: "Inbox, viste personali, priorita e Matrice di Eisenhower aiutano ogni operatore a partire dalla priorita reale.",
        },
        {
          icon: Route,
          title: "Come si chiude il ciclo?",
          text: "Workflow Nodes, tracce di esecuzione, sincronizzazione locale su chrono.db e connector 127.0.0.1:4789 rendono ripetibile ogni rilascio.",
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
          text: "Nodes workflows, live traces, local chrono.db persistence, and the 127.0.0.1:4789 connector make delivery repeatable.",
        },
      ];

  const railItems = [
    { id: "principles", label: isIt ? "Principi" : "Principles" },
    ...principles.map((p) => ({ id: p.id, label: `${p.number} ${p.title}` })),
    { id: "questions", label: isIt ? "Viste operative" : "Operational views" },
    { id: "close", label: isIt ? "Sistema unico" : "Coherent system" },
  ];

  return (
    <MarketingChrome fullBleed>
      <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block sticky top-[78px]">
          <TreeRail
            items={railItems}
            activeId={activeId}
            onSelect={setActiveId}
            title={isIt ? "Metodo" : "Method"}
          />
        </aside>

        <div className="flex flex-col gap-14 max-w-[680px] min-w-0">
          <section id="principles" className="scroll-mt-24 flex flex-col gap-7">
            <div className="flex flex-col gap-3">
              <h1 className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]">
                {isIt
                  ? "Meno coordinamento superfluo. Piu esecuzione leggibile."
                  : "Less coordination overhead. More legible execution."}
              </h1>
              <p className="hl-rise text-[15px] leading-[1.6] text-neutral-500 max-w-[54ch]" style={{ "--i": 1 } as React.CSSProperties}>
                {isIt
                  ? "Chrono non impone rituali rigidi. Offre una struttura unica per sapere dove si trova ogni progetto, quali costi sono associati e cosa puo partire dopo."
                  : "Chrono does not enforce rigid ceremonies. It provides one structure to see where every project stands, what costs belong to it, and what ships next."}
              </p>
            </div>

            <HairlineFigure
              kind="relay"
              variant="light"
              play
              showReadout
              label={isIt ? "Percorso nodi operativo" : "Operational node routing"}
              caption={
                isIt
                  ? "Muovi il puntatore sui nodi per seguire il percorso decisionale."
                  : "Move pointer over nodes to highlight execution routing."
              }
            />
          </section>

          <ol className="border-t border-black/[0.08] flex flex-col">
            {principles.map((p) => (
              <li
                key={p.id}
                id={p.id}
                onMouseEnter={() => setActiveId(p.id)}
                className="scroll-mt-24 py-8 border-b border-black/[0.08] flex flex-col gap-2.5"
              >
                <span className="font-mono text-xs tabular-nums text-emerald-700">
                  {p.number}
                </span>
                <h2 className="text-[19px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                  {p.title}
                </h2>
                <p className="text-[14.5px] leading-[1.65] text-neutral-600 max-w-[56ch]">
                  {p.text}
                </p>
              </li>
            ))}
          </ol>

          <section
            id="questions"
            onMouseEnter={() => setActiveId("questions")}
            className="scroll-mt-24 flex flex-col gap-6"
          >
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
              {isIt ? "Ogni vista risponde a una domanda precisa." : "Every view answers one direct question."}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {questions.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="hl-card p-5 flex flex-col gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-emerald-600 shrink-0" />
                    <h3 className="text-[15px] font-medium text-[#0a0a0a]">{item.title}</h3>
                    <p className="text-[13.5px] leading-[1.55] text-neutral-500">{item.text}</p>
                  </article>
                );
              })}
            </div>

            <HairlineFigure
              kind="plot"
              variant="light"
              showReadout
              label={isIt ? "Distribuzione avanzamento" : "Progress bar plot"}
              caption={isIt ? "Spazzola le barre per esplorare i valori" : "Brush tabs to inspect values"}
            />
          </section>

          <section
            id="close"
            onMouseEnter={() => setActiveId("close")}
            className="scroll-mt-24 border-t border-black/[0.08] pt-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6"
          >
            <div className="flex flex-col gap-3">
              <h2 className="text-[18px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                {isIt
                  ? "Un sistema coerente tra web cloud e desktop offline."
                  : "One coherent system across cloud web and offline desktop."}
              </h2>
              <div className="flex flex-wrap gap-5 text-[13.5px] text-neutral-600">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600" />
                  {isIt ? "Per singoli operatori e team" : "For solo operators and teams"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600" />
                  {isIt ? "Locale SQLite o Cloud RLS" : "Local SQLite or Cloud RLS"}
                </span>
              </div>
            </div>

            <Link
              href="/#self-host"
              className="h-[38px] px-4 rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-white text-[13.5px] font-medium shadow-[var(--hl-lift)] hl-press inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
            >
              <span>{isIt ? "Crea la tua istanza" : "Deploy your instance"}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            </Link>
          </section>
        </div>
      </div>
    </MarketingChrome>
  );
}
