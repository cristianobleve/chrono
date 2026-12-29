import { driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import "@/styles/driver-theme.css";
import { getRuntimeLanguage, tf, type SupportedLanguage } from "@/i18n/translator";

const TOUR_STORAGE_KEY = "chrono_tour_completed_v2";

export function isTourCompleted(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(TOUR_STORAGE_KEY) === "true";
}

export function resetTourStatus(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOUR_STORAGE_KEY);
}

export function getChronoTourSteps(lang?: SupportedLanguage): DriveStep[] {
  const activeLang = lang || getRuntimeLanguage();
  return [
    {
      element: '[data-tour="workspace-switcher"]',
      popover: {
        title: tf(activeLang, "Workspace Switcher", "Area di Lavoro"),
        description: tf(
          activeLang,
          "Switch between workspaces or create new ones with custom logos, themes, and preferences.",
          "Passa da un workspace all'altro o creane di nuovi con logo, tema e preferenze su misura."
        ),
        side: "bottom",
        align: "start",
      },
    },
    {
      element: '[data-tour="main-nav"]',
      popover: {
        title: tf(activeLang, "Main Navigation", "Navigazione Principale"),
        description: tf(
          activeLang,
          "Quickly access Projects, Issue Tracker, Timeline history, and saved Views.",
          "Accedi rapidamente a Progetti, Issue Tracker, Cronologia temporale e Viste salvate."
        ),
        side: "bottom",
        align: "center",
      },
    },
    {
      element: '[data-tour="search-command"]',
      popover: {
        title: tf(activeLang, "Command Palette & Search", "Command Palette & Ricerca"),
        description: tf(
          activeLang,
          "Press Cmd+K or Ctrl+K to search issues, navigate between projects, or run quick actions without a mouse.",
          "Premi Cmd+K o Ctrl+K per cercare issue, navigare tra i progetti o eseguire comandi veloci senza mouse."
        ),
        side: "bottom",
        align: "end",
      },
    },
    {
      element: '[data-tour="new-issue-btn"]',
      popover: {
        title: tf(activeLang, "Quick Create", "Creazione Rapida"),
        description: tf(
          activeLang,
          "Create a new issue immediately by clicking this button or pressing the C key on your keyboard.",
          "Crea una nuova issue all'istante cliccando questo pulsante o premendo il tasto C da tastiera."
        ),
        side: "bottom",
        align: "end",
      },
    },
  ];
}

export function startChronoTour(options?: { force?: boolean; lang?: SupportedLanguage }): void {
  if (typeof window === "undefined") return;

  if (!options?.force && isTourCompleted()) {
    return;
  }

  const activeLang = options?.lang || getRuntimeLanguage();
  const steps = getChronoTourSteps(activeLang);

  // Filter only steps whose target elements are present in the current DOM
  const validSteps = steps.filter((step) => {
    if (!step.element || typeof step.element !== "string") return true;
    return Boolean(document.querySelector(step.element));
  });

  if (validSteps.length === 0) return;

  const driverObj = driver({
    showProgress: true,
    animate: true,
    overlayColor: "rgba(0, 0, 0, 0.75)",
    popoverClass: "chrono-driver-popover",
    nextBtnText: tf(activeLang, "Next", "Avanti"),
    prevBtnText: tf(activeLang, "Back", "Indietro"),
    doneBtnText: tf(activeLang, "Get started", "Inizia"),
    progressText: tf(activeLang, "{{current}} of {{total}}", "{{current}} di {{total}}"),
    onDestroyed: () => {
      localStorage.setItem(TOUR_STORAGE_KEY, "true");
    },
    steps: validSteps,
  });

  driverObj.drive();
}
