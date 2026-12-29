"use client";

import React, { useState } from "react";
import { Check, Copy, Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLinearStore } from "@/store/useLinearStore";
import { DecryptedText } from "@/components/ui/react-bits/DecryptedText";
import { useTranslation } from "@/i18n";

interface InternalIdBadgeProps {
  id: string; // e.g. "PRJ-1", "CHR-4", or "USR-01"
  internalId?: string; // e.g. "prj_casd_98f" or "iss_49821"
  className?: string;
  size?: "xs" | "sm" | "md";
  showPrefixIcon?: boolean;
  copyable?: boolean;
}

export const InternalIdBadge: React.FC<InternalIdBadgeProps> = ({
  id,
  internalId,
  className,
  size = "xs",
  showPrefixIcon = true,
  copyable = true,
}) => {
  const { tr, tf } = useTranslation();
  const [copied, setCopied] = useState(false);
  const { addToast } = useLinearStore();

  const handleCopy = (e: React.MouseEvent) => {
    if (!copyable) return;
    e.stopPropagation();
    e.preventDefault();

    const textToCopy = internalId ? `${id} (${internalId})` : id;
    navigator.clipboard.writeText(internalId || id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);

    addToast({
      title: tr("ID Copied", "ID Copiato"),
      description: `ID: ${textToCopy}`,
      type: "info",
    });
  };

  const sizeClasses = {
    xs: "text-[10px] px-2 gap-1 h-6 rounded-[6px]",
    sm: "text-xs px-2.5 gap-1.5 h-8 rounded-[8px]",
    md: "text-xs px-3 gap-1.5 h-9 rounded-[9px]",
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={
        copyable
          ? tf("Internal ID: {id} (Click to copy)", "ID Interno: {id} (Clicca per copiare)", {
              id: internalId || id,
            })
          : `ID: ${id}`
      }
      className={cn(
        "inline-flex items-center whitespace-nowrap shrink-0 font-sans font-medium tracking-tight bg-[#18191d] hover:bg-[#202227] text-zinc-300 hover:text-white border border-white/10 hover:border-white/20 transition-colors cursor-pointer select-none group shadow-sm",
        sizeClasses[size],
        copied && "border-emerald-500/50 text-emerald-300 bg-emerald-500/10",
        className
      )}
    >
      {showPrefixIcon && !copied && (
        <Hash className="w-2.5 h-2.5 text-zinc-500 group-hover:text-white transition-colors" />
      )}
      {copied && <Check className="w-2.5 h-2.5 text-semantic-success stroke-[3]" />}
      <DecryptedText
        text={id}
        animateOn="hover"
        speed={30}
        maxIterations={8}
        className="font-sans font-semibold"
      />
      {internalId && (
        <span className="hidden group-hover:inline text-[8px] text-ink-tertiary truncate max-w-[80px]">
          ({internalId})
        </span>
      )}
      {copyable && (
        <Copy className="w-2.5 h-2.5 text-ink-tertiary opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
      )}
    </button>
  );
};
