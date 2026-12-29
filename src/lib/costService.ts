import { randomBytes } from "crypto";
import { getRuntimeLanguage, tf, type SupportedLanguage } from "@/i18n/translator";
import type { AuthenticatedApiContext } from "./apiAuth";
import { getSupabaseAdmin } from "./supabaseStorage";
import type { CostEntry, CostEntryType } from "@/types";

export interface CostSummary {
  count: number;
  netTotal: number;
  vatTotal: number;
  grossTotal: number;
  revenueNetTotal: number;
  currency: string;
}

export interface CreateCostEntryInput {
  projectId: string;
  issueId?: string | null;
  clientId?: string | null;
  idempotencyKey?: string | null;
  entryType?: CostEntryType;
  description: string;
  quantity?: number;
  unit?: string;
  unitPrice: number;
  vatRate?: number;
  currency?: string;
  counterpartyName?: string | null;
  counterpartyVat?: string | null;
  documentRef?: string | null;
  attachmentUrl?: string | null;
  entryDate?: string | null;
  metadata?: Record<string, unknown>;
}

export interface DdtLineItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  vatRate: number;
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
  issueId?: string | null;
}

export interface DdtDocumentPayload {
  documentNumber: string;
  issueDate: string;
  workspaceName: string;
  projectIdentifier: string;
  projectName: string;
  recipientName: string;
  recipientVat?: string | null;
  recipientAddress?: string | null;
  transportReason: string;
  notes?: string | null;
  lang?: SupportedLanguage;
  items: DdtLineItem[];
  totals: {
    netTotal: number;
    vatTotal: number;
    grossTotal: number;
    currency: string;
  };
}

export function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

export function mapCostEntryRow(row: Record<string, any>): CostEntry {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    projectId: String(row.project_id),
    issueId: row.issue_id ? String(row.issue_id) : null,
    clientId: row.client_id ? String(row.client_id) : null,
    createdBy: row.created_by ? String(row.created_by) : null,
    entryType:
      row.entry_type === "material" ||
      row.entry_type === "labor" ||
      row.entry_type === "revenue"
        ? row.entry_type
        : "cost",
    description: String(row.description || ""),
    quantity: Number(row.quantity ?? 1),
    unit: String(row.unit || "pz"),
    unitPrice: Number(row.unit_price ?? 0),
    vatRate: Number(row.vat_rate ?? 22),
    currency: String(row.currency || "EUR"),
    counterpartyName: row.counterparty_name ? String(row.counterparty_name) : null,
    counterpartyVat: row.counterparty_vat ? String(row.counterparty_vat) : null,
    documentRef: row.document_ref ? String(row.document_ref) : null,
    attachmentUrl: row.attachment_url ? String(row.attachment_url) : null,
    externalDocProvider: row.external_doc_provider ? String(row.external_doc_provider) : null,
    externalDocId: row.external_doc_id ? String(row.external_doc_id) : null,
    externalDocUrl: row.external_doc_url ? String(row.external_doc_url) : null,
    syncStatus:
      row.sync_status === "synced" || row.sync_status === "error" ? row.sync_status : "draft",
    metadata: row.metadata && typeof row.metadata === "object" ? row.metadata : {},
    entryDate: String(row.entry_date || new Date().toISOString().slice(0, 10)),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function computeCostSummary(entries: CostEntry[]): CostSummary {
  let netTotal = 0;
  let vatTotal = 0;
  let revenueNetTotal = 0;

  for (const item of entries) {
    const net = roundMoney(item.quantity * item.unitPrice);
    const vat = roundMoney((net * item.vatRate) / 100);
    if (item.entryType === "revenue") {
      revenueNetTotal += net;
    } else {
      netTotal += net;
      vatTotal += vat;
    }
  }

  const roundedNet = roundMoney(netTotal);
  const roundedVat = roundMoney(vatTotal);
  return {
    count: entries.length,
    netTotal: roundedNet,
    vatTotal: roundedVat,
    grossTotal: roundMoney(roundedNet + roundedVat),
    revenueNetTotal: roundMoney(revenueNetTotal),
    currency: entries[0]?.currency || "EUR",
  };
}

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export async function listCostEntries(params: {
  workspaceId: string;
  projectId?: string | null;
  issueId?: string | null;
  limit?: number;
}): Promise<{ entries: CostEntry[]; summary: CostSummary; missingTable?: boolean }> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("cost_entries")
    .select("*")
    .eq("workspace_id", params.workspaceId)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(Math.min(250, Math.max(1, params.limit || 100)));

  if (params.projectId) query = query.eq("project_id", params.projectId);
  if (params.issueId) query = query.eq("issue_id", params.issueId);

  const { data, error } = await query;
  if (error) {
    if (isMissingRelationError(error)) {
      return {
        entries: [],
        summary: computeCostSummary([]),
        missingTable: true,
      };
    }
    throw new Error(error.message);
  }

  const entries = (data || []).map(mapCostEntryRow);
  return {
    entries,
    summary: computeCostSummary(entries),
  };
}

const COST_IDEMPOTENCY_TTL_MS = 60_000;
const inFlightCostCreations = new Map<string, Promise<CostEntry>>();
const recentIdempotentCosts = new Map<string, { entry: CostEntry; expiresAt: number }>();

function pruneRecentIdempotentCosts(now: number): void {
  if (recentIdempotentCosts.size < 100) return;
  for (const [key, cached] of recentIdempotentCosts.entries()) {
    if (cached.expiresAt <= now) {
      recentIdempotentCosts.delete(key);
    }
  }
}

async function insertCostEntryRow(
  auth: AuthenticatedApiContext,
  input: CreateCostEntryInput,
  cleanKey: string | null
): Promise<CostEntry> {
  const supabase = getSupabaseAdmin();
  const id = `cost-${Date.now()}-${randomBytes(2).toString("hex")}`;
  const now = new Date().toISOString();
  const metadata = {
    ...(input.metadata || {}),
    ...(cleanKey ? { idempotencyKey: cleanKey } : {}),
  };

  const row: Record<string, unknown> = {
    id,
    workspace_id: auth.workspaceId,
    project_id: input.projectId,
    issue_id: input.issueId || null,
    ...(input.clientId ? { client_id: input.clientId } : {}),
    ...(cleanKey ? { idempotency_key: cleanKey } : {}),
    created_by: auth.accountId,
    entry_type: input.entryType || "cost",
    description: input.description.trim(),
    quantity: Number.isFinite(input.quantity) ? Number(input.quantity) : 1,
    unit: (input.unit || "pz").trim() || "pz",
    unit_price: Number.isFinite(input.unitPrice) ? Number(input.unitPrice) : 0,
    vat_rate: Number.isFinite(input.vatRate) ? Number(input.vatRate) : 22,
    currency: (input.currency || "EUR").trim().toUpperCase(),
    counterparty_name: input.counterpartyName?.trim() || null,
    counterparty_vat: input.counterpartyVat?.trim() || null,
    document_ref: input.documentRef?.trim() || null,
    attachment_url: input.attachmentUrl?.trim() || null,
    sync_status: "draft",
    metadata,
    entry_date: input.entryDate || now.slice(0, 10),
    created_at: now,
    updated_at: now,
  };

  let workingRow = { ...row };
  let { data, error } = await supabase.from("cost_entries").insert(workingRow).select().single();

  for (let attempt = 0; attempt < 2 && error; attempt += 1) {
    const errMsg = String(error.message || "");
    const isMissingColumn = error.code === "42703" || error.code === "PGRST204";
    if (isMissingColumn && "client_id" in workingRow && errMsg.includes("client_id")) {
      const { client_id: _c, ...rest } = workingRow;
      workingRow = rest;
      ({ data, error } = await supabase.from("cost_entries").insert(workingRow).select().single());
      continue;
    }
    if (isMissingColumn && "idempotency_key" in workingRow && errMsg.includes("idempotency_key")) {
      const { idempotency_key: _k, ...rest } = workingRow;
      workingRow = rest;
      ({ data, error } = await supabase.from("cost_entries").insert(workingRow).select().single());
      continue;
    }
    break;
  }

  if (error && error.code === "23505" && cleanKey) {
    const { data: existing } = await supabase
      .from("cost_entries")
      .select("*")
      .eq("workspace_id", auth.workspaceId)
      .eq("idempotency_key", cleanKey)
      .maybeSingle();
    if (existing) {
      return mapCostEntryRow(existing);
    }
  }

  if (error) {
    throw new Error(error.message);
  }

  return mapCostEntryRow(data);
}

export async function createCostEntryRecord(
  auth: AuthenticatedApiContext,
  input: CreateCostEntryInput
): Promise<CostEntry> {
  const cleanKey = input.idempotencyKey?.trim().slice(0, 128) || null;
  if (!cleanKey) {
    return insertCostEntryRow(auth, input, null);
  }

  const cacheKey = `${auth.workspaceId}:${cleanKey}`;
  const nowMs = Date.now();
  const cached = recentIdempotentCosts.get(cacheKey);
  if (cached && cached.expiresAt > nowMs) {
    return cached.entry;
  }

  const existingPromise = inFlightCostCreations.get(cacheKey);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = insertCostEntryRow(auth, input, cleanKey)
    .then((entry) => {
      const finishedAt = Date.now();
      pruneRecentIdempotentCosts(finishedAt);
      recentIdempotentCosts.set(cacheKey, {
        entry,
        expiresAt: finishedAt + COST_IDEMPOTENCY_TTL_MS,
      });
      return entry;
    })
    .finally(() => {
      inFlightCostCreations.delete(cacheKey);
    });

  inFlightCostCreations.set(cacheKey, promise);
  return promise;
}

export function buildDdtDocumentPayload(params: {
  workspaceName: string;
  project: { id: string; identifier?: string | null; name: string };
  entries: CostEntry[];
  recipientName?: string;
  recipientVat?: string | null;
  recipientAddress?: string | null;
  transportReason?: string;
  notes?: string | null;
  documentNumber?: string;
  lang?: SupportedLanguage;
}): DdtDocumentPayload {
  const lang = params.lang || getRuntimeLanguage();
  const issueDate = new Date().toISOString().slice(0, 10);
  const stamp = Date.now().toString().slice(-5);
  const documentNumber =
    params.documentNumber?.trim() ||
    `DDT-${issueDate.replace(/-/g, "")}-${stamp}`;

  const items: DdtLineItem[] = params.entries.map((entry) => {
    const netAmount = roundMoney(entry.quantity * entry.unitPrice);
    const vatAmount = roundMoney((netAmount * entry.vatRate) / 100);
    return {
      id: entry.id,
      description: entry.description,
      quantity: entry.quantity,
      unit: entry.unit,
      unitPrice: entry.unitPrice,
      vatRate: entry.vatRate,
      netAmount,
      vatAmount,
      grossAmount: roundMoney(netAmount + vatAmount),
      issueId: entry.issueId,
    };
  });

  const netTotal = roundMoney(items.reduce((acc, item) => acc + item.netAmount, 0));
  const vatTotal = roundMoney(items.reduce((acc, item) => acc + item.vatAmount, 0));

  return {
    documentNumber,
    issueDate,
    workspaceName: params.workspaceName || "Chrono Workspace",
    projectIdentifier: params.project.identifier || params.project.id,
    projectName: params.project.name,
    recipientName:
      params.recipientName?.trim() ||
      params.entries.find((e) => e.counterpartyName)?.counterpartyName ||
      tf(lang, "Client / Recipient to be defined", "Cliente / Destinatario da definire"),
    recipientVat:
      params.recipientVat?.trim() ||
      params.entries.find((e) => e.counterpartyVat)?.counterpartyVat ||
      null,
    recipientAddress: params.recipientAddress?.trim() || null,
    transportReason:
      params.transportReason?.trim() ||
      tf(lang, "Sale / Material delivery", "Vendita / Consegna materiale"),
    notes: params.notes?.trim() || null,
    lang,
    items,
    totals: {
      netTotal,
      vatTotal,
      grossTotal: roundMoney(netTotal + vatTotal),
      currency: params.entries[0]?.currency || "EUR",
    },
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderDdtPrintableHtml(
  doc: DdtDocumentPayload,
  lang?: SupportedLanguage
): string {
  const activeLang = lang || doc.lang || getRuntimeLanguage();
  const rowsHtml = doc.items
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;font-family:monospace;color:#52525b;">${idx + 1}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;font-weight:500;">${escapeHtml(item.description)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;text-align:right;font-family:monospace;">${item.quantity} ${escapeHtml(item.unit)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;text-align:right;font-family:monospace;">${item.unitPrice.toFixed(2)} ${escapeHtml(doc.totals.currency)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;text-align:right;font-family:monospace;">${item.vatRate}%</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;text-align:right;font-family:monospace;font-weight:600;">${item.netAmount.toFixed(2)} ${escapeHtml(doc.totals.currency)}</td>
      </tr>`
    )
    .join("");

  const printLabel = tf(activeLang, "Print or save PDF", "Stampa o salva PDF");
  const titleLabel = tf(activeLang, "Delivery Note (DDT)", "Documento di Trasporto (DDT)");
  const numberLabel = tf(activeLang, "Number", "Numero");
  const dateLabel = tf(activeLang, "Date", "Data");
  const projectLabel = tf(activeLang, "Chrono Project", "Commessa Chrono");
  const reasonLabel = tf(activeLang, "Reason", "Causale");
  const recipientLabel = tf(activeLang, "Recipient", "Destinatario");
  const vatPrefix = tf(activeLang, "VAT / Tax ID", "P.IVA / CF");
  const notesLabel = tf(activeLang, "Operational notes", "Note operative");
  const noNotesLabel = tf(activeLang, "No additional notes.", "Nessuna nota aggiuntiva.");
  const colDescLabel = tf(activeLang, "Item or service description", "Descrizione bene o servizio");
  const colQtyLabel = tf(activeLang, "Quantity", "Quantita");
  const colUnitPriceLabel = tf(activeLang, "Unit price", "Prezzo unit.");
  const colVatLabel = tf(activeLang, "VAT", "IVA");
  const colNetLabel = tf(activeLang, "Taxable", "Imponibile");
  const totalNetLabel = tf(activeLang, "Total taxable", "Imponibile totale");
  const totalVatLabel = tf(activeLang, "Estimated VAT", "IVA stimata");
  const totalGrossLabel = tf(activeLang, "Document total", "Totale documento");
  const driverSignLabel = tf(activeLang, "Driver / carrier signature", "Firma conducente / vettore");
  const recipientSignLabel = tf(
    activeLang,
    "Recipient signature for receipt",
    "Firma destinatario per ricevuta"
  );

  return `<!doctype html>
<html lang="${activeLang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.documentNumber)} - ${escapeHtml(doc.projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #09090b; margin: 0; padding: 36px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #09090b; padding-bottom: 20px; margin-bottom: 24px; }
    .title { font-size: 24px; font-weight: 700; letter-spacing: -0.03em; margin: 0; }
    .meta { font-size: 12px; color: #52525b; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 28px; font-size: 13px; }
    .box { border: 1px solid #d4d4d8; padding: 14px; border-radius: 6px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #71717a; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 24px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #71717a; border-bottom: 1px solid #09090b; padding: 8px; }
    .totals { margin-left: auto; width: 280px; border: 1px solid #09090b; padding: 14px; border-radius: 6px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .totals-final { display: flex; justify-content: space-between; border-top: 1px solid #d4d4d8; padding-top: 8px; margin-top: 8px; font-weight: 700; font-size: 15px; }
    .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 40px; font-size: 12px; color: #52525b; }
    .sign-line { border-top: 1px solid #a1a1aa; padding-top: 8px; margin-top: 42px; }
    @media print { .no-print { display: none; } body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:20px;display:flex;justify-content:flex-end;">
    <button onclick="window.print()" style="padding:8px 14px;background:#09090b;color:#fff;border:0;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;">${escapeHtml(printLabel)}</button>
  </div>
  <div class="header">
    <div>
      <h1 class="title">${escapeHtml(titleLabel)}</h1>
      <div class="meta">${escapeHtml(numberLabel)}: <strong>${escapeHtml(doc.documentNumber)}</strong> | ${escapeHtml(dateLabel)}: <strong>${escapeHtml(doc.issueDate)}</strong></div>
      <div class="meta">${escapeHtml(projectLabel)}: ${escapeHtml(doc.projectIdentifier)} - ${escapeHtml(doc.projectName)}</div>
    </div>
    <div style="text-align:right;font-size:13px;">
      <div style="font-weight:700;">${escapeHtml(doc.workspaceName)}</div>
      <div class="meta">${escapeHtml(reasonLabel)}: ${escapeHtml(doc.transportReason)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="label">${escapeHtml(recipientLabel)}</div>
      <div style="font-weight:600;">${escapeHtml(doc.recipientName)}</div>
      ${doc.recipientVat ? `<div class="meta">${escapeHtml(vatPrefix)}: ${escapeHtml(doc.recipientVat)}</div>` : ""}
      ${doc.recipientAddress ? `<div class="meta">${escapeHtml(doc.recipientAddress)}</div>` : ""}
    </div>
    <div class="box">
      <div class="label">${escapeHtml(notesLabel)}</div>
      <div>${doc.notes ? escapeHtml(doc.notes) : escapeHtml(noNotesLabel)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>${escapeHtml(colDescLabel)}</th>
        <th style="text-align:right;">${escapeHtml(colQtyLabel)}</th>
        <th style="text-align:right;">${escapeHtml(colUnitPriceLabel)}</th>
        <th style="text-align:right;">${escapeHtml(colVatLabel)}</th>
        <th style="text-align:right;">${escapeHtml(colNetLabel)}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>${escapeHtml(totalNetLabel)}</span><span style="font-family:monospace;">${doc.totals.netTotal.toFixed(2)} ${escapeHtml(doc.totals.currency)}</span></div>
    <div class="totals-row"><span>${escapeHtml(totalVatLabel)}</span><span style="font-family:monospace;">${doc.totals.vatTotal.toFixed(2)} ${escapeHtml(doc.totals.currency)}</span></div>
    <div class="totals-final"><span>${escapeHtml(totalGrossLabel)}</span><span style="font-family:monospace;">${doc.totals.grossTotal.toFixed(2)} ${escapeHtml(doc.totals.currency)}</span></div>
  </div>

  <div class="sign">
    <div class="sign-line">${escapeHtml(driverSignLabel)}</div>
    <div class="sign-line">${escapeHtml(recipientSignLabel)}</div>
  </div>
</body>
</html>`;
}
