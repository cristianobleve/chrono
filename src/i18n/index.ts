"use client";

import { useState, useEffect, useCallback } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { hasConsent } from "@/lib/privacy/consent";
import { isDesktopApp } from "@/lib/desktop";
import { SupportedLanguage, LanguageInfo, TranslationDictionary } from "./types";
import { it } from "./locales/it";
import { en } from "./locales/en";
import {
  formatLocaleCurrency,
  formatLocaleDate,
  formatLocaleTime,
  normalizeLanguage,
  pickLang,
  setRuntimeLanguage,
  tf as tfUtil,
  translateKnownPhrase,
} from "./translator";

export * from "./types";
export * from "./translator";

export const translations: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  it,
};

export const MARKETING_LANGUAGES: LanguageInfo[] = [
  { code: "en", name: "English", nativeName: "English", badge: "EN" },
  { code: "it", name: "Italian", nativeName: "Italiano", badge: "IT" },
];

export const SUPPORTED_LANGUAGES: LanguageInfo[] = [
  { code: "en", name: "English", nativeName: "English", badge: "EN" },
  { code: "it", name: "Italian", nativeName: "Italiano", badge: "IT" },
];

export function getStoredLanguage(): SupportedLanguage {
  if (typeof window === "undefined") return "en";
  if (!hasConsent("preferences") && !isDesktopApp()) {
    return "en";
  }
  try {
    const local = window.localStorage.getItem("chrono_language");
    if (local) {
      return normalizeLanguage(local);
    }
    const match = document.cookie.match(/(?:^|;\s*)chrono_language=([^;]+)/);
    if (match && match[1]) {
      return normalizeLanguage(match[1]);
    }
  } catch (_) {}
  return "en";
}

export function getTranslation(lang?: string | null): TranslationDictionary {
  const normalized = normalizeLanguage(lang);
  return translations[normalized] || translations.en;
}

export function useTranslation() {
  const storeLang = useLinearStore((state) => state.preferences?.language);
  const updatePreferences = useLinearStore((state) => state.updatePreferences);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Deterministic SSR/first-client render avoids hydration mismatch
  let currentLang: SupportedLanguage = "en";
  if (mounted) {
    if (storeLang === "it" || storeLang === "en") {
      currentLang = storeLang;
    } else {
      currentLang = getStoredLanguage();
    }
  }

  useEffect(() => {
    if (!mounted) return;
    setRuntimeLanguage(currentLang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = currentLang;
    }
  }, [currentLang, mounted]);

  const t = translations[currentLang] || translations.en;

  const setLanguage = useCallback(
    (lang: SupportedLanguage) => {
      const normalized = normalizeLanguage(lang);
      setRuntimeLanguage(normalized);
      if (typeof window !== "undefined") {
        if (hasConsent("preferences") || isDesktopApp()) {
          try {
            window.localStorage.setItem("chrono_language", normalized);
          } catch (_) {}
          document.cookie = `chrono_language=${normalized}; path=/; max-age=31536000; SameSite=Lax`;
        }
        document.documentElement.lang = normalized;
      }
      updatePreferences({ language: normalized });
    },
    [updatePreferences]
  );

  const tr = useCallback(
    (enText: string, itText: string) => pickLang(currentLang, enText, itText),
    [currentLang]
  );

  const tf = useCallback(
    (
      enTemplate: string,
      itTemplate: string,
      vars?: Record<string, string | number | boolean | null | undefined>
    ) => tfUtil(currentLang, enTemplate, itTemplate, vars),
    [currentLang]
  );

  const pick = useCallback(
    <T,>(enVal: T, itVal: T): T => pickLang(currentLang, enVal, itVal),
    [currentLang]
  );

  const translateTerm = useCallback(
    (raw: string) => translateKnownPhrase(raw, currentLang),
    [currentLang]
  );

  const formatDate = useCallback(
    (input: string | Date | number, options?: Intl.DateTimeFormatOptions) =>
      formatLocaleDate(input, currentLang, options),
    [currentLang]
  );

  const formatTime = useCallback(
    (input: string | Date | number, options?: Intl.DateTimeFormatOptions) =>
      formatLocaleTime(input, currentLang, options),
    [currentLang]
  );

  const formatCurrency = useCallback(
    (amount: number, currency = "EUR") =>
      formatLocaleCurrency(amount, currentLang, currency),
    [currentLang]
  );

  return {
    t,
    lang: currentLang,
    isIt: currentLang === "it",
    isEn: currentLang === "en",
    setLanguage,
    languages: SUPPORTED_LANGUAGES,
    isMounted: mounted,
    tr,
    tf,
    pick,
    translateTerm,
    formatDate,
    formatTime,
    formatCurrency,
  };
}
