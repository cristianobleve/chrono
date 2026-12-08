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
            "Chrono è una suite operativa per la pianificazione tecnica, il monitoraggio di issue e progetti, la gestione di milestone e scadenze, il tracciamento di abitudini e sessioni di lavoro Pomodoro, l'importazione ed esportazione di specifiche in Markdown o archivi JSON e l'automazione assistita tramite modelli AI e protocollo MCP (Model Context Protocol).",
          ],
        },
        {
          title: "2. Account, accesso Google OAuth e ruoli del Workspace",
          paragraphs: [
            "Per utilizzare le funzionalità cloud collaborative è necessario autenticarsi tramite email e password o provider OAuth supportati (come Google). Sei responsabile della riservatezza delle tue credenziali di accesso e delle attività svolte attraverso il tuo account.",
            "All'interno dei workspace cloud, l'accesso ai dati è regolato dai ruoli assegnati (owner, admin, member, guest). Gli amministratori del workspace possono invitare o rimuovere membri e gestire le impostazioni condivise del team.",
          ],
        },
        {
          title: "3. Proprietà dei contenuti e portabilità",
          paragraphs: [
            "Tutti i progetti, le issue, i documenti Markdown, le immagini e gli archivi creati o importati in Chrono restano di esclusiva proprietà dell'utente o della sua organizzazione. Chrono non rivendica alcun diritto di proprietà intellettuale sui contenuti inseriti dall'utente.",
            "L'utente è responsabile di effettuare copie di sicurezza periodiche dei propri workspace locali, utilizzando la funzione integrata di esportazione in archivio .chrono.json o Markdown dalla sezione Database.",
          ],
        },
        {
          title: "4. Integrazioni AI di terze parti e uso consentito",
          paragraphs: [
            "Le funzionalità di Chrono Agent possono connettersi a modelli locali (es. Ollama) oppure a servizi AI esterni configurati con chiavi API fornite dall'utente. Eventuali costi di utilizzo, limiti di quota o termini contrattuali dei rispettivi provider AI restano a carico dell'utente.",
            "È vietato utilizzare Chrono o le sue API per attività illecite, distribuzione di malware, tentativi di accesso non autorizzato a workspace altrui, aggiramento delle regole di sicurezza o sovraccarico intenzionale dell'infrastruttura.",
          ],
        },
        {
          title: "5. Licenza open source, software desktop e limitazione di responsabilità",
          paragraphs: [
            "Il codice sorgente di Chrono è distribuito sotto licenza MIT. I pacchetti desktop ufficiali per Windows (installer NSIS, eseguibile portatile e pacchetto MSI) sono pubblicati su GitHub Releases con relativi checksum SHA256 per la verifica di integrità prima dell'esecuzione.",
            "Il software e il servizio vengono forniti nello stato in cui si trovano (as is), senza garanzie implicite o esplicite di continuità ininterrotta o idoneità a uno scopo specifico. Nei limiti massimi consentiti dalla legge applicabile, gli autori e i contributori non rispondono di perdite di dati, interruzioni operative o danni indiretti derivanti dall'uso del software.",
          ],
        },
        {
          title: "6. Modifiche ai termini",
          paragraphs: [
            "I presenti Termini possono essere aggiornati periodicamente in concomitanza con nuove release del software. La data di revisione in cima alla pagina indica l'ultima versione valida.",
          ],
        },
      ]
    : [
        {
          title: "1. Service description",
          paragraphs: [
            "Chrono is an engineering operations suite for technical planning, issue and project tracking, milestone and deadline management, habit and Pomodoro tracking, Markdown and JSON specification import/export, and AI or Model Context Protocol (MCP) workflow automation.",
          ],
        },
        {
          title: "2. Accounts, Google OAuth, and Workspace roles",
          paragraphs: [
            "Collaborative cloud features require authentication via email and password or supported OAuth providers such as Google. You are responsible for keeping your credentials secure and for all activity under your account.",
            "Inside cloud workspaces, data access is governed by assigned roles (owner, admin, member, guest). Workspace administrators may invite or remove members and manage shared team settings.",
          ],
        },
        {
          title: "3. Content ownership and portability",
          paragraphs: [
            "All projects, issues, Markdown documents, images, and archives created or imported into Chrono remain the sole property of you or your organization. Chrono claims no intellectual property rights over user-submitted content.",
            "You are responsible for maintaining periodic backups of local workspaces using the built-in .chrono.json or Markdown export in Settings > Database.",
          ],
        },
        {
          title: "4. Third-party AI integrations and acceptable use",
          paragraphs: [
            "Chrono Agent features can connect to local models (such as Ollama) or external AI providers configured with your own API keys. Any usage fees, quota limits, or terms of those providers remain your responsibility.",
            "You may not use Chrono or its APIs for unlawful activity, malware distribution, unauthorized access to other workspaces, security bypasses, or intentional infrastructure abuse.",
          ],
        },
        {
          title: "5. Open-source license, desktop software, and limitation of liability",
          paragraphs: [
            "Chrono source code is distributed under the MIT License. Official Windows desktop packages (NSIS installer, portable binary, and MSI installer) are published on GitHub Releases with SHA256 checksums for integrity verification.",
            "The software and service are provided as is without warranties of uninterrupted availability or fitness for a particular purpose. To the maximum extent permitted by law, authors and contributors are not liable for data loss, operational interruption, or indirect damages.",
          ],
        },
        {
          title: "6. Changes to these terms",
          paragraphs: [
            "These Terms may be updated periodically alongside new software releases. The revision date at the top of the page indicates the latest active version.",
          ],
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <article className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-32 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        <header className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#71717a]">
            <span>v2.0.0</span>
            <span>{isIt ? "8 Dicembre 2026" : "December 8, 2026"}</span>
            <span>{isIt ? "Licenza MIT" : "MIT License"}</span>
          </div>
          <h1 className="font-heading text-[clamp(2.5rem,5vw,4.25rem)] font-bold tracking-[-0.04em] leading-[0.98] text-[#fafafa]">
            {isIt ? "Termini di Servizio" : "Terms of Service"}
          </h1>
          <p className="text-[15px] text-[#a1a1aa] leading-[1.6] max-w-[44ch]">
            {isIt
              ? "Condizioni d'uso per la piattaforma web Chrono e per l'applicazione desktop standalone."
              : "Terms of use for the Chrono web platform and standalone desktop application."}
          </p>
          <div className="flex flex-wrap items-center gap-5 pt-2 text-xs">
            <Link href="/privacy" className="min-h-[44px] inline-flex items-center text-[#fafafa] hover:underline">
              {isIt ? "Leggi l'Informativa sulla Privacy" : "Read Privacy Policy"}
            </Link>
            <Link href="/download" className="min-h-[44px] inline-flex items-center text-[#a1a1aa] hover:text-[#fafafa] transition-colors duration-150">
              {isIt ? "Download Desktop" : "Desktop Download"}
            </Link>
          </div>
        </header>

        <div className="lg:col-span-7 flex flex-col gap-12">
          {sections.map((sec) => (
            <section key={sec.title} className="flex flex-col gap-4">
              <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-[#fafafa]">
                {sec.title}
              </h2>
              {sec.paragraphs.map((p) => (
                <p key={p} className="text-[15px] text-[#a1a1aa] leading-[1.65] max-w-[65ch]">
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
