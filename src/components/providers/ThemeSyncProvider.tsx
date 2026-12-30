"use client";

import React, { useEffect } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import {
  CHRONO_PALETTE_STORAGE_KEY,
  CHRONO_THEME_STORAGE_KEY,
  applyChronoAppearance,
  normalizeChronoPalette,
  normalizeChronoThemeMode,
  persistChronoAppearance,
  readStoredPalette,
  readStoredThemeMode,
} from "@/lib/theme";

export const ThemeSyncProvider: React.FC = () => {
  const theme = useLinearStore((state) => state.preferences?.theme || "dark");
  const colorPalette = useLinearStore((state) => state.preferences?.colorPalette || "monochrome");
  const updatePreferences = useLinearStore((state) => state.updatePreferences);
  const hydrated = useLinearStore((state) => state._hasHydrated);

  // Sync any pre-existing localStorage preference once store hydrates
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const storedTheme = readStoredThemeMode(theme);
    const storedPalette = readStoredPalette(colorPalette);
    if (storedTheme !== theme || storedPalette !== colorPalette) {
      updatePreferences({ theme: storedTheme, colorPalette: storedPalette });
    }
  }, [hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply active theme + palette and keep system listener & cross-tab sync live
  useEffect(() => {
    const activeTheme = normalizeChronoThemeMode(theme);
    const activePalette = normalizeChronoPalette(colorPalette);

    applyChronoAppearance(activeTheme, activePalette);
    persistChronoAppearance(activeTheme, activePalette);

    if (typeof window === "undefined") return;

    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    const onMediaChange = () => {
      if (normalizeChronoThemeMode(useLinearStore.getState().preferences?.theme) === "system") {
        applyChronoAppearance("system", activePalette);
      }
    };

    const onStorageChange = (ev: StorageEvent) => {
      if (ev.key === CHRONO_THEME_STORAGE_KEY || ev.key === CHRONO_PALETTE_STORAGE_KEY) {
        const nextTheme = readStoredThemeMode(activeTheme);
        const nextPalette = readStoredPalette(activePalette);
        applyChronoAppearance(nextTheme, nextPalette);
        updatePreferences({ theme: nextTheme, colorPalette: nextPalette });
      }
    };

    mq?.addEventListener?.("change", onMediaChange);
    window.addEventListener("storage", onStorageChange);

    return () => {
      mq?.removeEventListener?.("change", onMediaChange);
      window.removeEventListener("storage", onStorageChange);
    };
  }, [theme, colorPalette, updatePreferences]);

  return null;
};
