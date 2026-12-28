"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { useOptionalCookieConsent } from "@/components/privacy/ConsentProvider";
import { CookieSettingsTrigger } from "@/components/privacy/CookieSettingsTrigger";
import { useTranslation } from "@/i18n";
import {
  CHRONO_PRIVACY_CATEGORIES,
  CHRONO_PRIVACY_SERVICES,
  CONSENT_CHANGED_EVENT,
  CONSENT_CATEGORY_ORDER,
  createDefaultConsentState,
  getConsentState,
  isServiceActive,
  revokeConsent,
  type ConsentState,
} from "@/lib/privacy/consent";

interface PrivacySection {
  title: string;
  paragraphs: string[];
}

export function PrivacyContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const consentCtx = useOptionalCookieConsent();

  const [fallbackConsent, setFallbackConsent] = useState<ConsentState>(() =>
    createDefaultConsentState()
  );
  const [fallbackHydrated, setFallbackHydrated] = useState(false);
  const [revokeFeedback, setRevokeFeedback] = useState<string>("");

  useEffect(() => {
    if (consentCtx) return;
    setFallbackConsent(getConsentState());
    setFallbackHydrated(true);

    const onConsentChange = (event: Event) => {
      const custom = event as CustomEvent<ConsentState>;
      setFallbackConsent(custom.detail ?? getConsentState());
    };
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
  }, [consentCtx]);

  const activeConsent = consentCtx ? consentCtx.consent : fallbackConsent;
  const isHydrated = consentCtx ? consentCtx.isHydrated : fallbackHydrated;

  const hasOptionalConsent =
    activeConsent.hasResponded &&
    (activeConsent.categories.preferences ||
      activeConsent.categories.analytics ||
      activeConsent.categories.third_party);

  const formattedUpdatedAt = (() => {
    if (!isHydrated || !activeConsent.updatedAt) return null;
    try {
      return new Intl.DateTimeFormat(isIt ? "it-IT" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(activeConsent.updatedAt));
    } catch {
      return activeConsent.updatedAt;
    }
  })();

  const statusLabel = !isHydrated
    ? isIt
      ? "Verifica stato"
      : "Checking status"
    : !activeConsent.hasResponded
      ? isIt
        ? "In attesa di scelta"
        : "Pending choice"
      : hasOptionalConsent
        ? isIt
          ? "Consenso personalizzato"
          : "Custom consent"
        : isIt
          ? "Solo necessari"
          : "Strictly necessary only";

  const handleDirectRevoke = () => {
    if (consentCtx) {
      consentCtx.revokeAll({ reopenBanner: false });
    } else {
      const next = revokeConsent({ reopenBanner: false });
      setFallbackConsent(next);
    }
    setRevokeFeedback(
      isIt
        ? "Consensi opzionali revocati. Le chiavi non essenziali sono state rimosse."
        : "Optional consents revoked. Non-essential keys cleared."
    );
  };

  const sections: PrivacySection[] = isIt
    ? [
        {
          title: "1. Ambito del software e titolare del trattamento",
          paragraphs: [
            "Chrono 3.0.0 unifica gestione progetti, issue tracking, milestone, viste Kanban, matrice di Eisenhower, calendario, sessioni Pomodoro, workflow Nodes, gestione clienti e costi, insieme all'app desktop Windows standalone (chrono_desktop.exe) e al connettore locale Rust (chrono-connector su 127.0.0.1:4789).",
            "Il software e sviluppato e mantenuto da Cristiano Bleve (repository ufficiale github.com/cristianobleve/chrono). Per istanze self-hosted o aziendali, il titolare del trattamento e il rispettivo gestore del server e del progetto Supabase collegato.",
          ],
        },
        {
          title: "2. Account, Passkey e Autenticazione OAuth su richiesta",
          paragraphs: [
            "Quando accedi tramite email e password, Passkey WebAuthn o provider OAuth su richiesta, Chrono tratta esclusivamente indirizzo email, nome visualizzato, username e identificativo account. Le connessioni OAuth dei nodi (Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack, Discord e Fatture in Cloud) vengono cifrate lato server con AES-256-GCM.",
            "Le chiamate verso i provider esterni partono solo quando l'utente autorizza il collegamento o avvia esplicitamente un workflow.",
          ],
        },
        {
          title: "3. Dati del Workspace, Desktop Windows e SQLite locale",
          paragraphs: [
            "Nella distribuzione desktop per Windows, Chrono funziona in modalita locale offline senza account obbligatorio. Progetti, issue, milestone e cache media restano sul dispositivo dentro sqlite:chrono.db e IndexedDB.",
            "Nessun dato viene inviato a server esterni finche l'utente non abilita esplicitamente la modalita cloud o configura una destinazione remota.",
          ],
        },
        {
          title: "4. Assistente AI e Server SMTP custom",
          paragraphs: [
            "Le chiavi API configurate dall'utente per modelli AI e le credenziali SMTP personalizzate (TLS o STARTTLS) vengono utilizzate solo su azione esplicita e cifrate lato server prima della persistenza.",
          ],
        },
        {
          title: "5. Modello GDPR per cookie e blocco preventivo",
          paragraphs: [
            "Prima di una scelta esplicita restano attivi esclusivamente i cookie di sessione tecnica (sb-*), la registrazione del consenso (chrono_cookie_consent_v1) e lo storage indispensabile per far funzionare l'app.",
            "Preferenze interfaccia, diagnostica opzionale e risorse di terze parti restano bloccate fino al consenso e possono essere modificate o revocate in qualunque momento da questa pagina o dal footer.",
          ],
        },
        {
          title: "6. Portabilita, conservazione e diritti GDPR",
          paragraphs: [
            "Puoi esportare in qualsiasi momento il workspace in formato portabile (.chrono.json, privo di segreti sensibili) o Markdown dalla sezione Impostazioni > Dati e Backup, oppure richiedere accesso, rettifica e cancellazione definitiva dei dati.",
          ],
        },
      ]
    : [
        {
          title: "1. Software scope and data controller",
          paragraphs: [
            "Chrono 3.0.0 unifies project management, issue tracking, milestones, Kanban boards, Eisenhower matrix, calendar, Pomodoro sessions, Nodes workflows, and client/cost ledgers alongside the standalone Windows desktop app (chrono_desktop.exe) and local Rust connector (127.0.0.1:4789).",
            "The software is developed and maintained by Cristiano Bleve (github.com/cristianobleve/chrono). For self-hosted or organization deployments, the data controller is the operator running that server and Supabase database.",
          ],
        },
        {
          title: "2. Accounts, Passkeys, and on-demand OAuth",
          paragraphs: [
            "When authenticating via email and password, WebAuthn Passkeys, or on-demand OAuth providers, Chrono processes only email, display name, username, and account identifier. Workflow OAuth credentials (Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack, Discord, Fatture in Cloud) are encrypted server-side using AES-256-GCM.",
            "External requests occur only when explicitly triggered by the user or an enabled workflow.",
          ],
        },
        {
          title: "3. Workspace data, Windows Desktop, and local SQLite",
          paragraphs: [
            "On Windows Desktop, Chrono runs locally offline without requiring an online account. Workspace records stay on disk inside sqlite:chrono.db and IndexedDB.",
            "Zero workspace payloads leave your device unless you explicitly switch to Cloud mode or connect remote endpoints.",
          ],
        },
        {
          title: "4. AI Assistant and custom SMTP",
          paragraphs: [
            "User-supplied AI keys and custom TLS/STARTTLS SMTP credentials are encrypted server-side before storage and invoked strictly on explicit command.",
          ],
        },
        {
          title: "5. GDPR pre-emptive blocking model",
          paragraphs: [
            "Prior to explicit user consent, only strictly necessary authentication cookies (sb-*), consent persistence (chrono_cookie_consent_v1), and essential app state remain active.",
            "Preferences, optional diagnostics, and external media/CDN requests remain blocked until granted and can be revoked anytime from this page or from the footer.",
          ],
        },
        {
          title: "6. Portability, retention, and GDPR rights",
          paragraphs: [
            "Export your workspace anytime in portable .chrono.json format (excluding sensitive keys by default) or Markdown from Settings > Data and Backup, or request access, correction, or complete deletion.",
          ],
        },
      ];

  const flattenedKeyRows = CHRONO_PRIVACY_SERVICES.flatMap((service) => {
    const categoryMeta = CHRONO_PRIVACY_CATEGORIES[service.category];
    const active = isServiceActive(service, activeConsent);
    return service.storageKeys.map((keyName) => ({
      keyName,
      categoryLabel: isIt ? categoryMeta.titleIt : categoryMeta.titleEn,
      purpose: isIt ? service.purposeIt : service.purposeEn,
      provider: service.provider,
      retention: isIt ? service.retentionIt : service.retentionEn,
      statusText: active ? (isIt ? "Attivo" : "Active") : isIt ? "Bloccato" : "Blocked",
    }));
  });

  return (
    <MarketingChrome fullBleed>
      <div className="w-full bg-[#09090b] text-zinc-100">
        <article className="w-full max-w-3xl mx-auto px-6 py-16 md:py-24 flex flex-col gap-12">
          {/* Document Header */}
          <header className="flex flex-col gap-5 border-b border-zinc-800 pb-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-zinc-400">
              <span>Chrono v3.0.0</span>
              <span>{isIt ? "Aggiornamento Dicembre 2026" : "Updated December 2026"}</span>
              <span>GDPR</span>
            </div>

            <h1 className="rw-font-display text-[clamp(2rem,4.5vw,3.25rem)] font-semibold tracking-[-0.02em] leading-[1.08] text-zinc-50">
              {isIt ? "Informativa Privacy e Cookie" : "Privacy and Cookie Policy"}
            </h1>

            <p className="text-[16px] text-zinc-400 leading-[1.6]">
              {isIt
                ? "Come Chrono gestisce autenticazione, database locale SQLite, connettori Nodes OAuth e preferenze granulari su cookie e archiviazione."
                : "How Chrono handles authentication, local SQLite persistence, OAuth workflow connectors, and granular cookie and storage preferences."}
            </p>
          </header>

          {/* Sober Monochrome Consent Controls */}
          <section aria-labelledby="privacy-live-consent-heading" className="border-b border-zinc-800 pb-10 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
              <h2
                id="privacy-live-consent-heading"
                className="rw-font-display text-lg font-semibold tracking-[-0.015em] leading-[1.2] text-zinc-100"
              >
                {isIt ? "Stato consenso in questo browser" : "Consent status in this browser"}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-zinc-400">
                <span className="text-zinc-100">{statusLabel}</span>
                {formattedUpdatedAt && <span>{formattedUpdatedAt}</span>}
              </div>
            </div>

            <dl className="border-t border-zinc-800">
              {CONSENT_CATEGORY_ORDER.map((catId) => {
                const meta = CHRONO_PRIVACY_CATEGORIES[catId];
                const active =
                  catId === "necessary" ||
                  Boolean(activeConsent.hasResponded && activeConsent.categories[catId]);
                return (
                  <div
                    key={catId}
                    className="py-3.5 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5"
                  >
                    <dt className="text-sm font-medium text-zinc-200">
                      {isIt ? meta.titleIt : meta.titleEn}
                    </dt>
                    <dd className="text-xs font-mono text-zinc-400">
                      {active ? (isIt ? "Attivo" : "Active") : isIt ? "Bloccato" : "Blocked"}
                    </dd>
                  </div>
                );
              })}
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <CookieSettingsTrigger
                variant="button"
                showStatus={false}
                label={isIt ? "Modifica preferenze cookie" : "Manage cookie preferences"}
              />

              {hasOptionalConsent && (
                <button
                  type="button"
                  onClick={handleDirectRevoke}
                  className="min-h-[44px] sm:min-h-[38px] px-4 rounded-[4px] border border-zinc-700 hover:border-zinc-500 bg-transparent text-[12.5px] font-medium text-zinc-200 hover:text-zinc-50 inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isIt ? "Revoca non essenziali" : "Revoke non-essential"}</span>
                </button>
              )}
            </div>

            {revokeFeedback && (
              <p role="status" aria-live="polite" className="text-xs text-zinc-200">
                {revokeFeedback}
              </p>
            )}
          </section>

          {/* Editorial Sections */}
          <div className="flex flex-col gap-10">
            {sections.map((sec) => (
              <section key={sec.title} className="flex flex-col gap-3 border-b border-zinc-800 pb-9">
                <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] leading-[1.2] text-zinc-100">
                  {sec.title}
                </h2>
                {sec.paragraphs.map((p) => (
                  <p key={p} className="text-[15.5px] text-zinc-400 leading-[1.65]">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>

          {/* Flat HTML Registry Table */}
          <section aria-labelledby="privacy-table-heading" className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h2
                id="privacy-table-heading"
                className="rw-font-display text-xl font-semibold tracking-[-0.02em] leading-[1.2] text-zinc-100"
              >
                {isIt ? "Registro completo chiavi e cookie" : "Complete key and cookie registry"}
              </h2>
              <p className="text-[14.5px] text-zinc-400 leading-[1.6]">
                {isIt
                  ? "Dettaglio di tutte le chiavi effettivamente utilizzate dall'applicazione web e desktop."
                  : "Every cookie and local storage key actively used across web and desktop builds."}
              </p>
            </div>

            <div className="w-full overflow-x-auto border-t border-zinc-800">
              <table className="w-full text-left border-collapse text-[13px] min-w-[560px] md:min-w-0">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400">
                    <th scope="col" className="py-3 pr-3 font-medium w-[22%]">
                      {isIt ? "Nome chiave" : "Key name"}
                    </th>
                    <th scope="col" className="py-3 px-3 font-medium w-[17%]">
                      {isIt ? "Categoria" : "Category"}
                    </th>
                    <th scope="col" className="py-3 px-3 font-medium w-[29%]">
                      {isIt ? "Finalita" : "Purpose"}
                    </th>
                    <th scope="col" className="py-3 px-3 font-medium w-[16%]">
                      {isIt ? "Fornitore" : "Provider"}
                    </th>
                    <th scope="col" className="py-3 pl-3 font-medium w-[16%]">
                      {isIt ? "Durata" : "Retention"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {flattenedKeyRows.map((row) => (
                    <tr key={`${row.provider}-${row.keyName}`} className="border-b border-zinc-800 align-top">
                      <td className="py-3.5 pr-3 font-mono text-xs text-zinc-100 break-words">
                        {row.keyName}
                      </td>
                      <td className="py-3.5 px-3 text-zinc-300 leading-[1.5]">
                        {row.categoryLabel}
                      </td>
                      <td className="py-3.5 px-3 text-zinc-400 leading-[1.55]">
                        {row.purpose}
                      </td>
                      <td className="py-3.5 px-3 text-zinc-300 leading-[1.5]">
                        {row.provider}
                      </td>
                      <td className="py-3.5 pl-3 text-zinc-400 leading-[1.5]">
                        {row.retention}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <footer className="border-t border-zinc-800 pt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-zinc-400">
            <Link href="/terms" className="min-h-[44px] inline-flex items-center hover:text-zinc-100">
              {isIt ? "Termini di Servizio" : "Terms of Service"}
            </Link>
            <Link href="/security" className="min-h-[44px] inline-flex items-center hover:text-zinc-100">
              {isIt ? "Sicurezza" : "Security"}
            </Link>
            <Link href="/" className="min-h-[44px] inline-flex items-center hover:text-zinc-100">
              {isIt ? "Torna alla home" : "Back to home"}
            </Link>
          </footer>
        </article>
      </div>
    </MarketingChrome>
  );
}
