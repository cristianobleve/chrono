"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, LifeBuoy, Settings2 } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function ResourcesContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const resources = isIt
    ? [
        {
          icon: BookOpen,
          title: "Centro del prodotto",
          text: "Esplora le aree di Chrono direttamente nell'app e parti dal workspace che ti interessa.",
          href: "/projects",
          label: "Apri Chrono",
        },
        {
          icon: Settings2,
          title: "Preferenze",
          text: "Configura il comportamento dell'app, la home predefinita e le impostazioni personali.",
          href: "/settings/preferences",
          label: "Apri preferenze",
        },
        {
          icon: LifeBuoy,
          title: "Stato del sistema",
          text: "Controlla la connessione a Supabase e lo stato della sincronizzazione del workspace.",
          href: "/settings/database",
          label: "Controlla lo stato",
        },
      ]
    : [
        {
          icon: BookOpen,
          title: "Workspace Hub",
          text: "Explore every module directly inside the application and start from your active projects.",
          href: "/projects",
          label: "Open Chrono",
        },
        {
          icon: Settings2,
          title: "Preferences",
          text: "Configure application defaults, language, keyboard shortcuts, and personal settings.",
          href: "/settings/preferences",
          label: "Open preferences",
        },
        {
          icon: LifeBuoy,
          title: "System Status",
          text: "Inspect Supabase connectivity, local SQLite storage, and workspace synchronization health.",
          href: "/settings/database",
          label: "Check status",
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="resources-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-9">
            <h1
              id="resources-hero-title"
              className="font-heading text-[clamp(3rem,6.5vw,5.75rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#fafafa]"
            >
              {isIt
                ? "Tutto quello che serve per iniziare bene."
                : "Everything needed to get started."}
            </h1>
          </div>
          <div className="lg:col-span-7">
            <p className="text-base md:text-[17px] leading-[1.6] text-[#a1a1aa] max-w-[60ch]">
              {isIt
                ? "Le risorse di Chrono sono organizzate attorno all'uso reale del prodotto. Parti dal workspace, regola le preferenze e controlla la sincronizzazione quando ti serve."
                : "Chrono resources are organized around real daily usage. Jump into your workspace, tune your preferences, and verify synchronization whenever needed."}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="resources-list-title" className="w-full bg-[#0d0d11]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 flex flex-col gap-16">
          <h2
            id="resources-list-title"
            className="font-heading text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#fafafa] max-w-[22ch]"
          >
            {isIt ? "Un punto di partenza per ogni esigenza." : "A starting point for every workflow."}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {resources.map((res) => {
              const Icon = res.icon;
              return (
                <article
                  key={res.title}
                  className="p-8 rounded-[6px] bg-[#08080a] flex flex-col justify-between gap-8"
                >
                  <div className="flex flex-col gap-5">
                    <Icon className="h-5 w-5 text-[#a1a1aa]" />
                    <h3 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                      {res.title}
                    </h3>
                    <p className="text-[15px] leading-[1.6] text-[#a1a1aa]">
                      {res.text}
                    </p>
                  </div>
                  <Link
                    href={res.href}
                    className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#fafafa] hover:text-zinc-300 transition-colors duration-150"
                  >
                    <span>{res.label}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
        <div className="lg:col-span-8 flex flex-col gap-4">
          <h2 className="font-heading text-[clamp(2rem,4.5vw,3.5rem)] font-bold tracking-[-0.04em] leading-[1.0] text-[#fafafa]">
            {isIt ? "Hai già un workspace?" : "Already have a workspace?"}
          </h2>
          <p className="text-base text-[#a1a1aa] leading-[1.6] max-w-[50ch]">
            {isIt
              ? "Accedi con le tue credenziali e riprendi dal punto in cui hai lasciato il lavoro."
              : "Sign in with your credentials and pick up right where you left off."}
          </p>
        </div>
        <div className="lg:col-span-4 flex lg:justify-end">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-white px-6 text-sm font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
          >
            <span>{isIt ? "Accedi" : "Sign in"}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </MarketingChrome>
  );
}
