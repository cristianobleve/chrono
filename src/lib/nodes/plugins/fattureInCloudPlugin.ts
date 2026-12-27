import { findProjectInWorkspace } from "@/lib/chronoApiService";
import { listCostEntries } from "@/lib/costService";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

const FIC_API_BASE = "https://api-v2.fattureincloud.it";

export const fattureInCloudPlugin: NodePluginDefinition = {
  id: "fatture_in_cloud",
  name: "Fatture in Cloud",
  category: "finance",
  description:
    "Esporta i costi e i materiali registrati in Chrono verso bozze di DDT (delivery_note) o bozze fattura su Fatture in Cloud API v2.",
  authType: "api_key",
  credentialFields: [
    {
      name: "accessToken",
      label: "Token API v2 (OAuth2 / Personal Access Token)",
      type: "password",
      required: true,
      placeholder: "a/eyJ0eXAiOiJKV1Qi...",
    },
  ],
  configFields: [
    {
      name: "companyId",
      label: "Company ID Fatture in Cloud",
      type: "text",
      required: true,
      placeholder: "123456",
      helpText: "Visibile nel test connessione o nell'URL della tua azienda su Fatture in Cloud.",
    },
    {
      name: "defaultVatId",
      label: "ID Aliquota IVA predefinita (opzionale)",
      type: "number",
      defaultValue: 0,
    },
  ],
  triggers: [
    {
      id: "fic.document_synced",
      label: "Documento contabile emesso su Fatture in Cloud",
      description: "Scatta quando un webhook Fatture in Cloud notifica creazione o pagamento documento.",
      inboundWebhook: true,
      samplePayload: { documentId: "448120", type: "delivery_note", number: "DDT-18", totalGross: 340.5 },
    },
  ],
  actions: [
    {
      id: "create_delivery_note_draft",
      label: "Esporta costi progetto in bozza DDT",
      description:
        "Legge le voci di costo di un progetto Chrono e crea un DDT su Fatture in Cloud senza invio automatico.",
      requiresConnection: true,
      paramFields: [
        {
          name: "projectId",
          label: "Progetto Chrono (ID, slug o identifier)",
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "recipientName",
          label: "Nome destinatario",
          type: "text",
          required: true,
          placeholder: "Cliente S.r.l.",
        },
        {
          name: "recipientVat",
          label: "Partita IVA destinatario (opzionale)",
          type: "text",
          placeholder: "IT01234567890",
        },
        {
          name: "documentType",
          label: "Tipo documento",
          type: "select",
          defaultValue: "delivery_note",
          options: [
            { value: "delivery_note", label: "DDT (Documento di Trasporto)" },
            { value: "invoice", label: "Bozza Fattura" },
          ],
        },
        {
          name: "notes",
          label: "Note documento",
          type: "textarea",
          placeholder: "Commessa Chrono {{project.name}}",
        },
      ],
    },
    {
      id: "list_company_clients",
      label: "Elenca anagrafica clienti Fatture in Cloud",
      description: "Recupera i clienti attivi su Fatture in Cloud per associare commesse e P.IVA.",
      requiresConnection: true,
      paramFields: [
        { name: "query", label: "Filtro nome o P.IVA (opzionale)", type: "text" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.accessToken || "").trim();
    if (!token) return { ok: false, message: "Token API Fatture in Cloud mancante" };

    const res = await fetchJsonWithTimeout(`${FIC_API_BASE}/user/companies`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return {
        ok: false,
        message: `Autenticazione Fatture in Cloud fallita (HTTP ${res.status})`,
      };
    }

    const companies: Array<{ id: number; name: string }> = res.data?.data?.companies || [];
    const summary = companies.map((c) => `${c.name} (ID: ${c.id})`).join(", ");
    return {
      ok: true,
      message: companies.length > 0 ? `Connesso: ${summary}` : "Token valido, nessuna azienda trovata",
      details: { companies },
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.accessToken || "").trim();
    const companyId = String(ctx.connection?.config?.companyId || "").trim();
    if (!token || !companyId) {
      return { ok: false, error: "Token o Company ID mancante nella connessione Fatture in Cloud" };
    }

    if (actionId === "list_company_clients") {
      const q = readTemplateParam(params, "query", ctx);
      const url = `${FIC_API_BASE}/c/${encodeURIComponent(companyId)}/entities/clients${q ? `?q=${encodeURIComponent(q)}` : ""}`;
      const res = await fetchJsonWithTimeout(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!res.ok) {
        return { ok: false, error: `Errore clienti Fatture in Cloud (HTTP ${res.status})` };
      }
      return { ok: true, output: { clients: res.data?.data || [] } };
    }

    if (actionId !== "create_delivery_note_draft") {
      return { ok: false, error: `Azione Fatture in Cloud non supportata: ${actionId}` };
    }

    const projectRef = readTemplateParam(params, "projectId", ctx);
    if (!projectRef) return { ok: false, error: "projectId richiesto" };

    const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
    if (!project) return { ok: false, error: `Progetto '${projectRef}' non trovato` };

    const { entries } = await listCostEntries({
      workspaceId: ctx.workspaceId,
      projectId: project.id,
    });

    if (entries.length === 0) {
      return { ok: false, error: "Nessuna voce di costo registrata sul progetto" };
    }

    const docType =
      readTemplateParam(params, "documentType", ctx, "delivery_note") === "invoice"
        ? "invoice"
        : "delivery_note";

    const recipientName =
      readTemplateParam(params, "recipientName", ctx) ||
      entries.find((e) => e.counterpartyName)?.counterpartyName ||
      project.name;

    const recipientVat =
      readTemplateParam(params, "recipientVat", ctx) ||
      entries.find((e) => e.counterpartyVat)?.counterpartyVat ||
      undefined;

    const notes = readTemplateParam(params, "notes", ctx) || `Commessa Chrono: ${project.name}`;
    const defaultVatId = Number(ctx.connection?.config?.defaultVatId ?? 0);

    const payload = {
      data: {
        type: docType,
        date: new Date().toISOString().slice(0, 10),
        subject: `${project.identifier} - ${project.name}`,
        notes,
        show_totals: "all",
        entity: {
          name: recipientName,
          ...(recipientVat ? { vat_number: recipientVat } : {}),
        },
        items_list: entries.map((entry) => ({
          name: entry.description.slice(0, 120),
          measure: entry.unit,
          qty: entry.quantity,
          net_price: entry.unitPrice,
          vat: { id: defaultVatId, value: entry.vatRate },
        })),
      },
    };

    const res = await fetchJsonWithTimeout(
      `${FIC_API_BASE}/c/${encodeURIComponent(companyId)}/issued_documents`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        error: `Errore Fatture in Cloud (HTTP ${res.status}): ${res.text.slice(0, 260)}`,
      };
    }

    const docId = String(res.data?.data?.id || "");
    const docUrl = docId
      ? `https://secure.fattureincloud.it/invoices/view/${docId}`
      : null;

    if (docId) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("cost_entries")
        .update({
          external_doc_provider: "fatture_in_cloud",
          external_doc_id: docId,
          external_doc_url: docUrl,
          sync_status: "synced",
          updated_at: new Date().toISOString(),
        })
        .in(
          "id",
          entries.map((e) => e.id)
        )
        .eq("workspace_id", ctx.workspaceId);
    }

    return {
      ok: true,
      output: {
        provider: "fatture_in_cloud",
        documentType: docType,
        documentId: docId,
        documentUrl: docUrl,
        itemsCount: entries.length,
      },
    };
  },
};
