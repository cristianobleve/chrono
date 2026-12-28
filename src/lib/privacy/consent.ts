import { isDesktopApp } from "@/lib/desktop";

export type ConsentCategory = "necessary" | "preferences" | "analytics" | "third_party";

export type ConsentCategories = Record<ConsentCategory, boolean>;

export interface ConsentState {
  version: number;
  updatedAt: string;
  hasResponded: boolean;
  categories: ConsentCategories;
}

export interface ConsentCategoryMeta {
  id: ConsentCategory;
  required: boolean;
  titleIt: string;
  titleEn: string;
  descriptionIt: string;
  descriptionEn: string;
}

export interface ConsentServiceEntry {
  id: string;
  category: ConsentCategory;
  nameIt: string;
  nameEn: string;
  provider: string;
  storageKeys: string[];
  purposeIt: string;
  purposeEn: string;
  retentionIt: string;
  retentionEn: string;
  mechanismIt: string;
  mechanismEn: string;
}

export interface ManagedScriptOptions {
  id: string;
  category: ConsentCategory;
  src?: string;
  inlineCode?: string;
  attributes?: Record<string, string>;
  onActivate?: () => void;
  onRevoke?: () => void;
}

export const CONSENT_VERSION = 1;
export const CONSENT_STORAGE_KEY = "chrono_cookie_consent_v1";
export const CONSENT_COOKIE_NAME = "chrono_cookie_consent_v1";
export const CONSENT_COOKIE_MAX_AGE_SECONDS = 31536000;
export const CONSENT_CHANGED_EVENT = "chrono:consent-changed";
export const CONSENT_OPEN_PREFERENCES_EVENT = "chrono:open-cookie-preferences";

export const CONSENT_CATEGORY_ORDER: ConsentCategory[] = [
  "necessary",
  "preferences",
  "analytics",
  "third_party",
];

const OPTIONAL_PREFERENCE_COOKIES = ["chrono_default_home", "chrono_language"] as const;
const OPTIONAL_PREFERENCE_STORAGE_KEYS = [
  "chrono_language",
  "chrono_tour_completed_v1",
  "chrono_tour_completed_v2",
] as const;
const OPTIONAL_ANALYTICS_STORAGE_KEYS = ["chrono_diag_opt_in"] as const;

export const CHRONO_PRIVACY_CATEGORIES: Record<ConsentCategory, ConsentCategoryMeta> = {
  necessary: {
    id: "necessary",
    required: true,
    titleIt: "Tecnici e necessari",
    titleEn: "Strictly necessary",
    descriptionIt:
      "Cookie di autenticazione, stato del consenso e archiviazione locale indispensabili per sicurezza multi-tenant e funzionamento offline.",
    descriptionEn:
      "Authentication cookies, consent state, and local storage required for multi-tenant security and offline workspace operation.",
  },
  preferences: {
    id: "preferences",
    required: false,
    titleIt: "Preferenze interfaccia",
    titleEn: "Interface preferences",
    descriptionIt:
      "Memorizzazione di lingua scelta, vista iniziale predefinita e avanzamento della guida interattiva tra una sessione e la successiva.",
    descriptionEn:
      "Persistence for selected interface language, default home route, and onboarding tour progress across sessions.",
  },
  analytics: {
    id: "analytics",
    required: false,
    titleIt: "Diagnostica e metriche",
    titleEn: "Diagnostics and metrics",
    descriptionIt:
      "Telemetria tecnica facoltativa su prestazioni ed errori client aggregati. Disattivata per impostazione predefinita, senza tracciamento pubblicitario.",
    descriptionEn:
      "Optional technical telemetry for performance and aggregated client diagnostics. Disabled by default, with zero ad tracking or profiling.",
  },
  third_party: {
    id: "third_party",
    required: false,
    titleIt: "Servizi e media di terze parti",
    titleEn: "Third-party media and services",
    descriptionIt:
      "Richieste verso host esterni per anteprime fotografiche remote, font opzionali su CDN e provider OAuth o AI attivati su richiesta.",
    descriptionEn:
      "External requests for remote cover previews, optional CDN font assets, and OAuth or AI providers triggered on explicit user action.",
  },
};

export const CHRONO_PRIVACY_SERVICES: ConsentServiceEntry[] = [
  {
    id: "supabase-auth-session",
    category: "necessary",
    nameIt: "Supabase Auth Session (sb-*)",
    nameEn: "Supabase Auth Session (sb-*)",
    provider: "Supabase Auth",
    storageKeys: ["sb-*-auth-token", "chrono-desktop-auth"],
    purposeIt:
      "Mantiene attiva la sessione autenticata e applica le policy PostgreSQL Row Level Security sui workspace autorizzati.",
    purposeEn:
      "Maintains authenticated sessions and enforces PostgreSQL Row Level Security policies across authorized workspaces.",
    retentionIt: "Sessione e refresh token attivo",
    retentionEn: "Session and active refresh token",
    mechanismIt: "Cookie HTTP e Web Storage",
    mechanismEn: "HTTP cookie and Web Storage",
  },
  {
    id: "chrono-consent-state",
    category: "necessary",
    nameIt: "Chrono Consent State (chrono_cookie_consent_v1)",
    nameEn: "Chrono Consent State (chrono_cookie_consent_v1)",
    provider: "Chrono",
    storageKeys: [CONSENT_STORAGE_KEY],
    purposeIt:
      "Registra le scelte granulari sui cookie per applicare o revocare il blocco preventivo degli script opzionali.",
    purposeEn:
      "Stores granular cookie preferences to enforce pre-emptive script blocking and consent revocation.",
    retentionIt: "12 mesi",
    retentionEn: "12 months",
    mechanismIt: "Cookie first-party e localStorage",
    mechanismEn: "First-party cookie and localStorage",
  },
  {
    id: "chrono-workspace-sqlite",
    category: "necessary",
    nameIt: "Chrono Workspace & SQLite Locale",
    nameEn: "Chrono Workspace & Local SQLite",
    provider: "Chrono Web e Desktop (Tauri)",
    storageKeys: [
      "chrono_app_store_v8",
      "chrono_cloud_config_v1",
      "chrono_standalone_meta_v1",
      "chrono-media-cache",
      "sqlite:chrono.db",
    ],
    purposeIt:
      "Archivia stato del workspace, configurazione locale o cloud e cache media offline in IndexedDB e SQLite desktop.",
    purposeEn:
      "Stores workspace state, local or cloud endpoint settings, and offline media cache in IndexedDB and desktop SQLite.",
    retentionIt: "Persistente fino a pulizia utente",
    retentionEn: "Persistent until cleared by user",
    mechanismIt: "localStorage, IndexedDB e SQLite",
    mechanismEn: "localStorage, IndexedDB, and SQLite",
  },
  {
    id: "chrono-ui-preferences",
    category: "preferences",
    nameIt: "Preferenze UI & Lingua",
    nameEn: "UI Preferences & Language",
    provider: "Chrono",
    storageKeys: [
      "chrono_language",
      "chrono_default_home",
      "chrono_tour_completed_v1",
      "chrono_tour_completed_v2",
    ],
    purposeIt:
      "Ricorda lingua selezionata, schermata iniziale predefinita all'apertura e stato di completamento della guida rapida.",
    purposeEn:
      "Remembers selected language, default home destination on launch, and interactive tour completion state.",
    retentionIt: "12 mesi o fino a revoca",
    retentionEn: "12 months or until revoked",
    mechanismIt: "Cookie first-party e localStorage",
    mechanismEn: "First-party cookie and localStorage",
  },
  {
    id: "chrono-optional-diagnostics",
    category: "analytics",
    nameIt: "Metriche di prestazione e diagnostica opzionale",
    nameEn: "Optional performance and diagnostics",
    provider: "Chrono",
    storageKeys: ["chrono_diag_opt_in"],
    purposeIt:
      "Telemetria tecnica facoltativa per Core Web Vitals ed errori client aggregati. Nessuna profilazione o tracciamento pubblicitario.",
    purposeEn:
      "Optional technical telemetry for Core Web Vitals and aggregated client error checks. Zero profiling or advertising trackers.",
    retentionIt: "Sessione e aggregazione tecnica fino a 30 giorni",
    retentionEn: "Session and aggregated technical metrics up to 30 days",
    mechanismIt: "Attivazione su consenso esplicito",
    mechanismEn: "Enabled only on explicit consent",
  },
  {
    id: "unsplash-image-previews",
    category: "third_party",
    nameIt: "Unsplash Image Previews (images.unsplash.com)",
    nameEn: "Unsplash Image Previews (images.unsplash.com)",
    provider: "Unsplash Inc.",
    storageKeys: ["images.unsplash.com"],
    purposeIt:
      "Carica miniature fotografiche remote nel selettore copertine progetto. Finche disattivato vengono mostrati preset locali.",
    purposeEn:
      "Loads remote photo previews in the project cover picker. Replaced by local gradients and presets until authorized.",
    retentionIt: "Cache HTTP del browser",
    retentionEn: "Browser HTTP cache",
    mechanismIt: "Richieste immagini esterne",
    mechanismEn: "External image requests",
  },
  {
    id: "cristianobleve-font-cdn",
    category: "third_party",
    nameIt: "Asset Font CDN (fonts.cristianobleve.com)",
    nameEn: "Font CDN Assets (fonts.cristianobleve.com)",
    provider: "fonts.cristianobleve.com",
    storageKeys: ["fonts.cristianobleve.com"],
    purposeIt:
      "Caricamento opzionale di font web remoti aggiuntivi rispetto ai font Stack Sans e Inter Display gia inclusi in locale.",
    purposeEn:
      "Optional loading of supplemental remote webfonts beyond the self-hosted Stack Sans and Inter Display fonts.",
    retentionIt: "Cache HTTP del browser",
    retentionEn: "Browser HTTP cache",
    mechanismIt: "Foglio di stile esterno opzionale",
    mechanismEn: "Optional external stylesheet",
  },
  {
    id: "oauth-and-ai-on-demand",
    category: "third_party",
    nameIt: "Provider OAuth & AI su richiesta",
    nameEn: "On-demand OAuth & AI providers",
    provider: "Google, GitHub, Discord, Gemini, OpenAI, Anthropic, Fatture in Cloud",
    storageKeys: ["oauth_pkce_state", "user_api_keys"],
    purposeIt:
      "Connessioni esterne attivate esclusivamente quando l'utente avvia un login OAuth, esegue un nodo workflow o invia un prompt AI.",
    purposeEn:
      "External connections triggered solely when the user starts OAuth sign-in, runs a workflow node, or sends an AI prompt.",
    retentionIt: "Durata sessione o configurazione utente",
    retentionEn: "Session duration or user configuration",
    mechanismIt: "Chiamate dirette su azione esplicita",
    mechanismEn: "Direct calls on explicit user action",
  },
];

export function createDefaultConsentState(): ConsentState {
  return {
    version: CONSENT_VERSION,
    updatedAt: "",
    hasResponded: false,
    categories: {
      necessary: true,
      preferences: false,
      analytics: false,
      third_party: false,
    },
  };
}

function normalizeConsentState(raw: unknown): ConsentState | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<ConsentState>;
  if (candidate.version !== CONSENT_VERSION) return null;
  if (!candidate.categories || typeof candidate.categories !== "object") return null;

  const cats = candidate.categories as Partial<ConsentCategories>;
  return {
    version: CONSENT_VERSION,
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : "",
    hasResponded: Boolean(candidate.hasResponded),
    categories: {
      necessary: true,
      preferences: Boolean(cats.preferences),
      analytics: Boolean(cats.analytics),
      third_party: Boolean(cats.third_party),
    },
  };
}

function readConsentCookie(): string | null {
  if (typeof document === "undefined") return null;
  try {
    const cookies = document.cookie ? document.cookie.split(";") : [];
    const prefix = `${CONSENT_COOKIE_NAME}=`;
    for (const part of cookies) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  } catch {
    return null;
  }
  return null;
}

function writeConsentCookie(serialized: string): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const isHttps = window.location.protocol === "https:";
  const securePart = isHttps ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(serialized)}; Path=/; Max-Age=${CONSENT_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${securePart}`;
}

function expireCookie(name: string): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const base = `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  document.cookie = base;
  if (window.location.protocol === "https:") {
    document.cookie = `${base}; Secure`;
  }
}

export function getConsentState(): ConsentState {
  if (typeof window === "undefined") {
    return createDefaultConsentState();
  }

  let parsedFromStorage: ConsentState | null = null;
  try {
    const rawStorage = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (rawStorage) {
      parsedFromStorage = normalizeConsentState(JSON.parse(rawStorage));
    }
  } catch {
    parsedFromStorage = null;
  }

  if (parsedFromStorage) {
    return parsedFromStorage;
  }

  const rawCookie = readConsentCookie();
  if (rawCookie) {
    try {
      const parsedFromCookie = normalizeConsentState(JSON.parse(rawCookie));
      if (parsedFromCookie) {
        try {
          window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(parsedFromCookie));
        } catch {
          // Ignore storage quota or private mode restrictions
        }
        return parsedFromCookie;
      }
    } catch {
      // Ignore malformed cookie
    }
  }

  return createDefaultConsentState();
}

export function hasConsent(category: ConsentCategory): boolean {
  if (category === "necessary") return true;
  const state = getConsentState();
  return Boolean(state.hasResponded && state.categories[category]);
}

export function shouldShowConsentBanner(state?: ConsentState): boolean {
  if (typeof window === "undefined") return false;
  if (isDesktopApp()) return false;
  const current = state ?? getConsentState();
  return !current.hasResponded;
}

function cleanupDisallowedConsentArtifacts(state: ConsentState): void {
  if (typeof window === "undefined") return;

  if (!state.hasResponded || !state.categories.preferences) {
    for (const cookieName of OPTIONAL_PREFERENCE_COOKIES) {
      expireCookie(cookieName);
    }
    for (const storageKey of OPTIONAL_PREFERENCE_STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore storage error
      }
    }
  }

  if (!state.hasResponded || !state.categories.analytics) {
    for (const storageKey of OPTIONAL_ANALYTICS_STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore storage error
      }
    }
  }
}

export function applyConsentDomState(state: ConsentState): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  root.dataset.consentStatus = state.hasResponded ? "responded" : "pending";
  root.dataset.consentNecessary = "true";
  root.dataset.consentPreferences = String(
    Boolean(state.hasResponded && state.categories.preferences)
  );
  root.dataset.consentAnalytics = String(
    Boolean(state.hasResponded && state.categories.analytics)
  );
  root.dataset.consentThirdParty = String(
    Boolean(state.hasResponded && state.categories.third_party)
  );

  const blockedScripts = document.querySelectorAll<HTMLScriptElement>(
    "script[data-consent-category]"
  );

  blockedScripts.forEach((scriptEl) => {
    const rawCat = scriptEl.getAttribute("data-consent-category");
    if (
      rawCat !== "necessary" &&
      rawCat !== "preferences" &&
      rawCat !== "analytics" &&
      rawCat !== "third_party"
    ) {
      return;
    }

    const allowed =
      rawCat === "necessary" || Boolean(state.hasResponded && state.categories[rawCat]);

    if (allowed && scriptEl.type === "text/plain" && scriptEl.dataset.consentActivated !== "true") {
      const replacement = document.createElement("script");
      for (const attr of Array.from(scriptEl.attributes)) {
        if (attr.name === "type" || attr.name === "data-consent-activated") continue;
        replacement.setAttribute(attr.name, attr.value);
      }
      replacement.dataset.consentActivated = "true";
      if (scriptEl.textContent) {
        replacement.textContent = scriptEl.textContent;
      }
      scriptEl.dataset.consentActivated = "true";
      scriptEl.parentNode?.replaceChild(replacement, scriptEl);
    }
  });
}

function persistAndBroadcastConsent(nextState: ConsentState): ConsentState {
  if (typeof window !== "undefined") {
    const serialized = JSON.stringify(nextState);
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage error
    }
    writeConsentCookie(serialized);
    cleanupDisallowedConsentArtifacts(nextState);
    applyConsentDomState(nextState);
    window.dispatchEvent(
      new CustomEvent<ConsentState>(CONSENT_CHANGED_EVENT, {
        detail: nextState,
      })
    );
  }
  return nextState;
}

export function saveConsentChoices(
  partial: Partial<Omit<ConsentCategories, "necessary">>
): ConsentState {
  const current = getConsentState();
  const nextState: ConsentState = {
    version: CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
    hasResponded: true,
    categories: {
      necessary: true,
      preferences:
        partial.preferences !== undefined
          ? Boolean(partial.preferences)
          : current.categories.preferences,
      analytics:
        partial.analytics !== undefined ? Boolean(partial.analytics) : current.categories.analytics,
      third_party:
        partial.third_party !== undefined
          ? Boolean(partial.third_party)
          : current.categories.third_party,
    },
  };

  return persistAndBroadcastConsent(nextState);
}

export function acceptAllConsent(): ConsentState {
  return saveConsentChoices({
    preferences: true,
    analytics: true,
    third_party: true,
  });
}

export function rejectNonEssentialConsent(): ConsentState {
  return saveConsentChoices({
    preferences: false,
    analytics: false,
    third_party: false,
  });
}

export function revokeConsent(options?: { reopenBanner?: boolean }): ConsentState {
  const nextState: ConsentState = {
    version: CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
    hasResponded: options?.reopenBanner ? false : true,
    categories: {
      necessary: true,
      preferences: false,
      analytics: false,
      third_party: false,
    },
  };

  return persistAndBroadcastConsent(nextState);
}

export function dispatchOpenCookiePreferences(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_PREFERENCES_EVENT));
}

export function registerManagedScript(options: ManagedScriptOptions): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const elementId = `chrono-consent-script-${options.id}`;
  let active = false;

  const syncScript = () => {
    const allowed = hasConsent(options.category);
    const existing = document.getElementById(elementId);

    if (allowed && !active) {
      active = true;
      if (!existing && (options.src || options.inlineCode)) {
        const script = document.createElement("script");
        script.id = elementId;
        script.dataset.consentManaged = "true";
        script.dataset.consentCategory = options.category;
        script.dataset.consentActivated = "true";
        if (options.attributes) {
          for (const [key, val] of Object.entries(options.attributes)) {
            script.setAttribute(key, val);
          }
        }
        if (options.src) {
          script.src = options.src;
          script.async = true;
        } else if (options.inlineCode) {
          script.textContent = options.inlineCode;
        }
        document.head.appendChild(script);
      }
      options.onActivate?.();
    } else if (!allowed && active) {
      active = false;
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
      options.onRevoke?.();
    }
  };

  syncScript();

  const onConsentChange = () => {
    syncScript();
  };

  window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChange);

  return () => {
    window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
    const existing = document.getElementById(elementId);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    if (active) {
      active = false;
      options.onRevoke?.();
    }
  };
}

export function isServiceActive(service: ConsentServiceEntry, state: ConsentState): boolean {
  if (service.category === "necessary") return true;
  return Boolean(state.hasResponded && state.categories[service.category]);
}
