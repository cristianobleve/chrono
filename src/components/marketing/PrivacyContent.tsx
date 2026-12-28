"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Lock, RotateCcw, ShieldCheck } from "lucide-react";
import "@/components/rework/tokens.css";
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
import { cn } from "@/lib/utils";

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
      ? "Verifica in corso"
      : "Checking status"
    : !activeConsent.hasResponded
      ? isIt
        ? "In attesa di scelta"
        : "Pending choice"
      : hasOptionalConsent
        ? isIt
          ? "Consenso personalizzato attivo"
          : "Custom consent active"
        : isIt
          ? "Solo cookie necessari"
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
        ? "Consensi opzionali revocati. Preferenze non essenziali e cookie facoltativi rimossi."
        : "Optional consents revoked. Non-essential preferences and optional cookies cleared."
    );
  };

  const sections: PrivacySection[] = isIt
    ? [
        {
          title: "1. Ambito del software v3.0.0 e titolare del trattamento",
          paragraphs: [
            "Chrono 3.0.0 unifica gestione progetti, issue tracking, milestone, viste Kanban, matrice di Eisenhower, calendario, sessioni Pomodoro, workflow Nodes, gestione clienti e costi, insieme all'applicazione desktop Windows standalone (chrono_desktop.exe) e al connettore locale Rust (chrono-connector su 127.0.0.1:4789).",
            "Il software è sviluppato e mantenuto da Cristiano Bleve (repository ufficiale: github.com/cristianobleve/chrono). Per istanze self-hosted o aziendali, il titolare del trattamento dei dati archiviati su quell'istanza è il rispettivo gestore del server e del progetto Supabase collegato.",
          ],
        },
        {
          title: "2. Account, Passkey e Autenticazione OAuth su richiesta",
          paragraphs: [
            "Quando accedi tramite email e password, Passkey WebAuthn o provider OAuth su richiesta (Google, GitHub o Discord tramite Supabase Auth), Chrono tratta solo i dati essenziali all'identificazione: indirizzo email, nome visualizzato, username, eventuale avatar fornito dal provider e identificativo univoco account.",
            "Le chiamate verso i provider OAuth partono esclusivamente quando scegli esplicitamente quel metodo di accesso. Chrono non legge caselle email personali, file Drive o contatti privati.",
          ],
        },
        {
          title: "3. Dati del Workspace, Bundle Desktop e SQLite locale",
          paragraphs: [
            "Nella distribuzione desktop per Windows (chrono_desktop.exe basato su Tauri 2 insieme a chrono-connector), Chrono funziona in modalità locale offline senza richiedere alcun account online. Progetti, issue, milestone, abitudini, sessioni focus e cache media restano sul dispositivo tramite SQLite locale (chrono.db), Web Storage e IndexedDB (chrono-media-cache).",
            "Nessun contenuto del workspace viene trasmesso a server esterni finché non colleghi esplicitamente un'istanza Chrono cloud o un database Supabase.",
          ],
        },
        {
          title: "4. Assistente AI, Server SMTP custom e Integrazioni",
          paragraphs: [
            "Le chiavi API configurate dall'utente per modelli AI (Gemini, Claude, OpenAI, DeepSeek, OpenRouter o endpoint locali come Ollama) e le integrazioni dei nodi workflow (ad esempio Fatture in Cloud o webhook) vengono usate solo su comando esplicito. Le credenziali SMTP personalizzate (TLS o STARTTLS) sono cifrate lato server prima della memorizzazione.",
          ],
        },
        {
          title: "5. Modello GDPR per cookie, archiviazione locale e blocco preventivo",
          paragraphs: [
            "Chrono applica un blocco preventivo per tutte le categorie non essenziali. Prima del consenso esplicito sono attivi solo i cookie tecnici di sessione (sb-*), lo stato del consenso (chrono_cookie_consent_v1) e l'archiviazione locale necessaria al funzionamento del workspace.",
            "Preferenze interfaccia, diagnostica tecnica facoltativa e richieste esterne (anteprime Unsplash o font CDN opzionali) restano disabilitati fino all'attivazione granulare e possono essere revocati in qualunque momento dal pannello di controllo in questa pagina o dal footer.",
          ],
        },
        {
          title: "6. Portabilità, conservazione e diritti GDPR",
          paragraphs: [
            "Puoi esportare l'intero workspace in formato portabile (.chrono.json, privo di chiavi API sensibili per impostazione predefinita) o Markdown (.md) dalla sezione Impostazioni > Dati e Backup, spostare i dati tra Web e Desktop Standalone oppure eliminare definitivamente singoli elementi o account.",
            "In conformità al GDPR puoi richiedere accesso, rettifica, portabilità o cancellazione completa dei dati contattando il gestore della tua istanza Chrono o tramite il repository ufficiale.",
          ],
        },
      ]
    : [
        {
          title: "1. Software v3.0.0 scope and data controller",
          paragraphs: [
            "Chrono 3.0.0 unifies project management, issue tracking, milestones, Kanban boards, Eisenhower matrices, calendars, Pomodoro sessions, workflow Nodes, client and cost ledgers, alongside the standalone Windows desktop app (chrono_desktop.exe) and the local Rust connector (chrono-connector on 127.0.0.1:4789).",
            "The software is developed and maintained by Cristiano Bleve (official repository: github.com/cristianobleve/chrono). For self-hosted or company deployments, the data controller for data stored on that instance is the operator of the connected server and Supabase project.",
          ],
        },
        {
          title: "2. Accounts, Passkeys, and on-demand OAuth",
          paragraphs: [
            "When signing in via email and password, WebAuthn Passkeys, or on-demand OAuth providers (Google, GitHub, or Discord through Supabase Auth), Chrono processes only the fields needed to identify your account: email address, display name, username, optional provider avatar, and unique account ID.",
            "OAuth requests are initiated solely when you explicitly choose that sign-in method. Chrono does not read personal inboxes, Drive files, or private contacts.",
          ],
        },
        {
          title: "3. Workspace data, Desktop bundle, and local SQLite",
          paragraphs: [
            "In the Windows desktop distribution (chrono_desktop.exe built on Tauri 2 paired with chrono-connector), Chrono runs locally offline without requiring an online account. Projects, issues, milestones, habits, focus sessions, and media caches remain on your device in local SQLite (chrono.db), Web Storage, and IndexedDB (chrono-media-cache).",
            "No workspace data is transmitted to external servers unless you explicitly link a cloud Chrono instance or Supabase database.",
          ],
        },
        {
          title: "4. AI Assistant, custom SMTP, and integrations",
          paragraphs: [
            "API keys entered for AI providers (Gemini, Claude, OpenAI, DeepSeek, OpenRouter, or local endpoints like Ollama) and workflow node connections (such as Fatture in Cloud or webhooks) are invoked only on explicit user action. Custom workspace SMTP credentials (TLS or STARTTLS) are encrypted server-side prior to storage.",
          ],
        },
        {
          title: "5. GDPR cookie, storage, and pre-emptive blocking model",
          paragraphs: [
            "Chrono enforces pre-emptive blocking across all non-essential categories. Prior to explicit consent, only strictly necessary authentication cookies (sb-*), the consent record (chrono_cookie_consent_v1), and local storage required for workspace execution are active.",
            "Interface preferences, optional technical diagnostics, and external media or font CDN requests remain blocked until granted and can be revoked at any time from the control panel on this page or from the footer.",
          ],
        },
        {
          title: "6. Portability, retention, and GDPR rights",
          paragraphs: [
            "Export your entire workspace in portable format (.chrono.json, excluding sensitive API keys by default) or Markdown (.md) from Settings > Data and Backup, migrate freely between Web and Desktop Standalone, or permanently delete items and accounts.",
            "Under GDPR, you may request access, rectification, portability, or full erasure by contacting your Chrono instance operator or opening an issue on the official repository.",
          ],
        },
      ];

  return (
    <MarketingChrome fullBleed>
      <div className="chrono-rework-shell w-full bg-[#090a0d] text-[#f1f3f5]">
        <article className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-16 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <header className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start flex flex-col gap-6 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-[#9ea4b0]">
              <span className="px-2 py-0.5 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[#f1f3f5]">
                v3.0.0
              </span>
              <span>{isIt ? "Aggiornata 2026" : "Updated 2026"}</span>
              <span>GDPR</span>
              <span>SQLite + Supabase RLS</span>
            </div>

            <h1 className="rw-font-display text-[clamp(2.25rem,5vw,4rem)] font-bold tracking-[-0.04em] leading-[0.98] text-[#f1f3f5]">
              {isIt ? "Informativa Privacy e Cookie" : "Privacy and Cookie Notice"}
            </h1>

            <p className="text-[15px] text-[#9ea4b0] leading-[1.6] max-w-[46ch]">
              {isIt
                ? "Come Chrono 3.0.0 gestisce dati, sessioni, archiviazione locale SQLite, bundle desktop e consensi granulari sui cookie."
                : "How Chrono 3.0.0 handles workspace data, sessions, local SQLite storage, the desktop bundle, and granular cookie consent."}
            </p>

            <section
              aria-labelledby="privacy-live-consent-heading"
              className="rw-squircle-card bg-[#14161c] border border-[#262932] p-4 sm:p-5 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rw-squircle-badge-sm bg-[#1c1e25] border border-[#2b2f3c] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-[#f1f3f5]" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <h2
                      id="privacy-live-consent-heading"
                      className="rw-font-display text-[14px] font-semibold tracking-tight text-[#f1f3f5]"
                    >
                      {isIt ? "Stato consenso attuale" : "Current consent status"}
                    </h2>
                    <span className="font-mono text-[11.5px] text-[#9ea4b0]">
                      {statusLabel}
                    </span>
                  </div>
                </div>

                {formattedUpdatedAt && (
                  <span className="font-mono text-[11px] text-[#9ea4b0] shrink-0">
                    {formattedUpdatedAt}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CONSENT_CATEGORY_ORDER.map((catId) => {
                  const meta = CHRONO_PRIVACY_CATEGORIES[catId];
                  const active =
                    catId === "necessary" ||
                    Boolean(
                      activeConsent.hasResponded && activeConsent.categories[catId]
                    );
                  return (
                    <div
                      key={catId}
                      className="rw-squircle-control bg-[#17191f] border border-[#242731] px-3 py-2 flex items-center justify-between gap-2 min-w-0"
                    >
                      <span className="text-[12px] text-[#d4d8e0] truncate">
                        {isIt ? meta.titleIt : meta.titleEn}
                      </span>
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rw-squircle-badge-sm font-mono text-[10.5px] border shrink-0",
                          active
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                            : "bg-[#121317] border-[#2c303c] text-[#9ea4b0]"
                        )}
                      >
                        {active
                          ? isIt
                            ? "Attivo"
                            : "Active"
                          : isIt
                            ? "Bloccato"
                            : "Blocked"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                <CookieSettingsTrigger
                  variant="button"
                  showStatus={false}
                  label={isIt ? "Modifica preferenze cookie" : "Manage cookie preferences"}
                />

                {hasOptionalConsent && (
                  <button
                    type="button"
                    onClick={handleDirectRevoke}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rw-squircle-control bg-transparent hover:bg-rose-500/10 border border-rose-500/30 text-[12px] font-medium text-rose-300 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isIt ? "Revoca non essenziali" : "Revoke non-essential"}</span>
                  </button>
                )}
              </div>

              <div
                role="status"
                aria-live="polite"
                className={cn(
                  "text-[12px] text-emerald-300",
                  !revokeFeedback && "sr-only"
                )}
              >
                {revokeFeedback}
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-5 text-xs">
              <Link
                href="/terms"
                className="min-h-[44px] inline-flex items-center text-[#f1f3f5] hover:underline"
              >
                {isIt ? "Leggi i Termini di Servizio" : "Read Terms of Service"}
              </Link>
              <Link
                href="/download"
                className="min-h-[44px] inline-flex items-center text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150"
              >
                {isIt ? "Download Bundle v3.0.0" : "Download Bundle v3.0.0"}
              </Link>
            </div>
          </header>

          <div className="lg:col-span-7 flex flex-col gap-10 min-w-0">
            <section aria-labelledby="privacy-registry-heading" className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <h2
                  id="privacy-registry-heading"
                  className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]"
                >
                  {isIt
                    ? "Registro trasparente cookie, archiviazione e servizi"
                    : "Transparent registry of cookies, storage, and services"}
                </h2>
                <p className="text-[14px] text-[#9ea4b0] leading-[1.6] max-w-[65ch]">
                  {isIt
                    ? "Elenco completo delle 4 categorie gestite dal sistema di consenso di Chrono, comprensivo delle chiavi reali usate in browser e desktop."
                    : "Complete breakdown of the 4 consent categories enforced by Chrono, including every key used in web and desktop storage."}
                </p>
              </div>

              <div className="flex flex-col gap-4">
                {CONSENT_CATEGORY_ORDER.map((catId) => {
                  const cat = CHRONO_PRIVACY_CATEGORIES[catId];
                  const catServices = CHRONO_PRIVACY_SERVICES.filter(
                    (s) => s.category === catId
                  );
                  const catActive =
                    catId === "necessary" ||
                    Boolean(
                      activeConsent.hasResponded && activeConsent.categories[catId]
                    );

                  return (
                    <div
                      key={catId}
                      className="rw-squircle-tray bg-[#14161c] border border-[#262932] p-4 sm:p-5 flex flex-col gap-3.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
                              {isIt ? cat.titleIt : cat.titleEn}
                            </h3>
                            {cat.required && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rw-squircle-badge-sm bg-[#1c1e25] border border-[#2e3240] font-mono text-[10.5px] text-[#d4d8e0]">
                                <Lock className="w-3 h-3 text-[#9ea4b0]" aria-hidden="true" />
                                <span>{isIt ? "Obbligatorio" : "Required"}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-[13px] text-[#9ea4b0] leading-[1.55]">
                            {isIt ? cat.descriptionIt : cat.descriptionEn}
                          </p>
                        </div>

                        <span
                          className={cn(
                            "self-start shrink-0 px-2 py-0.5 rw-squircle-badge-sm font-mono text-[11px] border inline-flex items-center gap-1",
                            catActive
                              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              : "bg-[#17191f] border-[#2c303c] text-[#9ea4b0]"
                          )}
                        >
                          {catActive && <Check className="w-3 h-3" aria-hidden="true" />}
                          <span>
                            {catActive
                              ? isIt
                                ? "Attivo"
                                : "Active"
                              : isIt
                                ? "Bloccato"
                                : "Blocked"}
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-col gap-2">
                        {catServices.map((service) => {
                          const serviceActive = isServiceActive(service, activeConsent);
                          return (
                            <div
                              key={service.id}
                              className="rw-squircle-control bg-[#17191f] border border-[#242731] p-3.5 flex flex-col gap-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[13px] font-medium text-[#f1f3f5]">
                                  {isIt ? service.nameIt : service.nameEn}
                                </span>
                                <span className="font-mono text-[11px] text-[#9ea4b0]">
                                  {serviceActive
                                    ? isIt
                                      ? "Stato: attivo"
                                      : "Status: active"
                                    : isIt
                                      ? "Stato: bloccato"
                                      : "Status: blocked"}
                                </span>
                              </div>
                              <p className="text-[12.5px] leading-[1.55] text-[#9ea4b0]">
                                {isIt ? service.purposeIt : service.purposeEn}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#9ea4b0]">
                                <span>
                                  {isIt ? "Fornitore:" : "Provider:"} {service.provider}
                                </span>
                                <span>
                                  {isIt ? "Meccanismo:" : "Mechanism:"}{" "}
                                  {isIt ? service.mechanismIt : service.mechanismEn}
                                </span>
                                <span>
                                  {isIt ? "Durata:" : "Retention:"}{" "}
                                  {isIt ? service.retentionIt : service.retentionEn}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {service.storageKeys.map((keyName) => (
                                  <code
                                    key={keyName}
                                    className="px-2 py-0.5 rw-squircle-badge-sm bg-[#121317] border border-[#262932] font-mono text-[10.5px] text-[#d4d8e0]"
                                  >
                                    {keyName}
                                  </code>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {sections.map((sec) => (
              <section key={sec.title} className="flex flex-col gap-3.5">
                <h2 className="rw-font-display text-xl font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                  {sec.title}
                </h2>
                {sec.paragraphs.map((p) => (
                  <p
                    key={p}
                    className="text-[15px] text-[#9ea4b0] leading-[1.65] max-w-[65ch]"
                  >
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </article>
      </div>
    </MarketingChrome>
  );
}
