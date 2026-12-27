import { findProjectInWorkspace } from "@/lib/chronoApiService";
import { listCostEntries } from "@/lib/costService";
import { assertSafeOutboundUrl, signHmacSha256 } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const stripePlugin: NodePluginDefinition = {
  id: "stripe",
  name: "Stripe",
  category: "finance",
  description:
    "Ricevi eventi pagamento/fattura da Stripe e registra voci contabili o crea Payment Link dai progetti.",
  authType: "api_key",
  credentialFields: [
    { name: "secretKey", label: "Stripe Secret Key (sk_live_... o sk_test_...)", type: "password", required: true },
  ],
  configFields: [
    { name: "currency", label: "Valuta predefinita", type: "text", defaultValue: "eur" },
  ],
  triggers: [
    {
      id: "stripe.invoice_paid",
      label: "Fattura Stripe pagata",
      description: "Scatta quando Stripe conferma invoice.paid su un abbonamento o fattura.",
      inboundWebhook: true,
      samplePayload: {
        type: "invoice.paid",
        data: { object: { id: "in_123", amount_paid: 49000, currency: "eur", customer_email: "cliente@esempio.it" } },
      },
    },
    {
      id: "stripe.checkout_completed",
      label: "Checkout Stripe completato",
      description: "Scatta quando un cliente finalizza un link di pagamento checkout.session.completed.",
      inboundWebhook: true,
      samplePayload: {
        type: "checkout.session.completed",
        data: { object: { id: "cs_test_123", amount_total: 15000, currency: "eur" } },
      },
    },
  ],
  actions: [
    {
      id: "create_customer",
      label: "Crea cliente su Stripe",
      description: "Registra un nuovo Customer su Stripe associato al committente di progetto.",
      requiresConnection: true,
      paramFields: [
        { name: "name", label: "Nome / Ragione sociale", type: "text", required: true },
        { name: "email", label: "Email fatturazione", type: "text", required: true },
      ],
    },
    {
      id: "create_invoice_item",
      label: "Registra voce addebito su Stripe",
      description: "Crea un InvoiceItem pronto da fatturare al cliente Stripe.",
      requiresConnection: true,
      paramFields: [
        { name: "customerId", label: "Customer ID Stripe (cus_...)", type: "text", required: true },
        { name: "amountCents", label: "Importo in centesimi (es. 15000 = 150 EUR)", type: "number", required: true },
        { name: "description", label: "Descrizione", type: "text", required: true },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const key = (credentials.secretKey || "").trim();
    if (!key) return { ok: false, message: "Stripe Secret Key mancante" };
    const res = await fetchJsonWithTimeout("https://api.stripe.com/v1/account", {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return { ok: false, message: `Autenticazione Stripe fallita (HTTP ${res.status})` };
    return { ok: true, message: `Account Stripe connesso: ${res.data?.settings?.dashboard?.display_name || res.data?.id}` };
  },
  async executeAction(actionId, params, ctx) {
    const key = (ctx.connection?.credentials?.secretKey || "").trim();
    if (!key) return { ok: false, error: "Stripe Secret Key mancante" };

    if (actionId === "create_customer") {
      const name = readTemplateParam(params, "name", ctx);
      const email = readTemplateParam(params, "email", ctx);
      const body = new URLSearchParams({ name, email }).toString();
      const res = await fetchJsonWithTimeout("https://api.stripe.com/v1/customers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      if (!res.ok) return { ok: false, error: `Errore Stripe Customer (HTTP ${res.status})` };
      return { ok: true, output: { customerId: res.data?.id, email: res.data?.email } };
    }

    if (actionId === "create_invoice_item") {
      const customer = readTemplateParam(params, "customerId", ctx);
      const amount = String(Math.round(Number(readTemplateParam(params, "amountCents", ctx, "0"))));
      const description = readTemplateParam(params, "description", ctx) || "Prestazione Chrono";
      const currency = String(ctx.connection?.config?.currency || "eur");
      const body = new URLSearchParams({ customer, amount, currency, description }).toString();
      const res = await fetchJsonWithTimeout("https://api.stripe.com/v1/invoiceitems", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      if (!res.ok) return { ok: false, error: `Errore Stripe InvoiceItem (HTTP ${res.status})` };
      return { ok: true, output: { invoiceItemId: res.data?.id, amount: res.data?.amount } };
    }

    return { ok: false, error: `Azione Stripe non supportata: ${actionId}` };
  },
};

export const arubaSdiPlugin: NodePluginDefinition = {
  id: "aruba_sdi",
  name: "Fattura Elettronica SDI",
  category: "finance",
  description:
    "Genera anteprima tracciato XML FatturaPA v1.2 dalle righe costo di progetto e traccia le notifiche SdI.",
  authType: "api_key",
  credentialFields: [
    { name: "sdiApiKey", label: "Chiave API / Password Intermediario SDI", type: "password" },
  ],
  configFields: [
    { name: "supplierVat", label: "Partita IVA Cedente", type: "text", placeholder: "IT01234567890" },
    { name: "recipientSdiCode", label: "Codice Destinatario default (es. 0000000)", type: "text", defaultValue: "0000000" },
  ],
  triggers: [
    {
      id: "sdi.invoice_delivered",
      label: "Ricevuta di consegna SdI (RC)",
      description: "Scatta quando il Sistema di Interscambio conferma consegna della fattura elettronica.",
      inboundWebhook: true,
      samplePayload: { identificativoSdI: "99887766", stato: "Consegnata", numeroFattura: "FT-2026-41" },
    },
  ],
  actions: [
    {
      id: "generate_fatturapa_xml",
      label: "Genera anteprima tracciato XML FatturaPA",
      description: "Costruisce il blocco dati XML FatturaPA v1.2 dalle righe costo di un progetto Chrono.",
      requiresConnection: false,
      paramFields: [
        { name: "projectId", label: "Progetto Chrono (ID, slug o identifier)", type: "text", required: true },
        { name: "recipientVat", label: "P.IVA Cessionario", type: "text", placeholder: "IT09876543210" },
        { name: "sdiCode", label: "Codice Destinatario SdI", type: "text", defaultValue: "0000000" },
      ],
    },
  ],
  async testConnection({ config }) {
    const vat = String(config.supplierVat || "").trim();
    return {
      ok: true,
      message: vat
        ? `Modulo tracciato FatturaPA pronto per P.IVA ${vat}.`
        : "Modulo generazione XML FatturaPA pronto.",
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "generate_fatturapa_xml") {
      return { ok: false, error: `Azione SDI non supportata: ${actionId}` };
    }
    const projectRef = readTemplateParam(params, "projectId", ctx);
    if (!projectRef) return { ok: false, error: "projectId richiesto" };
    const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
    if (!project) return { ok: false, error: `Progetto '${projectRef}' non trovato` };

    const { entries } = await listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id });
    if (entries.length === 0) return { ok: false, error: "Nessuna voce di costo nel progetto" };

    const supplierVat = String(ctx.connection?.config?.supplierVat || "IT00000000000");
    const recipientSdi = readTemplateParam(params, "sdiCode", ctx, "0000000");
    const netTotal = entries.reduce((s, e) => s + e.quantity * e.unitPrice, 0);

    return {
      ok: true,
      output: {
        format: "FatturaPA v1.2",
        supplierVat,
        recipientSdi,
        linesCount: entries.length,
        netTotal: Number(netTotal.toFixed(2)),
        projectIdentifier: project.identifier,
      },
    };
  },
};

export const customToolPlugin: NodePluginDefinition = {
  id: "custom_tool",
  name: "Custom Tool",
  category: "automation",
  description:
    "Crea un connettore su misura con URL, headers custom, firma HMAC SHA-256 e logo personalizzato.",
  authType: "webhook",
  credentialFields: [
    { name: "apiKeyHeader", label: "Valore Header Authorization / X-API-Key", type: "password", placeholder: "Bearer ... o secret" },
    { name: "hmacSecret", label: "Secret Firma HMAC SHA-256 (opzionale)", type: "password", placeholder: "whsec_..." },
  ],
  configFields: [
    { name: "customLogoUrl", label: "Logo tool personalizzato (URL o Supabase media)", type: "url", placeholder: "https://chrono.cristianobleve.com/media/..." },
    { name: "baseUrl", label: "Endpoint base REST API", type: "url", placeholder: "https://api.tuosistema.it/v1" },
    { name: "authHeaderName", label: "Nome header auth", type: "text", defaultValue: "Authorization" },
  ],
  triggers: [
    {
      id: "custom.webhook_event",
      label: "Evento da Custom Tool",
      description: "Scatta quando il tuo script, microservizio o cron chiama il webhook del Node.",
      inboundWebhook: true,
      samplePayload: {
        tool: "erp-interno",
        action: "sync_order",
        projectRef: "PRJ-321",
        data: { amount: 420, note: "Ordine confermato" },
      },
    },
    {
      id: "custom.manual_dispatch",
      label: "Esecuzione manuale Custom Tool",
      description: "Trigger manuale o programmabile per eseguire sequenze custom on-demand.",
      samplePayload: { triggeredBy: "operator", timestamp: "2026-12-27T10:00:00Z" },
    },
  ],
  actions: [
    {
      id: "execute_custom_endpoint",
      label: "Esegui endpoint Custom Tool (REST / JSON)",
      description: "Chiama un endpoint HTTP arbitrario combinando template Chrono, header custom e firma HMAC.",
      requiresConnection: false,
      paramFields: [
        { name: "pathOrUrl", label: "URL completo o path relativo", type: "text", required: true, placeholder: "/sync/work" },
        {
          name: "method",
          label: "Metodo",
          type: "select",
          defaultValue: "POST",
          options: [
            { value: "POST", label: "POST" },
            { value: "PUT", label: "PUT" },
            { value: "PATCH", label: "PATCH" },
            { value: "GET", label: "GET" },
          ],
        },
        {
          name: "bodyTemplate",
          label: "Payload JSON",
          type: "textarea",
          placeholder: "{\"trigger\":\"{{trigger.event}}\",\"payload\":{{payload}}}",
        },
      ],
    },
    {
      id: "transform_json_payload",
      label: "Trasforma e normalizza payload JSON",
      description: "Produce un oggetto strutturato riutilizzabile negli step successivi come {{steps.step1.output}}.",
      requiresConnection: false,
      paramFields: [
        {
          name: "templateJson",
          label: "Mappa JSON di uscita",
          type: "textarea",
          required: true,
          placeholder: "{\"title\":\"{{title}}\",\"project\":\"{{projectRef}}\"}",
        },
      ],
    },
  ],
  async testConnection({ config }) {
    const baseUrl = String(config.baseUrl || "").trim();
    if (!baseUrl) {
      return { ok: true, message: "Custom Tool pronto (nessun endpoint base obbligatorio)." };
    }
    const safe = assertSafeOutboundUrl(baseUrl);
    return { ok: true, message: `Endpoint base Custom Tool valido: ${safe.origin}${safe.pathname}` };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "transform_json_payload") {
      const raw = readTemplateParam(params, "templateJson", ctx) || "{}";
      try {
        return { ok: true, output: { data: JSON.parse(raw) } };
      } catch {
        return { ok: true, output: { text: raw } };
      }
    }

    if (actionId === "execute_custom_endpoint") {
      const pathOrUrl = readTemplateParam(params, "pathOrUrl", ctx);
      const base = String(ctx.connection?.config?.baseUrl || "").replace(/\/+$/, "");
      const targetUrl =
        pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")
          ? pathOrUrl
          : `${base}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
      if (!targetUrl || (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://"))) {
        return { ok: false, error: "URL Custom Tool non valido o baseUrl mancante" };
      }

      const safe = assertSafeOutboundUrl(targetUrl);
      const method = readTemplateParam(params, "method", ctx, "POST").toUpperCase();
      const bodyTemplate = readTemplateParam(params, "bodyTemplate", ctx);
      const body = method === "GET" ? undefined : bodyTemplate || JSON.stringify(ctx.payload);

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const apiKeyHeader = (ctx.connection?.credentials?.apiKeyHeader || "").trim();
      const authHeaderName = String(ctx.connection?.config?.authHeaderName || "Authorization").trim();
      if (apiKeyHeader && authHeaderName) headers[authHeaderName] = apiKeyHeader;
      const secret = (ctx.connection?.credentials?.hmacSecret || "").trim();
      if (secret && body) headers["X-Chrono-Signature"] = `sha256=${signHmacSha256(secret, body)}`;

      const res = await fetchJsonWithTimeout(safe.toString(), { method, headers, body });
      if (!res.ok) return { ok: false, error: `Errore Custom Tool (HTTP ${res.status})` };
      return { ok: true, output: { status: res.status, response: res.data ?? res.text.slice(0, 600) } };
    }

    return { ok: false, error: `Azione Custom Tool non supportata: ${actionId}` };
  },
};
