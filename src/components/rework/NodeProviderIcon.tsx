"use client";

import React, { useId } from "react";
import type { NodeProviderId } from "@/types";
import { cn } from "@/lib/utils";

interface NodeProviderBadgeProps {
  provider: NodeProviderId;
  customLogoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const PROVIDER_META: Record<
  NodeProviderId,
  { label: string; bg: string; border: string }
> = {
  chrono: {
    label: "Chrono",
    bg: "#111116",
    border: "rgba(255, 255, 255, 0.16)",
  },
  extpackets_pdf: {
    label: "ExtPackets PDF",
    bg: "#151722",
    border: "rgba(129, 140, 248, 0.38)",
  },
  extpackets_media: {
    label: "ExtPackets Media",
    bg: "#17171c",
    border: "rgba(244, 244, 245, 0.25)",
  },
  discord: {
    label: "Discord",
    bg: "#181a30",
    border: "rgba(88, 101, 242, 0.42)",
  },
  slack: {
    label: "Slack",
    bg: "#1d1421",
    border: "rgba(224, 30, 90, 0.36)",
  },
  telegram: {
    label: "Telegram",
    bg: "#11222d",
    border: "rgba(38, 165, 228, 0.4)",
  },
  whatsapp: {
    label: "WhatsApp",
    bg: "#0f2219",
    border: "rgba(37, 211, 102, 0.38)",
  },
  gmail: {
    label: "Gmail",
    bg: "#211517",
    border: "rgba(234, 67, 53, 0.38)",
  },
  smtp: {
    label: "SMTP Custom",
    bg: "#151a22",
    border: "rgba(56, 189, 248, 0.38)",
  },
  fatture_in_cloud: {
    label: "Fatture in Cloud",
    bg: "#0e222e",
    border: "rgba(14, 165, 233, 0.42)",
  },
  aruba_sdi: {
    label: "FatturaPA SDI",
    bg: "#1f1512",
    border: "rgba(249, 115, 22, 0.38)",
  },
  stripe: {
    label: "Stripe",
    bg: "#17152b",
    border: "rgba(99, 91, 255, 0.44)",
  },
  ddt_pdf: {
    label: "DDT Interno",
    bg: "#241b0f",
    border: "rgba(245, 158, 11, 0.38)",
  },
  webhook: {
    label: "Webhook HTTP",
    bg: "#18181f",
    border: "rgba(255, 255, 255, 0.18)",
  },
  custom_tool: {
    label: "Custom Tool",
    bg: "#171920",
    border: "rgba(161, 161, 170, 0.32)",
  },
  ai_parser: {
    label: "Estrattore AI",
    bg: "#1b1629",
    border: "rgba(167, 139, 250, 0.4)",
  },
  github: {
    label: "GitHub",
    bg: "#141418",
    border: "rgba(255, 255, 255, 0.2)",
  },
  gitlab: {
    label: "GitLab",
    bg: "#231512",
    border: "rgba(252, 109, 38, 0.4)",
  },
  linear: {
    label: "Linear",
    bg: "#151624",
    border: "rgba(94, 106, 210, 0.42)",
  },
  notion: {
    label: "Notion",
    bg: "#161618",
    border: "rgba(228, 228, 231, 0.24)",
  },
  vercel: {
    label: "Vercel",
    bg: "#101114",
    border: "rgba(255, 255, 255, 0.22)",
  },
  supabase: {
    label: "Supabase",
    bg: "#102119",
    border: "rgba(62, 207, 142, 0.4)",
  },
  cloudflare: {
    label: "Cloudflare",
    bg: "#241811",
    border: "rgba(243, 128, 32, 0.42)",
  },
  google_drive: {
    label: "Google Drive",
    bg: "#131c18",
    border: "rgba(52, 168, 83, 0.36)",
  },
  google_sheets: {
    label: "Google Sheets",
    bg: "#102117",
    border: "rgba(15, 157, 88, 0.42)",
  },
};

export function getProviderDisplayName(provider: NodeProviderId): string {
  return PROVIDER_META[provider]?.label || provider;
}

export const ProviderMark: React.FC<{ provider: NodeProviderId; size?: number }> = ({
  provider,
  size = 16,
}) => {
  const uid = useId().replace(/:/g, "");

  switch (provider) {
    case "chrono":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="5" stroke="#ffffff" strokeWidth="1.6" strokeOpacity="0.85" />
          <circle cx="12" cy="12" r="1.5" fill="#ffffff" />
        </svg>
      );

    case "extpackets_pdf":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 3.5H14.5L18.5 7.5V20.5H6V3.5Z" stroke="#A5B4FC" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M14 3.5V8H18.5" stroke="#A5B4FC" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 12.5H15M9 15.8H13" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case "extpackets_media":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="14" rx="3" stroke="#F4F4F5" strokeWidth="1.7" />
          <path d="M10 9.5L15.5 12L10 14.5V9.5Z" fill="#ffffff" />
        </svg>
      );

    case "discord":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M19.73 5.27A16.5 16.5 0 0 0 15.65 4c-.18.31-.38.74-.52 1.07a15.2 15.2 0 0 0-6.26 0A10.7 10.7 0 0 0 8.35 4a16.5 16.5 0 0 0-4.08 1.27C1.69 9.15.99 12.93 1.34 16.66a16.7 16.7 0 0 0 5 2.54c.4-.55.76-1.14 1.07-1.76-.59-.22-1.15-.49-1.69-.81.14-.1.28-.21.41-.32a11.8 11.8 0 0 0 11.74 0c.13.11.27.22.41.32-.54.32-1.1.59-1.69.81.31.62.67 1.21 1.07 1.76a16.7 16.7 0 0 0 5-2.54c.41-4.32-.7-8.06-2.93-11.39ZM8.68 14.37c-1.01 0-1.84-.94-1.84-2.09s.81-2.09 1.84-2.09 1.85.94 1.84 2.09c0 1.15-.82 2.09-1.84 2.09Zm6.64 0c-1.01 0-1.84-.94-1.84-2.09s.81-2.09 1.84-2.09 1.85.94 1.84 2.09c0 1.15-.82 2.09-1.84 2.09Z"
            fill="#5865F2"
          />
        </svg>
      );

    case "slack":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9 5.5A1.5 1.5 0 1 1 7.5 4H9v1.5Zm0 2v5a1.5 1.5 0 0 1-3 0v-5a1.5 1.5 0 0 1 3 0Z" fill="#36C5F0" />
          <path d="M18.5 9A1.5 1.5 0 1 1 20 7.5V9h-1.5Zm-2 0h-5a1.5 1.5 0 0 1 0-3h5a1.5 1.5 0 0 1 0 3Z" fill="#2EB67D" />
          <path d="M15 18.5A1.5 1.5 0 1 1 16.5 20H15v-1.5Zm0-2v-5a1.5 1.5 0 0 1 3 0v5a1.5 1.5 0 0 1-3 0Z" fill="#ECB22E" />
          <path d="M5.5 15A1.5 1.5 0 1 1 4 16.5V15h1.5Zm2 0h5a1.5 1.5 0 0 1 0 3h-5a1.5 1.5 0 0 1 0-3Z" fill="#E01E5A" />
        </svg>
      );

    case "telegram":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M20.665 3.717L2.935 10.554c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434Z"
            fill="#26A5E4"
          />
        </svg>
      );

    case "whatsapp":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 3.5A8.5 8.5 0 0 0 4.65 16.26L3.6 20.4l4.26-1.02A8.5 8.5 0 1 0 12 3.5Z"
            stroke="#25D366"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M9.4 9.1c.2-.4.5-.4.75 0l.75 1.3c.15.25.08.55-.1.75l-.45.45c.6 1.05 1.45 1.9 2.5 2.5l.45-.45c.2-.18.5-.25.75-.1l1.3.75c.4.25.4.55 0 .75-.6.45-1.5.7-2.4.4-2.1-.7-4.05-2.65-4.75-4.75-.3-.9-.05-1.8.4-2.4Z"
            fill="#25D366"
          />
        </svg>
      );

    case "gmail":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3.2 7.6V17.4C3.2 18.28 3.92 19 4.8 19H7.2V11.3L3.2 8.2V7.6Z" fill="#4285F4" />
          <path d="M20.8 7.6V17.4C20.8 18.28 20.08 19 19.2 19H16.8V11.3L20.8 8.2V7.6Z" fill="#34A853" />
          <path d="M3.2 7.6L12 14.2L20.8 7.6V6.7C20.8 5.46 19.42 4.74 18.42 5.48L12 10.3L5.58 5.48C4.58 4.74 3.2 5.46 3.2 6.7V7.6Z" fill="#EA4335" />
          <path d="M16.8 11.3L20.8 8.2V6.7C20.8 5.46 19.42 4.74 18.42 5.48L16.8 6.7V11.3Z" fill="#FBBC04" />
        </svg>
      );

    case "smtp":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="#38BDF8" strokeWidth="1.7" />
          <path d="M4.5 7.2L12 12.6L19.5 7.2" stroke="#E0F2FE" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "fatture_in_cloud":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M7.5 18.2H16.8C18.84 18.2 20.5 16.54 20.5 14.5C20.5 12.66 19.15 11.13 17.39 10.85C16.72 8.07 14.23 6 11.25 6C7.8 6 5 8.8 5 12.25C5 12.42 5.01 12.59 5.03 12.76C3.84 13.38 3 14.62 3 16.05C3 17.24 3.96 18.2 5.15 18.2H7.5Z"
            fill="#0EA5E9"
          />
          <path d="M9.5 12.5H15M9.5 15H13.2" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case "aruba_sdi":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 4.5H14.5L19 9V19.5H5V4.5Z" stroke="#FB923C" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8.5 12.5L10.8 14.8L15.5 10.1" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "stripe":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M11.6 9.3c0-.9.75-1.25 1.95-1.25 1.72 0 3.85.53 5.55 1.45V5.15C17.25 4.42 15.4 4.1 13.55 4.1 9.05 4.1 6.05 6.45 6.05 10.3c0 5.95 8.15 4.95 8.15 7.5 0 1.05-.9 1.4-2.15 1.4-1.85 0-4.2-.75-6.05-1.75v4.4c2.05.9 4.15 1.25 6.05 1.25 4.6 0 7.75-2.25 7.75-6.2-.05-6.4-8.2-5.25-8.2-7.6Z"
            fill="#818CF8"
          />
        </svg>
      );

    case "ddt_pdf":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6.5 3.75H14.2L18.25 7.8V19.25C18.25 20.08 17.58 20.75 16.75 20.75H6.5C5.67 20.75 5 20.08 5 19.25V5.25C5 4.42 5.67 3.75 6.5 3.75Z"
            stroke="#F59E0B"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M14 3.75V8H18.25" stroke="#F59E0B" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8.5 12.2H14.75M8.5 15.6H12.75" stroke="#fafafa" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case "webhook":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M17.5 19A2.5 2.5 0 1 0 15 16.5L12 11.5M6.5 19A2.5 2.5 0 1 0 9 16.5H15M12 7.5A2.5 2.5 0 1 0 9.5 10L6.5 15"
            stroke="#E4E4E7"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="5" r="1.4" fill="#ffffff" />
          <circle cx="6.5" cy="18.5" r="1.4" fill="#ffffff" />
          <circle cx="17.5" cy="18.5" r="1.4" fill="#ffffff" />
        </svg>
      );

    case "custom_tool":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="7" height="7" rx="1.8" stroke="#E4E4E7" strokeWidth="1.6" />
          <rect x="13" y="4" width="7" height="7" rx="1.8" stroke="#9EA4B0" strokeWidth="1.6" />
          <rect x="4" y="13" width="7" height="7" rx="1.8" stroke="#9EA4B0" strokeWidth="1.6" />
          <path d="M16.5 13.5V19.5M13.5 16.5H19.5" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );

    case "ai_parser":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M8.5 5.5C7.1 5.5 6.5 6.1 6.5 7.5V10C6.5 11.2 5.7 12 4.5 12C5.7 12 6.5 12.8 6.5 14V16.5C6.5 17.9 7.1 18.5 8.5 18.5" stroke="#C4B5FD" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M15.5 5.5C16.9 5.5 17.5 6.1 17.5 7.5V10C17.5 11.2 18.3 12 19.5 12C18.3 12 17.5 12.8 17.5 14V16.5C17.5 17.9 16.9 18.5 15.5 18.5" stroke="#C4B5FD" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2" fill="#ffffff" />
        </svg>
      );

    case "github":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 2.5C6.75 2.5 2.5 6.75 2.5 12c0 4.2 2.72 7.75 6.5 9 .47.09.65-.2.65-.45v-1.6c-2.64.57-3.2-1.12-3.2-1.12-.43-1.1-1.06-1.39-1.06-1.39-.86-.59.07-.58.07-.58.95.07 1.46.98 1.46.98.85 1.45 2.22 1.03 2.76.79.09-.61.33-1.03.6-1.27-2.11-.24-4.33-1.06-4.33-4.7 0-1.04.37-1.89.98-2.55-.1-.24-.42-1.21.09-2.52 0 0 .8-.26 2.62.97a9.1 9.1 0 0 1 4.76 0c1.82-1.23 2.62-.97 2.62-.97.51 1.31.19 2.28.09 2.52.61.66.98 1.51.98 2.55 0 3.65-2.22 4.46-4.34 4.69.34.29.65.87.65 1.76v2.61c0 .25.17.55.66.45 3.77-1.25 6.49-4.8 6.49-9 0-5.25-4.25-9.5-9.5-9.5Z"
            fill="#F4F4F5"
          />
        </svg>
      );

    case "gitlab":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 20.5L15.6 9.5H8.4L12 20.5Z" fill="#E24329" />
          <path d="M12 20.5L8.4 9.5H3.3L12 20.5Z" fill="#FC6D26" />
          <path d="M3.3 9.5L2 13.5C1.9 13.9 2 14.3 2.3 14.6L12 20.5L3.3 9.5Z" fill="#FCA326" />
          <path d="M3.3 9.5H8.4L6.2 2.8C6.1 2.4 5.5 2.4 5.4 2.8L3.3 9.5Z" fill="#E24329" />
          <path d="M12 20.5L15.6 9.5H20.7L12 20.5Z" fill="#FC6D26" />
          <path d="M20.7 9.5L22 13.5C22.1 13.9 22 14.3 21.7 14.6L12 20.5L20.7 9.5Z" fill="#FCA326" />
          <path d="M20.7 9.5H15.6L17.8 2.8C17.9 2.4 18.5 2.4 18.6 2.8L20.7 9.5Z" fill="#E24329" />
        </svg>
      );

    case "linear":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="#818CF8" strokeWidth="1.75" />
          <path d="M4.5 14.5L9.5 19.5M4 10.5L13.5 20M6.2 7L17 17.8" stroke="#A5B4FC" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case "notion":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4.5" y="4" width="15" height="16" rx="2" stroke="#F4F4F5" strokeWidth="1.7" />
          <path d="M8.5 16V8L15 16V8" stroke="#F4F4F5" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "vercel":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 4.5L20.5 19H3.5L12 4.5Z" fill="#ffffff" />
        </svg>
      );

    case "supabase":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M13.3 20.4C12.75 21.1 11.6 20.7 11.6 19.8V13.2H5.2C4.25 13.2 3.7 12.1 4.3 11.35L10.7 3.6C11.25 2.9 12.4 3.3 12.4 4.2V10.8H18.8C19.75 10.8 20.3 11.9 19.7 12.65L13.3 20.4Z"
            fill="#3ECF8E"
          />
        </svg>
      );

    case "cloudflare":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M17.3 11.3A4.8 4.8 0 0 0 8 9.9 3.6 3.6 0 0 0 4.5 13.5 3.5 3.5 0 0 0 8 17h9a3 3 0 0 0 .3-5.7Z"
            fill="#F38020"
          />
        </svg>
      );

    case "google_drive": {
      const clipId = `gd-clip-${uid}`;
      const greenCyanId = `gd-gc-${uid}`;
      const blueIndigoId = `gd-bi-${uid}`;
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <clipPath id={clipId} clipRule="evenodd">
              <path
                fillRule="evenodd"
                d="M9.15 3.65C10.42 1.45 13.58 1.45 14.85 3.65L21.95 15.95C23.22 18.15 21.63 21.45 19.09 21.45H4.91C2.37 21.45 0.78 18.15 2.05 15.95L9.15 3.65ZM8.65 13.45H15.4L12.0 18.65L8.65 13.45Z"
              />
            </clipPath>
            <linearGradient id={greenCyanId} x1="14.5" y1="3.5" x2="4.2" y2="12.8" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0DA960" />
              <stop offset="56%" stopColor="#0DA960" />
              <stop offset="100%" stopColor="#65C3F4" />
            </linearGradient>
            <linearGradient id={blueIndigoId} x1="2.8" y1="18.2" x2="13.2" y2="19.6" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E7AF4" />
              <stop offset="48%" stopColor="#2684FC" />
              <stop offset="100%" stopColor="#7D96FC" />
            </linearGradient>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <path d="M0 0H24.2L15.4 13.45H0V0Z" fill={`url(#${greenCyanId})`} />
            <path d="M0 13.45H8.65L15.4 24H0V13.45Z" fill={`url(#${blueIndigoId})`} />
            <path d="M24.2 0V24H15.4L12.0 18.65L15.4 13.45L24.2 0Z" fill="#FCBF07" />
          </g>
        </svg>
      );
    }

    case "google_sheets":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4.5" y="3.5" width="15" height="17" rx="2.5" fill="#0F9D58" />
          <path d="M8 9.5H16M8 13H16M8 16.5H16M12 9.5V16.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
};

export const NodeProviderBadge: React.FC<NodeProviderBadgeProps> = ({
  provider,
  customLogoUrl,
  size = "md",
  className,
}) => {
  const meta = PROVIDER_META[provider] || {
    label: provider,
    bg: "#17191f",
    border: "rgba(255, 255, 255, 0.16)",
  };

  const dims: Record<NonNullable<NodeProviderBadgeProps["size"]>, { box: string; icon: number; shape: string }> = {
    xs: { box: "w-5 h-5", icon: 18, shape: "rw-squircle-badge-sm" },
    sm: { box: "w-6 h-6", icon: 22, shape: "rw-squircle-badge-sm" },
    md: { box: "w-8 h-8", icon: 28, shape: "rw-squircle-badge" },
    lg: { box: "w-10 h-10", icon: 34, shape: "rw-squircle-badge" },
  };

  const cfg = dims[size];

  if (customLogoUrl) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center shrink-0 border border-white/15 bg-[#15171d] select-none overflow-hidden",
          cfg.box,
          cfg.shape,
          className
        )}
        title={meta.label}
      >
        <img
          src={customLogoUrl}
          alt={meta.label}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 select-none",
        cfg.box,
        cfg.shape,
        className
      )}
      title={meta.label}
    >
      <ProviderMark provider={provider} size={cfg.icon} />
    </span>
  );
};
