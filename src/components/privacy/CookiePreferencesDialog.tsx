"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Lock, RotateCcw, ShieldCheck, X } from "lucide-react";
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

  const statusBadgeLabel = !consent.hasResponded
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
      maxWidth="44rem"
      className="rw-portal-surface bg-[#14161c] p-5 sm:p-6 flex flex-col gap-4 max-h-[88dvh] overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rw-squircle-badge bg-[#1c1e25] border border-[#2b2f3c] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#f1f3f5]" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                id={titleId}
                className="rw-font-display text-[16px] font-semibold tracking-tight text-[#f1f3f5]"
              >
                {isIt ? "Preferenze cookie e servizi" : "Cookie and service preferences"}
              </h1>
              <span
                className={cn(
                  "px-2 py-0.5 rw-squircle-badge-sm text-[11px] font-mono border",
                  hasAnyOptionalConsent
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-[#1c1e25] border-[#2e3240] text-[#d4d8e0]"
                )}
              >
                {statusBadgeLabel}
              </span>
            </div>
            <p className="text-[12.5px] leading-[1.55] text-[#9ea4b0] max-w-[60ch]">
              {isIt
                ? "I servizi non essenziali restano bloccati finche non li autorizzi. Puoi modificare o revocare le scelte in qualsiasi momento."
                : "Non-essential services remain blocked until authorized. You can adjust or revoke permissions at any time."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isIt ? "Chiudi finestra preferenze" : "Close preferences dialog"}
          className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rw-squircle-control text-[#9ea4b0] hover:text-[#f1f3f5] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="status"
        aria-live="polite"
        className={cn(
          "text-[12px] px-3 py-2 rw-squircle-control bg-[#17191f] border border-[#2b2f3c] text-emerald-300",
          !statusMessage && "sr-only"
        )}
      >
        {statusMessage}
      </div>

      <div className="flex-1 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col gap-3">
        {CONSENT_CATEGORY_ORDER.map((categoryId, idx) => {
          const meta = CHRONO_PRIVACY_CATEGORIES[categoryId];
          const services = CHRONO_PRIVACY_SERVICES.filter(
            (service) => service.category === categoryId
          );
          const isNecessary = categoryId === "necessary";
          const isChecked = isNecessary ? true : draft[categoryId];
          const categoryHeadingId = `chrono-consent-cat-${categoryId}`;
          const activeServicesCount = services.filter((s) =>
            isNecessary ? true : draft[categoryId]
          ).length;

          return (
            <section
              key={categoryId}
              aria-labelledby={categoryHeadingId}
              className="rw-squircle-tray bg-[#17191f] border border-[#262932] p-4 flex flex-col gap-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id={categoryHeadingId}
                      className="rw-font-display text-[14px] font-semibold tracking-tight text-[#f1f3f5]"
                    >
                      {isIt ? meta.titleIt : meta.titleEn}
                    </h2>
                    {isNecessary && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rw-squircle-badge-sm bg-[#242730] border border-[#323642] text-[11px] font-mono text-[#d4d8e0]">
                        <Lock className="w-3 h-3 text-[#9ea4b0]" aria-hidden="true" />
                        <span>{isIt ? "Sempre attivo" : "Always active"}</span>
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-[#9ea4b0]">
                      {activeServicesCount}/{services.length}
                    </span>
                  </div>
                  <p className="text-[12.5px] leading-[1.55] text-[#9ea4b0]">
                    {isIt ? meta.descriptionIt : meta.descriptionEn}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-[11.5px] font-mono text-[#9ea4b0]">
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
                      isNecessary ? "cursor-not-allowed opacity-85" : "cursor-pointer"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "w-11 h-6 rounded-full p-0.5 border transition-colors motion-reduce:transition-none flex items-center",
                        isChecked
                          ? "bg-[#f1f3f5] border-[#f1f3f5]"
                          : "bg-[#121317] border-[#323642]"
                      )}
                    >
                      <span
                        className={cn(
                          "w-4 h-4 rounded-full transition-transform motion-reduce:transition-none",
                          isChecked
                            ? "translate-x-5 bg-[#0c0d10]"
                            : "translate-x-0 bg-[#9ea4b0]"
                        )}
                      />
                    </span>
                  </button>
                </div>
              </div>

              <details className="group">
                <summary className="list-none [&::-webkit-details-marker]:hidden min-h-[36px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#d4d8e0] hover:text-white cursor-pointer select-none">
                  <ChevronDown
                    className="w-3.5 h-3.5 text-[#9ea4b0] transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {isIt
                      ? `Dettagli tecnici (${services.length} ${services.length === 1 ? "servizio" : "servizi"})`
                      : `Technical details (${services.length} ${services.length === 1 ? "service" : "services"})`}
                  </span>
                </summary>

                <div className="pt-2.5 flex flex-col gap-2">
                  {services.map((service) => {
                    const persistedActive = isServiceActive(service, consent);
                    return (
                      <div
                        key={service.id}
                        className="rw-squircle-control bg-[#121317] border border-[#242731] p-3 flex flex-col gap-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12.5px] font-medium text-[#f1f3f5]">
                            {isIt ? service.nameIt : service.nameEn}
                          </span>
                          <span
                            className={cn(
                              "px-2 py-0.5 rw-squircle-badge-sm font-mono text-[10.5px] border",
                              persistedActive
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                : "bg-[#17191f] border-[#2c303c] text-[#9ea4b0]"
                            )}
                          >
                            {persistedActive
                              ? isIt
                                ? "Attivo"
                                : "Active"
                              : isIt
                                ? "Bloccato"
                                : "Blocked"}
                          </span>
                        </div>

                        <p className="text-[12px] leading-[1.5] text-[#9ea4b0]">
                          {isIt ? service.purposeIt : service.purposeEn}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#9ea4b0]">
                          <span>
                            {isIt ? "Fornitore:" : "Provider:"} {service.provider}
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
                              className="px-2 py-0.5 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] font-mono text-[10.5px] text-[#d4d8e0]"
                            >
                              {keyName}
                            </code>
                          ))}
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

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRevoke}
            className="min-h-[44px] sm:min-h-[36px] px-3 rw-squircle-control bg-transparent hover:bg-rose-500/10 border border-rose-500/30 text-[12px] font-medium text-rose-300 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isIt ? "Revoca non essenziali" : "Revoke non-essential"}</span>
          </button>

          <Link
            href="/privacy"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 inline-flex items-center text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] underline underline-offset-4 transition-colors"
          >
            {isIt ? "Informativa completa" : "Full policy"}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] sm:min-h-[36px] px-4 rw-squircle-control bg-[#242730] hover:bg-[#2d313d] border border-[#323642] text-[12px] font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isIt ? "Salva preferenze" : "Save preferences"}</span>
          </button>

          <button
            type="button"
            onClick={handleAcceptAll}
            className="min-h-[44px] sm:min-h-[36px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[12px] font-semibold text-[#0c0d10] inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            {isIt ? "Accetta tutto" : "Accept all"}
          </button>
        </div>
      </div>
    </RwNativeDialog>
  );
};
