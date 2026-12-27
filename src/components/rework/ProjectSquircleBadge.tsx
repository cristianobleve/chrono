"use client";

import React, { useEffect, useState } from "react";
import {
  Box,
  Code2,
  Cpu,
  Database,
  FolderKanban,
  Globe,
  Layers,
  Lock,
  Rocket,
  Server,
  Shield,
  Terminal,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { getReicon } from "@/lib/icons/reiconRegistry";

export type ProjectIconKey = "chrono" | "everything" | "verdant" | "keystone" | "impianto" | "default";

interface ProjectSquircleBadgeProps {
  iconKey?: ProjectIconKey;
  icon?: string | null;
  iconBg?: string | null;
  iconColor?: string | null;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const PROJECT_ICON_SURFACE: Record<ProjectIconKey, { bg: string; border: string; fg: string }> = {
  chrono: { bg: "#111115", border: "rgba(255, 255, 255, 0.22)", fg: "#ffffff" },
  everything: { bg: "#14161a", border: "rgba(212, 212, 216, 0.22)", fg: "#f4f4f5" },
  verdant: { bg: "#101b16", border: "rgba(110, 231, 183, 0.24)", fg: "#a7f3d0" },
  keystone: { bg: "#181414", border: "rgba(252, 165, 165, 0.24)", fg: "#fca5a5" },
  impianto: { bg: "#191611", border: "rgba(251, 191, 36, 0.26)", fg: "#fcd34d" },
  default: { bg: "#141418", border: "rgba(255, 255, 255, 0.16)", fg: "#e4e4e7" },
};

const LUCIDE_PROJECT_ICONS = {
  globe: Globe,
  terminal: Terminal,
  code: Code2,
  zap: Zap,
  shield: Shield,
  cpu: Cpu,
  database: Database,
  layers: Layers,
  rocket: Rocket,
  box: Box,
  server: Server,
  lock: Lock,
  kanban: FolderKanban,
} as const;

export function inferProjectIconKey(
  name?: string | null,
  slug?: string | null,
  icon?: string | null
): ProjectIconKey {
  const haystack = `${name || ""} ${slug || ""} ${icon || ""}`.toLowerCase();
  if (haystack.includes("chrono")) return "chrono";
  if (haystack.includes("everything")) return "everything";
  if (haystack.includes("verdant")) return "verdant";
  if (haystack.includes("keystone")) return "keystone";
  if (haystack.includes("impianto")) return "impianto";
  return "default";
}

function isMediaUrl(val?: string | null): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  );
}

const ProjectGlyph: React.FC<{
  iconKey: ProjectIconKey;
  icon?: string | null;
  name?: string;
  size: number;
  color: string;
}> = ({ iconKey, icon, name, size, color }) => {
  const normalizedIcon = (icon || "").trim().toLowerCase();
  if (normalizedIcon && normalizedIcon in LUCIDE_PROJECT_ICONS) {
    const IconComp = LUCIDE_PROJECT_ICONS[normalizedIcon as keyof typeof LUCIDE_PROJECT_ICONS];
    return <IconComp style={{ width: size, height: size, color }} strokeWidth={1.75} aria-hidden="true" />;
  }

  const reiconComp = normalizedIcon ? getReicon(normalizedIcon) : null;
  if (reiconComp) {
    const ReiconComp = reiconComp;
    return <ReiconComp size={size} color={color} className="shrink-0" />;
  }

  switch (iconKey) {
    case "chrono":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.7" />
          <circle cx="12" cy="12" r="5" stroke={color} strokeWidth="1.5" strokeOpacity="0.85" />
          <circle cx="12" cy="12" r="1.5" fill={color} />
        </svg>
      );

    case "everything":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="5.75" stroke={color} strokeWidth="1.7" />
          <path d="M15 15L19.25 19.25" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="10.5" cy="10.5" r="1.75" fill={color} fillOpacity="0.7" />
        </svg>
      );

    case "verdant":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 4.5C7.6 5.2 5.2 8.7 5.2 13.1C5.2 16.5 7.7 19.2 11.4 19.5C15.9 19.5 18.8 16.3 18.8 11.6C18.8 7.5 16 5.1 12 4.5Z"
            stroke={color}
            strokeWidth="1.65"
          />
          <path d="M12 8.2V16.8M12 12.6L15.4 9.6" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case "keystone":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6.5 5H17.5L19.5 9.5L16.2 19H7.8L4.5 9.5L6.5 5Z"
            stroke={color}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10.2" r="1.6" fill={color} />
          <path d="M12 11.8V15.2" stroke={color} strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );

    case "impianto":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4.75" y="4.75" width="14.5" height="14.5" rx="3" stroke={color} strokeWidth="1.6" />
          <path d="M13.1 8L9.5 12.5H12.2L10.9 16L14.5 11.5H11.8L13.1 8Z" fill={color} />
        </svg>
      );

    default: {
      const char = (icon && icon.length === 1 ? icon : name?.charAt(0) || "").toUpperCase();
      if (char && /^[A-Z0-9]$/.test(char)) {
        return (
          <span
            className="font-semibold leading-none select-none"
            style={{ fontSize: Math.max(10, Math.round(size * 0.62)), color }}
          >
            {char}
          </span>
        );
      }
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="5" y="5" width="14" height="14" rx="3" stroke={color} strokeWidth="1.65" />
          <circle cx="12" cy="12" r="2" fill={color} />
        </svg>
      );
    }
  }
};

export const ProjectSquircleBadge: React.FC<ProjectSquircleBadgeProps> = ({
  iconKey,
  icon,
  iconBg,
  iconColor,
  name,
  size = "md",
  className,
}) => {
  const effectiveKey = iconKey || inferProjectIconKey(name, undefined, icon);
  const surface = PROJECT_ICON_SURFACE[effectiveKey] || PROJECT_ICON_SURFACE.default;

  const sizeMap: Record<
    NonNullable<ProjectSquircleBadgeProps["size"]>,
    { box: string; icon: number; shape: string }
  > = {
    xs: { box: "w-5 h-5", icon: 11, shape: "rw-squircle-badge-sm" },
    sm: { box: "w-7 h-7", icon: 14, shape: "rw-squircle-badge-sm" },
    md: { box: "w-10 h-10", icon: 20, shape: "rw-squircle-badge" },
    lg: { box: "w-12 h-12", icon: 23, shape: "rw-squircle-badge" },
    xl: { box: "w-16 h-16", icon: 30, shape: "rw-squircle-badge-xl" },
  };

  const cfg = sizeMap[size];
  const resolvedImage = isMediaUrl(icon) ? resolveClientMediaUrl(icon) : null;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedImage]);

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 border select-none overflow-hidden",
        cfg.box,
        cfg.shape,
        className
      )}
      style={{
        backgroundColor: iconBg && iconBg !== "#121419" ? iconBg : surface.bg,
        borderColor: surface.border,
        boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 8px 20px -6px rgba(0, 0, 0, 0.75)",
      }}
      title={name}
    >
      {resolvedImage && !imgFailed ? (
        <img
          src={resolvedImage}
          alt={name || ""}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <ProjectGlyph
          iconKey={effectiveKey}
          icon={resolvedImage ? null : icon}
          name={name}
          size={cfg.icon}
          color={iconColor && iconColor !== "#71717a" ? iconColor : surface.fg}
        />
      )}
    </span>
  );
};
