"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Download, LifeBuoy, Settings2 } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { HairlineFigure } from "@/components/marketing/HairlineFigure";
import { SpringCopyPill, TreeRail } from "@/components/marketing/HairlinePrimitives";
import { useTranslation } from "@/i18n";

const COMMAND_GROUPS = [
  {
    id: "mcp",
    labelIt: "Server MCP stdio (17 tool)",
    labelEn: "Stdio MCP server (17 tools)",
    cmd: "npm run mcp",
  },
  {
    id: "connector",
    labelIt: "Connettore locale Rust (127.0.0.1:4789)",
    labelEn: "Local Rust connector (127.0.0.1:4789)",
    cmd: "npx chrono-connector status",
  },
  {
    id: "winget",
    labelIt: "Pacchetto Windows Winget",
    labelEn: "Windows Winget package",
    cmd: "winget install Cristiano.Chrono",
  },
  {
    id: "hash",
    labelIt: "Verifica SHA256 (PowerShell)",
    labelEn: "SHA256 verification (PowerShell)",
    cmd: "Get-FileHash .\\Chrono_3.0.0_x64-setup.exe -Algorithm SHA256",
  },
] as const;

export function ResourcesContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [activeId, setActiveId] = useState("terminal");

  const resources = isIt
    ? [
        {
          icon: BookOpen,
          title: "Self-Hosting e Istanza Web",
          text: "Clona il repository, applica le migrazioni SQLite/Postgres e collega il tuo dominio tramite .env.local e /api/public-config.",
          href: "/#self-host",
          label: "Guida al setup",
        },
        {
          icon: Settings2,
          title: "Architettura e Funzionalità",
          text: "Esplora progetti, issue, CRM clienti, costi DDT, workflow Nodes a 25 connettori e visualizzatori ExtPackets.",
          href: "/product",
          label: "Esplora moduli",
        },
        {
          icon: LifeBuoy,
          title: "Sicurezza, RLS e SQLite",
          text: "Approfondisci il modello Row Level Security PostgreSQL, cifratura AES-256-GCM e storage locale offline su chrono.db.",
          href: "/security",
          label: "Specifiche sicurezza",
        },
        {
          icon: Download,
          title: "Bundle Unico v3.0.0",
          text: "Scarica Chrono_3.0.0_x64-setup.exe con scelta Installazione completa o solo Dashboard.",
          href: "/download",
          label: "Vai ai download",
        },
      ]
    : [
        {
          icon: BookOpen,
          title: "Self-Hosting & Web Instance",
          text: "Clone the repository, push SQL migrations, and wire your custom domain via .env.local and /api/public-config.",
          href: "/#self-host",
          label: "Read setup guide",
        },
        {
          icon: Settings2,
          title: "Product & Modules",
          text: "Inspect project trees, issue workflows, client CRM, DDT cost exports, 25 Nodes connectors, and ExtPackets viewers.",
          href: "/product",
          label: "Explore modules",
        },
        {
          icon: LifeBuoy,
          title: "Security, RLS & SQLite",
          text: "Review PostgreSQL Row Level Security boundaries, AES-256-GCM token encryption, and local SQLite persistence.",
          href: "/security",
          label: "Security details",
        },
        {
          icon: Download,
          title: "Unified Bundle v3.0.0",
          text: "Download Chrono_3.0.0_x64-setup.exe with Complete or Dashboard-only installation choices.",
          href: "/download",
          label: "Go to downloads",
        },
      ];

  const shortcuts = [
    { keys: "Ctrl / Cmd + K", label: isIt ? "Apri Command Palette universale" : "Open Command Palette" },
    { keys: "G + I", label: isIt ? "Vai a Le mie Issue" : "Go to My Issues" },
    { keys: "G + P", label: isIt ? "Vai a Progetti" : "Go to Projects" },
    { keys: "Escape", label: isIt ? "Chiudi pannello o modale attivo" : "Close active drawer or modal" },
  ];

  const railItems = [
    { id: "terminal", label: isIt ? "Terminale e CLI" : "Terminal & CLI" },
    { id: "commands", label: isIt ? "Comandi rapidi" : "Quick commands" },
    { id: "shortcuts", label: isIt ? "Scorciatoie" : "Shortcuts" },
    { id: "access", label: isIt ? "Documentazione" : "Documentation" },
  ];

  return (
    <MarketingChrome fullBleed>
      <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block sticky top-[78px]">
          <TreeRail
            items={railItems}
            activeId={activeId}
            onSelect={setActiveId}
            title={isIt ? "Risorse" : "Resources"}
          />
        </aside>

        <div className="flex flex-col gap-14 min-w-0">
          <section
            id="terminal"
            onMouseEnter={() => setActiveId("terminal")}
            className="scroll-mt-24 grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          >
            <div className="md:col-span-7 flex flex-col gap-4 min-w-0">
              <h1 className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]">
                {isIt
                  ? "Guide rapide, CLI e scorciatoie operative."
                  : "Quick guides, CLI commands, and shortcuts."}
              </h1>
              <p className="hl-rise text-[15px] leading-[1.6] text-neutral-500 max-w-[52ch]" style={{ "--i": 1 } as React.CSSProperties}>
                {isIt
                  ? "Riferimenti essenziali per configurare l'app web, il client desktop v3.0.0, il server MCP su stdio e il connector locale Rust."
                  : "Essential references to configure the web app, v3.0.0 desktop client, stdio MCP server, and local Rust connector."}
              </p>
            </div>

            <div className="md:col-span-5 min-w-0">
              <HairlineFigure
                kind="terminal"
                variant="light"
                showReadout
                label={isIt ? "Terminale CLI interattivo" : "Interactive CLI terminal figure"}
                caption={isIt ? "Scorri la cronologia con il puntatore" : "Scrub terminal history with pointer"}
              />
            </div>
          </section>

          <section
            id="commands"
            onMouseEnter={() => setActiveId("commands")}
            className="scroll-mt-24 border-t border-black/[0.08] pt-12 flex flex-col gap-6"
          >
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
              {isIt ? "Comandi CLI, Winget e MCP" : "CLI, Winget, and MCP commands"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
              {COMMAND_GROUPS.map((entry) => (
                <div key={entry.id} className="flex flex-col gap-1.5 min-w-0">
                  <span className="text-[12.5px] font-medium text-neutral-500">
                    {isIt ? entry.labelIt : entry.labelEn}
                  </span>
                  <SpringCopyPill
                    isIt={isIt}
                    className="w-full"
                    commands={[
                      {
                        id: entry.id,
                        manager: entry.id,
                        command: entry.cmd,
                        ariaLabelIt: `Copia ${entry.labelIt}`,
                        ariaLabelEn: `Copy ${entry.labelEn}`,
                      },
                    ]}
                  />
                </div>
              ))}
            </div>
          </section>

          <section
            id="shortcuts"
            onMouseEnter={() => setActiveId("shortcuts")}
            className="scroll-mt-24 border-t border-black/[0.08] pt-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          >
            <div className="md:col-span-6 flex flex-col gap-5 min-w-0">
              <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                {isIt ? "Scorciatoie da tastiera" : "Keyboard shortcuts"}
              </h2>
              <dl className="border-t border-black/[0.08]">
                {shortcuts.map((sc) => (
                  <div
                    key={sc.keys}
                    className="py-3.5 border-b border-black/[0.08] flex items-center justify-between gap-4 min-w-0"
                  >
                    <dt className="text-[14px] text-neutral-600 min-w-0">{sc.label}</dt>
                    <dd className="font-mono text-xs px-2.5 py-1 rounded-[6px] bg-neutral-100 border border-black/[0.06] text-[#0a0a0a] shrink-0">
                      {sc.keys}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="md:col-span-6 min-w-0">
              <HairlineFigure
                kind="keyboard"
                variant="light"
                showReadout
                label={isIt ? "Tastiera scorciatoie interattiva" : "Interactive shortcut keyboard"}
                caption={isIt ? "Navigazione istantanea senza mouse" : "Instant keyboard-first navigation"}
              />
            </div>
          </section>

          <section
            id="access"
            onMouseEnter={() => setActiveId("access")}
            className="scroll-mt-24 border-t border-black/[0.08] pt-12 flex flex-col gap-6"
          >
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
              {isIt ? "Accesso diretto alle aree tecniche." : "Direct access to technical workflows."}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {resources.map((res) => {
                const Icon = res.icon;
                return (
                  <article key={res.title} className="hl-card p-6 flex flex-col justify-between gap-5 min-w-0">
                    <div className="flex flex-col gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h3 className="text-[16px] font-medium text-[#0a0a0a]">{res.title}</h3>
                      <p className="text-[13.5px] leading-[1.6] text-neutral-500">{res.text}</p>
                    </div>
                    <Link
                      href={res.href}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0a0a0a] hover:text-emerald-700 self-start"
                    >
                      <span>{res.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </MarketingChrome>
  );
}
