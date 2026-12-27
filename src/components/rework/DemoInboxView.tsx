"use client";

import React from "react";
import { CheckCheck } from "lucide-react";
import type { LiveInboxItem } from "./useLiveWorkspaceData";
import { NodeProviderBadge } from "./NodeProviderIcon";
import { cn } from "@/lib/utils";

interface DemoInboxViewProps {
  items: LiveInboxItem[];
  onSelectItem: (item: LiveInboxItem) => void;
  onMarkAllRead?: () => void;
}

export const DemoInboxView: React.FC<DemoInboxViewProps> = ({
  items,
  onSelectItem,
  onMarkAllRead,
}) => {
  const unreadCount = items.filter((i) => !i.read).length;

  return (
    <div className="px-5 md:px-7 pt-2 pb-10 w-full max-w-[880px] flex flex-col gap-4 overflow-y-auto h-full chrono-rework-scroll">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="rw-font-display text-[18px] font-semibold tracking-tight text-[#f1f3f5]">
            Inbox
          </h1>
          <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
            {unreadCount > 0 ? `${unreadCount} non lette` : items.length}
          </span>
        </div>

        {unreadCount > 0 && onMarkAllRead && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="h-[28px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[12px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Segna tutto letto</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rw-squircle-tray p-8 text-[12.5px] text-[#9ea4b0]">
          Nessuna notifica o attività recente nel workspace attivo.
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className={cn(
                "w-full px-3 py-2.5 rw-squircle-control hover:bg-white/[0.04] flex items-center justify-between gap-4 text-left cursor-pointer transition-colors",
                !item.read && "bg-white/[0.025]"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <NodeProviderBadge provider={item.provider} size="sm" />
                <p className="text-[13px] text-[#9ea4b0] truncate">
                  <span className="font-medium text-[#f1f3f5]">{item.actor}</span>{" "}
                  {item.verb && <span>{item.verb} </span>}
                  <span className="text-[#d4d8e0]">{item.object}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!item.read && <span className="w-1.5 h-1.5 rounded-full bg-[#f1f3f5]" />}
                <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
                  {item.timeLabel}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
