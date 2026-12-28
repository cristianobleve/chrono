"use client";

import Link from "next/link";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function TermsContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const sections = isIt
    ? [
        {
          title: "1. Descrizione del servizio",
          paragraphs: [
            "Chrono v3.0.0 è una piattaforma operativa per gestione progetti, backlog issue, milestone e timeline, anagrafiche clienti CRM, registro costi ed esportazione DDT PDF, automazioni Nodes a 25 connettori, focus personale (Matrice di Eisenhower, abitudini, Pomodoro) e server MCP a 17 tool su stdio.",
          ],
        },
        {
          title: "2. Account, accesso OAuth e ruoli Workspace",
          paragraphs: [
            "L'uso delle funzionalità cloud collaborative richiede autenticazione tramite email e password, Passkeys oppure provider OAuth supportati come Google. L'utente è responsabile della custodia delle proprie credenziali e delle attività svolte tramite il proprio account.",
            "Nei workspace cloud l'accesso è regolato dai ruoli RBAC assegnati (owner, admin, member, guest) e dalle policy PostgreSQL Row Level Security (RLS).",
          ],
        },
        {
          title: "3. Proprietà dei contenuti e modalità locale SQLite",
          paragraphs: [
            "Tutti i progetti, le issue, i documenti Markdown, le anagrafiche, i costi e i file caricati restano di proprietà esclusiva dell'utente o della sua organizzazione.",
            "Nella versione Desktop Windows è possibile operare offline su database SQLite locale (chrono.db) senza account cloud, ed esportare in qualsiasi momento copie portabili in formato .chrono.json o Markdown.",
          ],
        },
        {
          title: "4. Connettori Nodes, SMTP custom e integrazioni AI",
          paragraphs: [
            "I nodi di automazione, i server SMTP TLS/STARTTLS configurati dall'utente e i modelli AI esterni o locali (come Ollama) operano con credenziali fornite dal titolare del workspace. Costi, limiti di quota e condizioni d'uso dei servizi terzi restano a carico dell'utente.",
            "È vietato utilizzare Chrono, le sue API o il connector locale per attività illecite, accesso non autorizzato a workspace altrui o aggiramento delle misure di sicurezza.",
          ],
        },
        {
          title: "5. Licenza open source e pacchetti Windows v3.0.0",
          paragraphs: [
            "Il codice sorgente di Chrono è distribuito sotto licenza MIT. I pacchetti Windows della release v3.0.0 - inclusi il Bundle Unico Chrono_3.0.0_x64-setup.exe (Installazione completa o solo Dashboard), chrono_desktop.exe, chrono-connector.exe e pacchetto MSI - sono pubblicati su GitHub Releases con manifesto SHA256SUMS.txt.",
            "Il software è fornito nello stato in cui si trova, senza garanzie implicite o esplicite di continuità ininterrotta. Nei limiti consentiti dalla legge, gli autori non rispondono di perdite di dati o danni indiretti derivanti dall'uso del software.",
          ],
        },
        {
          title: "6. Aggiornamenti dei termini",
          paragraphs: [
            "I presenti Termini possono essere aggiornati in corrispondenza delle nuove versioni di Chrono. La data indicata in pagina riflette l'ultima revisione applicabile.",
          ],
        },
      ]
    : [
        {
          title: "1. Service description",
          paragraphs: [
            "Chrono v3.0.0 is an operations suite covering project and milestone planning, issue backlogs, Clients CRM, cost ledgers and DDT PDF export, 25-connector Nodes workflows, personal focus (Eisenhower matrix, habits, Pomodoro), and a 17-tool stdio MCP server.",
          ],
        },
        {
          title: "2. Accounts, OAuth access, and Workspace roles",
          paragraphs: [
            "Collaborative cloud features require authentication via email and password, Passkeys, or supported OAuth providers such as Google. You are responsible for safeguarding your credentials and account activity.",
            "Inside cloud workspaces, access is enforced by RBAC roles (owner, admin, member, guest) and PostgreSQL Row Level Security (RLS) policies.",
          ],
        },
        {
          title: "3. Content ownership and local SQLite mode",
          paragraphs: [
            "All projects, issues, Markdown documents, client directories, cost entries, and uploaded media remain the sole property of you or your organization.",
            "Chrono Desktop for Windows supports offline operation on local SQLite storage (chrono.db) without requiring a cloud account, with portable .chrono.json and Markdown exports available anytime.",
          ],
        },
        {
          title: "4. Nodes connectors, custom SMTP, and AI providers",
          paragraphs: [
            "Workflow connectors, user-configured TLS/STARTTLS SMTP relays, and external or local AI models (such as Ollama) rely on credentials supplied by the workspace owner. Usage fees, quotas, and provider terms remain your responsibility.",
            "You may not use Chrono, its APIs, or the local connector for unlawful activity, unauthorized access to other workspaces, or security bypasses.",
          ],
        },
        {
          title: "5. Open-source license and Windows v3.0.0 packages",
          paragraphs: [
            "Chrono source code is licensed under MIT. Official Windows v3.0.0 artifacts - including the Chrono_3.0.0_x64-setup.exe Unified Bundle (Complete or Dashboard-only installation), chrono_desktop.exe, chrono-connector.exe, and the MSI installer - are published on GitHub Releases alongside SHA256SUMS.txt.",
            "The software is provided as is without warranties of uninterrupted availability or fitness for a particular purpose. To the fullest extent permitted by law, authors are not liable for data loss or indirect damages.",
          ],
        },
        {
          title: "6. Updates to these terms",
          paragraphs: [
            "These Terms may be updated periodically alongside new software releases. The revision date at the top of the page indicates the latest active version.",
          ],
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <article className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        <header className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start flex flex-col gap-6 min-w-0">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#6c727f]">
            <span className="text-[#f1f3f5]">v3.0.0</span>
            <span>{isIt ? "28 Dicembre 2026" : "December 28, 2026"}</span>
            <span>{isIt ? "Licenza MIT" : "MIT License"}</span>
          </div>
          <h1 className="rw-font-display text-[clamp(2.5rem,5vw,4.25rem)] font-bold tracking-[-0.04em] leading-[0.98] text-[#f1f3f5]">
            {isIt ? "Termini di Servizio" : "Terms of Service"}
          </h1>
          <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[44ch]">
            {isIt
              ? "Condizioni d'uso per la piattaforma web Chrono v3.0.0, il client desktop Windows e il connettore locale."
              : "Terms of use for the Chrono v3.0.0 web platform, Windows desktop client, and local connector."}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs">
            <Link
              href="/privacy"
              className="min-h-[44px] inline-flex items-center text-[#f1f3f5] hover:underline"
            >
              {isIt ? "Leggi Informativa Privacy" : "Read Privacy Policy"}
            </Link>
            <Link
              href="/download"
              className="min-h-[44px] inline-flex items-center text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150"
            >
              {isIt ? "Download v3.0.0" : "Download v3.0.0"}
            </Link>
          </div>
        </header>

        <div className="lg:col-span-7 rw-workbench-sheet bg-[#121317] border border-[#232630] p-6 sm:p-10 md:p-12 flex flex-col gap-10 min-w-0">
          {sections.map((sec) => (
            <section key={sec.title} className="flex flex-col gap-3.5 min-w-0">
              <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                {sec.title}
              </h2>
              {sec.paragraphs.map((p) => (
                <p key={p} className="text-[15px] text-[#9ea4b0] leading-[1.65] max-w-[65ch]">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </MarketingChrome>
  );
}
