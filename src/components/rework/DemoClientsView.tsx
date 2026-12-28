"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Download,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react";
import type { SupabaseCoverAsset } from "@/components/projects/ProjectCoverPicker";
import type { ClientRecord } from "@/types";
import type { DemoCostRow, DemoProject } from "./demoData";
import { ClientLogoBadge } from "./ClientSelector";
import { DemoClientDetailView } from "./DemoClientDetailView";
import { DemoClientModal } from "./DemoClientModal";
import { NodeProviderBadge } from "./NodeProviderIcon";
import { CompactDropdown } from "./SaaSPrimitives";
import { cn } from "@/lib/utils";

interface DemoClientsViewProps {
  clients: ClientRecord[];
  projects: DemoProject[];
  costs: DemoCostRow[];
  supabaseMedia?: SupabaseCoverAsset[];
  isLiveBackend: boolean;
  activeWorkspaceId?: string;
  missingTable?: boolean;
  selectedClientId?: string | null;
  onSaveClient: (
    payload: Omit<ClientRecord, "id" | "workspaceId" | "createdAt" | "updatedAt"> & {
      id?: string;
    }
  ) => Promise<boolean>;
  onDeleteClient: (clientId: string) => Promise<void> | void;
  onImportFattureInCloud?: () => Promise<void>;
  onOpenProject?: (projectId: string) => void;
  onOpenClient?: (clientId: string | null) => void;
}

export const DemoClientsView: React.FC<DemoClientsViewProps> = ({
  clients,
  projects,
  costs,
  supabaseMedia = [],
  isLiveBackend,
  activeWorkspaceId,
  missingTable = false,
  selectedClientId = null,
  onSaveClient,
  onDeleteClient,
  onImportFattureInCloud,
  onOpenProject,
  onOpenClient,
}) => {
  const [typeFilter, setTypeFilter] = useState<"all" | "company" | "individual">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "prospect" | "archived">("all");
  const [query, setQuery] = useState("");
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [importingFic, setImportingFic] = useState(false);
  const [deletingClientIds, setDeletingClientIds] = useState<Set<string>>(() => new Set());
  const deletingClientIdsRef = useRef<Set<string>>(new Set());

  const handleDeleteClientClick = async (clientId: string) => {
    if (deletingClientIdsRef.current.has(clientId)) return;
    deletingClientIdsRef.current.add(clientId);
    setDeletingClientIds(new Set(deletingClientIdsRef.current));
    try {
      await onDeleteClient(clientId);
    } finally {
      deletingClientIdsRef.current.delete(clientId);
      setDeletingClientIds(new Set(deletingClientIdsRef.current));
    }
  };

  const companyById = useMemo(() => {
    const map = new Map<string, ClientRecord>();
    for (const c of clients) {
      if (c.clientType === "company") map.set(c.id, c);
    }
    return map;
  }, [clients]);

  const countsByClient = useMemo(() => {
    const projCounts = new Map<string, number>();
    const costCounts = new Map<string, number>();
    const individualCounts = new Map<string, number>();

    for (const p of projects) {
      const linkedClientIds = new Set(p.clientIds || (p.clientId ? [p.clientId] : []));
      for (const clientId of linkedClientIds) {
        projCounts.set(clientId, (projCounts.get(clientId) || 0) + 1);
      }
    }
    for (const c of costs) {
      if (c.clientId) costCounts.set(c.clientId, (costCounts.get(c.clientId) || 0) + 1);
    }
    for (const cli of clients) {
      if (cli.clientType === "individual" && cli.companyClientId) {
        individualCounts.set(
          cli.companyClientId,
          (individualCounts.get(cli.companyClientId) || 0) + 1
        );
      }
    }
    return { projCounts, costCounts, individualCounts };
  }, [projects, costs, clients]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter !== "all" && c.clientType !== typeFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      const companyName =
        c.companyClientId ? companyById.get(c.companyClientId)?.name || "" : "";
      const contactMatch = (c.contacts || []).some(
        (cnt) =>
          cnt.name.toLowerCase().includes(q) ||
          (cnt.email || "").toLowerCase().includes(q) ||
          (cnt.phone || "").toLowerCase().includes(q)
      );
      return (
        c.name.toLowerCase().includes(q) ||
        (c.vatNumber || "").toLowerCase().includes(q) ||
        (c.taxCode || "").toLowerCase().includes(q) ||
        (c.sdiCode || "").toLowerCase().includes(q) ||
        (c.pec || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.addressCity || "").toLowerCase().includes(q) ||
        companyName.toLowerCase().includes(q) ||
        contactMatch
      );
    });
  }, [clients, typeFilter, statusFilter, query, companyById]);

  const activeClient = editingClientId
    ? clients.find((c) => c.id === editingClientId) || null
    : null;

  const companyCount = clients.filter((c) => c.clientType === "company").length;
  const individualCount = clients.filter((c) => c.clientType === "individual").length;
  const selectedClient = selectedClientId
    ? clients.find((client) => client.id === selectedClientId) || null
    : null;

  if (selectedClient) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <DemoClientDetailView
          client={selectedClient}
          clients={clients}
          projects={projects}
          costs={costs}
          onBack={() => onOpenClient?.(null)}
          onEdit={() => setEditingClientId(selectedClient.id)}
          onOpenProject={(projectId) => onOpenProject?.(projectId)}
        />
        <DemoClientModal
          open={Boolean(activeClient)}
          client={activeClient}
          allClients={clients}
          projects={projects}
          costs={costs}
          supabaseMedia={supabaseMedia}
          isLiveBackend={isLiveBackend}
          activeWorkspaceId={activeWorkspaceId}
          onClose={() => setEditingClientId(null)}
          onSave={onSaveClient}
          onDelete={onDeleteClient}
          onOpenProject={onOpenProject}
          onSelectClient={setEditingClientId}
        />
      </div>
    );
  }

  if (selectedClientId) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2 text-center">
        <p className="text-[13px] font-semibold text-[#f1f3f5]">Cliente non trovato</p>
        <button
          type="button"
          onClick={() => onOpenClient?.(null)}
          className="text-[12px] text-[#9ea4b0] underline underline-offset-4 hover:text-white"
        >
          Torna alla rubrica
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto chrono-rework-scroll px-5 md:px-7 pt-2 pb-12">
      <div className="max-w-[1280px] w-full flex flex-col gap-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="rw-font-display text-[18px] font-semibold tracking-tight text-[#f1f3f5]">
              Clienti
            </h1>
            <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
              {filteredClients.length}
            </span>

            <div className="p-0.5 rw-squircle-tray inline-flex items-center gap-0.5">
              {(
                [
                  { id: "all", label: `Tutti (${clients.length})` },
                  { id: "company", label: `Aziende (${companyCount})` },
                  { id: "individual", label: `Persone (${individualCount})` },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setTypeFilter(tabItem.id)}
                  className={cn(
                    "h-[25px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer transition-colors whitespace-nowrap",
                    typeFilter === tabItem.id
                      ? "bg-[#262933] text-[#f1f3f5] font-medium"
                      : "text-[#6c727f] hover:text-[#f1f3f5]"
                  )}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>

            <CompactDropdown
              options={[
                { value: "all", label: "Stato: Tutti" },
                { value: "active", label: "Stato: Attivi" },
                { value: "prospect", label: "Stato: Prospect" },
                { value: "archived", label: "Stato: Archiviati" },
              ]}
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as typeof statusFilter)}
              triggerClassName="h-[28px]"
            />

            <search>
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cerca ragione sociale, P.IVA, referente..."
                  className="h-[28px] w-48 sm:w-64 pl-7 pr-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                />
              </div>
            </search>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onImportFattureInCloud && (
              <button
                type="button"
                disabled={importingFic}
                onClick={async () => {
                  setImportingFic(true);
                  try {
                    await onImportFattureInCloud();
                  } finally {
                    setImportingFic(false);
                  }
                }}
                className="h-[28px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] hover:border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-2 cursor-pointer"
              >
                <NodeProviderBadge provider="fatture_in_cloud" size="xs" />
                <Download className="w-3 h-3 text-[#9ea4b0]" />
                <span>{importingFic ? "Importazione..." : "Importa Fatture in Cloud"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingClientId(null);
                setCreateOpen(true);
              }}
              className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>Nuovo Cliente</span>
            </button>
          </div>
        </div>

        {missingTable && (
          <div className="rw-squircle-tray px-4 py-2.5 border border-amber-500/30 flex items-center gap-2.5 text-[12px] text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Tabella <code className="font-mono">public.clients</code> non ancora creata su Supabase. Applica la migrazione <code className="font-mono">supabase/migrations/20261227000000_clients_crm.sql</code> per abilitare il salvataggio persistente.
            </span>
          </div>
        )}

        {/* Granular Client Directory Table */}
        {filteredClients.length === 0 ? (
          <div className="rw-squircle-tray p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-[13.5px] font-semibold text-[#f1f3f5]">
                Nessun cliente presente con questi filtri
              </span>
              <span className="text-[12px] text-[#9ea4b0]">
                Crea la prima scheda Azienda o Persona Fisica manualmente oppure autocompila da P.IVA, dominio web o Fatture in Cloud.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingClientId(null);
                setCreateOpen(true);
              }}
              className="h-[30px] px-3.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Aggiungi cliente</span>
            </button>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Rubrica centralizzata clienti"
            className="w-full"
          >
            {/* Mobile stacked client cards */}
            <div className="flex flex-col gap-2.5 md:hidden">
              {filteredClients.map((client) => {
                const companyParent =
                  client.clientType === "individual" && client.companyClientId
                    ? companyById.get(client.companyClientId)
                    : null;
                const primaryContact =
                  client.contacts?.find((c) => c.isPrimary) || client.contacts?.[0] || null;
                const pCount = countsByClient.projCounts.get(client.id) || 0;
                const cCount = countsByClient.costCounts.get(client.id) || 0;
                return (
                  <div
                    key={client.id}
                    onClick={() => onOpenClient?.(client.id)}
                    className="rw-squircle-card bg-[#14151a] hover:bg-[#1a1c23] p-3.5 flex flex-col gap-2 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ClientLogoBadge
                          name={client.name}
                          logoUrl={client.logoUrl}
                          clientType={client.clientType}
                          size="md"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[13px] font-semibold text-[#f1f3f5] truncate">
                            {client.name}
                          </span>
                          <span className="text-[11px] text-[#7c8290] truncate">
                            {client.clientType === "company"
                              ? client.legalForm || "Azienda"
                              : companyParent
                                ? `${companyParent.name}${client.companyRole ? ` (${client.companyRole})` : ""}`
                                : "Persona autonoma"}
                          </span>
                        </div>
                      </div>
                      <div
                        className="inline-flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label={`Modifica ${client.name}`}
                          onClick={() => setEditingClientId(client.id)}
                          className="w-8 h-8 rw-squircle-control hover:bg-white/[0.08] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingClientIds.has(client.id)}
                          aria-label={`Elimina ${client.name}`}
                          onClick={() => void handleDeleteClientClick(client.id)}
                          className="w-8 h-8 rw-squircle-control hover:bg-rose-500/15 disabled:opacity-40 text-[#7c8290] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer disabled:cursor-wait"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#9ea4b0]">
                      <span className="font-mono text-[#c5cad4]">
                        {client.vatNumber || client.taxCode || "Dati fiscali mancanti"}
                      </span>
                      <span className="font-mono">
                        {pCount} prog, {cCount} costi
                      </span>
                    </div>

                    {(primaryContact?.email || client.email || primaryContact?.phone || client.phone) && (
                      <div className="text-[11px] text-[#7c8290] truncate">
                        {primaryContact ? `${primaryContact.name}: ` : ""}
                        {primaryContact?.email || client.email || primaryContact?.phone || client.phone}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop granular table */}
            <div className="hidden md:block w-full overflow-x-auto chrono-rework-scroll rw-squircle-card bg-[#14151a]">
              <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="text-[11px] font-medium text-[#7c8290]">
                  <th className="py-2.5 pl-4 pr-3 font-medium">Cliente</th>
                  <th className="py-2.5 px-3 font-medium">Tipo / Associazione</th>
                  <th className="py-2.5 px-3 font-medium">Dati fiscali</th>
                  <th className="py-2.5 px-3 font-medium">Contatti / Referente</th>
                  <th className="py-2.5 px-3 font-medium text-right">Collegamenti</th>
                  <th className="py-2.5 pl-3 pr-4 font-medium text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="text-[12.5px]">
                {filteredClients.map((client) => {
                  const companyParent =
                    client.clientType === "individual" && client.companyClientId
                      ? companyById.get(client.companyClientId)
                      : null;
                  const primaryContact =
                    client.contacts?.find((c) => c.isPrimary) || client.contacts?.[0] || null;
                  const pCount = countsByClient.projCounts.get(client.id) || 0;
                  const cCount = countsByClient.costCounts.get(client.id) || 0;
                  const memberCount = countsByClient.individualCounts.get(client.id) || 0;

                  return (
                    <tr
                      key={client.id}
                      onClick={() => onOpenClient?.(client.id)}
                      className="hover:bg-[#1a1c23] cursor-pointer transition-colors"
                    >
                      <th className="py-3 pl-4 pr-3 font-normal text-left">
                        <div className="flex items-center gap-3 min-w-0">
                          <ClientLogoBadge
                            name={client.name}
                            logoUrl={client.logoUrl}
                            clientType={client.clientType}
                            size="md"
                          />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                title={client.status}
                                className={cn(
                                  "w-1.5 h-1.5 rounded-full shrink-0",
                                  client.status === "active"
                                    ? "bg-emerald-400"
                                    : client.status === "prospect"
                                      ? "bg-amber-400"
                                      : "bg-[#525663]"
                                )}
                              />
                              <span className="font-semibold text-[#f1f3f5] truncate">
                                {client.name}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#7c8290] truncate pl-3.5">
                              {[client.addressCity, client.addressProvince]
                                .filter(Boolean)
                                .join(" ") ||
                                client.domain ||
                                (client.clientType === "company" ? "Sede non impostata" : "Privato")}
                            </span>
                          </div>
                        </div>
                      </th>

                      <td className="py-3 px-3 text-[12px] text-[#c5cad4]">
                        {client.clientType === "company" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#8a909e]" />
                            <span>
                              {client.legalForm || "Azienda"}
                              {memberCount > 0 ? ` (${memberCount} associati)` : ""}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col leading-tight">
                            <span className="inline-flex items-center gap-1.5 text-[#d4d8e0]">
                              <User className="w-3.5 h-3.5 text-[#8a909e]" />
                              <span>
                                {companyParent ? companyParent.name : "Persona autonoma"}
                              </span>
                            </span>
                            {client.companyRole && (
                              <span className="text-[11px] text-[#7c8290] pl-5">
                                {client.companyRole}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 font-mono text-[11.5px] text-[#c5cad4]">
                        <div className="flex flex-col leading-tight">
                          <span>{client.vatNumber || client.taxCode || "-"}</span>
                          {(client.sdiCode || client.pec) && (
                            <span className="text-[10.5px] text-[#7c8290] truncate max-w-[180px]">
                              {client.sdiCode ? `SDI ${client.sdiCode}` : client.pec}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-[12px] text-[#c5cad4]">
                        <div className="flex flex-col leading-tight max-w-[240px]">
                          <span className="text-[#f1f3f5] truncate">
                            {primaryContact
                              ? `${primaryContact.name}${primaryContact.role ? ` (${primaryContact.role})` : ""}`
                              : client.email || "-"}
                          </span>
                          <span className="inline-flex items-center gap-2 text-[11px] text-[#7c8290] truncate">
                            {(primaryContact?.email || client.email) && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <Mail className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {primaryContact?.email || client.email}
                                </span>
                              </span>
                            )}
                            {(primaryContact?.phone || client.phone) && (
                              <span className="inline-flex items-center gap-1 shrink-0 font-mono">
                                <Phone className="w-3 h-3 shrink-0" />
                                <span>{primaryContact?.phone || client.phone}</span>
                              </span>
                            )}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-[11.5px] text-[#9ea4b0]">
                        {pCount} prog, {cCount} costi
                      </td>

                      <td
                        className="py-3 pl-3 pr-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Modifica ${client.name}`}
                            onClick={() => setEditingClientId(client.id)}
                            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.08] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingClientIds.has(client.id)}
                            aria-label={`Elimina ${client.name}`}
                            onClick={() => void handleDeleteClientClick(client.id)}
                            className="w-7 h-7 rw-squircle-control hover:bg-rose-500/15 disabled:opacity-40 text-[#7c8290] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer disabled:cursor-wait"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}
      </div>

      <DemoClientModal
        open={createOpen || Boolean(activeClient)}
        client={activeClient}
        allClients={clients}
        projects={projects}
        costs={costs}
        supabaseMedia={supabaseMedia}
        isLiveBackend={isLiveBackend}
        activeWorkspaceId={activeWorkspaceId}
        onClose={() => {
          setCreateOpen(false);
          setEditingClientId(null);
        }}
        onSave={onSaveClient}
        onDelete={onDeleteClient}
        onOpenProject={onOpenProject}
        onSelectClient={(cid) => {
          setCreateOpen(false);
          setEditingClientId(cid);
        }}
      />
    </div>
  );
};
