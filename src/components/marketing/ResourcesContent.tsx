"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Download, LifeBuoy, Settings2, Terminal } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function ResourcesContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const resources = isIt
    ? [
        {
          icon: BookOpen,
          title: "Workspace e Progetti",
          text: "Accedi subito a progetti, issue, anagrafiche clienti, costi DDT e workflow builder Nodes.",
          href: "/projects",
          label: "Apri Dashboard",
        },
        {
          icon: Settings2,
          title: "Preferenze e Scorciatoie",
          text: "Configura lingua dell'interfaccia, vista iniziale, formato nomi e scorciatoie da tastiera.",
          href: "/settings/preferences",
          label: "Apri preferenze",
        },
        {
          icon: LifeBuoy,
          title: "Dati, SQLite e Backup",
          text: "Verifica connessione Supabase, switch Locale vs Cloud ed esporta archivi .chrono.json.",
          href: "/settings/database",
          label: "Controlla lo stato",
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
          title: "Workspace and Projects",
          text: "Open projects, backlog issues, client records, cost ledgers, and the Nodes workflow builder.",
          href: "/projects",
          label: "Open Dashboard",
        },
        {
          icon: Settings2,
          title: "Preferences and Shortcuts",
          text: "Configure interface language, default home route, display names, and keyboard shortcuts.",
          href: "/settings/preferences",
          label: "Open preferences",
        },
        {
          icon: LifeBuoy,
          title: "Data, SQLite and Backups",
          text: "Inspect Supabase health, Local vs Cloud mode switching, and portable .chrono.json exports.",
          href: "/settings/database",
          label: "Check status",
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

  return (
    <MarketingChrome fullBleed>
      <section
        aria-labelledby="resources-hero-title"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28"
      >
        <div className="flex flex-col gap-8 max-w-4xl min-w-0">
          <h1
            id="resources-hero-title"
            className="rw-font-display text-[clamp(2.75rem,6vw,5.5rem)] font-bold tracking-[-0.04em] leading-[0.95] text-[#f1f3f5]"
          >
            {isIt
              ? "Guide rapide, CLI e scorciatoie operative."
              : "Quick guides, CLI commands, and shortcuts."}
          </h1>
          <p className="text-base md:text-[17px] leading-[1.6] text-[#9ea4b0] max-w-[60ch]">
            {isIt
              ? "Riferimenti essenziali per configurare l'app web, il client desktop v3.0.0, il server MCP su stdio e il connector locale Rust."
              : "Essential references to configure the web app, v3.0.0 desktop client, stdio MCP server, and local Rust connector."}
          </p>
        </div>
      </section>

      <section aria-labelledby="resources-list-title" className="w-full py-6 md:py-10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-12 lg:px-16">
          <div className="rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 sm:p-10 md:p-14 flex flex-col gap-12">
            <h2
              id="resources-list-title"
              className="rw-font-display text-[clamp(1.85rem,3.6vw,3rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#f1f3f5] max-w-[24ch]"
            >
              {isIt ? "Accesso diretto alle aree tecniche." : "Direct access to technical workflows."}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {resources.map((res) => {
                const Icon = res.icon;
                return (
                  <article
                    key={res.title}
                    className="rw-squircle-card p-6 md:p-8 flex flex-col justify-between gap-7 min-w-0"
                  >
                    <div className="flex flex-col gap-4 min-w-0">
                      <span className="w-9 h-9 rw-squircle-badge bg-[#17191f] border border-[#262932] flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4 text-[#f1f3f5]" />
                      </span>
                      <h3 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                        {res.title}
                      </h3>
                      <p className="text-[14.5px] leading-[1.6] text-[#9ea4b0]">{res.text}</p>
                    </div>
                    <Link
                      href={res.href}
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#f1f3f5] hover:text-white transition-colors duration-150 self-start"
                    >
                      <span>{res.label}</span>
                      <ArrowUpRight className="h-4 w-4 text-[#9ea4b0]" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-6 rw-squircle-tray p-6 md:p-8 flex flex-col gap-6 min-w-0">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[#9ea4b0]" />
            <h2 className="rw-font-display text-xl font-semibold text-[#f1f3f5]">
              {isIt ? "Comandi CLI e MCP" : "CLI and MCP commands"}
            </h2>
          </div>

          <div className="flex flex-col gap-4 text-xs">
            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="text-[#9ea4b0]">
                {isIt ? "Server MCP stdio (17 tool)" : "Stdio MCP server (17 tools)"}
              </span>
              <code className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-3.5 py-2.5 font-mono text-[#f1f3f5] overflow-x-auto whitespace-nowrap">
                npm run mcp
              </code>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="text-[#9ea4b0]">
                {isIt ? "Connettore locale Rust (127.0.0.1:4789)" : "Local Rust connector (127.0.0.1:4789)"}
              </span>
              <code className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-3.5 py-2.5 font-mono text-[#f1f3f5] overflow-x-auto whitespace-nowrap">
                node C:/Users/bleve/.gemini/tools/chrono/chrono.mjs status
              </code>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="text-[#9ea4b0]">
                {isIt ? "Pacchetto Windows Winget" : "Windows Winget package"}
              </span>
              <code className="rw-squircle-control bg-[#090a0d] border border-[#20222b] px-3.5 py-2.5 font-mono text-[#f1f3f5] overflow-x-auto whitespace-nowrap">
                winget install Cristiano.Chrono
              </code>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rw-squircle-tray p-6 md:p-8 flex flex-col gap-6 min-w-0">
          <h2 className="rw-font-display text-xl font-semibold text-[#f1f3f5]">
            {isIt ? "Scorciatoie da tastiera" : "Keyboard shortcuts"}
          </h2>

          <div className="flex flex-col gap-3">
            {shortcuts.map((sc) => (
              <div
                key={sc.keys}
                className="rw-squircle-control bg-[#121317] border border-[#20222b] px-4 py-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between min-w-0"
              >
                <span className="text-sm text-[#9ea4b0] min-w-0">{sc.label}</span>
                <kbd className="font-mono text-xs px-2.5 py-1 rw-squircle-badge-sm bg-[#1c1e25] border border-[#262932] text-[#f1f3f5] self-start sm:self-auto shrink-0">
                  {sc.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
