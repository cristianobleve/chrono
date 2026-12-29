import { trStatic } from "@/i18n/translator";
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
  get description() {
    return trStatic(
      "Exports costs and materials recorded in Chrono as delivery note drafts (delivery_note) or draft invoices to Fatture in Cloud API v2.",
      "Esporta i costi e i materiali registrati in Chrono verso bozze di DDT (delivery_note) o bozze fattura su Fatture in Cloud API v2."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "accessToken",
      get label() {
        return trStatic(
          "API v2 Token (OAuth2 / Personal Access Token)",
          "Token API v2 (OAuth2 / Personal Access Token)"
        );
      },
      type: "password",
      required: true,
      placeholder: "a/eyJ0eXAiOiJKV1Qi...",
    },
  ],
  configFields: [
    {
      name: "companyId",
      get label() {
        return trStatic("Fatture in Cloud Company ID", "Company ID Fatture in Cloud");
      },
      type: "text",
      required: true,
      placeholder: "123456",
      get helpText() {
        return trStatic(
          "Visible in connection test or in your company URL on Fatture in Cloud.",
          "Visibile nel test connessione o nell'URL della tua azienda su Fatture in Cloud."
        );
      },
    },
    {
      name: "defaultVatId",
      get label() {
        return trStatic("Default VAT Rate ID (optional)", "ID Aliquota IVA predefinita (opzionale)");
      },
      type: "number",
      defaultValue: 0,
    },
  ],
  triggers: [
    {
      id: "fic.document_synced",
      get label() {
        return trStatic(
          "Accounting document issued on Fatture in Cloud",
          "Documento contabile emesso su Fatture in Cloud"
        );
      },
      get description() {
        return trStatic(
          "Fires when a Fatture in Cloud webhook notifies document creation or payment.",
          "Scatta quando un webhook Fatture in Cloud notifica creazione o pagamento documento."
        );
      },
      inboundWebhook: true,
      samplePayload: { documentId: "448120", type: "delivery_note", number: "DDT-18", totalGross: 340.5 },
    },
  ],
  actions: [
    {
      id: "create_delivery_note_draft",
      get label() {
        return trStatic("Export project costs as DDT draft", "Esporta costi progetto in bozza DDT");
      },
      get description() {
        return trStatic(
          "Reads cost entries from a Chrono project and creates a DDT on Fatture in Cloud without automatic sending.",
          "Legge le voci di costo di un progetto Chrono e crea un DDT su Fatture in Cloud senza invio automatico."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic(
              "Chrono project (ID, slug, or identifier)",
              "Progetto Chrono (ID, slug o identifier)"
            );
          },
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "recipientName",
          get label() {
            return trStatic("Recipient name", "Nome destinatario");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic("Client LLC", "Cliente S.r.l.");
          },
        },
        {
          name: "recipientVat",
          get label() {
            return trStatic(
              "Recipient VAT number (optional)",
              "Partita IVA destinatario (opzionale)"
            );
          },
          type: "text",
          placeholder: "IT01234567890",
        },
        {
          name: "documentType",
          get label() {
            return trStatic("Document type", "Tipo documento");
          },
          type: "select",
          defaultValue: "delivery_note",
          options: [
            {
              value: "delivery_note",
              get label() {
                return trStatic("DDT (Delivery Note)", "DDT (Documento di Trasporto)");
              },
            },
            {
              value: "invoice",
              get label() {
                return trStatic("Draft Invoice", "Bozza Fattura");
              },
            },
          ],
        },
        {
          name: "notes",
          get label() {
            return trStatic("Document notes", "Note documento");
          },
          type: "textarea",
          get placeholder() {
            return trStatic("Chrono job {{project.name}}", "Commessa Chrono {{project.name}}");
          },
        },
      ],
    },
    {
      id: "list_company_clients",
      get label() {
        return trStatic(
          "List Fatture in Cloud clients",
          "Elenca anagrafica clienti Fatture in Cloud"
        );
      },
      get description() {
        return trStatic(
          "Fetches active clients on Fatture in Cloud to link jobs and VAT numbers.",
          "Recupera i clienti attivi su Fatture in Cloud per associare commesse e P.IVA."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "query",
          get label() {
            return trStatic("Filter by name or VAT (optional)", "Filtro nome o P.IVA (opzionale)");
          },
          type: "text",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.accessToken || "").trim();
    if (!token) {
      return {
        ok: false,
        message: trStatic(
          "Fatture in Cloud API token missing",
          "Token API Fatture in Cloud mancante"
        ),
      };
    }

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
        message: trStatic(
          "Fatture in Cloud authentication failed (HTTP {{status}})",
          "Autenticazione Fatture in Cloud fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }

    const companies: Array<{ id: number; name: string }> = res.data?.data?.companies || [];
    const summary = companies.map((c) => `${c.name} (ID: ${c.id})`).join(", ");
    return {
      ok: true,
      message:
        companies.length > 0
          ? trStatic("Connected: {{summary}}", "Connesso: {{summary}}", { summary })
          : trStatic(
              "Valid token, no company found",
              "Token valido, nessuna azienda trovata"
            ),
      details: { companies },
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.accessToken || "").trim();
    const companyId = String(ctx.connection?.config?.companyId || "").trim();
    if (!token || !companyId) {
      return {
        ok: false,
        error: trStatic(
          "Token or Company ID missing in Fatture in Cloud connection",
          "Token o Company ID mancante nella connessione Fatture in Cloud"
        ),
      };
    }

    if (actionId === "list_company_clients") {
      const q = readTemplateParam(params, "query", ctx);
      const url = `${FIC_API_BASE}/c/${encodeURIComponent(companyId)}/entities/clients${q ? `?q=${encodeURIComponent(q)}` : ""}`;
      const res = await fetchJsonWithTimeout(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Fatture in Cloud clients error (HTTP {{status}})",
            "Errore clienti Fatture in Cloud (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { clients: res.data?.data || [] } };
    }

    if (actionId !== "create_delivery_note_draft") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported Fatture in Cloud action: {{action}}",
          "Azione Fatture in Cloud non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const projectRef = readTemplateParam(params, "projectId", ctx);
    if (!projectRef) return { ok: false, error: trStatic("projectId required", "projectId richiesto") };

    const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
    if (!project) {
      return {
        ok: false,
        error: trStatic("Project '{{ref}}' not found", "Progetto '{{ref}}' non trovato", {
          ref: projectRef,
        }),
      };
    }

    const { entries } = await listCostEntries({
      workspaceId: ctx.workspaceId,
      projectId: project.id,
    });

    if (entries.length === 0) {
      return {
        ok: false,
        error: trStatic(
          "No cost entries recorded on the project",
          "Nessuna voce di costo registrata sul progetto"
        ),
      };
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

    const notes =
      readTemplateParam(params, "notes", ctx) ||
      trStatic("Chrono job: {{name}}", "Commessa Chrono: {{name}}", { name: project.name });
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
        error: trStatic(
          "Fatture in Cloud error (HTTP {{status}}): {{detail}}",
          "Errore Fatture in Cloud (HTTP {{status}}): {{detail}}",
          { status: res.status, detail: res.text.slice(0, 260) }
        ),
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
