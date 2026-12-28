"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { TreeRail } from "@/components/marketing/HairlinePrimitives";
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
  id: string;
  title: string;
  paragraphs: string[];
}

export function PrivacyContent() {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const consentCtx = useOptionalCookieConsent();
  const [activeId, setActiveId] = useState("consent");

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
          id: "s1",
          title: "1. Ambito del software e titolare del trattamento",
          paragraphs: [
            "Chrono 3.0.0 unifica gestione progetti, issue tracking, milestone, viste Kanban, matrice di Eisenhower, calendario, sessioni Pomodoro, workflow Nodes, gestione clienti e costi, insieme all'app desktop Windows standalone (chrono_desktop.exe) e al connettore locale Rust (chrono-connector su 127.0.0.1:4789).",
            "Il software e sviluppato e mantenuto da Cristiano Bleve (repository ufficiale github.com/cristianobleve/chrono). Per istanze self-hosted o aziendali, il titolare del trattamento e il rispettivo gestore del server e del progetto Supabase collegato.",
          ],
        },
        {
          id: "s2",
          title: "2. Account, Passkey e Autenticazione OAuth su richiesta",
          paragraphs: [
            "Quando accedi tramite email e password, Passkey WebAuthn o provider OAuth su richiesta, Chrono tratta esclusivamente indirizzo email, nome visualizzato, username e identificativo account. Le connessioni OAuth dei nodi (Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack, Discord e Fatture in Cloud) vengono cifrate lato server con AES-256-GCM.",
            "Le chiamate verso i provider esterni partono solo quando l'utente autorizza il collegamento o avvia esplicitamente un workflow.",
          ],
        },
        {
          id: "s3",
          title: "3. Dati del Workspace, Desktop Windows e SQLite locale",
          paragraphs: [
            "Nella distribuzione desktop per Windows, Chrono funziona in modalita locale offline senza account obbligatorio. Progetti, issue, milestone e cache media restano sul dispositivo dentro sqlite:chrono.db e IndexedDB.",
            "Nessun dato viene inviato a server esterni finche l'utente non abilita esplicitamente la modalita cloud o configura una destinazione remota.",
          ],
        },
        {
          id: "s4",
          title: "4. Assistente AI e Server SMTP custom",
          paragraphs: [
            "Le chiavi API configurate dall'utente per modelli AI e le credenziali SMTP personalizzate (TLS o STARTTLS) vengono utilizzate solo su azione esplicita e cifrate lato server prima della persistenza.",
          ],
        },
        {
          id: "s5",
          title: "5. Modello GDPR per cookie e blocco preventivo",
          paragraphs: [
            "Prima di una scelta esplicita restano attivi esclusivamente i cookie di sessione tecnica (sb-*), la registrazione del consenso (chrono_cookie_consent_v1) e lo storage indispensabile per far funzionare l'app.",
            "Preferenze interfaccia, diagnostica opzionale e risorse di terze parti restano bloccate fino al consenso e possono essere modificate o revocate in qualunque momento da questa pagina o dal footer.",
          ],
        },
        {
          id: "s6",
          title: "6. Portabilita, conservazione e diritti GDPR",
          paragraphs: [
            "Puoi esportare in qualsiasi momento il workspace in formato portabile (.chrono.json, privo di segreti sensibili) o Markdown dalla sezione Impostazioni > Dati e Backup, oppure richiedere accesso, rettifica e cancellazione definitiva dei dati.",
          ],
        },
      ]
    : [
        {
          id: "s1",
          title: "1. Software scope and data controller",
          paragraphs: [
            "Chrono 3.0.0 unifies project management, issue tracking, milestones, Kanban boards, Eisenhower matrix, calendar, Pomodoro sessions, Nodes workflows, and client/cost ledgers alongside the standalone Windows desktop app (chrono_desktop.exe) and local Rust connector (127.0.0.1:4789).",
            "The software is developed and maintained by Cristiano Bleve (github.com/cristianobleve/chrono). For self-hosted or organization deployments, the data controller is the operator running that server and Supabase database.",
          ],
        },
        {
          id: "s2",
          title: "2. Accounts, Passkeys, and on-demand OAuth",
          paragraphs: [
            "When authenticating via email and password, WebAuthn Passkeys, or on-demand OAuth providers, Chrono processes only email, display name, username, and account identifier. Workflow OAuth credentials (Google, Vercel, GitHub, GitLab, Linear, Notion, Supabase, Slack, Discord, Fatture in Cloud) are encrypted server-side using AES-256-GCM.",
            "External requests occur only when explicitly triggered by the user or an enabled workflow.",
          ],
        },
        {
          id: "s3",
          title: "3. Workspace data, Windows Desktop, and local SQLite",
          paragraphs: [
            "On Windows Desktop, Chrono runs locally offline without requiring an online account. Workspace records stay on disk inside sqlite:chrono.db and IndexedDB.",
            "Zero workspace payloads leave your device unless you explicitly switch to Cloud mode or connect remote endpoints.",
          ],
        },
        {
          id: "s4",
          title: "4. AI Assistant and custom SMTP",
          paragraphs: [
            "User-supplied AI keys and custom TLS/STARTTLS SMTP credentials are encrypted server-side before storage and invoked strictly on explicit command.",
          ],
        },
        {
          id: "s5",
          title: "5. GDPR pre-emptive blocking model",
          paragraphs: [
            "Prior to explicit user consent, only strictly necessary authentication cookies (sb-*), consent persistence (chrono_cookie_consent_v1), and essential app state remain active.",
            "Preferences, optional diagnostics, and external media/CDN requests remain blocked until granted and can be revoked anytime from this page or from the footer.",
          ],
        },
        {
          id: "s6",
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

  const railItems = [
    { id: "consent", label: isIt ? "Consenso attivo" : "Live consent" },
    ...sections.map((s) => ({ id: s.id, label: s.title })),
    { id: "registry", label: isIt ? "Registro chiavi" : "Key registry" },
  ];

  return (
    <MarketingChrome fullBleed>
      <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block sticky top-[78px]">
          <TreeRail
            items={railItems}
            activeId={activeId}
            onSelect={setActiveId}
            title="Privacy"
          />
        </aside>

        <article className="w-full max-w-3xl flex flex-col gap-11 min-w-0">
          <header className="flex flex-col gap-4 border-b border-black/[0.08] pb-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-neutral-500">
              <span>Chrono v3.0.0</span>
              <span>{isIt ? "Aggiornamento Dicembre 2026" : "Updated December 2026"}</span>
              <span>GDPR</span>
            </div>

            <h1 className="hl-rise text-[clamp(1.85rem,3.6vw,2.5rem)] font-medium tracking-[-0.03em] leading-[1.12] text-[#0a0a0a]">
              {isIt ? "Informativa Privacy e Cookie" : "Privacy and Cookie Policy"}
            </h1>

            <p className="text-[15.5px] text-neutral-600 leading-[1.6]">
              {isIt
                ? "Come Chrono gestisce autenticazione, database locale SQLite, connettori Nodes OAuth e preferenze granulari su cookie e archiviazione."
                : "How Chrono handles authentication, local SQLite persistence, OAuth workflow connectors, and granular cookie and storage preferences."}
            </p>
          </header>

          {/* Sober Monochrome Consent Controls */}
          <section
            id="consent"
            onMouseEnter={() => setActiveId("consent")}
            aria-labelledby="privacy-live-consent-heading"
            className="scroll-mt-24 border-b border-black/[0.08] pb-9 flex flex-col gap-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
              <h2
                id="privacy-live-consent-heading"
                className="text-[17px] font-medium tracking-[-0.015em] text-[#0a0a0a]"
              >
                {isIt ? "Stato consenso in questo browser" : "Consent status in this browser"}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-neutral-500">
                <span className="text-[#0a0a0a] font-medium">{statusLabel}</span>
                {formattedUpdatedAt && <span>{formattedUpdatedAt}</span>}
              </div>
            </div>

            <dl className="border-t border-black/[0.08]">
              {CONSENT_CATEGORY_ORDER.map((catId) => {
                const meta = CHRONO_PRIVACY_CATEGORIES[catId];
                const active =
                  catId === "necessary" ||
                  Boolean(activeConsent.hasResponded && activeConsent.categories[catId]);
                return (
                  <div
                    key={catId}
                    className="py-3 border-b border-black/[0.08] flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5"
                  >
                    <dt className="text-[14px] font-medium text-[#0a0a0a]">
                      {isIt ? meta.titleIt : meta.titleEn}
                    </dt>
                    <dd className="text-xs font-mono text-neutral-500">
                      {active ? (isIt ? "Attivo" : "Active") : isIt ? "Bloccato" : "Blocked"}
                    </dd>
                  </div>
                );
              })}
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <CookieSettingsTrigger
                variant="button"
                tone="light"
                showStatus={false}
                label={isIt ? "Modifica preferenze cookie" : "Manage cookie preferences"}
              />

              {hasOptionalConsent && (
                <button
                  type="button"
                  onClick={handleDirectRevoke}
                  className="min-h-[44px] sm:min-h-[38px] px-4 rounded-[8px] border border-neutral-200 hover:border-[#0a0a0a] bg-white text-[12.5px] font-medium text-[#0a0a0a] inline-flex items-center gap-2 cursor-pointer hl-press"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isIt ? "Revoca non essenziali" : "Revoke non-essential"}</span>
                </button>
              )}
            </div>

            {revokeFeedback && (
              <p role="status" aria-live="polite" className="text-xs text-[#0a0a0a]">
                {revokeFeedback}
              </p>
            )}
          </section>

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

          <section
            id="registry"
            onMouseEnter={() => setActiveId("registry")}
            aria-labelledby="privacy-table-heading"
            className="scroll-mt-24 flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <h2
                id="privacy-table-heading"
                className="text-[18px] font-medium tracking-[-0.02em] text-[#0a0a0a]"
              >
                {isIt ? "Registro completo chiavi e cookie" : "Complete key and cookie registry"}
              </h2>
              <p className="text-[14px] text-neutral-500 leading-[1.6]">
                {isIt
                  ? "Dettaglio di tutte le chiavi effettivamente utilizzate dall'applicazione web e desktop."
                  : "Every cookie and local storage key actively used across web and desktop builds."}
              </p>
            </div>

            <div className="w-full overflow-x-auto border-t border-black/[0.08]">
              <table className="w-full text-left border-collapse text-[13px] min-w-[560px] md:min-w-0">
                <thead>
                  <tr className="border-b border-black/[0.08] text-neutral-500">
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
                    <tr key={`${row.provider}-${row.keyName}`} className="border-b border-black/[0.08] align-top">
                      <td className="py-3.5 pr-3 font-mono text-xs text-[#0a0a0a] break-words">
                        {row.keyName}
                      </td>
                      <td className="py-3.5 px-3 text-neutral-700 leading-[1.5]">
                        {row.categoryLabel}
                      </td>
                      <td className="py-3.5 px-3 text-neutral-600 leading-[1.55]">
                        {row.purpose}
                      </td>
                      <td className="py-3.5 px-3 text-neutral-700 leading-[1.5]">
                        {row.provider}
                      </td>
                      <td className="py-3.5 pl-3 text-neutral-500 leading-[1.5]">
                        {row.retention}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <footer className="border-t border-black/[0.08] pt-7 flex flex-wrap items-center gap-6 text-[13px] font-medium text-neutral-500">
            <Link href="/terms" className="hl-footer-link min-h-[36px] inline-flex items-center">
              {isIt ? "Termini di Servizio" : "Terms of Service"}
            </Link>
            <Link href="/security" className="hl-footer-link min-h-[36px] inline-flex items-center">
              {isIt ? "Sicurezza" : "Security"}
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
