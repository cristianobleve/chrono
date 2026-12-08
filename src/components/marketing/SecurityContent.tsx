"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Database, Fingerprint, RefreshCw } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function SecurityContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const safeguards = isIt
    ? [
        {
          icon: Fingerprint,
          title: "Accesso autenticato",
          text: "L'accesso a Chrono passa da Supabase Auth con email, password o Google OAuth. Le sessioni restano separate dai dati del workspace.",
        },
        {
          icon: Database,
          title: "Isolamento PostgreSQL RLS",
          text: "Ogni query viene verificata tramite policy Row Level Security direttamente nel database, impedendo l'accesso a workspace non autorizzati.",
        },
        {
          icon: RefreshCw,
          title: "Aggiornamenti in tempo reale",
          text: "Quando un elemento cambia, il contesto si aggiorna per il team via WebSocket senza ricostruire manualmente lo stato.",
        },
      ]
    : [
        {
          icon: Fingerprint,
          title: "Authenticated access",
          text: "Sign-in runs through Supabase Auth with email and password or Google OAuth. User sessions stay strictly separated from workspace data.",
        },
        {
          icon: Database,
          title: "PostgreSQL RLS isolation",
          text: "Every query is enforced by Row Level Security policies directly inside PostgreSQL, preventing cross-tenant data access.",
        },
        {
          icon: RefreshCw,
          title: "Real-time synchronization",
          text: "When an issue or milestone changes, updates propagate over WebSockets without manual refreshes.",
        },
      ];

  const practices = isIt
    ? [
        "Ogni workspace mantiene il proprio contesto e i propri membri.",
        "Le credenziali amministrative restano lato server e non vengono esposte al client.",
        "Lo stato della connessione è visibile in qualsiasi momento nelle impostazioni dell'app.",
      ]
    : [
        "Each workspace maintains an isolated boundary for projects, issues, and members.",
        "Administrative keys stay strictly server-side and are never exposed to the browser.",
        "Database and sync status remain directly inspectable in application settings.",
      ];

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="security-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-9">
            <h1
              id="security-hero-title"
              className="font-heading text-[clamp(3rem,6.5vw,5.75rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#fafafa]"
            >
              {isIt
                ? "Il lavoro resta nelle mani del tuo team."
                : "Your work stays in your team's hands."}
            </h1>
          </div>
          <div className="lg:col-span-7">
            <p className="text-base md:text-[17px] leading-[1.6] text-[#a1a1aa] max-w-[60ch]">
              {isIt
                ? "Chrono è costruito attorno a workspace separati, accessi autenticati e una sincronizzazione affidabile. La tecnologia deve rendere il lavoro più semplice da controllare, non aggiungere un altro punto cieco."
                : "Chrono is built around isolated workspaces, authenticated sessions, and deterministic synchronization. Infrastructure should make your work easier to audit, not introduce blind spots."}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="safeguards-title" className="w-full bg-[#0d0d11]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 flex flex-col gap-16">
          <h2
            id="safeguards-title"
            className="font-heading text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#fafafa] max-w-[22ch]"
          >
            {isIt ? "Fondamenta semplici, verificabili." : "Simple, verifiable foundations."}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {safeguards.map((s) => {
              const Icon = s.icon;
              return (
                <article key={s.title} className="p-8 rounded-[6px] bg-[#08080a] flex flex-col gap-6">
                  <Icon className="h-5 w-5 text-[#a1a1aa]" />
                  <div className="flex flex-col gap-3">
                    <h3 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                      {s.title}
                    </h3>
                    <p className="text-[15px] leading-[1.6] text-[#a1a1aa]">
                      {s.text}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="security-practices-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start"
      >
        <div className="lg:col-span-5">
          <h2
            id="security-practices-title"
            className="font-heading text-[clamp(2rem,3.5vw,3rem)] font-semibold tracking-[-0.035em] leading-[1.05] text-[#fafafa]"
          >
            {isIt
              ? "Controlli comprensibili per chi usa il prodotto."
              : "Controls built for the people using the product."}
          </h2>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-8">
          <p className="text-base leading-[1.6] text-[#a1a1aa] max-w-[54ch]">
            {isIt
              ? "Non nascondiamo le parti importanti dietro un linguaggio opaco. Questi sono i controlli che incidono sull'uso quotidiano di Chrono."
              : "We do not hide critical safeguards behind vague language. These controls govern every session in Chrono."}
          </p>
          <ul className="grid gap-4 text-[15px] text-[#fafafa]">
            {practices.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Check className="mt-1 h-4 w-4 shrink-0 text-[#a1a1aa]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="pt-4">
            <Link
              href="/settings/database"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-white px-6 text-sm font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
            >
              <span>{isIt ? "Apri stato del sistema" : "Open system status"}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
