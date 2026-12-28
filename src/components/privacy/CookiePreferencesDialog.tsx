"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, RotateCcw, X } from "lucide-react";
import { RwNativeDialog } from "@/components/rework/SaaSPrimitives";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";
import {
  CHRONO_PRIVACY_CATEGORIES,
  CHRONO_PRIVACY_SERVICES,
  CONSENT_CATEGORY_ORDER,
  isServiceActive,
  type ConsentCategories,
  type ConsentCategory,
  type ConsentState,
} from "@/lib/privacy/consent";

export interface CookiePreferencesDialogProps {
  open: boolean;
  onClose: () => void;
  consent: ConsentState;
  onSavePreferences: (
    categories: Partial<Omit<ConsentCategories, "necessary">>
  ) => ConsentState;
  onAcceptAll: () => ConsentState;
  onRevokeAll: () => ConsentState;
}

export const CookiePreferencesDialog: React.FC<CookiePreferencesDialogProps> = ({
  open,
  onClose,
  consent,
  onSavePreferences,
  onAcceptAll,
  onRevokeAll,
}) => {
  const { lang } = useTranslation();
  const isIt = lang === "it";
  const titleId = useId();

  const [draft, setDraft] = useState<Omit<ConsentCategories, "necessary">>({
    preferences: consent.categories.preferences,
    analytics: consent.categories.analytics,
    third_party: consent.categories.third_party,
  });
  const [statusMessage, setStatusMessage] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    setDraft({
      preferences: consent.categories.preferences,
      analytics: consent.categories.analytics,
      third_party: consent.categories.third_party,
    });
    setStatusMessage("");
  }, [
    open,
    consent.categories.preferences,
    consent.categories.analytics,
    consent.categories.third_party,
  ]);

  const hasAnyOptionalConsent =
    consent.hasResponded &&
    (consent.categories.preferences ||
      consent.categories.analytics ||
      consent.categories.third_party);

  const statusLabel = !consent.hasResponded
    ? isIt
      ? "In attesa di scelta"
      : "Pending choice"
    : hasAnyOptionalConsent
      ? isIt
        ? "Consenso attivo"
        : "Consent active"
      : isIt
        ? "Solo necessari"
        : "Necessary only";

  const handleToggleCategory = (category: ConsentCategory) => {
    if (category === "necessary") return;
    setDraft((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const handleSave = () => {
    onSavePreferences(draft);
    setStatusMessage(
      isIt ? "Preferenze cookie salvate." : "Cookie preferences saved."
    );
    onClose();
  };

  const handleAcceptAll = () => {
    onAcceptAll();
    setStatusMessage(
      isIt ? "Tutte le categorie attivate." : "All cookie categories enabled."
    );
    onClose();
  };

  const handleRevoke = () => {
    onRevokeAll();
    setDraft({
      preferences: false,
      analytics: false,
      third_party: false,
    });
    setStatusMessage(
      isIt
        ? "Consensi non essenziali revocati e cookie opzionali rimossi."
        : "Non-essential consent revoked and optional cookies cleared."
    );
  };

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy={titleId}
      maxWidth="42rem"
      className="bg-[#09090b] border border-zinc-800 p-5 sm:p-6 flex flex-col gap-4 max-h-[88dvh] overflow-hidden rounded-[6px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1
              id={titleId}
              className="rw-font-display text-base font-semibold tracking-[-0.015em] text-zinc-100"
            >
              {isIt ? "Preferenze cookie e servizi" : "Cookie and service preferences"}
            </h1>
            <span className="text-xs font-mono text-zinc-400">{statusLabel}</span>
          </div>
          <p className="text-[13px] leading-[1.6] text-zinc-400 max-w-[58ch]">
            {isIt
              ? "I servizi non essenziali restano bloccati finche non li autorizzi. Puoi modificare o revocare le scelte in qualsiasi momento."
              : "Non-essential services remain blocked until authorized. You can adjust or revoke permissions at any time."}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isIt ? "Chiudi finestra preferenze" : "Close preferences dialog"}
          className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-[4px] text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="text-xs px-3 py-2 border border-zinc-800 text-zinc-200"
        >
          {statusMessage}
        </div>
      )}

      <div className="flex-1 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col">
        {CONSENT_CATEGORY_ORDER.map((categoryId, idx) => {
          const meta = CHRONO_PRIVACY_CATEGORIES[categoryId];
          const services = CHRONO_PRIVACY_SERVICES.filter(
            (service) => service.category === categoryId
          );
          const isNecessary = categoryId === "necessary";
          const isChecked = isNecessary ? true : draft[categoryId];
          const categoryHeadingId = `chrono-consent-cat-${categoryId}`;
          const activeServicesCount = services.filter(() => isChecked).length;

          return (
            <section
              key={categoryId}
              aria-labelledby={categoryHeadingId}
              className="py-4 border-b border-zinc-800 flex flex-col gap-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2
                      id={categoryHeadingId}
                      className="rw-font-display text-[14.5px] font-semibold text-zinc-100"
                    >
                      {isIt ? meta.titleIt : meta.titleEn}
                    </h2>
                    {isNecessary && (
                      <span className="text-[11px] font-mono text-zinc-400">
                        {isIt ? "Sempre attivo" : "Always active"}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-zinc-500">
                      {activeServicesCount}/{services.length}
                    </span>
                  </div>
                  <p className="text-[12.5px] leading-[1.6] text-zinc-400">
                    {isIt ? meta.descriptionIt : meta.descriptionEn}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-[11.5px] font-mono text-zinc-400">
                    {isChecked
                      ? isIt
                        ? "Autorizzato"
                        : "Allowed"
                      : isIt
                        ? "Bloccato"
                        : "Blocked"}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isChecked}
                    aria-labelledby={categoryHeadingId}
                    aria-disabled={isNecessary || undefined}
                    data-autofocus={idx === 1 ? "true" : undefined}
                    onClick={() => handleToggleCategory(categoryId)}
                    className={cn(
                      "min-w-[44px] min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-end p-1 rounded-full transition-colors",
                      isNecessary ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "w-11 h-6 rounded-full p-0.5 border transition-colors motion-reduce:transition-none flex items-center",
                        isChecked
                          ? "bg-zinc-100 border-zinc-100"
                          : "bg-zinc-950 border-zinc-700"
                      )}
                    >
                      <span
                        className={cn(
                          "w-4 h-4 rounded-full transition-transform motion-reduce:transition-none",
                          isChecked
                            ? "translate-x-5 bg-zinc-950"
                            : "translate-x-0 bg-zinc-400"
                        )}
                      />
                    </span>
                  </button>
                </div>
              </div>

              <details className="group">
                <summary className="list-none [&::-webkit-details-marker]:hidden min-h-[36px] inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-300 hover:text-zinc-100 cursor-pointer select-none">
                  <ChevronDown
                    className="w-3.5 h-3.5 text-zinc-400 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {isIt
                      ? `Dettagli tecnici (${services.length} ${services.length === 1 ? "servizio" : "servizi"})`
                      : `Technical details (${services.length} ${services.length === 1 ? "service" : "services"})`}
                  </span>
                </summary>

                <div className="pt-2 border-t border-zinc-800/70 flex flex-col">
                  {services.map((service) => {
                    const persistedActive = isServiceActive(service, consent);
                    return (
                      <div
                        key={service.id}
                        className="py-2.5 border-b border-zinc-800/70 last:border-b-0 flex flex-col gap-1.5"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-[12.5px] font-medium text-zinc-200">
                            {isIt ? service.nameIt : service.nameEn}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400">
                            {persistedActive
                              ? isIt
                                ? "Attivo"
                                : "Active"
                              : isIt
                                ? "Bloccato"
                                : "Blocked"}
                          </span>
                        </div>
                        <p className="text-[12px] leading-[1.55] text-zinc-400">
                          {isIt ? service.purposeIt : service.purposeEn}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-zinc-500">
                          <span>{service.provider}</span>
                          <span>{isIt ? service.retentionIt : service.retentionEn}</span>
                          <span className="text-zinc-300">{service.storageKeys.join(", ")}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </details>
            </section>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRevoke}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] border border-zinc-800 hover:border-zinc-600 text-[12px] font-medium text-zinc-300 hover:text-zinc-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isIt ? "Revoca non essenziali" : "Revoke non-essential"}</span>
          </button>

          <Link
            href="/privacy"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center text-[12px] text-zinc-400 hover:text-zinc-100 underline underline-offset-4 transition-colors"
          >
            {isIt ? "Informativa completa" : "Full policy"}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] sm:min-h-[36px] px-4 rounded-[4px] border border-zinc-700 hover:border-zinc-500 bg-zinc-900 hover:bg-zinc-800 text-[12px] font-medium text-zinc-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isIt ? "Salva preferenze" : "Save preferences"}</span>
          </button>

          <button
            type="button"
            onClick={handleAcceptAll}
            className="min-h-[44px] sm:min-h-[36px] px-4 rounded-[4px] bg-zinc-50 hover:bg-white text-[12px] font-semibold text-zinc-950 inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            {isIt ? "Accetta tutto" : "Accept all"}
          </button>
        </div>
      </div>
    </RwNativeDialog>
  );
};
