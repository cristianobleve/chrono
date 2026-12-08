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
          title: "Rendi visibile il lavoro",
          text: "Un team lavora meglio quando il lavoro attivo è leggibile. Chrono mette in primo piano ciò che è in corso, ciò che attende una decisione e ciò che rischia di rimanere fermo.",
        },
        {
          number: "02",
          title: "Mantieni il contesto vicino",
          text: "Una richiesta senza contesto torna indietro. Progetti, persone, scadenze e aggiornamenti restano collegati all'attività a cui appartengono.",
        },
        {
          number: "03",
          title: "Chiudi il cerchio",
          text: "Il lavoro non finisce quando cambia stato. Gli aggiornamenti e la cronologia aiutano il team a capire cosa è stato deciso e cosa può partire dopo.",
        },
      ]
    : [
        {
          number: "01",
          title: "Make active work visible",
          text: "A team moves faster when active work is legible. Chrono surfaces what is in progress, what awaits a decision, and what risks stalling.",
        },
        {
          number: "02",
          title: "Keep context close",
          text: "A request stripped of context always bounces back. Projects, people, deadlines, and updates stay attached to the issue they belong to.",
        },
        {
          number: "03",
          title: "Close the loop",
          text: "Work does not end on a status change. Progress updates and immutable history help the team see what was decided and what can start next.",
        },
      ];

  const questions = isIt
    ? [
        {
          icon: Compass,
          title: "Dove stiamo andando?",
          text: "Progetti e timeline collegano l'obiettivo al lavoro necessario per raggiungerlo.",
        },
        {
          icon: Eye,
          title: "Cosa richiede attenzione?",
          text: "Inbox, viste personali e priorità aiutano ogni persona a iniziare dalla cosa giusta.",
        },
        {
          icon: Route,
          title: "Qual è il prossimo passo?",
          text: "Stati, assegnatari e aggiornamenti rendono esplicito ciò che può succedere dopo.",
        },
      ]
    : [
        {
          icon: Compass,
          title: "Where are we going?",
          text: "Projects and timelines connect high-level objectives to the execution required to reach them.",
        },
        {
          icon: Eye,
          title: "What needs attention?",
          text: "Inbox, personal views, and priorities help every member start with the right task.",
        },
        {
          icon: Route,
          title: "What happens next?",
          text: "Statuses, assignees, and updates make the next handoff explicit.",
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="method-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-9">
            <h1
              id="method-hero-title"
              className="font-heading text-[clamp(3rem,6.5vw,5.75rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#fafafa]"
            >
              {isIt
                ? "Meno coordinamento. Più lavoro comprensibile."
                : "Less coordination. More legible work."}
            </h1>
          </div>
          <div className="lg:col-span-7">
            <p className="text-base md:text-[17px] leading-[1.6] text-[#a1a1aa] max-w-[60ch]">
              {isIt
                ? "Chrono non impone una metodologia e non sostituisce il giudizio del team. Fornisce una struttura comune per capire dove si trova il lavoro, chi lo sta portando avanti e quale informazione manca per farlo avanzare."
                : "Chrono does not enforce a rigid methodology or replace team judgment. It provides a shared structure to see where work stands, who owns it, and what information is missing to move forward."}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="principles-title"
        className="w-full bg-[#fafafa] text-[#08080a]"
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-4">
            <h2
              id="principles-title"
              className="font-heading text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#08080a]"
            >
              {isIt
                ? "La chiarezza è una pratica quotidiana."
                : "Clarity is a daily practice."}
            </h2>
          </div>

          <div className="lg:col-span-8 flex flex-col gap-10">
            {principles.map((p) => (
              <article key={p.number} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-baseline">
                <span className="sm:col-span-2 font-mono text-xs tabular-nums text-[#52525b]">
                  {p.number}
                </span>
                <div className="sm:col-span-10 flex flex-col gap-3">
                  <h3 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#08080a]">
                    {p.title}
                  </h3>
                  <p className="text-[15px] leading-[1.6] text-[#52525b] max-w-[54ch]">
                    {p.text}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="method-tools-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 flex flex-col gap-16"
      >
        <h2
          id="method-tools-title"
          className="font-heading text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#fafafa] max-w-[22ch]"
        >
          {isIt ? "Ogni vista risponde a una domanda." : "Every view answers one question."}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {questions.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-8 rounded-[6px] bg-[#0d0d11] flex flex-col gap-6">
                <Icon className="h-5 w-5 text-[#a1a1aa]" />
                <div className="flex flex-col gap-3">
                  <h3 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                    {item.title}
                  </h3>
                  <p className="text-[15px] leading-[1.6] text-[#a1a1aa]">
                    {item.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="w-full bg-[#0d0d11]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-8 flex flex-col gap-6">
            <h2 className="font-heading text-[clamp(2rem,4.5vw,3.75rem)] font-bold tracking-[-0.04em] leading-[1.0] text-[#fafafa]">
              {isIt
                ? "Un sistema utile quando il lavoro accelera."
                : "A system built for when execution accelerates."}
            </h2>
            <div className="flex flex-wrap gap-6 text-sm text-[#a1a1aa]">
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-[#fafafa]" />
                {isIt ? "Per team piccoli e distribuiti" : "For small and distributed teams"}
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-[#fafafa]" />
                {isIt ? "Per cicli di lavoro complessi" : "For multi-stage engineering cycles"}
              </span>
            </div>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-white px-6 text-sm font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
            >
              <span>{isIt ? "Prova Chrono" : "Try Chrono"}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
