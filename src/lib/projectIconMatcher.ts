export interface MatchedProjectVisual {
  icon: string;
  iconBg: string;
  iconColor: string;
  coverGradient: string;
}

const KEYWORD_ICON_RULES: Array<{
  pattern: RegExp;
  icon: string;
  iconBg: string;
  iconColor: string;
}> = [
  { pattern: /\b(ai|neural|llm|gemini|claude|gpt|agent|ml|rag)\b/i, icon: "sparkles", iconBg: "#15171d", iconColor: "#ffffff" },
  { pattern: /\b(api|backend|server|worker|gateway|proxy|cron|sync)\b/i, icon: "server", iconBg: "#121419", iconColor: "#e4e4e7" },
  { pattern: /\b(db|database|sql|postgres|supabase|prisma|sqlite|redis)\b/i, icon: "database", iconBg: "#121419", iconColor: "#34d399" },
  { pattern: /\b(cdn|cloud|storage|r2|s3|deploy|vercel|docker|infra)\b/i, icon: "cloud", iconBg: "#0f172a", iconColor: "#38bdf8" },
  { pattern: /\b(cli|terminal|shell|script|bash|pwsh|cmd|devtool)\b/i, icon: "browserterminal", iconBg: "#111113", iconColor: "#f4f4f5" },
  { pattern: /\b(auth|security|guard|vault|shield|key|encrypt|oauth)\b/i, icon: "security", iconBg: "#1e1215", iconColor: "#f87171" },
  { pattern: /\b(ui|design|figma|theme|css|tailwind|component|studio)\b/i, icon: "palette", iconBg: "#18181b", iconColor: "#fafafa" },
  { pattern: /\b(mobile|android|ios|app|tauri|desktop|flutter)\b/i, icon: "cpu", iconBg: "#15171d", iconColor: "#a1a1aa" },
  { pattern: /\b(web|site|landing|portfolio|seo|next|astro|docs|blog)\b/i, icon: "globe", iconBg: "#121419", iconColor: "#e4e4e7" },
  { pattern: /\b(video|audio|media|image|photo|pdf|render)\b/i, icon: "layers", iconBg: "#18181b", iconColor: "#d4d4d8" },
  { pattern: /\b(analytics|metrics|finance|billing|stripe|chart|dashboard)\b/i, icon: "chartbar", iconBg: "#0f172a", iconColor: "#e2e8f0" },
];

const FALLBACK_PALETTES: Array<{ iconBg: string; iconColor: string }> = [
  { iconBg: "#15171d", iconColor: "#ffffff" },
  { iconBg: "#121419", iconColor: "#e4e4e7" },
  { iconBg: "#0f172a", iconColor: "#38bdf8" },
  { iconBg: "#062316", iconColor: "#34d399" },
  { iconBg: "#18181b", iconColor: "#a1a1aa" },
];

const DARK_GRADIENTS = [
  "linear-gradient(135deg, #09090b 0%, #18181b 50%, #27272a 100%)",
  "linear-gradient(135deg, #0a0a0f 0%, #111827 55%, #1e293b 100%)",
  "linear-gradient(135deg, #09090b 0%, #171717 55%, #262626 100%)",
  "linear-gradient(135deg, #070b12 0%, #0f172a 60%, #1e293b 100%)",
];

export function matchProjectVisuals(name: string, summary?: string | null): MatchedProjectVisual {
  const haystack = `${name} ${summary || ""}`;
  let hash = 0;
  for (let i = 0; i < haystack.length; i++) {
    hash = (hash * 31 + haystack.charCodeAt(i)) >>> 0;
  }

  for (const rule of KEYWORD_ICON_RULES) {
    if (rule.pattern.test(haystack)) {
      return {
        icon: rule.icon,
        iconBg: rule.iconBg,
        iconColor: rule.iconColor,
        coverGradient: DARK_GRADIENTS[hash % DARK_GRADIENTS.length],
      };
    }
  }

  const palette = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
  return {
    icon: "code",
    iconBg: palette.iconBg,
    iconColor: palette.iconColor,
    coverGradient: DARK_GRADIENTS[hash % DARK_GRADIENTS.length],
  };
}
