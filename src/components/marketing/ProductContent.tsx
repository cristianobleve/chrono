"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarDays, FolderKanban, ListChecks, Sparkles } from "lucide-react";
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
          title: "Progetti",
          desc: "Definisci l'obiettivo, assegna un responsabile e raccogli milestone, aggiornamenti e attività in un contesto che tutti possono consultare.",
          bullets: [
            "Stato e priorità condivisi",
            "Milestone con date e responsabili",
            "Aggiornamenti collegati al progetto",
          ],
        },
        {
          id: "issues",
          icon: ListChecks,
          title: "Issue e backlog",
          desc: "Trasforma richieste e problemi in attività assegnabili. Il backlog resta ordinato per stato, priorità, team e progetto, senza perdere il motivo per cui il lavoro esiste.",
          bullets: [
            "Stati e priorità personalizzabili",
            "Assegnatari, scadenze e ricorrenze",
            "Tag, filtri e viste personali",
          ],
        },
        {
          id: "timeline",
          icon: CalendarDays,
          title: "Timeline",
          desc: "Rendi leggibili date, dipendenze e carico di lavoro. La timeline permette di vedere il percorso completo senza trasformare ogni progetto in una riunione.",
          bullets: [
            "Scadenze e date obiettivo",
            "Milestone in sequenza",
            "Vista temporale del lavoro attivo",
          ],
        },
        {
          id: "agent",
          icon: Sparkles,
          title: "Chrono Agent",
          desc: "L'agente lavora sul contesto del workspace per aiutare a scomporre richieste, trovare informazioni e preparare il prossimo passo.",
          bullets: [
            "Domande sul lavoro esistente",
            "Supporto alla pianificazione",
            "Creazione guidata di attività",
          ],
        },
      ]
    : [
        {
          id: "projects",
          icon: FolderKanban,
          title: "Projects",
          desc: "Define the objective, assign an owner, and gather milestones, updates, and tasks in a shared context everyone can inspect.",
          bullets: [
            "Shared status and priority",
            "Milestones with target dates and owners",
            "Project-linked progress updates",
          ],
        },
        {
          id: "issues",
          icon: ListChecks,
          title: "Issues & Backlog",
          desc: "Turn requests and bugs into assignable work. Keep the backlog ordered by status, priority, team, and project without losing why the work exists.",
          bullets: [
            "Custom statuses and priorities",
            "Assignees, due dates, and recurrences",
            "Labels, filters, and personal views",
          ],
        },
        {
          id: "timeline",
          icon: CalendarDays,
          title: "Timeline",
          desc: "Make dates, dependencies, and workload legible at a glance. See the full trajectory without turning every project into a status meeting.",
          bullets: [
            "Deadlines and target dates",
            "Sequential milestones",
            "Time-based view of active work",
          ],
        },
        {
          id: "agent",
          icon: Sparkles,
          title: "Chrono Agent",
          desc: "Works directly inside your workspace context to break down requests, surface information, and prepare the next step.",
          bullets: [
            "Queries over existing work",
            "Planning and triage assistance",
            "Guided issue creation",
          ],
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="product-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-9">
            <h1
              id="product-hero-title"
              className="font-heading text-[clamp(3rem,6.5vw,5.75rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#fafafa]"
            >
              {isIt ? "Tutto il lavoro del team, connesso." : "All team work, connected."}
            </h1>
          </div>
          <div className="lg:col-span-7">
            <p className="text-base md:text-[17px] leading-[1.6] text-[#a1a1aa] max-w-[60ch]">
              {isIt
                ? "Chrono offre un posto comune per pianificare il lavoro, seguire l'avanzamento, gestire le attività e mantenere il contesto vicino alle decisioni. Ogni area è utile da sola. Insieme formano un sistema che il team può usare ogni giorno."
                : "Chrono provides a single place to plan work, track progress, manage tasks, and keep context close to decisions. Each area works on its own. Together they form a system your team can rely on every day."}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="product-capabilities-title"
        className="w-full bg-[#0d0d11]"
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 flex flex-col gap-16">
          <h2
            id="product-capabilities-title"
            className="font-heading text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#fafafa] max-w-[22ch]"
          >
            {isIt
              ? "Dai forma al lavoro prima che diventi urgenza."
              : "Shape the work before it becomes urgent."}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {areas.map((area) => {
              const Icon = area.icon;
              return (
                <article
                  key={area.id}
                  id={area.id}
                  className="scroll-mt-28 p-8 md:p-10 rounded-[6px] bg-[#08080a] flex flex-col justify-between gap-10"
                >
                  <div className="flex flex-col gap-5">
                    <Icon className="h-5 w-5 text-[#a1a1aa]" />
                    <h3 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#fafafa]">
                      {area.title}
                    </h3>
                    <p className="text-[15px] leading-[1.6] text-[#a1a1aa] max-w-[46ch]">
                      {area.desc}
                    </p>
                  </div>
                  <ul className="grid gap-2.5 text-sm text-[#d4d4d8]">
                    {area.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="product-cta-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end"
      >
        <div className="lg:col-span-8">
          <h2
            id="product-cta-title"
            className="font-heading text-[clamp(2rem,4.5vw,3.75rem)] font-bold tracking-[-0.04em] leading-[1.0] text-[#fafafa]"
          >
            {isIt
              ? "Il contesto non dovrebbe vivere in cinque strumenti diversi."
              : "Context should not live in five separate tools."}
          </h2>
        </div>
        <div className="lg:col-span-4 flex lg:justify-end">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-white px-6 text-sm font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
          >
            <span>{isIt ? "Apri Chrono" : "Open Chrono"}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </MarketingChrome>
  );
}
