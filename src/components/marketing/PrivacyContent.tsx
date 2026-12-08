"use client";

import Link from "next/link";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useTranslation } from "@/i18n";

export function PrivacyContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const sections = isIt
    ? [
        {
          title: "1. Scopo del software e titolare del trattamento",
          paragraphs: [
            "Chrono è un software di project management e issue tracking progettato per team software e singoli sviluppatori. Permette di organizzare workspace, progetti, milestone, task e subtask, viste Kanban, matrice di Eisenhower, calendario, cronologia delle attività, sessioni Pomodoro, tracciamento abitudini e automazioni tramite assistente AI e server MCP.",
            "Il progetto è sviluppato e mantenuto da Cristiano Bleve (repository ufficiale su GitHub: github.com/cristianobleve/chrono). In caso di istanze self-hosted o aziendali, il titolare del trattamento dei dati ospitati su quell'istanza è il rispettivo gestore del server e del database Supabase collegato.",
          ],
        },
        {
          title: "2. Account e Autenticazione (incluso Google OAuth)",
          paragraphs: [
            "Quando effettui l'accesso con email e password oppure tramite Google OAuth attraverso Supabase Auth, Chrono riceve e tratta esclusivamente i dati necessari all'identificazione dell'account: indirizzo email, nome visualizzato, username, eventuale immagine profilo fornita dal provider e identificativo univoco dell'utente. Questi dati sono usati per gestire la sessione autenticata, l'appartenenza ai workspace e gli inviti tra membri. Non accediamo ad altri dati del tuo account Google (come Gmail, Drive o contatti).",
          ],
        },
        {
          title: "3. Dati operativi del Workspace e modalità Desktop locale",
          paragraphs: [
            "I contenuti creati dall'utente includono nomi e impostazioni dei workspace, progetti, descrizioni Markdown, milestone, link esterni, issue, subtask, priorità, scadenze, espressioni cron, tag, cartelle, liste personalizzate, abitudini, sessioni Pomodoro e cronologia delle modifiche.",
            "Nella versione desktop per Windows (basata su Tauri 2), Chrono opera in modalità locale senza richiedere alcun account online. Tutti i dati del workspace vengono salvati esclusivamente sul dispositivo dell'utente tramite database locale SQLite (chrono.db), Web Storage e IndexedDB per avatar e copertine. Nessun dato viene trasmesso a server esterni finché l'utente non sceglie volontariamente di collegare un'istanza Chrono o un database Supabase.",
          ],
        },
        {
          title: "4. Assistente AI, Chiavi API e Modelli Locali",
          paragraphs: [
            "Le chiavi API inserite dall'utente nelle impostazioni AI (come Gemini, OpenAI, Anthropic, DeepSeek, Mistral, OpenRouter o endpoint locali come Ollama) sono salvate localmente nelle preferenze dell'utente. Quando invii un prompt all'agente AI, il testo della richiesta e il contesto essenziale del workspace vengono inviati esclusivamente al provider o all'endpoint locale configurato. Per impostazione predefinita, l'esportazione dell'archivio .chrono.json esclude le chiavi API sensibili.",
          ],
        },
        {
          title: "5. Cookie, archiviazione locale e condivisione dati",
          paragraphs: [
            "Chrono utilizza esclusivamente cookie tecnici di autenticazione (prefisso sb- gestiti da Supabase SSR) e archiviazione locale del browser o della WebView per mantenere attiva la sessione di accesso, salvare le preferenze dell'interfaccia e garantire il funzionamento offline. Non vengono utilizzati cookie pubblicitari, pixel di tracciamento o reti di profilazione di terze parti.",
            "I dati non vengono mai venduti o ceduti a terzi per finalità commerciali. Nella modalità cloud opzionale, i dati del workspace sono archiviati su PostgreSQL gestito tramite Supabase e protetti da Row Level Security (RLS), in modo che siano accessibili soltanto ai membri autorizzati del workspace.",
          ],
        },
        {
          title: "6. Conservazione, portabilità e diritti GDPR",
          paragraphs: [
            "L'utente mantiene il pieno controllo sui propri dati in ogni momento. Puoi esportare l'intero workspace in formato portabile (.chrono.json) o Markdown (.md) dalla sezione Impostazioni > Database, spostare i dati liberamente tra versione Web e Desktop Standalone, spostare elementi nel Cestino o eliminarli definitivamente.",
            "In conformità con il GDPR, hai il diritto di richiedere l'accesso, la rettifica, l'esportazione o la cancellazione completa del tuo account e dei dati associati scrivendo al gestore dell'istanza Chrono utilizzata o aprendo una segnalazione sul repository ufficiale.",
          ],
        },
      ]
    : [
        {
          title: "1. Software purpose and data controller",
          paragraphs: [
            "Chrono is a project management and issue tracking software built for engineering teams and individual developers. It organizes workspaces, projects, milestones, tasks and subtasks, Kanban boards, Eisenhower matrices, calendars, activity logs, Pomodoro sessions, habit tracking, and AI or MCP automations.",
            "The project is developed and maintained by Cristiano Bleve (official GitHub repository: github.com/cristianobleve/chrono). For self-hosted or company instances, the data controller for data hosted on that instance is the operator of the server and connected Supabase database.",
          ],
        },
        {
          title: "2. Account and Authentication (including Google OAuth)",
          paragraphs: [
            "When signing in with email and password or via Google OAuth through Supabase Auth, Chrono processes only the information required to identify your account: email address, display name, username, optional profile avatar from the provider, and unique user identifier. We do not access any other Google account data such as Gmail, Drive, or contacts.",
          ],
        },
        {
          title: "3. Workspace data and standalone Desktop local mode",
          paragraphs: [
            "User-created content includes workspace names and settings, projects, Markdown descriptions, milestones, external links, issues, subtasks, priorities, due dates, cron expressions, labels, folders, custom lists, habits, Pomodoro sessions, and change history.",
            "In the Windows desktop release (built on Tauri 2), Chrono operates locally without requiring an online account. Workspace data is stored solely on your device in a local SQLite database (chrono.db), Web Storage, and IndexedDB for avatars and covers. No data is transmitted to external servers unless you explicitly connect a Chrono instance or Supabase project.",
          ],
        },
        {
          title: "4. AI Assistant, API keys, and local models",
          paragraphs: [
            "API keys entered in AI settings (such as Gemini, OpenAI, Anthropic, DeepSeek, Mistral, OpenRouter, or local endpoints like Ollama) are stored locally in user preferences. When you send a prompt to the AI agent, the request text and essential workspace context are sent exclusively to your configured provider or local endpoint. Exporting a .chrono.json archive excludes sensitive API keys by default.",
          ],
        },
        {
          title: "5. Cookies, local storage, and infrastructure providers",
          paragraphs: [
            "Chrono uses only strictly necessary authentication cookies (sb- prefix managed by Supabase SSR) and browser or WebView storage to keep your session active, persist preferences, and support offline usage. No advertising cookies, tracking pixels, or third-party profiling networks are used.",
            "Data is never sold or transferred to third parties for commercial purposes. In optional cloud mode, workspace data is stored on Supabase PostgreSQL protected by Row Level Security (RLS), ensuring access is restricted to authorized workspace members.",
          ],
        },
        {
          title: "6. Retention, portability, and GDPR rights",
          paragraphs: [
            "You retain full control over your data at all times. Export your entire workspace in portable (.chrono.json) or Markdown (.md) format from Settings > Database, move freely between Web and Desktop Standalone, or permanently delete items.",
            "Under GDPR, you have the right to request access, rectification, export, or complete deletion of your account and associated data by contacting your instance administrator or opening an issue on the official repository.",
          ],
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <article className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-20 md:py-32 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        <header className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#71717a]">
            <span>{isIt ? "8 Dicembre 2026" : "December 8, 2026"}</span>
            <span>GDPR, Google OAuth, SQLite</span>
          </div>
          <h1 className="font-heading text-[clamp(2.5rem,5vw,4.25rem)] font-bold tracking-[-0.04em] leading-[0.98] text-[#fafafa]">
            {isIt ? "Informativa sulla Privacy" : "Privacy Policy"}
          </h1>
          <p className="text-[15px] text-[#a1a1aa] leading-[1.6] max-w-[44ch]">
            {isIt
              ? "Come Chrono raccoglie, conserva e tratta i dati nella piattaforma web e nell'applicazione desktop standalone."
              : "How Chrono collects, stores, and processes data across the web platform and standalone desktop application."}
          </p>
          <div className="flex flex-wrap items-center gap-5 pt-2 text-xs">
            <Link href="/terms" className="min-h-[44px] inline-flex items-center text-[#fafafa] hover:underline">
              {isIt ? "Leggi i Termini di Servizio" : "Read Terms of Service"}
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
