import { getRuntimeLanguage, tf, trStatic, type SupportedLanguage } from "@/i18n/translator";

/**
 * Cron Job Utility for Chrono Platform
 * Translates between visual schedule parameters, standard 5-part cron syntax (* * * * *),
 * and human-readable natural language in English and Italian.
 */

export interface CronPreset {
  id: string;
  label: string;
  description: string;
  cron: string;
}

const CRON_PRESET_DEFS: Array<{
  id: string;
  enLabel: string;
  itLabel: string;
  enDescription: string;
  itDescription: string;
  cron: string;
}> = [
  {
    id: "hourly",
    enLabel: "Every hour",
    itLabel: "Ogni ora",
    enDescription: "At minute 0 of every hour",
    itDescription: "Al minuto 0 di ogni ora",
    cron: "0 * * * *",
  },
  {
    id: "daily_morning",
    enLabel: "Every day at 09:00",
    itLabel: "Ogni giorno alle 09:00",
    enDescription: "Monday through Sunday at start of day",
    itDescription: "Dal lunedì alla domenica all'inizio giornata",
    cron: "0 9 * * *",
  },
  {
    id: "weekdays_morning",
    enLabel: "Weekdays at 09:00",
    itLabel: "Giorni lavorativi alle 09:00",
    enDescription: "Monday to Friday at 09:00",
    itDescription: "Da lunedì a venerdì alle 09:00",
    cron: "0 9 * * 1-5",
  },
  {
    id: "weekly_monday",
    enLabel: "Every Monday at 09:00",
    itLabel: "Ogni Lunedì alle 09:00",
    enDescription: "At the start of the work week",
    itDescription: "All'apertura della settimana lavorativa",
    cron: "0 9 * * 1",
  },
  {
    id: "biweekly_1_15",
    enLabel: "Twice a month (1st and 15th)",
    itLabel: "Bimensile (1° e 15°)",
    enDescription: "First and fifteenth day of the month at 10:00",
    itDescription: "Il primo e il quindicesimo giorno del mese alle 10:00",
    cron: "0 10 1,15 * *",
  },
  {
    id: "monthly_first",
    enLabel: "Monthly (1st day)",
    itLabel: "Ogni mese (1° giorno)",
    enDescription: "First day of every month at 09:00",
    itDescription: "Il primo giorno di ogni mese alle 09:00",
    cron: "0 9 1 * *",
  },
  {
    id: "weekly_friday_wrap",
    enLabel: "Friday Sprint Wrap (17:00)",
    itLabel: "Venerdì Sprint Wrap (17:00)",
    enDescription: "Every Friday afternoon for retrospective or wrap-up",
    itDescription: "Ogni venerdì pomeriggio per retrospettiva o chiusura",
    cron: "0 17 * * 5",
  },
];

export function getCronPresets(lang?: SupportedLanguage): CronPreset[] {
  const activeLang = lang || getRuntimeLanguage();
  return CRON_PRESET_DEFS.map((p) => ({
    id: p.id,
    label: tf(activeLang, p.enLabel, p.itLabel),
    description: tf(activeLang, p.enDescription, p.itDescription),
    cron: p.cron,
  }));
}

export const CRON_PRESETS: CronPreset[] = CRON_PRESET_DEFS.map((p) => ({
  id: p.id,
  get label() {
    return trStatic(p.enLabel, p.itLabel);
  },
  get description() {
    return trStatic(p.enDescription, p.itDescription);
  },
  cron: p.cron,
}));

const WEEKDAY_NAMES_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const WEEKDAY_NAMES_IT = [
  "Domenica",
  "Lunedì",
  "Martedì",
  "Mercoledì",
  "Giovedì",
  "Venerdì",
  "Sabato",
];

const MONTH_NAMES_EN = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_NAMES_IT = [
  "",
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

/**
 * Validates a standard 5-part cron expression:
 * [minute: 0-59] [hour: 0-23] [day of month: 1-31] [month: 1-12] [day of week: 0-6 or 1-7]
 */
export function isValidCron(cron: string): boolean {
  if (!cron || typeof cron !== "string") return false;
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return false;

  // Basic regex check for valid characters in cron fields
  const fieldRegex = /^(\*|[0-9,\-\/]+)$/;
  return parts.every((p) => fieldRegex.test(p));
}

/**
 * Translates a 5-part cron expression into natural English or Italian
 */
export function describeCron(cron: string, lang?: SupportedLanguage): string {
  const activeLang = lang || getRuntimeLanguage();
  if (!cron || !isValidCron(cron)) {
    return tf(activeLang, "Invalid cron expression", "Espressione cron non valida");
  }

  const parts = cron.trim().split(/\s+/);
  const [minute, hour, dom, month, dow] = parts;

  // Check against known presets first
  const match = CRON_PRESET_DEFS.find((p) => p.cron === cron.trim());
  if (match) {
    return tf(activeLang, match.enLabel, match.itLabel);
  }

  const weekdayNames = activeLang === "it" ? WEEKDAY_NAMES_IT : WEEKDAY_NAMES_EN;
  const monthNames = activeLang === "it" ? MONTH_NAMES_IT : MONTH_NAMES_EN;

  let timeDesc = "";
  if (minute === "*" && hour === "*") {
    timeDesc = tf(activeLang, "every minute", "ogni minuto");
  } else if (minute.startsWith("*/") && hour === "*") {
    const interval = minute.replace("*/", "");
    timeDesc = tf(activeLang, "every {{interval}} minutes", "ogni {{interval}} minuti", { interval });
  } else if (minute === "0" && hour === "*") {
    timeDesc = tf(activeLang, "at the start of every hour", "all'inizio di ogni ora");
  } else if (minute.startsWith("*/") && hour !== "*") {
    const interval = minute.replace("*/", "");
    timeDesc = tf(
      activeLang,
      "every {{interval}} min during hour {{hour}}",
      "ogni {{interval}} min alle ore {{hour}}",
      { interval, hour }
    );
  } else {
    const formattedMin = minute.padStart(2, "0");
    const formattedHour = hour === "*" ? tf(activeLang, "every hour", "ogni ora") : hour.padStart(2, "0");
    timeDesc =
      hour === "*"
        ? tf(activeLang, "at minute {{min}} past every hour", "al minuto {{min}}", { min: formattedMin })
        : tf(activeLang, "at {{hour}}:{{min}}", "alle {{hour}}:{{min}}", {
            hour: formattedHour,
            min: formattedMin,
          });
  }

  let daysDesc = "";
  if (dow === "*" && dom === "*") {
    daysDesc = tf(activeLang, "every day", "di ogni giorno");
  } else if (dow === "1-5") {
    daysDesc = tf(activeLang, "on weekdays (Mon-Fri)", "nei giorni feriali (Lun-Ven)");
  } else if (dow === "0,6" || dow === "6,0") {
    daysDesc = tf(activeLang, "on weekends (Sat-Sun)", "nel weekend (Sab-Dom)");
  } else if (dow !== "*") {
    const dayIndices = dow.split(",").map((d) => parseInt(d.trim(), 10));
    const namedDays = dayIndices
      .filter((d) => !isNaN(d) && d >= 0 && d <= 6)
      .map((d) => weekdayNames[d]);
    daysDesc =
      namedDays.length > 0
        ? tf(activeLang, "every {{days}}", "ogni {{days}}", { days: namedDays.join(", ") })
        : tf(activeLang, "on days ({{dow}})", "nei giorni ({{dow}})", { dow });
  }

  if (dom !== "*") {
    daysDesc += tf(activeLang, " on day {{dom}} of the month", " il giorno {{dom}} del mese", { dom });
  }

  let monthDesc = "";
  if (month !== "*") {
    const mIdx = parseInt(month, 10);
    const monthLabel =
      monthNames[mIdx] || tf(activeLang, "month {{month}}", "mese {{month}}", { month });
    monthDesc = ` in ${monthLabel}`;
  }

  const prefix = tf(activeLang, "Runs", "Eseguito");
  return `${prefix} ${timeDesc} ${daysDesc}${monthDesc}`.replace(/\s+/g, " ").trim();
}

/**
 * Calculates an approximate next run Date for preview
 */
export function getNextCronRun(cron: string): Date | null {
  if (!isValidCron(cron)) return null;
  const parts = cron.trim().split(/\s+/);
  const [minPart, hourPart, domPart, , dowPart] = parts;

  const now = new Date();
  const next = new Date(now.getTime() + 60000); // start at next minute

  const targetMin = minPart === "*" ? next.getMinutes() : minPart.includes("/") ? Math.ceil(next.getMinutes() / parseInt(minPart.split("/")[1], 10)) * parseInt(minPart.split("/")[1], 10) : parseInt(minPart, 10);
  const targetHour = hourPart === "*" ? next.getHours() : parseInt(hourPart, 10);

  if (!isNaN(targetMin) && !isNaN(targetHour)) {
    next.setHours(targetHour, targetMin, 0, 0);
    if (next.getTime() <= now.getTime()) {
      next.setDate(next.getDate() + 1);
    }
  }

  // Handle specific day of week if specified
  if (dowPart !== "*" && !dowPart.includes("-") && !dowPart.includes(",")) {
    const targetDow = parseInt(dowPart, 10);
    if (!isNaN(targetDow)) {
      while (next.getDay() !== targetDow) {
        next.setDate(next.getDate() + 1);
      }
    }
  }

  return next;
}
