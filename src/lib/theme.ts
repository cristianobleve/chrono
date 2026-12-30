import type { ChronoColorPaletteId, ChronoThemeMode } from "@/lib/runtimeConfig";

export type { ChronoColorPaletteId, ChronoThemeMode };

export const CHRONO_THEME_STORAGE_KEY = "chrono_theme";
export const CHRONO_PALETTE_STORAGE_KEY = "chrono_palette";

export interface ChronoPaletteSpec {
  id: ChronoColorPaletteId;
  nameEn: string;
  nameIt: string;
  descriptionEn: string;
  descriptionIt: string;
  swatches: {
    darkBg: string;
    darkSurface: string;
    darkAccent: string;
    lightBg: string;
    lightSurface: string;
    lightAccent: string;
  };
}

export const CHRONO_COLOR_PALETTES: readonly ChronoPaletteSpec[] = [
  {
    id: "monochrome",
    nameEn: "Monochrome",
    nameIt: "Monocromatico",
    descriptionEn: "Neutral obsidian and crisp white with zero chromatic noise.",
    descriptionIt: "Nero ossidiana e bianco netto senza interferenze cromatiche.",
    swatches: {
      darkBg: "#090a0d",
      darkSurface: "#17191f",
      darkAccent: "#f1f3f5",
      lightBg: "#f5f6f8",
      lightSurface: "#ffffff",
      lightAccent: "#0c0d10",
    },
  },
  {
    id: "slate",
    nameEn: "Slate Steel",
    nameIt: "Ardesia",
    descriptionEn: "Cool graphite slate surfaces with crisp steel contrast.",
    descriptionIt: "Superfici grafite fredde con contrasto acciaio ad alta leggibilità.",
    swatches: {
      darkBg: "#0b0e14",
      darkSurface: "#171c26",
      darkAccent: "#e2e8f0",
      lightBg: "#f1f5f9",
      lightSurface: "#ffffff",
      lightAccent: "#0f172a",
    },
  },
  {
    id: "cobalt",
    nameEn: "Cobalt Focus",
    nameIt: "Cobalto",
    descriptionEn: "Neutral structural chrome with calibrated cobalt action accents.",
    descriptionIt: "Struttura neutra con accenti cobalto calibrati sui controlli attivi.",
    swatches: {
      darkBg: "#090b10",
      darkSurface: "#151822",
      darkAccent: "#93c5fd",
      lightBg: "#f4f6fa",
      lightSurface: "#ffffff",
      lightAccent: "#1d4ed8",
    },
  },
  {
    id: "emerald",
    nameEn: "Emerald Signal",
    nameIt: "Smeraldo",
    descriptionEn: "Monochrome workspace surfaces paired with emerald delivery focus.",
    descriptionIt: "Superfici monocromatiche con accenti smeraldo sui controlli principali.",
    swatches: {
      darkBg: "#080b0a",
      darkSurface: "#141917",
      darkAccent: "#6ee7b7",
      lightBg: "#f3f6f4",
      lightSurface: "#ffffff",
      lightAccent: "#047857",
    },
  },
  {
    id: "stone",
    nameEn: "Archival Stone",
    nameIt: "Pietra Neutra",
    descriptionEn: "Low-glare neutral charcoal dark and soft archival paper light.",
    descriptionIt: "Antracite neutra in modalità scura e carta tecnica in modalità chiara.",
    swatches: {
      darkBg: "#0c0c0b",
      darkSurface: "#191917",
      darkAccent: "#f5f5f4",
      lightBg: "#f5f5f4",
      lightSurface: "#ffffff",
      lightAccent: "#1c1917",
    },
  },
] as const;

export function normalizeChronoThemeMode(raw: unknown): ChronoThemeMode {
  if (raw === "dark" || raw === "light" || raw === "system") return raw;
  return "dark";
}

export function normalizeChronoPalette(raw: unknown): ChronoColorPaletteId {
  if (
    raw === "monochrome" ||
    raw === "slate" ||
    raw === "cobalt" ||
    raw === "emerald" ||
    raw === "stone"
  ) {
    return raw;
  }
  return "monochrome";
}

export function resolveEffectiveTheme(mode: ChronoThemeMode): "dark" | "light" {
  if (mode === "dark" || mode === "light") return mode;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "dark";
}

export function readStoredThemeMode(fallback: ChronoThemeMode = "dark"): ChronoThemeMode {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(CHRONO_THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light" || raw === "system") return raw;
  } catch {
    // Ignore storage read blocks
  }
  return fallback;
}

export function readStoredPalette(
  fallback: ChronoColorPaletteId = "monochrome"
): ChronoColorPaletteId {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(CHRONO_PALETTE_STORAGE_KEY);
    if (raw) return normalizeChronoPalette(raw);
  } catch {
    // Ignore storage read blocks
  }
  return fallback;
}

export function applyChronoAppearance(
  mode: ChronoThemeMode,
  palette: ChronoColorPaletteId
): "dark" | "light" {
  const normalizedMode = normalizeChronoThemeMode(mode);
  const normalizedPalette = normalizeChronoPalette(palette);
  const resolved = resolveEffectiveTheme(normalizedMode);

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    const isMarketingPaper = root.dataset.chronoSite === "paper";
    root.dataset.chronoTheme = normalizedMode;
    root.dataset.chronoResolvedTheme = resolved;
    root.dataset.chronoPalette = normalizedPalette;

    if (!isMarketingPaper) {
      root.classList.toggle("dark", resolved === "dark");
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) {
        meta.setAttribute("content", normalizedMode === "system" ? "light dark" : resolved);
      }
    }
  }

  return resolved;
}

export function persistChronoAppearance(
  mode: ChronoThemeMode,
  palette: ChronoColorPaletteId
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHRONO_THEME_STORAGE_KEY, normalizeChronoThemeMode(mode));
    window.localStorage.setItem(CHRONO_PALETTE_STORAGE_KEY, normalizeChronoPalette(palette));
  } catch {
    // Ignore storage quota blocks
  }
}
