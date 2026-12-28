"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import "@/components/rework/tokens.css";
import { isDesktopApp } from "@/lib/desktop";
import {
  CONSENT_CHANGED_EVENT,
  CONSENT_OPEN_PREFERENCES_EVENT,
  CONSENT_STORAGE_KEY,
  acceptAllConsent,
  applyConsentDomState,
  createDefaultConsentState,
  getConsentState,
  registerManagedScript,
  rejectNonEssentialConsent,
  revokeConsent,
  saveConsentChoices,
  shouldShowConsentBanner,
  type ConsentCategories,
  type ConsentCategory,
  type ConsentState,
} from "@/lib/privacy/consent";
import { CookieBanner } from "@/components/privacy/CookieBanner";
import { CookiePreferencesDialog } from "@/components/privacy/CookiePreferencesDialog";

export interface ConsentContextValue {
  consent: ConsentState;
  isHydrated: boolean;
  isDesktop: boolean;
  isBannerVisible: boolean;
  isPreferencesOpen: boolean;
  hasConsent: (category: ConsentCategory) => boolean;
  openPreferences: () => void;
  closePreferences: () => void;
  acceptAll: () => ConsentState;
  rejectNonEssential: () => ConsentState;
  updateCategories: (
    categories: Partial<Omit<ConsentCategories, "necessary">>
  ) => ConsentState;
  revokeAll: (options?: { reopenBanner?: boolean }) => ConsentState;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

export interface ConsentProviderProps {
  children: React.ReactNode;
}

export const ConsentProvider: React.FC<ConsentProviderProps> = ({ children }) => {
  const [consent, setConsent] = useState<ConsentState>(() =>
    createDefaultConsentState()
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);

  useEffect(() => {
    const desktop = isDesktopApp();
    const current = getConsentState();
    setIsDesktop(desktop);
    setConsent(current);
    applyConsentDomState(current);
    setIsHydrated(true);

    const onConsentChanged = (event: Event) => {
      const customEvent = event as CustomEvent<ConsentState>;
      const next = customEvent.detail ?? getConsentState();
      setConsent(next);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_STORAGE_KEY) {
        const next = getConsentState();
        setConsent(next);
        applyConsentDomState(next);
      }
    };

    const onOpenPreferences = () => {
      setIsPreferencesOpen(true);
    };

    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
    window.addEventListener("storage", onStorage);
    window.addEventListener(CONSENT_OPEN_PREFERENCES_EVENT, onOpenPreferences);

    return () => {
      window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(
        CONSENT_OPEN_PREFERENCES_EVENT,
        onOpenPreferences
      );
    };
  }, []);

  const openPreferences = useCallback(() => {
    setIsPreferencesOpen(true);
  }, []);

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false);
  }, []);

  const persistDocLanguageIfAllowed = (next: ConsentState) => {
    if (!next.categories.preferences || typeof document === "undefined") return;
    const docLang = document.documentElement.lang;
    if (docLang === "it" || docLang === "en") {
      try {
        window.localStorage.setItem("chrono_language", docLang);
      } catch {
        // Storage blocked
      }
      document.cookie = `chrono_language=${docLang}; path=/; max-age=31536000; SameSite=Lax`;
    }
  };

  const acceptAll = useCallback(() => {
    const next = acceptAllConsent();
    persistDocLanguageIfAllowed(next);
    setConsent(next);
    return next;
  }, []);

  const rejectNonEssential = useCallback(() => {
    const next = rejectNonEssentialConsent();
    setConsent(next);
    return next;
  }, []);

  const updateCategories = useCallback(
    (categories: Partial<Omit<ConsentCategories, "necessary">>) => {
      const next = saveConsentChoices(categories);
      persistDocLanguageIfAllowed(next);
      setConsent(next);
      return next;
    },
    []
  );

  const revokeAll = useCallback((options?: { reopenBanner?: boolean }) => {
    const next = revokeConsent(options);
    setConsent(next);
    return next;
  }, []);

  const hasCategoryConsent = useCallback(
    (category: ConsentCategory) => {
      if (category === "necessary") return true;
      return Boolean(consent.hasResponded && consent.categories[category]);
    },
    [consent]
  );

  const isBannerVisible =
    isHydrated &&
    !isDesktop &&
    !isPreferencesOpen &&
    shouldShowConsentBanner(consent);

  const value = useMemo<ConsentContextValue>(
    () => ({
      consent,
      isHydrated,
      isDesktop,
      isBannerVisible,
      isPreferencesOpen,
      hasConsent: hasCategoryConsent,
      openPreferences,
      closePreferences,
      acceptAll,
      rejectNonEssential,
      updateCategories,
      revokeAll,
    }),
    [
      consent,
      isHydrated,
      isDesktop,
      isBannerVisible,
      isPreferencesOpen,
      hasCategoryConsent,
      openPreferences,
      closePreferences,
      acceptAll,
      rejectNonEssential,
      updateCategories,
      revokeAll,
    ]
  );

  return (
    <ConsentContext.Provider value={value}>
      {children}

      {isBannerVisible && (
        <CookieBanner
          onAcceptAll={acceptAll}
          onRejectNonEssential={rejectNonEssential}
          onOpenPreferences={openPreferences}
        />
      )}

      <CookiePreferencesDialog
        open={isPreferencesOpen}
        onClose={closePreferences}
        consent={consent}
        onSavePreferences={updateCategories}
        onAcceptAll={acceptAll}
        onRevokeAll={() => revokeAll({ reopenBanner: false })}
      />
    </ConsentContext.Provider>
  );
};

export function useCookieConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error("useCookieConsent must be used within ConsentProvider");
  }
  return ctx;
}

export function useOptionalCookieConsent(): ConsentContextValue | null {
  return useContext(ConsentContext);
}

export interface ConsentScriptGateProps {
  id: string;
  category: ConsentCategory;
  src?: string;
  inlineCode?: string;
  attributes?: Record<string, string>;
  onActivate?: () => void;
  onRevoke?: () => void;
  children?: React.ReactNode;
  fallback?: React.ReactNode;
}

export const ConsentScriptGate: React.FC<ConsentScriptGateProps> = ({
  id,
  category,
  src,
  inlineCode,
  attributes,
  onActivate,
  onRevoke,
  children = null,
  fallback = null,
}) => {
  const ctx = useOptionalCookieConsent();
  const allowed =
    category === "necessary" ||
    Boolean(ctx ? ctx.hasConsent(category) : false);

  useEffect(() => {
    if (!src && !inlineCode && !onActivate && !onRevoke) return;
    return registerManagedScript({
      id,
      category,
      src,
      inlineCode,
      attributes,
      onActivate,
      onRevoke,
    });
  }, [id, category, src, inlineCode, attributes, onActivate, onRevoke]);

  if (!allowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};
