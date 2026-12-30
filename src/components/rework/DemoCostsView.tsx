"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { FileEdit, FileSearch, FileText, Plus, Receipt, Trash2, X } from "lucide-react";
import type { ClientRecord } from "@/types";
import type { DemoCostRow, DemoProject } from "./demoData";
import { CompactDropdown, ConfirmDestructiveDialog } from "./SaaSPrimitives";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { NodeProviderBadge } from "./NodeProviderIcon";
import { ClientLogoBadge, ClientSelectDropdown } from "./ClientSelector";
import type { AdaptiveMediaMode } from "@/components/extpackets/AdaptiveMediaModal";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const AdaptiveMediaModal = dynamic(
  () => import("@/components/extpackets/AdaptiveMediaModal").then((m) => m.AdaptiveMediaModal),
  { ssr: false }
);

interface DemoCostsViewProps {
  costs: DemoCostRow[];
  projects: DemoProject[];
  clients?: ClientRecord[];
  onCreateCost: (
    cost: Omit<DemoCostRow, "id" | "docStatus" | "date"> & { clientRequestId?: string }
  ) => Promise<void> | void;
  onDeleteCost?: (costId: string) => Promise<void> | void;
  onExportFattureInCloud: (projectId: string, costIds: string[]) => Promise<void> | void;
  onExportDdtPdf?: (projectId: string, costIds: string[]) => Promise<void> | void;
  onOpenProject: (projectId: string) => void;
  onRequestNewClient?: () => void;
}

export const DemoCostsView: React.FC<DemoCostsViewProps> = ({
  costs,
  projects,
  clients = [],
  onCreateCost,
  onDeleteCost,
  onExportFattureInCloud,
  onExportDdtPdf,
  onOpenProject,
  onRequestNewClient,
}) => {
  const { tr, tf, formatDate, formatCurrency } = useTranslation();
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [addingCost, setAddingCost] = useState(false);
  const [formProjectId, setFormProjectId] = useState<string>(projects[0]?.id || "");
  const [formClientId, setFormClientId] = useState<string | null>(
    projects[0]?.clientIds?.[0] || projects[0]?.clientId || null
  );
  const [desc, setDesc] = useState("");
  const [counterparty, setCounterparty] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("100");
  const [ddtOpen, setDdtOpen] = useState(false);
  const [selectedCostId, setSelectedCostId] = useState<string | null>(null);
  const [submittingCost, setSubmittingCost] = useState(false);
  const submittingCostRef = useRef(false);
  const [deletingCostIds, setDeletingCostIds] = useState<Set<string>>(() => new Set());
  const deletingCostIdsRef = useRef<Set<string>>(new Set());
  const [confirmDeleteCost, setConfirmDeleteCost] = useState<DemoCostRow | null>(null);
  const [extMediaState, setExtMediaState] = useState<{
    open: boolean;
    mode: AdaptiveMediaMode;
    src: string | File | Uint8Array | null;
    title: string;
  }>({ open: false, mode: "pdf_visualizer", src: null, title: "" });
  const [buildingPdf, setBuildingPdf] = useState(false);

  const openDdtWithExtPackets = async (targetMode: "pdf_visualizer" | "pdf_compiler") => {
    if (!activeProject || ddtRows.length === 0) return;
    setBuildingPdf(true);
    try {
      const { buildDdtPdfBytes } = await import("@/lib/extpackets/ddtPdfBuilder");
      const items = ddtRows.map((c) => {
        const net = c.quantity * c.unitPrice;
        const vat = (net * c.vatRate) / 100;
        return {
          description: c.description,
          quantity: c.quantity,
          unit: c.unit,
          unitPrice: c.unitPrice,
          vatRate: c.vatRate,
          netAmount: net,
          grossAmount: net + vat,
        };
      });
      const netTotal = items.reduce((s, i) => s + i.netAmount, 0);
      const grossTotal = items.reduce((s, i) => s + i.grossAmount, 0);
      const docNum = ddtRows.find((r) => r.docNumber)?.docNumber || `DDT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
      const pdfBytes = await buildDdtPdfBytes({
        documentNumber: docNum,
        issueDate: new Date().toISOString().slice(0, 10),
        workspaceName: "Chrono Operations",
        projectIdentifier: activeProject.identifier,
        projectName: activeProject.name,
        recipientName:
          ddtRecipientClient?.name || activeCost?.counterparty || tr("Project Client", "Cliente Commessa"),
        recipientVat:
          ddtRecipientClient?.vatNumber ||
          ddtRecipientClient?.taxCode ||
          activeCost?.counterpartyVat ||
          undefined,
        recipientAddress: ddtRecipientAddress || undefined,
        items,
        totals: {
          netTotal,
          vatTotal: grossTotal - netTotal,
          grossTotal,
          currency: "EUR",
        },
      });
      setDdtOpen(false);
      setExtMediaState({
        open: true,
        mode: targetMode,
        src: pdfBytes,
        title: `${docNum} - ${activeProject.name}`,
      });
    } finally {
      setBuildingPdf(false);
    }
  };

  const clientById = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );

  const visibleCosts = useMemo(
    () =>
      costs.filter((c) => projectFilter === "all" || c.projectId === projectFilter),
    [costs, projectFilter]
  );

  const totals = useMemo(() => {
    const net = visibleCosts.reduce((sum, r) => sum + r.quantity * r.unitPrice, 0);
    const vat = visibleCosts.reduce(
      (sum, r) => sum + (r.quantity * r.unitPrice * r.vatRate) / 100,
      0
    );
    return { net, vat, gross: net + vat };
  }, [visibleCosts]);

  const targetProjectId =
    projectFilter !== "all"
      ? projectFilter
      : visibleCosts[0]?.projectId || projects[0]?.id || "";
  const activeCost =
    visibleCosts.find((c) => c.id === selectedCostId) || visibleCosts[0] || null;
  const activeProject =
    projects.find((p) => p.id === (activeCost?.projectId || targetProjectId)) || projects[0];
  const activeProjectClientId =
    activeProject?.clientIds?.[0] || activeProject?.clientId || null;
  const ddtRecipientClient =
    (activeCost?.clientId ? clientById.get(activeCost.clientId) : undefined) ||
    (activeProjectClientId ? clientById.get(activeProjectClientId) : undefined) ||
    null;
  const ddtRecipientAddress = ddtRecipientClient
    ? [
        ddtRecipientClient.addressStreet,
        [ddtRecipientClient.addressZip, ddtRecipientClient.addressCity, ddtRecipientClient.addressProvince]
          .filter(Boolean)
          .join(" "),
      ]
        .filter(Boolean)
        .join(" - ")
    : "";
  const ddtRows = activeProject
    ? visibleCosts.filter((c) => c.projectId === activeProject.id)
    : visibleCosts;
  const ddtNet = ddtRows.reduce((sum, r) => sum + r.quantity * r.unitPrice, 0);

  const filterOptions = useMemo(
    () => [
      { value: "all", label: tr("All projects", "Tutti i progetti") },
      ...projects.map((p) => ({
        value: p.id,
        label: p.name,
        hint: p.identifier,
        icon: (
          <ProjectSquircleBadge
            iconKey={p.iconKey}
            icon={p.icon}
            iconBg={p.iconBg}
            iconColor={p.iconColor}
            size="xs"
          />
        ),
      })),
    ],
    [projects, tr]
  );

  const formProjectOptions = projects.map((p) => ({
    value: p.id,
    label: `${p.identifier} ${p.name}`,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCostRef.current) return;
    const pid = formProjectId || projects[0]?.id;
    if (!desc.trim() || !pid) return;
    submittingCostRef.current = true;
    setSubmittingCost(true);
    const chosenClient = formClientId ? clientById.get(formClientId) : null;
    const clientRequestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const task = Promise.resolve(
      onCreateCost({
        projectId: pid,
        type: "material",
        description: desc.trim(),
        quantity: Math.max(1, Number(qty) || 1),
        unit: "pz",
        unitPrice: Math.max(0, Number(price) || 0),
        vatRate: 22,
        clientId: chosenClient?.id || null,
        counterparty: chosenClient?.name || counterparty.trim() || tr("Supplier", "Fornitore"),
        counterpartyVat: chosenClient?.vatNumber || chosenClient?.taxCode || null,
        clientRequestId,
      })
    );
    setDesc("");
    setAddingCost(false);
    try {
      await task;
    } finally {
      submittingCostRef.current = false;
      setSubmittingCost(false);
    }
  };

  const handleDeleteCostClick = async (costId: string) => {
    if (!onDeleteCost || deletingCostIdsRef.current.has(costId)) return;
    deletingCostIdsRef.current.add(costId);
    setDeletingCostIds(new Set(deletingCostIdsRef.current));
    try {
      await onDeleteCost(costId);
    } finally {
      deletingCostIdsRef.current.delete(costId);
      setDeletingCostIds(new Set(deletingCostIdsRef.current));
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto chrono-rework-scroll px-5 md:px-7 pt-2 pb-12">
      <div className="max-w-[1280px] w-full flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="rw-font-display text-[18px] font-semibold tracking-tight text-[#f1f3f5]">
              {tr("Costs & DDT", "Costi e DDT")}
            </h1>
            <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
              {visibleCosts.length}
            </span>
            <div className="hidden sm:block w-px h-4 bg-[#262932] mx-1" />
            <CompactDropdown
              options={filterOptions}
              value={projectFilter}
              onChange={setProjectFilter}
              triggerClassName="h-[28px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="h-[28px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] hover:border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer">
              <FileSearch className="w-3.5 h-3.5 text-[#9ea4b0]" />
              <span>{tr("Analyze PDF", "Analizza PDF")}</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setExtMediaState({
                      open: true,
                      mode: "pdf_visualizer",
                      src: file,
                      title: file.name,
                    });
                  }
                  e.target.value = "";
                }}
              />
            </label>

            {activeProject && ddtRows.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setDdtOpen(true)}
                  className="h-[28px] px-3 rw-squircle-control border border-[#262932] bg-[#1c1e25] hover:border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>{tr("DDT Preview", "Anteprima DDT")}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onExportFattureInCloud(
                      activeProject.id,
                      ddtRows.filter((r) => r.docStatus === "draft").map((r) => r.id)
                    )
                  }
                  className="h-[28px] px-3 rw-squircle-control border border-[#262932] bg-[#1c1e25] hover:border-[#323642] text-[12px] text-[#f1f3f5] inline-flex items-center gap-2 cursor-pointer"
                >
                  <NodeProviderBadge provider="fatture_in_cloud" size="xs" />
                  <span>{tr("Send DDT draft", "Invia bozza DDT")}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (!formProjectId && projects[0]?.id) setFormProjectId(projects[0].id);
                setAddingCost((v) => !v);
              }}
              className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>{tr("New item", "Nuova voce")}</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="flex flex-wrap items-center gap-7 text-[12px]">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#6c727f]">{tr("Subtotal", "Imponibile")}</span>
            <span className="text-[15px] font-mono tabular-nums font-medium text-[#f1f3f5]">
              {formatCurrency(totals.net)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#6c727f]">{tr("VAT 22%", "IVA 22%")}</span>
            <span className="text-[15px] font-mono tabular-nums text-[#9ea4b0]">
              {formatCurrency(totals.vat)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#6c727f]">{tr("Grand total", "Totale complessivo")}</span>
            <span className="text-[15px] font-mono tabular-nums font-semibold text-[#f1f3f5]">
              {formatCurrency(totals.gross)}
            </span>
          </div>
        </div>

        {addingCost && (
          <form
            onSubmit={handleSubmit}
            className="rw-squircle-tray p-3 grid grid-cols-1 sm:grid-cols-6 gap-2 items-center"
          >
            {projects.length > 0 && (
              <CompactDropdown
                options={formProjectOptions}
                value={formProjectId || projects[0].id}
                onChange={(nextPid) => {
                  setFormProjectId(nextPid);
                  const targetProj = projects.find((p) => p.id === nextPid);
                  setFormClientId(
                    targetProj?.clientIds?.[0] || targetProj?.clientId || null
                  );
                }}
                fullWidth
              />
            )}
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={tr("Material or cost description...", "Descrizione materiale o costo...")}
              className="sm:col-span-2 h-[32px] px-3 rw-squircle-control border border-[#262932] bg-[#14151a] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
            />
            {clients.length > 0 ? (
              <ClientSelectDropdown
                clients={clients}
                value={formClientId}
                onChange={(cid, cl) => {
                  setFormClientId(cid);
                  if (cl) setCounterparty(cl.name);
                }}
                emptyLabel={tr("Other / Manual supplier", "Altro / Fornitore manuale")}
                placeholder={tr("Select client", "Seleziona cliente")}
                fullWidth
                triggerClassName="h-[32px] bg-[#14151a]"
                onRequestNewClient={onRequestNewClient}
              />
            ) : (
              <input
                type="text"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder={tr("Supplier / Client", "Fornitore / Cliente")}
                className="h-[32px] px-2.5 rw-squircle-control border border-[#262932] bg-[#14151a] text-[12px] text-[#f1f3f5] outline-none"
              />
            )}
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-16 h-[32px] px-2 rw-squircle-control border border-[#262932] bg-[#14151a] text-[12px] font-mono text-[#f1f3f5] outline-none"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="flex-1 min-w-[70px] h-[32px] px-2 rw-squircle-control border border-[#262932] bg-[#14151a] text-[12px] font-mono text-[#f1f3f5] outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submittingCost || !desc.trim()}
              className="h-[32px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold cursor-pointer disabled:cursor-not-allowed"
            >
              {submittingCost ? tr("Saving...", "Salvataggio...") : tr("Record", "Registra")}
            </button>
          </form>
        )}

        <div className="w-full overflow-x-auto chrono-rework-scroll">
          {visibleCosts.length === 0 ? (
            <div className="rw-squircle-tray p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[13.5px] font-semibold text-[#f1f3f5]">
                  {tr("No entries recorded", "Nessuna voce registrata")}
                </span>
                <span className="text-[12px] text-[#9ea4b0]">
                  {tr(
                    "Record project costs, materials, or labor hours to generate DDT drafts and PDFs.",
                    "Registra costi di commessa, materiali o ore di lavoro per generare bozze DDT e PDF."
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAddingCost(true)}
                className="h-[30px] px-3.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr("First entry", "Prima voce")}</span>
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="text-[11px] font-medium text-[#6c727f]">
                  <th className="pt-2 pb-3 pr-3 font-medium">{tr("Project", "Progetto")}</th>
                  <th className="pt-2 pb-3 px-3 font-medium">{tr("Description", "Descrizione")}</th>
                  <th className="pt-2 pb-3 px-3 font-medium hidden md:table-cell">{tr("Counterparty", "Controparte")}</th>
                  <th className="pt-2 pb-3 px-3 font-medium text-right">{tr("Qty x Unit", "Qta x Unitario")}</th>
                  <th className="pt-2 pb-3 px-3 font-medium text-right">{tr("Total", "Totale")}</th>
                  <th className="pt-2 pb-3 pl-3 font-medium text-right">{tr("Document", "Documento")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleCosts.map((row) => {
                  const proj = projects.find((p) => p.id === row.projectId);
                  const rowTotal = row.quantity * row.unitPrice;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => {
                        setSelectedCostId(row.id);
                        setDdtOpen(true);
                      }}
                      className="hover:bg-white/[0.035] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {proj ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenProject(proj.id);
                            }}
                            className="inline-flex items-center gap-1.5 text-[#9ea4b0] hover:text-white cursor-pointer"
                          >
                            <ProjectSquircleBadge
                              iconKey={proj.iconKey}
                              icon={proj.icon}
                              iconBg={proj.iconBg}
                              iconColor={proj.iconColor}
                              size="xs"
                            />
                            <span className="font-mono text-[11px]">{proj.identifier}</span>
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#f1f3f5]">{row.description}</td>
                      <td className="py-2.5 px-3 text-[#9ea4b0] hidden md:table-cell">
                        {(() => {
                          const rowClient = row.clientId
                            ? clientById.get(row.clientId)
                            : undefined;
                          if (!rowClient) return row.counterparty;
                          return (
                            <span className="inline-flex items-center gap-2">
                              <ClientLogoBadge
                                name={rowClient.name}
                                logoUrl={rowClient.logoUrl}
                                clientType={rowClient.clientType}
                                size="xs"
                              />
                              <span className="text-[#d4d8e0]">{rowClient.name}</span>
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#9ea4b0] whitespace-nowrap">
                        {row.quantity} {row.unit} x {formatCurrency(row.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#f1f3f5] font-medium whitespace-nowrap">
                        {formatCurrency(rowTotal)}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <span
                            className={cn(
                              "px-2 py-0.5 rw-squircle-badge-sm text-[10.5px] font-mono border",
                              row.docStatus === "synced"
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                : "border-[#262932] text-[#6c727f]"
                            )}
                          >
                            {row.docNumber || tr("draft", "bozza")}
                          </span>
                          {onDeleteCost && (
                            <button
                              type="button"
                              disabled={deletingCostIds.has(row.id)}
                              aria-label={tf("Delete {name}", "Elimina {name}", { name: row.description })}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteCost(row);
                              }}
                              className="w-6 h-6 rw-squircle-control text-[#6c727f] hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-wait"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* DDT Preview Drawer */}
      {ddtOpen && activeProject && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setDdtOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-[520px] h-full bg-[#121317] border-l border-[#262932] shadow-2xl p-5 sm:p-6 flex flex-col gap-5 overflow-y-auto chrono-rework-scroll"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 rw-font-display text-[14px] font-semibold text-[#f1f3f5]">
                <NodeProviderBadge provider="ddt_pdf" size="xs" />
                <span>{tf("Delivery Note ({id})", "Documento di Trasporto ({id})", { id: activeProject.identifier })}</span>
              </div>
              <button
                type="button"
                onClick={() => setDdtOpen(false)}
                aria-label={tr("Close", "Chiudi")}
                className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 rw-squircle-paper flex flex-col gap-5 text-[12px] shadow-sm">
              <div className="flex items-start justify-between pb-1">
                <div>
                  <div className="text-[14px] font-bold tracking-tight text-[#111827]">
                    {tr("DELIVERY NOTE", "DOCUMENTO DI TRASPORTO")}
                  </div>
                  <div className="text-[#525866] mt-0.5">
                    {activeProject.identifier} - {activeProject.name}
                  </div>
                </div>
                <div className="text-right font-mono text-[11.5px] text-[#111827]">
                  <div className="font-bold">{tr("Project draft", "Bozza commessa")}</div>
                  <div className="text-[#525866]">{formatDate(new Date())}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-[#eef0f3] px-3.5 py-2.5 rw-squircle-control">
                <div>
                  <div className="text-[11px] text-[#525866]">{tr("Sender", "Mittente")}</div>
                  <div className="font-semibold text-[#111827]">Chrono Operations</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#525866]">{tr("Recipient", "Destinatario")}</div>
                  <div className="font-semibold text-[#111827] flex items-center gap-2 mt-0.5">
                    {ddtRecipientClient && (
                      <ClientLogoBadge
                        name={ddtRecipientClient.name}
                        logoUrl={ddtRecipientClient.logoUrl}
                        clientType={ddtRecipientClient.clientType}
                        size="xs"
                      />
                    )}
                    <span>
                      {ddtRecipientClient?.name || activeCost?.counterparty || tr("Project client", "Cliente commessa")}
                    </span>
                  </div>
                  {(ddtRecipientClient?.vatNumber || ddtRecipientClient?.sdiCode || ddtRecipientAddress) && (
                    <div className="text-[10.5px] text-[#525866] mt-0.5 font-mono">
                      {[
                        ddtRecipientClient?.vatNumber
                          ? `${tr("VAT", "P.IVA")} ${ddtRecipientClient.vatNumber}`
                          : null,
                        ddtRecipientClient?.sdiCode ? `SDI ${ddtRecipientClient.sdiCode}` : null,
                      ]
                        .filter(Boolean)
                        .join(" - ")}
                      {ddtRecipientAddress ? ` - ${ddtRecipientAddress}` : ""}
                    </div>
                  )}
                </div>
              </div>

              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] text-[#525866]">
                    <th className="pt-1 pb-2.5 font-medium">{tr("Description", "Descrizione")}</th>
                    <th className="pt-1 pb-2.5 text-right font-medium">{tr("Qty", "Qta")}</th>
                    <th className="pt-1 pb-2.5 text-right font-medium">{tr("Amount", "Importo")}</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {ddtRows.map((c) => (
                    <tr key={c.id} className="even:bg-[#f1f3f5]">
                      <td className="py-2 px-1.5 font-sans text-[#111827] font-medium">
                        {c.description}
                      </td>
                      <td className="py-2 px-1.5 text-right text-[#374151]">
                        {c.quantity} {c.unit}
                      </td>
                      <td className="py-2 px-1.5 text-right text-[#111827] font-semibold">
                        {formatCurrency(c.quantity * c.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end bg-[#eef0f3] px-3.5 py-2.5 rw-squircle-control font-mono font-bold text-[12.5px] text-[#111827]">
                {tf("Subtotal: {amount} (excl. VAT)", "Imponibile: {amount} (IVA esclusa)", {
                  amount: formatCurrency(ddtNet),
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 mt-auto pt-2">
              <button
                type="button"
                onClick={() => setDdtOpen(false)}
                className="h-[32px] px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
              >
                {tr("Close", "Chiudi")}
              </button>
              <button
                type="button"
                disabled={buildingPdf}
                onClick={() => void openDdtWithExtPackets("pdf_compiler")}
                className="h-[32px] px-3.5 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileEdit className="w-3.5 h-3.5 text-amber-300" />
                <span>{tr("Fill & Sign", "Compila & Firma")}</span>
              </button>
              <button
                type="button"
                disabled={buildingPdf}
                onClick={async () => {
                  await openDdtWithExtPackets("pdf_visualizer");
                  if (onExportDdtPdf) {
                    void onExportDdtPdf(
                      activeProject.id,
                      ddtRows.map((r) => r.id)
                    );
                  }
                }}
                className="h-[32px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSearch className="w-3.5 h-3.5" />
                <span>
                  {buildingPdf
                    ? tr("Generating...", "Generazione...")
                    : tr("Open in PdfVisualizer", "Apri in PdfVisualizer")}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {extMediaState.open && (
        <AdaptiveMediaModal
          open={extMediaState.open}
          mode={extMediaState.mode}
          src={extMediaState.src}
          title={extMediaState.title}
          onClose={() => setExtMediaState((prev) => ({ ...prev, open: false }))}
        />
      )}

      <ConfirmDestructiveDialog
        open={Boolean(confirmDeleteCost)}
        title={tr("Delete this cost entry?", "Eliminare questa voce di costo?")}
        itemName={confirmDeleteCost?.description}
        itemMeta={
          confirmDeleteCost
            ? `${confirmDeleteCost.quantity} ${confirmDeleteCost.unit} - ${formatCurrency(
                confirmDeleteCost.quantity * confirmDeleteCost.unitPrice * (1 + confirmDeleteCost.vatRate / 100)
              )}`
            : undefined
        }
        description={tr(
          "The entry will be removed from project costs and DDT drafts.",
          "La voce verrà rimossa dai costi del progetto e dalle bozze DDT."
        )}
        confirmLabel={tr("Delete entry", "Elimina voce")}
        busy={Boolean(confirmDeleteCost && deletingCostIds.has(confirmDeleteCost.id))}
        onCancel={() => {
          if (confirmDeleteCost && !deletingCostIds.has(confirmDeleteCost.id)) {
            setConfirmDeleteCost(null);
          }
        }}
        onConfirm={async () => {
          if (!confirmDeleteCost) return;
          const targetId = confirmDeleteCost.id;
          await handleDeleteCostClick(targetId);
          setConfirmDeleteCost(null);
        }}
      />
    </div>
  );
};
