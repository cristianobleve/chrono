import React from "react";
import Link from "next/link";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";

export const metadata = {
  title: "Informativa sulla Privacy - Chrono",
  description:
    "Informativa completa sul trattamento dei dati personali, autenticazione Google OAuth, archiviazione locale SQLite, sincronizzazione Supabase e utilizzo delle chiavi AI in Chrono.",
};

export default function PrivacyPage() {
  return (
    <MarketingChrome>
      <article className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-20 text-left flex flex-col gap-10">
        <header className="flex flex-col gap-3 border-b border-white/[0.08] pb-8">
          <div className="flex items-center gap-2.5">
            <span className="squircle-badge bg-[#16161b] border border-white/[0.1] px-2.5 py-1 text-[11px] font-mono text-zinc-300">
              Ultimo aggiornamento: 8 Dicembre 2026
            </span>
          </div>
          <h1 className="font-heading text-[clamp(1.85rem,3.4vw,2.6rem)] font-semibold tracking-[-0.03em] text-white leading-[1.1]">
            Informativa sulla Privacy
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed max-w-2xl">
            Questa informativa descrive come Chrono raccoglie, conserva e tratta i dati nella piattaforma web e nell'applicazione desktop standalone per la gestione di progetti, issue, milestone, abitudini e flussi di lavoro tecnici.
          </p>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">1. Scopo del software e titolare del trattamento</h2>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Chrono è un software di project management e issue tracking progettato per team software e singoli sviluppatori. Permette di organizzare workspace, progetti, milestone, task e subtask, viste Kanban, matrice di Eisenhower, calendario, cronologia delle attività, sessioni Pomodoro, tracciamento abitudini e automazioni tramite assistente AI e server MCP.
          </p>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Il progetto è sviluppato e mantenuto da Cristiano Bleve (repository ufficiale su GitHub: github.com/cristianobleve/chrono). In caso di istanze self-hosted o aziendali, il titolare del trattamento dei dati ospitati su quell'istanza è il rispettivo gestore del server e del database Supabase collegato.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">2. Dati raccolti e modalità di trattamento</h2>
          <div className="squircle-card p-5 sm:p-6 flex flex-col gap-4 text-sm text-zinc-300 leading-relaxed">
            <div>
              <h3 className="font-semibold text-white mb-1">2.1 Account e Autenticazione (incluso Google OAuth)</h3>
              <p className="text-zinc-400">
                Quando effettui l'accesso con email e password oppure tramite Google OAuth attraverso Supabase Auth, Chrono riceve e tratta esclusivamente i dati necessari all'identificazione dell'account: indirizzo email, nome visualizzato, username, eventuale immagine profilo fornita dal provider e identificativo univoco dell'utente. Questi dati sono usati per gestire la sessione autenticata, l'appartenenza ai workspace e gli inviti tra membri. Non accediamo ad altri dati del tuo account Google (come Gmail, Drive o contatti).
              </p>
            </div>
            <div className="border-t border-white/[0.06] pt-4">
              <h3 className="font-semibold text-white mb-1">2.2 Dati operativi del Workspace</h3>
              <p className="text-zinc-400">
                I contenuti creati dall'utente includono nomi e impostazioni dei workspace, progetti, descrizioni Markdown, milestone, link esterni, issue, subtask, priorità, scadenze, espressioni cron, tag, cartelle, liste personalizzate, abitudini, sessioni Pomodoro e cronologia delle modifiche.
              </p>
            </div>
            <div className="border-t border-white/[0.06] pt-4">
              <h3 className="font-semibold text-white mb-1">2.3 Applicazione Desktop Standalone (Modalità Locale)</h3>
              <p className="text-zinc-400">
                Nella versione desktop per Windows (basata su Tauri 2), Chrono opera in modalità locale senza richiedere alcun account online. Tutti i dati del workspace vengono salvati esclusivamente sul dispositivo dell'utente tramite database locale SQLite (chrono.db), Web Storage e IndexedDB per avatar e copertine. Nessun dato viene trasmesso a server esterni finché l'utente non sceglie volontariamente di collegare un'istanza Chrono o un database Supabase.
              </p>
            </div>
            <div className="border-t border-white/[0.06] pt-4">
              <h3 className="font-semibold text-white mb-1">2.4 Assistente AI, Chiavi API e Modelli Locali</h3>
              <p className="text-zinc-400">
                Le chiavi API inserite dall'utente nelle impostazioni AI (come Gemini, OpenAI, Anthropic, DeepSeek, Mistral, OpenRouter o endpoint locali come Ollama) sono salvate localmente nelle preferenze dell'utente. Quando invii un prompt all'agente AI, il testo della richiesta e il contesto essenziale del workspace (elenco progetti e issue attive) vengono inviati esclusivamente al provider o all'endpoint locale configurato. Per impostazione predefinita, l'esportazione dell'archivio .chrono.json esclude le chiavi API sensibili.
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">3. Cookie, archiviazione locale e telemetria</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Chrono utilizza esclusivamente cookie tecnici di autenticazione (prefisso sb- gestiti da Supabase SSR) e archiviazione locale del browser o della WebView (localStorage, sessionStorage, IndexedDB e SQLite) per mantenere attiva la sessione di accesso, salvare le preferenze dell'interfaccia (lingua, tema, vista iniziale) e garantire il funzionamento offline. Non vengono utilizzati cookie pubblicitari, pixel di tracciamento o reti di profilazione di terze parti.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">4. Condivisione dei dati e fornitori infrastrutturali</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            I dati non vengono mai venduti o ceduti a terzi per finalità commerciali. Nella modalità cloud opzionale, i dati del workspace sono archiviati su PostgreSQL gestito tramite Supabase e protetti da Row Level Security (RLS), in modo che siano accessibili soltanto ai membri autorizzati del workspace. Quando l'utente invita altri collaboratori in un workspace, l'indirizzo email dell'invitato viene usato per inviare l'invito e verificare l'accesso.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-white">5. Conservazione, portabilità e diritti dell'utente</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            L'utente mantiene il pieno controllo sui propri dati in ogni momento. Puoi esportare l'intero workspace in formato portabile (.chrono.json) o Markdown (.md) dalla sezione Impostazioni &gt; Database, spostare i dati liberamente tra versione Web e Desktop Standalone, spostare elementi nel Cestino o eliminarli definitivamente.
          </p>
          <p className="text-sm text-zinc-400 leading-relaxed">
            In conformità con il GDPR, hai il diritto di richiedere l'accesso, la rettifica, l'esportazione o la cancellazione completa del tuo account e dei dati associati scrivendo al gestore dell'istanza Chrono utilizzata o aprendo una segnalazione sul repository ufficiale.
          </p>
        </section>

        <footer className="pt-6 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-4">
            <Link href="/terms" className="text-zinc-200 hover:text-white transition-colors">
              Termini di Servizio
            </Link>
            <Link href="/security" className="hover:text-white transition-colors">
              Sicurezza
            </Link>
            <Link href="/login" className="hover:text-white transition-colors">
              Accedi a Chrono
            </Link>
          </div>
          <span>Chrono Platform</span>
        </footer>
      </article>
    </MarketingChrome>
  );
}
