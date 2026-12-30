"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface ChronoLogoProps {
  className?: string;
  size?: number;
  glow?: boolean;
}

export const ChronoLogo: React.FC<ChronoLogoProps> = ({
  className,
  size = 22,
  glow = false,
}) => {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 select-none text-[var(--rw-text-primary,#f1f3f5)]",
        glow && "after:absolute after:inset-0 after:rounded-full after:bg-white/20 after:blur-md",
        className
      )}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 50 50"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M22.917 25.0003C22.917 25.5529 23.1365 26.0828 23.5272 26.4735C23.9179 26.8642 24.4478 27.0837 25.0003 27.0837C25.5529 27.0837 26.0828 26.8642 26.4735 26.4735C26.8642 26.0828 27.0837 25.5529 27.0837 25.0003C27.0837 24.4478 26.8642 23.9179 26.4735 23.5272C26.0828 23.1365 25.5529 22.917 25.0003 22.917C24.4478 22.917 23.9179 23.1365 23.5272 23.5272C23.1365 23.9179 22.917 24.4478 22.917 25.0003Z"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17.634 32.3654C15.6805 30.4119 14.583 27.7623 14.583 24.9997C14.583 22.237 15.6805 19.5875 17.634 17.634C19.5875 15.6805 22.237 14.583 24.9997 14.583C27.7623 14.583 30.4119 15.6805 32.3654 17.634C34.3189 19.5875 35.4163 22.237 35.4163 24.9997C35.4163 27.7623 34.3189 30.4119 32.3654 32.3654C30.4119 34.3189 27.7623 35.4163 24.9997 35.4163C22.237 35.4163 19.5875 34.3189 17.634 32.3654Z"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7.67726 32.1753C6.73498 29.9005 6.25 27.4623 6.25 25C6.25 22.5377 6.73498 20.0995 7.67726 17.8247C8.61953 15.5498 10.0006 13.4828 11.7417 11.7417C13.4828 10.0006 15.5498 8.61953 17.8247 7.67726C20.0995 6.73498 22.5377 6.25 25 6.25C27.4623 6.25 29.9005 6.73498 32.1753 7.67726C34.4502 8.61953 36.5172 10.0006 38.2583 11.7417C39.9993 13.4828 41.3805 15.5498 42.3227 17.8247C43.265 20.0995 43.75 22.5377 43.75 25C43.75 27.4623 43.265 29.9005 42.3227 32.1753C41.3805 34.4502 39.9993 36.5172 38.2583 38.2583C36.5172 39.9993 34.4502 41.3805 32.1753 42.3227C29.9005 43.265 27.4623 43.75 25 43.75C22.5377 43.75 20.0995 43.265 17.8247 42.3227C15.5498 41.3805 13.4828 39.9993 11.7417 38.2583C10.0006 36.5172 8.61953 34.4502 7.67726 32.1753Z"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};

export const ChronoWordmark: React.FC<{ className?: string; logoSize?: number }> = ({
  className,
  logoSize = 20,
}) => {
  const width = Math.round(logoSize * 5.89 * 100) / 100;
  return (
    <span
      className={cn(
        "inline-flex items-center select-none text-[var(--rw-text-primary,#f1f3f5)]",
        className
      )}
    >
      <svg
        width={width}
        height={logoSize}
        viewBox="0 0 542 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="CHRONO"
      >
        <path
          d="M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z"
          fill="currentColor"
        />
        <path
          d="M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z"
          fill="currentColor"
        />
        <path
          d="M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z"
          fill="currentColor"
        />
        <path
          d="M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z"
          fill="currentColor"
        />
        <path
          d="M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z"
          fill="currentColor"
        />
        <path
          d="M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
};

export interface ChronoBrandLockupProps {
  instanceSlug?: string | null;
  logoSize?: number;
  iconSize?: number;
  showIcon?: boolean;
  className?: string;
}

export const ChronoBrandLockup: React.FC<ChronoBrandLockupProps> = ({
  instanceSlug,
  logoSize = 15,
  iconSize = 22,
  showIcon = true,
  className,
}) => {
  const cleanSlug = (instanceSlug || "").trim();
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none min-w-0", className)}>
      {showIcon && <ChronoLogo size={iconSize} />}
      <ChronoWordmark logoSize={logoSize} />
      {cleanSlug && (
        <span className="inline-flex items-center gap-2 min-w-0 text-[var(--rw-text-secondary,#9ea4b0)]">
          <span aria-hidden="true" className="text-[var(--rw-text-muted,#6c727f)]">
            /
          </span>
          <span className="font-mono text-[11.5px] font-medium tracking-[0.06em] uppercase truncate">
            {cleanSlug}
          </span>
        </span>
      )}
    </span>
  );
};
