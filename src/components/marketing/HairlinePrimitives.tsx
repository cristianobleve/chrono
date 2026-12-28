"use client";

import React, { useMemo, useState } from "react";
import { Exploded } from "@lucasmarkes/hairline/react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HeroCommandOption {
  id: string;
  manager: string;
  command: string;
  ariaLabelIt: string;
  ariaLabelEn: string;
}

interface SpringCopyPillProps {
  commands: HeroCommandOption[];
  isIt: boolean;
  className?: string;
}

export const SpringCopyPill: React.FC<SpringCopyPillProps> = ({
  commands,
  isIt,
  className,
}) => {
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const active = commands[index] || commands[0];

  const handleCycle = () => {
    if (commands.length <= 1) return;
    setIndex((prev) => (prev + 1) % commands.length);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className={cn(
        "hl-pill h-[40px] max-w-full inline-flex items-center pl-3.5 pr-1.5 gap-1.5 text-[13px] font-mono text-[#0a0a0a] min-w-0",
        className
      )}
    >
      <span className="text-neutral-400 select-none shrink-0">$</span>

      {commands.length > 1 ? (
        <button
          type="button"
          onClick={handleCycle}
          title={isIt ? "Cambia comando" : "Switch command"}
          aria-label={isIt ? `Cambia comando (${active.manager})` : `Switch command (${active.manager})`}
          className="relative px-1 py-0.5 rounded-[5px] hover:bg-neutral-100 underline decoration-neutral-300 decoration-dotted underline-offset-4 text-[#0a0a0a] font-medium cursor-pointer shrink-0 hl-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          {active.manager}
        </button>
      ) : null}

      <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar">
        <code className="whitespace-nowrap select-all text-neutral-700">
          {commands.length > 1
            ? active.command.replace(new RegExp(`^${active.manager}\\s*`), "")
            : active.command}
        </code>
      </div>

      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={isIt ? active.ariaLabelIt : active.ariaLabelEn}
        data-copied={copied ? "true" : "false"}
        className="relative w-8 h-8 rounded-[7px] hover:bg-neutral-100 text-neutral-500 hover:text-[#0a0a0a] inline-flex items-center justify-center shrink-0 cursor-pointer hl-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
      >
        <span
          aria-hidden="true"
          className={cn(
            "hl-icopy-layer absolute inset-0 flex items-center justify-center",
            copied
              ? "opacity-0 scale-50 blur-[4px]"
              : "opacity-100 scale-100 blur-0"
          )}
        >
          <Copy className="w-3.5 h-3.5" />
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "hl-icopy-layer absolute inset-0 flex items-center justify-center text-emerald-600",
            copied
              ? "opacity-100 scale-100 blur-0"
              : "opacity-0 scale-50 blur-[4px]"
          )}
        >
          <Check className="w-3.5 h-3.5" />
        </span>
      </button>
    </div>
  );
};

export const HexCubeIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
    className={cn("w-4 h-4 shrink-0 text-neutral-500", className)}
  >
    <path
      d="M9 1.75L15.25 5.35V12.65L9 16.25L2.75 12.65V5.35L9 1.75Z"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M9 9L15.25 5.35"
      pathLength={1}
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      className="hl-cube-spoke hl-cube-spoke-1"
    />
    <path
      d="M9 9L2.75 5.35"
      pathLength={1}
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      className="hl-cube-spoke hl-cube-spoke-2"
    />
    <path
      d="M9 9V16.25"
      pathLength={1}
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      className="hl-cube-spoke hl-cube-spoke-3"
    />
  </svg>
);

const ISOMETRIC_GRID_LINES = (() => {
  const paths: string[] = [];
  const step = 34;
  for (let i = -8; i <= 8; i++) {
    const x1 = i * step;
    const y1 = 0;
    paths.push(`M ${x1 - 360} ${y1 - 207.8} L ${x1 + 360} ${y1 + 207.8}`);
    paths.push(`M ${x1 - 360} ${y1 + 207.8} L ${x1 + 360} ${y1 - 207.8}`);
  }
  return paths;
})();

const ISOMETRIC_DOTS_PATH = (() => {
  const segments: string[] = [];
  const dx = 34;
  const dy = 19.63;
  for (let row = -8; row <= 8; row++) {
    for (let col = -8; col <= 8; col++) {
      const cx = (col - row) * (dx * 0.5);
      const cy = (col + row) * (dy * 0.5);
      if (Math.abs(cx) <= 340 && Math.abs(cy) <= 175) {
        segments.push(`M${cx.toFixed(1)},${cy.toFixed(1)}h0.01`);
      }
    }
  }
  return segments.join("");
})();

export const IsometricHeroStage: React.FC<{
  intensity?: number;
  label: string;
}> = ({ intensity = 0.72, label }) => {
  const gridLines = useMemo(() => ISOMETRIC_GRID_LINES, []);
  const dotsPath = useMemo(() => ISOMETRIC_DOTS_PATH, []);

  return (
    <div className="relative w-full max-w-[760px] mx-auto flex items-center justify-center pt-2 pb-4 select-none">
      {/* Fading isometric radial dot-and-axis floor */}
      <svg
        viewBox="-380 -195 760 390"
        fill="none"
        aria-hidden="true"
        className="w-full h-auto block pointer-events-none"
      >
        <defs>
          <radialGradient
            id="chrono-iso-floor-fade"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="matrix(185 106.8 -185 106.8 0 12)"
          >
            <stop offset="0.45" stopColor="#ffffff" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <mask id="chrono-iso-floor-mask">
            <rect x="-380" y="-195" width="760" height="390" fill="url(#chrono-iso-floor-fade)" />
          </mask>
        </defs>

        <g mask="url(#chrono-iso-floor-mask)">
          {gridLines.map((d, i) => (
            <path
              key={i}
              d={d}
              stroke="#e5e5e5"
              strokeWidth="0.9"
              strokeDasharray="1 1"
            />
          ))}
          <path
            d={dotsPath}
            stroke="#c4c4c9"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {/* Interactive Hairline Exploded layers floating over the isometric grid */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-auto">
        <div className="chrono-hairline-light w-[min(90%,410px)]">
          <Exploded
            theme="light"
            intensity={intensity}
            play
            label={label}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

export interface TreeRailItem {
  id: string;
  label: string;
}

export interface TreeRailProps {
  items: TreeRailItem[];
  activeId: string;
  onSelect: (id: string) => void;
  title?: string;
}

export const TreeRail: React.FC<TreeRailProps> = ({
  items,
  activeId,
  onSelect,
  title,
}) => {
  return (
    <nav aria-label={title || "Sezioni"} className="flex flex-col gap-2">
      {title && (
        <span className="text-[11.5px] font-medium text-neutral-400 pl-1 pb-1">
          {title}
        </span>
      )}
      <ul className="hl-tree-list">
        {items.map((item) => {
          const active = activeId === item.id;
          return (
            <li
              key={item.id}
              className="hl-tree-item"
              data-active={active ? "true" : "false"}
            >
              <span className="hl-tree-dot" aria-hidden="true" />
              <a
                href={`#${item.id}`}
                onClick={() => onSelect(item.id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "min-h-[34px] py-1.5 px-2.5 flex items-center text-[13px] rounded-[6px] transition-colors duration-150",
                  active
                    ? "text-[#0a0a0a] font-medium"
                    : "text-neutral-500 hover:text-[#0a0a0a]"
                )}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
