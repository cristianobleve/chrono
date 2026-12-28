"use client";

import { useState } from "react";
import Link from "next/link";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { TreeRail } from "@/components/marketing/HairlinePrimitives";
import { useTranslation } from "@/i18n";

export function TermsContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const [activeId, setActiveId] = useState("s1");

  const sections = isIt
    ? [
        {
          id: "s1",
          title: "1. Descrizione del servizio",
          paragraphs: [
            "Chrono v3.0.0 e una piattaforma operativa per gestione progetti, backlog issue, milestone e timeline, anagrafiche clienti CRM, registro costi ed esportazione DDT PDF, automazioni Nodes a 25 connettori, focus personale (Matrice di Eisenhower, abitudini, Pomodoro) e server MCP a 17 tool su stdio.",
          ],
        },
        {
          id: "s2",
          title: "2. Account, accesso OAuth e ruoli Workspace",
          paragraphs: [
            "L'uso delle funzionalita cloud collaborative richiede autenticazione tramite email e password, Passkeys oppure provider OAuth supportati come Google. L'utente e responsabile della custodia delle proprie credenziali e delle attivita svolte tramite il proprio account.",
            "Nei workspace cloud l'accesso e regolato dai ruoli RBAC assegnati (owner, admin, member, guest) e dalle policy PostgreSQL Row Level Security (RLS).",
          ],
        },
        {
          id: "s3",
          title: "3. Proprieta dei contenuti e modalita locale SQLite",
          paragraphs: [
            "Tutti i progetti, le issue, i documenti Markdown, le anagrafiche, i costi e i file caricati restano di proprieta esclusiva dell'utente o della sua organizzazione.",
            "Nella versione Desktop Windows e possibile operare offline su database SQLite locale (chrono.db) senza account cloud, ed esportare in qualsiasi momento copie portabili in formato .chrono.json o Markdown.",
          ],
        },
        {
          id: "s4",
          title: "4. Connettori Nodes, SMTP custom e integrazioni AI",
          paragraphs: [
            "I nodi di automazione, i server SMTP TLS/STARTTLS configurati dall'utente e i modelli AI esterni o locali (come Ollama) operano con credenziali fornite dal titolare del workspace. Costi, limiti di quota e condizioni d'uso dei servizi terzi restano a carico dell'utente.",
            "E vietato utilizzare Chrono, le sue API o il connector locale per attivita illecite, accesso non autorizzato a workspace altrui o aggiramento delle misure di sicurezza.",
          ],
        },
        {
          id: "s5",
          title: "5. Licenza open source e pacchetti Windows v3.0.0",
          paragraphs: [
            "Il codice sorgente di Chrono e distribuito sotto licenza MIT. I pacchetti Windows della release v3.0.0, inclusi il Bundle Unico Chrono_3.0.0_x64-setup.exe (Installazione completa o solo Dashboard), chrono_desktop.exe e chrono-connector.exe, sono pubblicati su GitHub Releases con manifesto SHA256SUMS.txt.",
            "Il software e fornito nello stato in cui si trova, senza garanzie implicite o esplicite di continuita ininterrotta. Nei limiti consentiti dalla legge, gli autori non rispondono di perdite di dati o danni indiretti derivanti dall'uso del software.",
          ],
        },
        {
          id: "s6",
          title: "6. Aggiornamenti dei termini",
          paragraphs: [
            "I presenti Termini possono essere aggiornati in corrispondenza delle nuove versioni di Chrono. La data indicata in pagina riflette l'ultima revisione applicabile.",
          ],
        },
      ]
    : [
        {
          id: "s1",
          title: "1. Service description",
          paragraphs: [
            "Chrono v3.0.0 is an operations suite covering project and milestone planning, issue backlogs, Clients CRM, cost ledgers and DDT PDF export, 25-connector Nodes workflows, personal focus (Eisenhower matrix, habits, Pomodoro), and a 17-tool stdio MCP server.",
          ],
        },
        {
          id: "s2",
          title: "2. Accounts, OAuth access, and Workspace roles",
          paragraphs: [
            "Collaborative cloud features require authentication via email and password, Passkeys, or supported OAuth providers such as Google. You are responsible for safeguarding your credentials and account activity.",
            "Inside cloud workspaces, access is enforced by RBAC roles (owner, admin, member, guest) and PostgreSQL Row Level Security (RLS) policies.",
          ],
        },
        {
          id: "s3",
          title: "3. Content ownership and local SQLite mode",
          paragraphs: [
            "All projects, issues, Markdown documents, client directories, cost entries, and uploaded media remain the sole property of you or your organization.",
            "Chrono Desktop for Windows supports offline operation on local SQLite storage (chrono.db) without requiring a cloud account, with portable .chrono.json and Markdown exports available anytime.",
          ],
        },
        {
          id: "s4",
          title: "4. Nodes connectors, custom SMTP, and AI providers",
          paragraphs: [
            "Workflow connectors, user-configured TLS/STARTTLS SMTP relays, and external or local AI models (such as Ollama) rely on credentials supplied by the workspace owner. Usage fees, quotas, and provider terms remain your responsibility.",
            "You may not use Chrono, its APIs, or the local connector for unlawful activity, unauthorized access to other workspaces, or security bypasses.",
          ],
        },
        {
          id: "s5",
          title: "5. Open-source license and Windows v3.0.0 packages",
          paragraphs: [
            "Chrono source code is licensed under MIT. Official Windows v3.0.0 artifacts, including the Chrono_3.0.0_x64-setup.exe Unified Bundle (Complete or Dashboard-only installation), chrono_desktop.exe, and chrono-connector.exe, are published on GitHub Releases alongside SHA256SUMS.txt.",
            "The software is provided as is without warranties of uninterrupted availability or fitness for a particular purpose. To the fullest extent permitted by law, authors are not liable for data loss or indirect damages.",
          ],
        },
        {
          id: "s6",
          title: "6. Updates to these terms",
          paragraphs: [
            "These Terms may be updated periodically alongside new software releases. The revision date at the top of the page indicates the latest active version.",
          ],
        },
      ];

  const railItems = sections.map((s) => ({ id: s.id, label: s.title }));

  return (
    <MarketingChrome fullBleed>
      <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block sticky top-[78px]">
          <TreeRail
            items={railItems}
            activeId={activeId}
            onSelect={setActiveId}
            title={isIt ? "Termini" : "Terms"}
          />
        </aside>

        <article className="w-full max-w-3xl flex flex-col gap-11 min-w-0">
          <header className="flex flex-col gap-4 border-b border-black/[0.08] pb-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-neutral-500">
              <span>Chrono v3.0.0</span>
              <span>{isIt ? "28 Dicembre 2026" : "December 28, 2026"}</span>
              <span>{isIt ? "Licenza MIT" : "MIT License"}</span>
            </div>

            <h1 className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]">
              {isIt ? "Termini di Servizio" : "Terms of Service"}
            </h1>

            <p className="text-[15.5px] text-neutral-600 leading-[1.6]">
              {isIt
                ? "Condizioni d'uso per la piattaforma web Chrono v3.0.0, il client desktop Windows e il connettore locale."
                : "Terms of use for the Chrono v3.0.0 web platform, Windows desktop client, and local connector."}
            </p>
          </header>

          <div className="flex flex-col gap-9">
            {sections.map((sec) => (
              <section
                key={sec.id}
                id={sec.id}
                onMouseEnter={() => setActiveId(sec.id)}
                className="scroll-mt-24 flex flex-col gap-2.5 border-b border-black/[0.08] pb-8"
              >
                <h2 className="text-[18px] font-medium tracking-[-0.02em] text-[#0a0a0a]">
                  {sec.title}
                </h2>
                {sec.paragraphs.map((p) => (
                  <p key={p} className="text-[14.5px] text-neutral-600 leading-[1.65]">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <footer className="border-t border-black/[0.08] pt-7 flex flex-wrap items-center gap-6 text-[13px] font-medium text-neutral-500">
            <Link href="/privacy" className="hl-footer-link min-h-[36px] inline-flex items-center">
              {isIt ? "Informativa Privacy" : "Privacy Policy"}
            </Link>
            <Link href="/security" className="hl-footer-link min-h-[36px] inline-flex items-center">
              {isIt ? "Sicurezza" : "Security"}
            </Link>
            <Link href="/download" className="hl-footer-link min-h-[36px] inline-flex items-center">
              Download v3.0.0
            </Link>
            <Link href="/" className="hl-footer-link min-h-[36px] inline-flex items-center">
              {isIt ? "Torna alla home" : "Back to home"}
            </Link>
          </footer>
        </article>
      </div>
    </MarketingChrome>
  );
}
