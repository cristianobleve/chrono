"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Plus,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import { useLinearStore } from "@/store/useLinearStore";
import { cn } from "@/lib/utils";
import { ConfirmDestructiveDialog } from "@/components/rework/SaaSPrimitives";
import { useTranslation } from "@/i18n";
import type { CostEntry, CostEntryType, Project } from "@/types";

export interface ProjectCostsSectionProps {
  project: Project;
}

interface CostSummaryState {
  count: number;
  netTotal: number;
  vatTotal: number;
  grossTotal: number;
  revenueNetTotal: number;
  currency: string;
}

export const ProjectCostsSection: React.FC<ProjectCostsSectionProps> = ({ project }) => {
  const { tr, tf, formatCurrency, formatDate } = useTranslation();
  const { currentWorkspaceId, addToast } = useLinearStore();
  const remoteEnabled = hasRemoteApiBackend();

  const entryTypeLabels: Record<CostEntryType, string> = {
    cost: tr("Cost", "Costo"),
    material: tr("Material", "Materiale"),
    labor: tr("Labor", "Manodopera"),
    revenue: tr("Revenue", "Ricavo"),
  };

  const [entries, setEntries] = useState<CostEntry[]>([]);
  const [summary, setSummary] = useState<CostSummaryState>({
    count: 0,
    netTotal: 0,
    vatTotal: 0,
    grossTotal: 0,
    revenueNetTotal: 0,
    currency: "EUR",
  });
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [entryType, setEntryType] = useState<CostEntryType>("material");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pz");
  const [unitPrice, setUnitPrice] = useState("");
  const [vatRate, setVatRate] = useState("22");
  const [counterpartyName, setCounterpartyName] = useState("");
  const [counterpartyVat, setCounterpartyVat] = useState("");
  const [savingCost, setSavingCost] = useState(false);
  const savingCostRef = useRef(false);
  const [deletingCostIds, setDeletingCostIds] = useState<Set<string>>(() => new Set());
  const deletingCostIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletedTempIdsRef = useRef<Set<string>>(new Set());
  const [confirmDeleteCost, setConfirmDeleteCost] = useState<CostEntry | null>(null);

  const [showExportPanel, setShowExportPanel] = useState(false);
  const [exportRecipient, setExportRecipient] = useState("");
  const [exportVat, setExportVat] = useState("");
  const [exportNotes, setExportNotes] = useState("");
  const [exportingMode, setExportingMode] = useState<
    "internal_pdf" | "fatture_in_cloud_ddt" | "fatture_in_cloud_invoice" | null
  >(null);
  const [previewDdtHtml, setPreviewDdtHtml] = useState<string | null>(null);
  const [previewDdtTitle, setPreviewDdtTitle] = useState<string>("DDT");

  const loadCosts = useCallback(async () => {
    if (!remoteEnabled || !currentWorkspaceId || !project?.id) return;
    setLoading(true);
    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/costs?workspaceId=${encodeURIComponent(currentWorkspaceId)}&projectId=${encodeURIComponent(project.id)}`,
        { headers }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEntries(data.entries || []);
        if (data.summary) setSummary(data.summary);
        setMissingTable(Boolean(data.missingTable));
      }
    } catch {
      // Keep quiet on initial passive load
    } finally {
      setLoading(false);
    }
  }, [currentWorkspaceId, project?.id, remoteEnabled]);

  useEffect(() => {
    loadCosts();
  }, [loadCosts]);

  if (!remoteEnabled) return null;

  const handleCreateCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingCostRef.current || !description.trim()) return;
    savingCostRef.current = true;
    setSavingCost(true);

    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const tempId = `temp-cost-${requestId}`;
    const now = new Date().toISOString();
    const parsedQty = Number(quantity || 1);
    const parsedPrice = Number(unitPrice || 0);
    const parsedVat = Number(vatRate || 22);
    const cleanDesc = description.trim();
    const cleanUnit = unit.trim() || "pz";
    const cleanCounterparty = counterpartyName.trim() || null;
    const cleanVat = counterpartyVat.trim() || null;

    const optimisticEntry: CostEntry = {
      id: tempId,
      workspaceId: currentWorkspaceId,
      projectId: project.id,
      entryType,
      description: cleanDesc,
      quantity: parsedQty,
      unit: cleanUnit,
      unitPrice: parsedPrice,
      vatRate: parsedVat,
      currency: summary.currency || "EUR",
      counterpartyName: cleanCounterparty,
      counterpartyVat: cleanVat,
      syncStatus: "draft",
      entryDate: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
    };

    const prevEntries = entries;
    setEntries((prev) => [optimisticEntry, ...prev]);
    setDescription("");
    setQuantity("1");
    setUnitPrice("");
    setShowAddForm(false);
    addToast({ title: tr("Cost entry recorded", "Voce di costo registrata"), type: "success" });

    try {
      const headers = await buildClientAuthHeaders({
        "Content-Type": "application/json",
        "Idempotency-Key": requestId,
      });
      const res = await apiFetch("/api/costs", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          projectId: project.id,
          clientRequestId: requestId,
          entryType,
          description: cleanDesc,
          quantity: parsedQty,
          unit: cleanUnit,
          unitPrice: parsedPrice,
          vatRate: parsedVat,
          counterpartyName: cleanCounterparty,
          counterpartyVat: cleanVat,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEntries(prevEntries);
        addToast({
          title: tr("Failed to save cost", "Salvataggio costo fallito"),
          description: data.error,
          type: "error",
        });
        return;
      }
      if (data.entry) {
        const saved = data.entry as CostEntry;
        if (pendingDeletedTempIdsRef.current.has(tempId)) {
          pendingDeletedTempIdsRef.current.delete(tempId);
          void apiFetch(
            `/api/costs/${encodeURIComponent(saved.id)}?workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
            { method: "DELETE", headers: await buildClientAuthHeaders() }
          ).catch(() => undefined);
          return;
        }
        setEntries((prev) => [saved, ...prev.filter((item) => item.id !== tempId && item.id !== saved.id)]);
      }
    } catch {
      pendingDeletedTempIdsRef.current.delete(tempId);
      setEntries(prevEntries);
      addToast({ title: tr("Error recording cost entry", "Errore durante registrazione costo"), type: "error" });
    } finally {
      savingCostRef.current = false;
      setSavingCost(false);
    }
  };

  const handleDeleteCost = async (costId: string) => {
    if (deletingCostIdsRef.current.has(costId)) return;
    if (costId.startsWith("temp-cost-")) {
      pendingDeletedTempIdsRef.current.add(costId);
      setEntries((prev) => prev.filter((item) => item.id !== costId));
      addToast({ title: tr("Entry removed", "Voce rimossa"), type: "info" });
      return;
    }

    deletingCostIdsRef.current.add(costId);
    setDeletingCostIds(new Set(deletingCostIdsRef.current));
    const prevEntries = entries;
    setEntries((prev) => prev.filter((item) => item.id !== costId));
    addToast({ title: tr("Entry removed", "Voce rimossa"), type: "info" });

    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/costs/${encodeURIComponent(costId)}?workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      if (!res.ok) {
        setEntries(prevEntries);
        addToast({ title: tr("Failed to remove entry", "Eliminazione voce non riuscita"), type: "error" });
      }
    } catch {
      setEntries(prevEntries);
      addToast({ title: tr("Failed to remove entry", "Eliminazione voce non riuscita"), type: "error" });
    } finally {
      deletingCostIdsRef.current.delete(costId);
      setDeletingCostIds(new Set(deletingCostIdsRef.current));
    }
  };

  const handleExport = async (
    target: "internal_pdf" | "fatture_in_cloud_ddt" | "fatture_in_cloud_invoice"
  ) => {
    setExportingMode(target);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const isFic = target !== "internal_pdf";
      const res = await apiFetch("/api/costs/export-ddt", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          projectId: project.id,
          mode: isFic ? "fatture_in_cloud" : "internal_pdf",
          documentType: target === "fatture_in_cloud_invoice" ? "invoice" : "delivery_note",
          recipientName: exportRecipient.trim() || undefined,
          recipientVat: exportVat.trim() || undefined,
          notes: exportNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: tr("Export failed", "Esportazione non riuscita"),
          description: data.error,
          type: "error",
        });
        return;
      }

      if (data.html) {
        setPreviewDdtTitle(data.ddt?.documentNumber || "DDT");
        setPreviewDdtHtml(data.html);
      }

      await loadCosts();
      setShowExportPanel(false);
      addToast({
        title: isFic
          ? tr("Draft sent to Fatture in Cloud", "Bozza inviata a Fatture in Cloud")
          : tf("Document {{doc}} generated", "Documento {{doc}} generato", {
              doc: data.ddt?.documentNumber || "DDT",
            }),
        description: isFic
          ? tf("Document ID: {{id}}", "ID documento: {{id}}", { id: data.documentId })
          : tr("Ready to print or save as PDF.", "Pronto per stampa o salvataggio PDF."),
        type: "success",
      });
    } catch {
      addToast({ title: tr("Document export error", "Errore esportazione documento"), type: "error" });
    } finally {
      setExportingMode(null);
    }
  };

  const handleDownloadHtml = () => {
    if (!previewDdtHtml) return;
    const blob = new Blob([previewDdtHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${previewDdtTitle}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-3 pt-4 border-t border-white/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-xs font-bold text-zinc-400 tracking-tight uppercase">
            {tf("Costs, Materials & Delivery Notes ({{count}})", "Costi, Materiali e DDT ({{count}})", {
              count: entries.length,
            })}
          </h3>
          {entries.length > 0 && (
            <span className="px-2 py-0.5 rounded-[4px] bg-white/[0.06] border border-white/10 text-[11px] font-mono tabular-nums text-white">
              {formatCurrency(summary.netTotal, summary.currency)} {tr("net", "netto")} /{" "}
              {formatCurrency(summary.grossTotal, summary.currency)} {tr("gross", "lordo")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setShowExportPanel(!showExportPanel)}
              className="h-7 px-2.5 rounded-[6px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{tr("Export DDT / Fatture in Cloud", "Esporta DDT / Fatture in Cloud")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="h-7 px-2.5 rounded-[6px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("Add cost entry", "Registra costo")}</span>
          </button>
        </div>
      </div>

      {missingTable && (
        <div className="p-3 rounded-[8px] bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {tr("Apply", "Applica")}{" "}
            <code className="font-mono">supabase/migrations/20261226000000_nodes_and_costs.sql</code>{" "}
            {tr("to enable cost and delivery note tracking.", "per abilitare il registro costi e DDT.")}
          </span>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateCost}
          className="rounded-[8px] bg-[#0c0d0e] border border-white/10 p-4 flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as CostEntryType)}
              className="h-8 px-2.5 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none"
            >
              {(Object.keys(entryTypeLabels) as CostEntryType[]).map((entryKey) => (
                <option key={entryKey} value={entryKey}>
                  {entryTypeLabels[entryKey]}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr("Item or service description", "Descrizione bene o servizio")}
              className="sm:col-span-3 h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <input
              type="number"
              step="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={tr("Quantity", "Quantità")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs font-mono text-white focus:outline-none"
            />
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder={tr("Unit (pcs, hrs, m)", "Unità (pz, ore, m)")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              required
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              placeholder={tr("Net unit price", "Prezzo unit. netto")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs font-mono text-white focus:outline-none"
            />
            <input
              type="number"
              step="1"
              value={vatRate}
              onChange={(e) => setVatRate(e.target.value)}
              placeholder={tr("VAT %", "IVA %")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={counterpartyName}
              onChange={(e) => setCounterpartyName(e.target.value)}
              placeholder={tr("Vendor or Client (optional)", "Fornitore o Cliente (opzionale)")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none"
            />
            <input
              type="text"
              value={counterpartyVat}
              onChange={(e) => setCounterpartyVat(e.target.value)}
              placeholder={tr("VAT / Tax ID (optional)", "P.IVA / CF (opzionale)")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1 rounded-[6px] text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              {tr("Cancel", "Annulla")}
            </button>
                  <button
                    type="submit"
                    disabled={savingCost || !description.trim()}
                    onClick={() => undefined}
                    className="px-3.5 py-1 rounded-[6px] bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 font-semibold text-xs cursor-pointer"
                  >
                    {savingCost ? tr("Saving...", "Salvataggio...") : tr("Save entry", "Salva voce")}
                  </button>
          </div>
        </form>
      )}

      {showExportPanel && (
        <div className="rounded-[8px] bg-[#0c0d0e] border border-white/10 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              {tr("Export Delivery Note or Fatture in Cloud Draft", "Esportazione DDT o Bozza Fatture in Cloud")}
            </span>
            <Link
              href="/settings/nodes"
              className="text-[11px] text-zinc-400 hover:text-white underline"
            >
              {tr("Configure Fatture in Cloud connection", "Configura connessione Fatture in Cloud")}
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={exportRecipient}
              onChange={(e) => setExportRecipient(e.target.value)}
              placeholder={tr("Recipient (e.g. Client Company Ltd.)", "Destinatario (es. Azienda Cliente S.r.l.)")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none"
            />
            <input
              type="text"
              value={exportVat}
              onChange={(e) => setExportVat(e.target.value)}
              placeholder={tr("Recipient VAT number", "Partita IVA destinatario")}
              className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <input
            type="text"
            value={exportNotes}
            onChange={(e) => setExportNotes(e.target.value)}
            placeholder={tr("Shipping notes or job reference", "Note trasporto o riferimento commessa")}
            className="h-8 px-3 rounded-[6px] bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleExport("internal_pdf")}
              disabled={exportingMode !== null}
              className="h-8 px-3 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-white cursor-pointer disabled:opacity-40"
            >
              {exportingMode === "internal_pdf"
                ? tr("Generating...", "Generazione...")
                : tr("Generate printable DDT", "Genera DDT stampabile")}
            </button>
            <button
              type="button"
              onClick={() => handleExport("fatture_in_cloud_ddt")}
              disabled={exportingMode !== null}
              className="h-8 px-3 rounded-[6px] bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs cursor-pointer disabled:opacity-40"
            >
              {exportingMode === "fatture_in_cloud_ddt"
                ? tr("Sending...", "Invio...")
                : tr("Send DDT to Fatture in Cloud", "Invia DDT a Fatture in Cloud")}
            </button>
            <button
              type="button"
              onClick={() => handleExport("fatture_in_cloud_invoice")}
              disabled={exportingMode !== null}
              className="h-8 px-3 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-white cursor-pointer disabled:opacity-40"
            >
              {exportingMode === "fatture_in_cloud_invoice"
                ? tr("Sending...", "Invio...")
                : tr("Create Invoice draft", "Crea bozza Fattura")}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-[8px] bg-zinc-900/50 border border-white/10 overflow-hidden divide-y divide-white/5">
        {loading ? (
          <div className="p-5 text-xs text-zinc-500">{tr("Loading costs...", "Caricamento costi...")}</div>
        ) : entries.length === 0 ? (
          <div className="p-6 text-xs text-zinc-500 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-zinc-600 shrink-0" />
            <span>
              {tr(
                "No costs or materials recorded for this project. Add a row to track budget or prepare a delivery note.",
                "Nessun costo o materiale registrato per questo progetto. Aggiungi una riga per tracciare il budget o preparare un DDT."
              )}
            </span>
          </div>
        ) : (
          entries.map((item) => {
            const lineNet = item.quantity * item.unitPrice;
            return (
              <div
                key={item.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 text-[10px] font-mono text-zinc-400">
                      {entryTypeLabels[item.entryType]}
                    </span>
                    <span className="font-medium text-white truncate">{item.description}</span>
                    {item.externalDocId && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-mono text-emerald-300 inline-flex items-center gap-1">
                        <span>{item.externalDocId}</span>
                        {item.externalDocUrl && (
                          <a
                            href={item.externalDocUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-white"
                            title={tr("Open in Fatture in Cloud", "Apri su Fatture in Cloud")}
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    {formatDate(item.entryDate)}
                    {item.counterpartyName ? ` - ${item.counterpartyName}` : ""}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {item.quantity} {item.unit} x {formatCurrency(item.unitPrice, item.currency)} ({tr("VAT", "IVA")} {item.vatRate}%)
                  </span>
                  <span
                    className={cn(
                      "font-mono tabular-nums font-semibold",
                      item.entryType === "revenue" ? "text-emerald-300" : "text-white"
                    )}
                  >
                    {formatCurrency(lineNet, item.currency)}
                  </span>
                  <button
                    type="button"
                    disabled={deletingCostIds.has(item.id)}
                    onClick={() => setConfirmDeleteCost(item)}
                    aria-label={tr("Delete cost entry", "Elimina voce costo")}
                    className="p-1 text-zinc-600 hover:text-rose-400 disabled:opacity-40 cursor-pointer disabled:cursor-wait"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Printable DDT Preview Modal */}
      {previewDdtHtml && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewDdtHtml(null)}
        >
          <div
            className="w-full max-w-4xl h-[85vh] rounded-[12px] bg-[#101014] border border-white/15 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">{previewDdtTitle}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="h-7 px-3 rounded-[6px] bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
                >
                  {tr("Download printable HTML", "Scarica HTML stampabile")}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDdtHtml(null)}
                  aria-label={tr("Close preview", "Chiudi anteprima")}
                  className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              title={previewDdtTitle}
              srcDoc={previewDdtHtml}
              className="flex-1 w-full bg-white"
            />
          </div>
        </div>
      )}

      <ConfirmDestructiveDialog
        open={Boolean(confirmDeleteCost)}
        title={tr("Delete this cost entry?", "Eliminare questa voce di costo?")}
        itemName={confirmDeleteCost?.description}
        itemMeta={
          confirmDeleteCost
            ? formatCurrency(
                Number(confirmDeleteCost.quantity) * Number(confirmDeleteCost.unitPrice),
                confirmDeleteCost.currency
              )
            : undefined
        }
        description={tr(
          "The entry will be removed from project costs.",
          "La voce verrà rimossa dai costi del progetto."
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
          await handleDeleteCost(targetId);
          setConfirmDeleteCost(null);
        }}
      />
    </div>
  );
};
