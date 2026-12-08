import React from "react";
import Link from "next/link";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";

export const metadata = {
  title: "Termini di Servizio - Chrono",
  description:
    "Termini e condizioni d'uso per la piattaforma web e l'applicazione desktop standalone Chrono.",
};

export default function TermsPage() {
  return (
    <MarketingChrome>
      <article className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-20 text-left flex flex-col gap-10">
        <header className="flex flex-col gap-3 border-b border-white/[0.08] pb-8">
          <div className="flex items-center gap-2.5">
            <span className="squircle-badge bg-[#16161b] border border-white/[0.1] px-2.5 py-1 text-[11px] font-mono text-zinc-300">
              Versione 2.0.0 · 8 Dicembre 2026
            </span>
          </div>
          <h1 className="font-heading text-[clamp(1.85rem,3.4vw,2.6rem)] font-semibold tracking-[-0.03em] text-white leading-[1.1]">
            Termini di Servizio
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed max-w-2xl">
            L'accesso e l'utilizzo della piattaforma web Chrono e del client desktop standalone implicano l'accettazione dei presenti Termini di Servizio.
          </p>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">1. Descrizione del servizio</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Chrono è una suite operativa per la pianificazione tecnica, il monitoraggio di issue e progetti, la gestione di milestone e scadenze, il tracciamento di abitudini e sessioni di lavoro Pomodoro, l'importazione ed esportazione di specifiche in Markdown o archivi JSON e l'automazione assistita tramite modelli AI e protocollo MCP (Model Context Protocol).
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">2. Account, accesso Google OAuth e ruoli del Workspace</h2>
          <div className="squircle-card p-5 sm:p-6 flex flex-col gap-3 text-sm text-zinc-400 leading-relaxed">
            <p>
              Per utilizzare le funzionalità cloud collaborative è necessario autenticarsi tramite email/password o provider OAuth supportati (come Google). Sei responsabile della riservatezza delle tue credenziali di accesso e delle attività svolte attraverso il tuo account.
            </p>
            <p>
              All'interno dei workspace cloud, l'accesso ai dati è regolato dai ruoli assegnati (owner, admin, member, guest). Gli amministratori del workspace possono invitare o rimuovere membri e gestire le impostazioni condivise del team.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">3. Proprietà dei contenuti e portabilità</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Tutti i progetti, le issue, i documenti Markdown, le immagini e gli archivi creati o importati in Chrono restano di esclusiva proprietà dell'utente o della sua organizzazione. Chrono non rivendica alcun diritto di proprietà intellettuale sui contenuti inseriti dall'utente.
          </p>
          <p className="text-sm text-zinc-400 leading-relaxed">
            L'utente è responsabile di effettuare copie di sicurezza periodiche dei propri workspace locali, utilizzando la funzione integrata di esportazione in archivio .chrono.json o Markdown dalla sezione Database.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">4. Integrazioni AI di terze parti e uso consentito</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Le funzionalità di Chrono Agent possono connettersi a modelli locali (es. Ollama) oppure a servizi AI esterni configurati con chiavi API fornite dall'utente. Eventuali costi di utilizzo, limiti di quota o termini contrattuali dei rispettivi provider AI restano a carico dell'utente.
          </p>
          <p className="text-sm text-zinc-400 leading-relaxed">
            È vietato utilizzare Chrono o le sue API per attività illecite, distribuzione di malware, tentativi di accesso non autorizzato a workspace altrui, aggiramento delle regole di sicurezza o sovraccarico intenzionale dell'infrastruttura.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">5. Licenza open source, software desktop e limitazione di responsabilità</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Il codice sorgente di Chrono è distribuito sotto licenza MIT. I pacchetti desktop ufficiali per Windows (installer NSIS, eseguibile portatile e pacchetto MSI) sono pubblicati su GitHub Releases con relativi checksum SHA256 per la verifica di integrità prima dell'esecuzione.
          </p>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Il software e il servizio vengono forniti nello stato in cui si trovano ("as is"), senza garanzie implicite o esplicite di continuità ininterrotta o idoneità a uno scopo specifico. Nei limiti massimi consentiti dalla legge applicabile, gli autori e i contributori non rispondono di perdite di dati, interruzioni operative o danni indiretti derivanti dall'uso del software.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">6. Modifiche ai termini</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            I presenti Termini possono essere aggiornati periodicamente in concomitanza con nuove release del software. La data di revisione in cima alla pagina indica l'ultima versione valida.
          </p>
        </section>

        <footer className="pt-6 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="text-zinc-200 hover:text-white transition-colors">
              Informativa sulla Privacy
            </Link>
            <Link href="/download" className="hover:text-white transition-colors">
              Download Desktop
            </Link>
            <Link href="/login" className="hover:text-white transition-colors">
              Accedi a Chrono
            </Link>
          </div>
          <span>Licenza MIT · Chrono Platform</span>
        </footer>
      </article>
    </MarketingChrome>
  );
}
