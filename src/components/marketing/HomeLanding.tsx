"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Download } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { isDesktopApp } from "@/lib/desktop";
import { useTranslation } from "@/i18n";

const PHYSICAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface PlatformModule {
  id: string;
  title: string;
  summary: string;
  detail: string;
  tag: string;
}

export function HomeLanding() {
  const { t, lang } = useTranslation();
  const isIt = lang === "it";
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [activeModule, setActiveModule] = useState<string>("backlog");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    if (isDesktopApp()) {
      router.replace("/issues");
    }
  }, [router]);

  const platformModules: PlatformModule[] = isIt
    ? [
        {
          id: "backlog",
          title: t.home.cardBacklogTitle,
          summary: t.home.cardBacklogFooterDesc,
          detail:
            "Identificativi sequenziali, stime in punti, priorità, log immutabile delle modifiche e pannello laterale per modifiche rapide senza perdere il contesto.",
          tag: "Core",
        },
        {
          id: "milestones",
          title: t.home.cardMilestoneTitle,
          summary: t.home.cardMilestoneFooterDesc,
          detail:
            "Avanzamento percentuale calcolato automaticamente alla chiusura delle issue, con date di scadenza e vista timeline dedicata.",
          tag: "Roadmap",
        },
        {
          id: "focus",
          title: "Matrice di Eisenhower, Abitudini e Pomodoro",
          summary:
            "Strumenti di esecuzione personale integrati direttamente nello stesso spazio di lavoro delle attività di team.",
          detail:
            "Separa le urgenze dagli obiettivi strategici, traccia la continuità settimanale e avvia sessioni Pomodoro collegate al ticket attivo.",
          tag: "Focus",
        },
        {
          id: "mcp",
          title: t.home.cardMcpTitle,
          summary:
            "Server MCP nativo su stdio con 17 tool per leggere progetti, creare issue e aggiornare milestone da agenti esterni.",
          detail:
            "Compatibile con Claude Desktop, Cursor e modelli Google Gemini, OpenAI o Groq per il triage automatico del backlog.",
          tag: "17 tool",
        },
        {
          id: "desktop",
          title: "Applicazione Desktop Windows",
          summary:
            "Client nativo basato su Tauri con database SQLite locale, notifiche di sistema e riconciliazione automatica.",
          detail:
            "Installabile tramite Winget o pacchetto MSI ed EXE firmato, progettato per lavorare anche in assenza di rete.",
          tag: "Tauri 2",
        },
      ]
    : [
        {
          id: "backlog",
          title: t.home.cardBacklogTitle,
          summary: t.home.cardBacklogFooterDesc,
          detail:
            "Sequential identifiers, point estimates, priorities, immutable activity logs, and a slide-out detail drawer for rapid updates without losing context.",
          tag: "Core",
        },
        {
          id: "milestones",
          title: t.home.cardMilestoneTitle,
          summary: t.home.cardMilestoneFooterDesc,
          detail:
            "Completion percentages computed automatically as issues close, paired with target dates and a dedicated timeline view.",
          tag: "Roadmap",
        },
        {
          id: "focus",
          title: "Eisenhower Matrix, Habits, and Pomodoro",
          summary:
            "Personal execution tools built directly into the same workspace as your team's engineering backlog.",
          detail:
            "Separate urgent firefighting from long-term goals, track weekly engineering routines, and run Pomodoro sessions tied directly to active tickets.",
          tag: "Focus",
        },
        {
          id: "mcp",
          title: t.home.cardMcpTitle,
          summary:
            "Embedded stdio MCP server exposing 17 tools to read projects, create issues, and update milestones from external agents.",
          detail:
            "Compatible with Claude Desktop, Cursor, and Google Gemini, OpenAI, or Groq models for automated backlog triage.",
          tag: "17 tools",
        },
        {
          id: "desktop",
          title: "Windows Desktop Application",
          summary:
            "Native Tauri client with local SQLite storage, system notifications, and automatic sync reconciliation.",
          detail:
            "Installable via Winget or signed MSI and EXE packages, engineered to keep working offline.",
          tag: "Tauri 2",
        },
      ];

  const workflowSteps = [
    {
      num: t.home.step1Num,
      title: t.home.step1Title,
      desc: t.home.step1Desc,
      meta: t.home.step1Role,
    },
    {
      num: t.home.step2Num,
      title: t.home.step2Title,
      desc: t.home.step2Desc,
      meta: t.home.step2Sub,
    },
    {
      num: t.home.step3Num,
      title: t.home.step3Title,
      desc: t.home.step3Desc,
      meta: t.home.step3Sub,
    },
  ];

  const specsList = [
    { title: t.home.spec1Title, desc: t.home.spec1Desc },
    { title: t.home.spec2Title, desc: t.home.spec2Desc },
    { title: t.home.spec3Title, desc: t.home.spec3Desc },
    { title: t.home.spec4Title, desc: t.home.spec4Desc },
  ];

  const faqItems = [
    { q: t.home.faq1Q, a: t.home.faq1A },
    { q: t.home.faq2Q, a: t.home.faq2A },
    { q: t.home.faq3Q, a: t.home.faq3A },
    { q: t.home.faq4Q, a: t.home.faq4A },
  ];

  return (
    <MarketingChrome fullBleed>
      {/* Hero Section */}
      <section
        aria-labelledby="hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 min-h-[calc(100vh-5rem)] flex flex-col justify-between py-14 md:py-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start pt-4 md:pt-10">
          <div className="lg:col-span-10">
            <h1
              id="hero-title"
              className="font-heading text-[clamp(3.25rem,7.5vw,7rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#fafafa] text-left"
            >
              <motion.span
                className="block"
                initial={prefersReducedMotion ? false : { y: 24 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.6, ease: PHYSICAL_EASE }}
              >
                {t.home.heroTitle}
              </motion.span>
            </h1>
          </div>
        </div>

        <div className="w-full flex flex-col gap-12 mt-16 md:mt-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-6">
              <p className="text-base md:text-[17px] text-[#a1a1aa] leading-[1.6] max-w-[60ch]">
                {t.home.heroSubtitle}
              </p>
            </div>

            <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-3">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-white px-6 text-sm font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
              >
                <span>{t.home.heroCta}</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/download"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[#222227] hover:border-[#52525b] px-5 text-sm font-medium text-[#fafafa] transition-colors duration-150"
              >
                <Download className="w-4 h-4 text-[#a1a1aa]" />
                <span>{isIt ? "Scarica Desktop" : "Download Desktop"}</span>
              </Link>
              <Link
                href="/product"
                className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors duration-150"
              >
                {t.home.heroSecondaryCta}
              </Link>
            </div>
          </div>

          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-6 p-6 bg-[#0d0d11] rounded-[6px] text-xs">
            <div className="flex flex-col gap-1">
              <dt className="text-[#71717a]">{isIt ? "Versione" : "Version"}</dt>
              <dd className="font-mono tabular-nums text-[#fafafa]">2.0.0</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-[#71717a]">{isIt ? "Piattaforme" : "Platforms"}</dt>
              <dd className="text-[#fafafa]">Web, Windows Desktop</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-[#71717a]">{isIt ? "Persistenza" : "Persistence"}</dt>
              <dd className="text-[#fafafa]">PostgreSQL RLS, SQLite</dd>
            </div>
            <div className="col-span-2 lg:col-span-1 flex flex-col gap-1">
              <dt className="text-[#71717a]">{isIt ? "Pacchetto Windows" : "Windows Package"}</dt>
              <dd className="font-mono text-[#fafafa] break-words">winget install Cristiano.Chrono</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Section 2: Platform Architecture (Asymmetric 4 / 8 Sticky Index) */}
      <section
        id="features"
        aria-labelledby="features-title"
        className="w-full"
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-36 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-4 lg:sticky lg:top-28 lg:self-start flex flex-col gap-5">
            <h2
              id="features-title"
              className="font-heading text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#fafafa]"
            >
              {t.home.featuresTitle}
            </h2>
            <p className="text-[15px] text-[#a1a1aa] leading-[1.6] max-w-[38ch]">
              {t.home.featuresSubtitle}
            </p>
          </div>

          <div className="lg:col-span-8 flex flex-col gap-3">
            {platformModules.map((mod) => {
              const isSelected = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  aria-expanded={isSelected}
                  className={`w-full text-left p-6 md:p-8 rounded-[6px] transition-colors duration-150 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline ${
                    isSelected ? "bg-[#121217]" : "bg-[#0b0b0e] hover:bg-[#101014]"
                  }`}
                >
                  <div className="md:col-span-5 flex items-baseline justify-between gap-4">
                    <h3 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                      {mod.title}
                    </h3>
                    <span className="font-mono text-xs text-[#71717a] shrink-0">
                      {mod.tag}
                    </span>
                  </div>

                  <div className="md:col-span-7 flex flex-col gap-3">
                    <p className="text-[15px] text-[#a1a1aa] leading-[1.6] max-w-[55ch]">
                      {mod.summary}
                    </p>
                    {isSelected && (
                      <p className="text-sm text-[#fafafa] leading-[1.6] max-w-[55ch] pt-2">
                        {mod.detail}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Operational Workflow (High-Contrast Inverted Swiss Band) */}
      <section
        aria-labelledby="workflow-title"
        className="w-full bg-[#fafafa] text-[#08080a]"
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-28 md:py-40 flex flex-col gap-16 md:gap-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7">
              <h2
                id="workflow-title"
                className="font-heading text-[clamp(2rem,4vw,3.5rem)] font-semibold tracking-[-0.035em] leading-[1.02] text-[#08080a]"
              >
                {t.home.workflowTitle}
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-base text-[#52525b] leading-[1.6] max-w-[46ch]">
                {t.home.workflowSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 pt-4">
            {workflowSteps.map((step) => (
              <div key={step.num} className="flex flex-col justify-between gap-8">
                <div className="flex flex-col gap-4">
                  <span className="font-mono text-xs tabular-nums text-[#52525b]">
                    {step.num}
                  </span>
                  <h3 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#08080a]">
                    {step.title}
                  </h3>
                  <p className="text-[15px] text-[#52525b] leading-[1.6]">
                    {step.desc}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#71717a]">
                  {step.meta}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Architectural Specifications & FAQ (Asymmetric 5 / 7 Split) */}
      <section
        aria-labelledby="specs-title"
        className="w-full bg-[#08080a] text-[#fafafa]"
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-28 md:py-40 grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-20">
          {/* Left: Architectural Specs */}
          <div className="lg:col-span-5 flex flex-col gap-10">
            <div className="flex flex-col gap-4">
              <h2
                id="specs-title"
                className="font-heading text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.03em] leading-[1.08] text-[#fafafa]"
              >
                {t.home.specsTitle}
              </h2>
              <p className="text-[15px] text-[#a1a1aa] leading-[1.6] max-w-[44ch]">
                {t.home.specsSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-8 pt-2">
              {specsList.map((spec) => (
                <div key={spec.title} className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-[#fafafa]">
                    {spec.title}
                  </h3>
                  <p className="text-sm text-[#a1a1aa] leading-[1.6]">
                    {spec.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Accessible Accordion FAQ */}
          <div className="lg:col-span-7 flex flex-col gap-10">
            <div className="flex flex-col gap-4">
              <h2
                id="faq-title"
                className="font-heading text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.03em] leading-[1.08] text-[#fafafa]"
              >
                {t.home.faqTitle}
              </h2>
              <p className="text-[15px] text-[#a1a1aa] leading-[1.6] max-w-[52ch]">
                {t.home.faqSubtitle}
              </p>
            </div>

            <div className="divide-y divide-[#222227]">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={item.q}
                    className="t-acc"
                    data-open={isOpen ? "true" : "false"}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="t-acc-head w-full min-h-[56px] py-6 flex items-center justify-between gap-6 text-left text-[15px] font-medium text-[#fafafa] hover:text-white transition-colors duration-150"
                    >
                      <span>{item.q}</span>
                      <span className="t-acc-chevron shrink-0 text-[#a1a1aa]" aria-hidden="true">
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
                    <div className="t-acc-panel">
                      <div className="t-acc-panel-inner">
                        <p className="pb-6 text-sm leading-[1.65] text-[#a1a1aa] max-w-[60ch]">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Closing CTA */}
      <section
        aria-labelledby="cta-title"
        className="w-full bg-[#0d0d11]"
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-28 md:py-40 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-8 flex flex-col gap-6">
            <h2
              id="cta-title"
              className="font-heading text-[clamp(2.25rem,5vw,4.5rem)] font-bold tracking-[-0.04em] leading-[0.98] text-[#fafafa]"
            >
              {t.home.ctaTitle}
            </h2>
            <p className="text-base text-[#a1a1aa] leading-[1.6] max-w-[54ch]">
              {t.home.ctaSubtitle}
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-white px-6 text-sm font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
            >
              <span>{t.home.ctaButton}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              href="/download"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[#222227] hover:border-[#52525b] px-5 text-sm font-medium text-[#fafafa] transition-colors duration-150"
            >
              <Download className="w-4 h-4 text-[#a1a1aa]" />
              <span>{isIt ? "Scarica Desktop v2.0.0" : "Download Desktop v2.0.0"}</span>
            </Link>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
