"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Plus, Search, User } from "lucide-react";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import type { ClientRecord } from "@/types";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

export interface ClientLogoBadgeProps {
  name?: string | null;
  logoUrl?: string | null;
  clientType?: "company" | "individual";
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  xs: { box: "w-4 h-4 rw-squircle-badge-sm", icon: "w-2.5 h-2.5", text: "text-[8px]" },
  sm: { box: "w-6 h-6 rw-squircle-badge-sm", icon: "w-3.5 h-3.5", text: "text-[10px]" },
  md: { box: "w-9 h-9 rw-squircle-badge", icon: "w-4 h-4", text: "text-[12px]" },
  lg: { box: "w-12 h-12 rw-squircle-badge", icon: "w-5 h-5", text: "text-[15px]" },
} as const;

export const ClientLogoBadge: React.FC<ClientLogoBadgeProps> = ({
  name,
  logoUrl,
  clientType = "company",
  size = "sm",
  className,
}) => {
  const { tr } = useTranslation();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const dim = SIZE_MAP[size];
  const cleanLogo =
    typeof logoUrl === "string" && logoUrl.trim()
      ? resolveClientMediaUrl(logoUrl.trim()) || logoUrl.trim()
      : null;

  if (cleanLogo && !imgFailed) {
    return (
      <span
        className={cn(
          dim.box,
          "bg-[#f4f5f7] border border-[#2b2e39] inline-flex items-center justify-center overflow-hidden shrink-0",
          className
        )}
      >
        <img
          src={cleanLogo}
          alt={name || tr("Client logo", "Logo cliente")}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-0.5"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        dim.box,
        "bg-[#1b1d24] border border-[#2d303c] text-[#c4cad6] inline-flex items-center justify-center shrink-0",
        className
      )}
    >
      {clientType === "individual" ? (
        <User className={dim.icon} />
      ) : (
        <Building2 className={dim.icon} />
      )}
    </span>
  );
};

function applyClientPopoverFallbackPosition(params: {
  el: HTMLDivElement;
  trigger: HTMLButtonElement;
  align: "left" | "right";
  estimatedRows: number;
}): void {
  if (typeof CSS !== "undefined" && CSS.supports?.("position-area", "block-end")) {
    return;
  }
  const rect = params.trigger.getBoundingClientRect();
  const maxAllowed = Math.max(220, window.innerWidth - 24);
  const width = Math.min(Math.max(rect.width, 264), maxAllowed);
  const estHeight = Math.min(310, params.estimatedRows * 40 + 70);
  const left =
    params.align === "right"
      ? Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
      : Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
  const fitsBelow = rect.bottom + 6 + estHeight <= window.innerHeight - 12;
  const top = fitsBelow
    ? rect.bottom + 6
    : Math.max(12, rect.top - 6 - estHeight);

  params.el.style.setProperty("--rw-pop-top", `${Math.round(top)}px`);
  params.el.style.setProperty("--rw-pop-left", `${Math.round(left)}px`);
  params.el.style.setProperty("--rw-pop-minw", `${Math.round(width)}px`);
  params.el.style.setProperty("--rw-pop-maxw", `${Math.round(width)}px`);
}

export interface ClientSelectDropdownProps {
  clients: ClientRecord[];
  value: string | null | undefined;
  onChange: (clientId: string | null, client: ClientRecord | null) => void;
  filterType?: "all" | "company" | "individual";
  excludeClientId?: string;
  emptyLabel?: string;
  placeholder?: string;
  fullWidth?: boolean;
  align?: "left" | "right";
  triggerClassName?: string;
  onRequestNewClient?: () => void;
}

export const ClientSelectDropdown: React.FC<ClientSelectDropdownProps> = ({
  clients,
  value,
  onChange,
  filterType = "all",
  excludeClientId,
  emptyLabel,
  placeholder,
  fullWidth = false,
  align = "left",
  triggerClassName,
  onRequestNewClient,
}) => {
  const { tr, tf } = useTranslation();
  const resolvedEmptyLabel = emptyLabel ?? tr("No client", "Nessun cliente");
  const resolvedPlaceholder = placeholder ?? tr("Select client", "Seleziona cliente");
  const reactId = useId();
  const safeToken = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const popoverId = `rw-client-pop-${safeToken}`;
  const anchorName = `--rw-client-anchor-${safeToken}`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const availableClients = useMemo(() => {
    return clients.filter((c) => {
      if (excludeClientId && c.id === excludeClientId) return false;
      if (filterType !== "all" && c.clientType !== filterType) return false;
      return c.status !== "archived" || c.id === value;
    });
  }, [clients, excludeClientId, filterType, value]);

  const companyNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of clients) {
      if (c.clientType === "company") map.set(c.id, c.name);
    }
    return map;
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return availableClients;
    return availableClients.filter((c) => {
      return (
        c.name.toLowerCase().includes(q) ||
        (c.vatNumber || "").toLowerCase().includes(q) ||
        (c.taxCode || "").toLowerCase().includes(q) ||
        (c.addressCity || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q)
      );
    });
  }, [availableClients, query]);

  useEffect(() => {
    const el = menuRef.current;
    if (!el) return;

    const handleToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      const isOpen = toggleEvent.newState === "open";
      setOpen(isOpen);
      if (!isOpen) setQuery("");

      if (isOpen && triggerRef.current) {
        applyClientPopoverFallbackPosition({
          el,
          trigger: triggerRef.current,
          align,
          estimatedRows: availableClients.length,
        });
      }
    };

    el.addEventListener("toggle", handleToggle);
    return () => el.removeEventListener("toggle", handleToggle);
  }, [align, availableClients.length]);

  const selected = availableClients.find((c) => c.id === value) || null;
  const anchorStyle = { anchorName } as React.CSSProperties;
  const popoverStyle = { positionAnchor: anchorName } as React.CSSProperties;

  const chooseClient = (client: ClientRecord | null) => {
    onChange(client ? client.id : null, client);
    try {
      menuRef.current?.hidePopover?.();
    } catch {
      // Top-layer auto dismiss fallback
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={popoverId}
        popoverTargetAction="toggle"
        aria-expanded={open}
        aria-controls={popoverId}
        style={anchorStyle}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "min-h-[1.875rem] px-2.5 py-1 rw-squircle-control border text-[0.75rem] text-[var(--rw-text-primary)] inline-flex items-center justify-between gap-2 transition-colors cursor-pointer select-none",
          open
            ? "bg-[#242730] border-[#3a3e4d]"
            : "bg-[#1c1e25] border-[#262932] hover:bg-[#242730] hover:border-[#323642]",
          fullWidth && "w-full",
          triggerClassName
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {selected ? (
            <>
              <ClientLogoBadge
                name={selected.name}
                logoUrl={selected.logoUrl}
                clientType={selected.clientType}
                size="xs"
              />
              <span className="truncate">{selected.name}</span>
            </>
          ) : (
            <span className="truncate text-[#8d94a3]">{resolvedPlaceholder}</span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-[#6c727f] shrink-0 transition-transform duration-150",
            open && "rotate-180 text-[#f1f3f5]"
          )}
        />
      </button>

      <div
        ref={menuRef}
        id={popoverId}
        popover="auto"
        data-align={align}
        data-match-width={fullWidth ? "true" : undefined}
        style={popoverStyle}
        onClick={(e) => e.stopPropagation()}
        className="rw-portal-surface rw-anchor-popover rw-squircle-tray p-1.5 gap-1 min-w-[min(264px,calc(100vw-1.5rem))] max-w-[min(340px,calc(100vw-1.5rem))]"
      >
        {availableClients.length >= 4 && (
          <div className="relative flex items-center px-1 pb-1">
            <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Search client or VAT ID...", "Cerca cliente o P.IVA...")}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full h-[28px] pl-7 pr-2.5 rw-squircle-control bg-[#111216] border border-[#262932] text-[12px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
            />
          </div>
        )}

        <div className="max-h-[220px] overflow-y-auto chrono-rework-scroll flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => chooseClient(null)}
            className={cn(
              "w-full min-h-[2rem] px-2.5 py-1.5 rw-squircle-control flex items-center justify-between gap-2 text-left text-[12px] cursor-pointer",
              !selected
                ? "bg-[#242732] text-white font-medium"
                : "text-[#aeb5c2] hover:bg-white/[0.06] hover:text-white"
            )}
          >
            <span className="truncate">{resolvedEmptyLabel}</span>
            {!selected && <Check className="w-3.5 h-3.5 text-[#f1f3f5] shrink-0" />}
          </button>

          {filteredClients.length === 0 ? (
            <div className="px-2.5 py-3 text-[11.5px] text-[#6c727f] text-center">
              {tr("No clients found", "Nessun cliente trovato")}
            </div>
          ) : (
            filteredClients.map((client) => {
              const isSelected = selected?.id === client.id;
              const parentCompany =
                client.clientType === "individual" && client.companyClientId
                  ? companyNameById.get(client.companyClientId)
                  : null;
              const subHint =
                client.vatNumber ||
                client.taxCode ||
                (parentCompany
                  ? tf("At {company}", "Presso {company}", { company: parentCompany })
                  : client.addressCity || undefined);

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => chooseClient(client)}
                  className={cn(
                    "w-full min-h-[2.25rem] px-2.5 py-1.5 rw-squircle-control flex items-center justify-between gap-2.5 text-left text-[12px] cursor-pointer",
                    isSelected
                      ? "bg-[#242732] text-white font-medium"
                      : "text-[#d4d8e0] hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ClientLogoBadge
                      name={client.name}
                      logoUrl={client.logoUrl}
                      clientType={client.clientType}
                      size="sm"
                    />
                    <span className="flex flex-col min-w-0 leading-tight">
                      <span className="truncate">{client.name}</span>
                      {subHint && (
                        <span className="text-[10.5px] font-mono text-[#7c8290] truncate">
                          {subHint}
                        </span>
                      )}
                    </span>
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#f1f3f5] shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        {onRequestNewClient && (
          <button
            type="button"
            onClick={() => {
              try {
                menuRef.current?.hidePopover?.();
              } catch {
                // Ignore if already closed
              }
              onRequestNewClient();
            }}
            className="mt-1 w-full h-[30px] px-2.5 rw-squircle-control bg-[#17191f] hover:bg-[#232630] border border-[#2b2e3a] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("New client", "Nuovo cliente")}</span>
          </button>
        )}
      </div>
    </>
  );
};

interface ClientMultiSelectDropdownProps {
  clients: ClientRecord[];
  value: string[];
  onChange: (clientIds: string[]) => void;
  placeholder?: string;
  fullWidth?: boolean;
  align?: "left" | "right";
  triggerClassName?: string;
  onRequestNewClient?: () => void;
}

export const ClientMultiSelectDropdown: React.FC<ClientMultiSelectDropdownProps> = ({
  clients,
  value,
  onChange,
  placeholder,
  fullWidth = false,
  align = "left",
  triggerClassName,
  onRequestNewClient,
}) => {
  const { tr } = useTranslation();
  const resolvedPlaceholder = placeholder ?? tr("Select clients", "Seleziona clienti");
  const reactId = useId();
  const safeToken = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const popoverId = `rw-client-multi-pop-${safeToken}`;
  const anchorName = `--rw-client-multi-anchor-${safeToken}`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedIds = useMemo(() => new Set(value), [value]);
  const availableClients = useMemo(
    () =>
      clients.filter(
        (client) => client.status !== "archived" || selectedIds.has(client.id)
      ),
    [clients, selectedIds]
  );

  const filteredClients = useMemo(() => {
    const queryLower = query.trim().toLowerCase();
    if (!queryLower) return availableClients;
    return availableClients.filter(
      (client) =>
        client.name.toLowerCase().includes(queryLower) ||
        (client.vatNumber || "").toLowerCase().includes(queryLower)
    );
  }, [availableClients, query]);

  const selectedClients = useMemo(
    () => clients.filter((client) => selectedIds.has(client.id)),
    [clients, selectedIds]
  );

  useEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const handleToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      const isOpen = toggleEvent.newState === "open";
      setOpen(isOpen);
      if (!isOpen) setQuery("");
      if (isOpen && triggerRef.current) {
        applyClientPopoverFallbackPosition({
          el,
          trigger: triggerRef.current,
          align,
          estimatedRows: availableClients.length,
        });
      }
    };
    el.addEventListener("toggle", handleToggle);
    return () => el.removeEventListener("toggle", handleToggle);
  }, [align, availableClients.length]);

  const toggleClient = (clientId: string) => {
    onChange(
      selectedIds.has(clientId)
        ? value.filter((id) => id !== clientId)
        : [...value, clientId]
    );
  };

  const anchorStyle = { anchorName } as React.CSSProperties;
  const popoverStyle = { positionAnchor: anchorName } as React.CSSProperties;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={popoverId}
        popoverTargetAction="toggle"
        aria-expanded={open}
        aria-controls={popoverId}
        style={anchorStyle}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "min-h-[1.875rem] px-2.5 py-1 rw-squircle-control border text-[0.75rem] text-[var(--rw-text-primary)] inline-flex items-center justify-between gap-2 transition-colors cursor-pointer select-none min-w-0",
          open
            ? "bg-[#242730] border-[#3a3e4d]"
            : "bg-[#1c1e25] border-[#262932] hover:bg-[#242730] hover:border-[#323642]",
          fullWidth && "w-full",
          triggerClassName
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selectedClients.length > 0 ? (
            <>
              <ClientLogoBadge
                name={selectedClients[0].name}
                logoUrl={selectedClients[0].logoUrl}
                clientType={selectedClients[0].clientType}
                size="xs"
              />
              <span className="truncate">
                {selectedClients[0].name}
                {selectedClients.length > 1 ? ` +${selectedClients.length - 1}` : ""}
              </span>
            </>
          ) : (
            <span className="truncate text-[#8d94a3]">{resolvedPlaceholder}</span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 shrink-0 text-[#6c727f] transition-transform duration-150",
            open && "rotate-180 text-[#f1f3f5]"
          )}
        />
      </button>

      <div
        ref={menuRef}
        id={popoverId}
        popover="auto"
        data-align={align}
        style={popoverStyle}
        onClick={(e) => e.stopPropagation()}
        className="rw-portal-surface rw-anchor-popover rw-squircle-tray p-1.5 gap-1 min-w-[min(264px,calc(100vw-1.5rem))] max-w-[min(340px,calc(100vw-1.5rem))]"
      >
        {availableClients.length >= 4 && (
          <div className="relative flex items-center px-1 pb-1">
            <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tr("Search client...", "Cerca cliente...")}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-[28px] w-full rw-squircle-control border border-[#262932] bg-[#111216] pl-7 pr-2.5 text-[12px] text-[#f1f3f5] outline-none placeholder:text-[#5c6270]"
            />
          </div>
        )}
        <div className="max-h-56 overflow-y-auto chrono-rework-scroll flex flex-col gap-0.5">
          {filteredClients.length === 0 ? (
            <p className="px-2.5 py-3 text-center text-[11.5px] text-[#6c727f]">
              {tr("No clients found", "Nessun cliente trovato")}
            </p>
          ) : (
            filteredClients.map((client) => {
              const selected = selectedIds.has(client.id);
              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => toggleClient(client.id)}
                  aria-pressed={selected}
                  className={cn(
                    "flex min-h-9 w-full items-center gap-2.5 rw-squircle-control px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer",
                    selected
                      ? "bg-[#242732] text-white font-medium"
                      : "text-[#d4d8e0] hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      selected
                        ? "border-[#cdd2dc] bg-[#cdd2dc] text-[#111216]"
                        : "border-[#4b505d]"
                    )}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                  <ClientLogoBadge
                    name={client.name}
                    logoUrl={client.logoUrl}
                    clientType={client.clientType}
                    size="xs"
                  />
                  <span className="min-w-0 truncate">{client.name}</span>
                </button>
              );
            })
          )}
        </div>
        {onRequestNewClient && (
          <button
            type="button"
            onClick={() => {
              try {
                menuRef.current?.hidePopover?.();
              } catch {
                // Ignore if already closed
              }
              onRequestNewClient();
            }}
            className="mt-1 flex h-[30px] w-full items-center gap-1.5 rw-squircle-control border border-[#2b2e3a] bg-[#17191f] px-2.5 text-[11.5px] text-[#f1f3f5] hover:bg-[#232630] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{tr("New client", "Nuovo cliente")}</span>
          </button>
        )}
      </div>
    </>
  );
};
