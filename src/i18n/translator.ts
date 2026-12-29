import type {
  IssuePriority,
  IssueStatus,
  ProjectStatus,
  UserAvailabilityStatus,
} from "@/types";
import type { SupportedLanguage } from "./types";
export type { SupportedLanguage };

let activeRuntimeLanguage: SupportedLanguage = "en";

export function normalizeLanguage(raw?: string | null): SupportedLanguage {
  if (!raw) return "en";
  const clean = raw.trim().toLowerCase();
  if (clean === "it" || clean.startsWith("it-")) {
    return "it";
  }
  return "en";
}

export function setRuntimeLanguage(lang?: string | null): SupportedLanguage {
  const normalized = normalizeLanguage(lang);
  activeRuntimeLanguage = normalized;
  return normalized;
}

export function getRuntimeLanguage(): SupportedLanguage {
  if (typeof window === "undefined") {
    return "en";
  }
  if (activeRuntimeLanguage === "it" || activeRuntimeLanguage === "en") {
    const htmlLang = document.documentElement?.lang;
    if (htmlLang === "it" || htmlLang === "en") {
      return htmlLang;
    }
  }
  return activeRuntimeLanguage;
}

export function resolveApiLanguage(
  req?: { headers?: { get(name: string): string | null }; url?: string } | null
): SupportedLanguage {
  if (!req) return getRuntimeLanguage();
  try {
    if (req.url) {
      const parsed = new URL(req.url, "http://localhost");
      const q = parsed.searchParams.get("lang");
      if (q) return normalizeLanguage(q);
    }
  } catch {}
  const explicit = req.headers?.get("x-chrono-lang");
  if (explicit) return normalizeLanguage(explicit);
  const cookieHeader = req.headers?.get("cookie") || "";
  const cookieMatch = cookieHeader.match(/(?:^|;\s*)chrono_language=([^;]+)/);
  if (cookieMatch?.[1]) return normalizeLanguage(cookieMatch[1]);
  const acceptLang = req.headers?.get("accept-language");
  if (acceptLang) {
    const primary = acceptLang.split(",")[0]?.split(";")[0];
    if (primary) return normalizeLanguage(primary);
  }
  return "en";
}

export function pickLang<T>(lang: SupportedLanguage, enVal: T, itVal: T): T {
  return lang === "it" ? itVal : enVal;
}

export function interpolateText(
  template: string,
  vars?: Record<string, string | number | boolean | null | undefined>
): string {
  if (!vars) return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}|\{([a-zA-Z0-9_]+)\}/g, (match, k1, k2) => {
    const key = k1 || k2;
    if (!(key in vars)) return match;
    const val = vars[key];
    return val === null || val === undefined ? "" : String(val);
  });
}

export function tf(
  lang: SupportedLanguage,
  enTemplate: string,
  itTemplate: string,
  vars?: Record<string, string | number | boolean | null | undefined>
): string {
  return interpolateText(lang === "it" ? itTemplate : enTemplate, vars);
}

export function trStatic(
  enTemplate: string,
  itTemplate: string,
  vars?: Record<string, string | number | boolean | null | undefined>
): string {
  return tf(getRuntimeLanguage(), enTemplate, itTemplate, vars);
}

export function formatLocaleDate(
  input: string | Date | number,
  lang: SupportedLanguage,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }
): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input || "");
  return new Intl.DateTimeFormat(lang === "it" ? "it-IT" : "en-US", options).format(d);
}

export function formatLocaleTime(
  input: string | Date | number,
  lang: SupportedLanguage,
  options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }
): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input || "");
  return new Intl.DateTimeFormat(lang === "it" ? "it-IT" : "en-US", options).format(d);
}

export function formatLocaleCurrency(
  amount: number,
  lang: SupportedLanguage,
  currency = "EUR"
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(lang === "it" ? "it-IT" : "en-US", {
    style: "currency",
    currency,
  }).format(safe);
}

const PHRASE_EN_TO_IT: Record<string, string> = {
  "Backlog": "Backlog",
  "To Do": "Da fare",
  "In Progress": "In corso",
  "Done": "Completata",
  "Completed": "Completato",
  "Planned": "Pianificato",
  "Paused": "In pausa",
  "Canceled": "Annullato",
  "Urgent": "Urgente",
  "High": "Alta",
  "Medium": "Media",
  "Low": "Bassa",
  "None": "Nessuna",
  "Today": "Oggi",
  "Yesterday": "Ieri",
  "Tomorrow": "Domani",
  "Online": "Online",
  "Away": "Via",
  "Do Not Disturb": "Non disturbare",
  "Offline": "Offline",
  "Personal Workspace": "Workspace Personale",
  "Connected": "Connesso",
  "Active": "Attivo",
  "Draft": "Bozza",
  "Synced": "Sincronizzato",
  "Calendar": "Calendario",
  "Eisenhower Matrix": "Matrice Eisenhower",
  "Habit Tracker": "Habit Tracker",
  "Trash": "Cestino",
  "Lists": "Liste",
  "Tags": "Tag",
  "Views": "Viste",
  "Import Project": "Importa Progetto",
  "Email Templates": "Template Email",
  "Reviews": "Revisioni",
  "Timeline": "Timeline",
  "Pomodoro": "Pomodoro",
  "Chrono Agent": "Chrono Agent",
  "completed": "ha completato",
  "generated": "ha generato",
  "reports": "segnala",
};

const PHRASE_IT_TO_EN: Record<string, string> = {};
for (const [enText, itText] of Object.entries(PHRASE_EN_TO_IT)) {
  if (!(itText.toLowerCase() in PHRASE_IT_TO_EN)) {
    PHRASE_IT_TO_EN[itText.toLowerCase()] = enText;
  }
}
Object.assign(PHRASE_IT_TO_EN, {
  "completata": "Done",
  "annullata": "Canceled",
  "ora": "Now",
  "adesso": "Now",
  "attivo": "Active",
  "attiva": "Active",
  "connessa": "Connected",
  "non configurato": "Not configured",
  "non assegnata": "Unassigned",
  "nessun progetto": "No project",
  "nessuna scadenza": "No due date",
});

export function translateKnownPhrase(raw: string, lang: SupportedLanguage): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  if (lang === "it") {
    return PHRASE_EN_TO_IT[trimmed] ?? raw;
  }
  const lower = trimmed.toLowerCase();
  if (lower in PHRASE_IT_TO_EN) {
    return PHRASE_IT_TO_EN[lower];
  }
  return raw;
}

export function getLocalizedIssueStatusMeta(
  lang: SupportedLanguage
): Record<IssueStatus, { label: string; toneClass: string }> {
  const it = lang === "it";
  return {
    backlog: { label: "Backlog", toneClass: "text-sky-400" },
    todo: { label: it ? "Da fare" : "To Do", toneClass: "text-zinc-300" },
    in_progress: { label: it ? "In corso" : "In Progress", toneClass: "text-amber-400" },
    done: { label: it ? "Completata" : "Done", toneClass: "text-emerald-400" },
    canceled: { label: it ? "Annullata" : "Canceled", toneClass: "text-zinc-500" },
  };
}

export function getLocalizedProjectStatusMeta(
  lang: SupportedLanguage
): Record<ProjectStatus, { label: string; dotColor: string }> {
  const it = lang === "it";
  return {
    Planned: { label: it ? "Pianificato" : "Planned", dotColor: "#8b92a1" },
    "In Progress": { label: it ? "In corso" : "In Progress", dotColor: "#e5b54f" },
    Completed: { label: it ? "Completato" : "Completed", dotColor: "#34d399" },
    Backlog: { label: "Backlog", dotColor: "#38bdf8" },
    Paused: { label: it ? "In pausa" : "Paused", dotColor: "#6c727f" },
    Canceled: { label: it ? "Annullato" : "Canceled", dotColor: "#f87171" },
  };
}

export function getLocalizedPriorityMeta(
  lang: SupportedLanguage
): Record<IssuePriority, { label: string; color: string }> {
  const it = lang === "it";
  return {
    urgent: { label: it ? "Urgente" : "Urgent", color: "#ef6461" },
    high: { label: it ? "Alta" : "High", color: "#e89838" },
    medium: { label: it ? "Media" : "Medium", color: "#d5c668" },
    low: { label: it ? "Bassa" : "Low", color: "#689ff2" },
    none: { label: it ? "Nessuna" : "None", color: "#5e6573" },
  };
}

export function getLocalizedAvailabilityMeta(
  lang: SupportedLanguage
): Record<UserAvailabilityStatus, { label: string; color: string; dotClass: string }> {
  const it = lang === "it";
  return {
    online: { label: "Online", color: "#10b981", dotClass: "bg-emerald-400" },
    away: { label: it ? "Via" : "Away", color: "#f59e0b", dotClass: "bg-amber-400" },
    busy: { label: it ? "Non disturbare" : "Do Not Disturb", color: "#ef4444", dotClass: "bg-rose-400" },
    offline: { label: "Offline", color: "#71717a", dotClass: "bg-zinc-500" },
  };
}
