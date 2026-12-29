"use client";

import React, { useState } from "react";
import {
  Branches,
  Cabinet,
  Exploded,
  Hub,
  Keyboard,
  Lockers,
  Padlock,
  Plot,
  Relay,
  Riffle,
  Settle,
  Stack,
  Terminal,
  Terrain,
  Vault,
} from "@lucasmarkes/hairline/react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export type HairlineFigureKind =
  | "exploded"
  | "branches"
  | "relay"
  | "settle"
  | "vault"
  | "lockers"
  | "padlock"
  | "terminal"
  | "keyboard"
  | "hub"
  | "stack"
  | "cabinet"
  | "riffle"
  | "terrain"
  | "plot";

const FIGURE_MAP = {
  exploded: Exploded,
  branches: Branches,
  relay: Relay,
  settle: Settle,
  vault: Vault,
  lockers: Lockers,
  padlock: Padlock,
  terminal: Terminal,
  keyboard: Keyboard,
  hub: Hub,
  stack: Stack,
  cabinet: Cabinet,
  riffle: Riffle,
  terrain: Terrain,
  plot: Plot,
} as const;

export interface HairlineFigureProps {
  kind: HairlineFigureKind;
  label: string;
  caption?: string;
  intensity?: number;
  play?: boolean;
  showReadout?: boolean;
  variant?: "light" | "dark";
  className?: string;
}

export const HairlineFigure: React.FC<HairlineFigureProps> = ({
  kind,
  label,
  caption,
  intensity = 0.65,
  play = false,
  showReadout = false,
  variant = "light",
  className,
}) => {
  const Component = FIGURE_MAP[kind];
  const { isIt, translateTerm } = useTranslation();
  const [readout, setReadout] = useState<string>("");
  const displayReadout =
    readout === "rest" ? (isIt ? "riposo" : "rest") : translateTerm(readout);

  return (
    <figure
      className={cn(
        "hl-card flex flex-col min-w-0 overflow-hidden",
        variant === "dark" && "bg-[#09090b] shadow-none border border-zinc-800",
        className
      )}
    >
      <div
        className={cn(
          "w-full max-w-[440px] mx-auto px-5 pt-5 pb-3",
          variant === "light" ? "chrono-hairline-light" : "chrono-hairline"
        )}
      >
        <Component
          theme={variant}
          intensity={intensity}
          play={play}
          label={label}
          onRead={showReadout ? setReadout : undefined}
          className="w-full"
        />
      </div>
      {(caption || (showReadout && readout)) && (
        <figcaption
          className={cn(
            "px-5 py-3 text-[12.5px] leading-[1.5] flex items-center justify-between gap-3 border-t",
            variant === "light"
              ? "border-black/[0.06] text-neutral-500"
              : "border-zinc-800 text-zinc-400"
          )}
        >
          <span className="min-w-0">{caption}</span>
          {showReadout && readout && (
            <span className="font-mono text-[11px] tabular-nums text-emerald-600 shrink-0">
              {displayReadout}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
};
