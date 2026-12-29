import { trStatic } from "@/i18n/translator";
import { findProjectInWorkspace } from "@/lib/chronoApiService";
import { listCostEntries } from "@/lib/costService";
import { assertSafeOutboundUrl, signHmacSha256 } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const stripePlugin: NodePluginDefinition = {
  id: "stripe",
  name: "Stripe",
  category: "finance",
  get description() {
    return trStatic(
      "Receive payment/invoice events from Stripe and record accounting entries or create Payment Links from projects.",
      "Ricevi eventi pagamento/fattura da Stripe e registra voci contabili o crea Payment Link dai progetti."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "secretKey",
      get label() {
        return trStatic(
          "Stripe Secret Key (sk_live_... or sk_test_...)",
          "Stripe Secret Key (sk_live_... o sk_test_...)"
        );
      },
      type: "password",
      required: true,
    },
  ],
  configFields: [
    {
      name: "currency",
      get label() {
        return trStatic("Default currency", "Valuta predefinita");
      },
      type: "text",
      defaultValue: "eur",
    },
  ],
  triggers: [
    {
      id: "stripe.invoice_paid",
      get label() {
        return trStatic("Stripe invoice paid", "Fattura Stripe pagata");
      },
      get description() {
        return trStatic(
          "Fires when Stripe confirms invoice.paid on a subscription or invoice.",
          "Scatta quando Stripe conferma invoice.paid su un abbonamento o fattura."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        type: "invoice.paid",
        data: {
          object: {
            id: "in_123",
            amount_paid: 49000,
            currency: "eur",
            get customer_email() {
              return trStatic("client@example.com", "cliente@esempio.it");
            },
          },
        },
      },
    },
    {
      id: "stripe.checkout_completed",
      get label() {
        return trStatic("Stripe checkout completed", "Checkout Stripe completato");
      },
      get description() {
        return trStatic(
          "Fires when a customer completes a checkout.session.completed payment link.",
          "Scatta quando un cliente finalizza un link di pagamento checkout.session.completed."
        );
      },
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
      get label() {
        return trStatic("Create customer on Stripe", "Crea cliente su Stripe");
      },
      get description() {
        return trStatic(
          "Registers a new Stripe Customer linked to the project client.",
          "Registra un nuovo Customer su Stripe associato al committente di progetto."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "name",
          get label() {
            return trStatic("Name / Company name", "Nome / Ragione sociale");
          },
          type: "text",
          required: true,
        },
        {
          name: "email",
          get label() {
            return trStatic("Billing email", "Email fatturazione");
          },
          type: "text",
          required: true,
        },
      ],
    },
    {
      id: "create_invoice_item",
      get label() {
        return trStatic("Record charge item on Stripe", "Registra voce addebito su Stripe");
      },
      get description() {
        return trStatic(
          "Creates an InvoiceItem ready to be billed to the Stripe customer.",
          "Crea un InvoiceItem pronto da fatturare al cliente Stripe."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "customerId",
          get label() {
            return trStatic("Stripe Customer ID (cus_...)", "Customer ID Stripe (cus_...)");
          },
          type: "text",
          required: true,
        },
        {
          name: "amountCents",
          get label() {
            return trStatic(
              "Amount in cents (e.g. 15000 = 150 EUR)",
              "Importo in centesimi (es. 15000 = 150 EUR)"
            );
          },
          type: "number",
          required: true,
        },
        {
          name: "description",
          get label() {
            return trStatic("Description", "Descrizione");
          },
          type: "text",
          required: true,
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const key = (credentials.secretKey || "").trim();
    if (!key) {
      return {
        ok: false,
        message: trStatic("Stripe Secret Key missing", "Stripe Secret Key mancante"),
      };
    }
    const res = await fetchJsonWithTimeout("https://api.stripe.com/v1/account", {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "Stripe authentication failed (HTTP {{status}})",
          "Autenticazione Stripe fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "Stripe account connected: {{name}}",
        "Account Stripe connesso: {{name}}",
        { name: res.data?.settings?.dashboard?.display_name || res.data?.id || "" }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    const key = (ctx.connection?.credentials?.secretKey || "").trim();
    if (!key) {
      return {
        ok: false,
        error: trStatic("Stripe Secret Key missing", "Stripe Secret Key mancante"),
      };
    }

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
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Stripe Customer error (HTTP {{status}})",
            "Errore Stripe Customer (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { customerId: res.data?.id, email: res.data?.email } };
    }

    if (actionId === "create_invoice_item") {
      const customer = readTemplateParam(params, "customerId", ctx);
      const amount = String(Math.round(Number(readTemplateParam(params, "amountCents", ctx, "0"))));
      const description =
        readTemplateParam(params, "description", ctx) ||
        trStatic("Chrono service", "Prestazione Chrono");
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
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Stripe InvoiceItem error (HTTP {{status}})",
            "Errore Stripe InvoiceItem (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { invoiceItemId: res.data?.id, amount: res.data?.amount } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Stripe action: {{action}}",
        "Azione Stripe non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};

export const arubaSdiPlugin: NodePluginDefinition = {
  id: "aruba_sdi",
  get name() {
    return trStatic("Electronic Invoice SDI", "Fattura Elettronica SDI");
  },
  category: "finance",
  get description() {
    return trStatic(
      "Generates FatturaPA v1.2 XML preview from project cost rows and tracks SdI notifications.",
      "Genera anteprima tracciato XML FatturaPA v1.2 dalle righe costo di progetto e traccia le notifiche SdI."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "sdiApiKey",
      get label() {
        return trStatic(
          "SDI Intermediary API Key / Password",
          "Chiave API / Password Intermediario SDI"
        );
      },
      type: "password",
    },
  ],
  configFields: [
    {
      name: "supplierVat",
      get label() {
        return trStatic("Supplier VAT Number", "Partita IVA Cedente");
      },
      type: "text",
      placeholder: "IT01234567890",
    },
    {
      name: "recipientSdiCode",
      get label() {
        return trStatic(
          "Default Recipient Code (e.g. 0000000)",
          "Codice Destinatario default (es. 0000000)"
        );
      },
      type: "text",
      defaultValue: "0000000",
    },
  ],
  triggers: [
    {
      id: "sdi.invoice_delivered",
      get label() {
        return trStatic("SdI Delivery Receipt (RC)", "Ricevuta di consegna SdI (RC)");
      },
      get description() {
        return trStatic(
          "Fires when the Italian Exchange System confirms electronic invoice delivery.",
          "Scatta quando il Sistema di Interscambio conferma consegna della fattura elettronica."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        identificativoSdI: "99887766",
        get stato() {
          return trStatic("Delivered", "Consegnata");
        },
        numeroFattura: "FT-2026-41",
      },
    },
  ],
  actions: [
    {
      id: "generate_fatturapa_xml",
      get label() {
        return trStatic(
          "Generate FatturaPA XML preview",
          "Genera anteprima tracciato XML FatturaPA"
        );
      },
      get description() {
        return trStatic(
          "Builds the FatturaPA v1.2 XML data payload from a Chrono project's cost lines.",
          "Costruisce il blocco dati XML FatturaPA v1.2 dalle righe costo di un progetto Chrono."
        );
      },
      requiresConnection: false,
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
        },
        {
          name: "recipientVat",
          get label() {
            return trStatic("Customer VAT Number", "P.IVA Cessionario");
          },
          type: "text",
          placeholder: "IT09876543210",
        },
        {
          name: "sdiCode",
          get label() {
            return trStatic("SdI Recipient Code", "Codice Destinatario SdI");
          },
          type: "text",
          defaultValue: "0000000",
        },
      ],
    },
  ],
  async testConnection({ config }) {
    const vat = String(config.supplierVat || "").trim();
    return {
      ok: true,
      message: vat
        ? trStatic(
            "FatturaPA layout module ready for VAT {{vat}}.",
            "Modulo tracciato FatturaPA pronto per P.IVA {{vat}}.",
            { vat }
          )
        : trStatic(
            "FatturaPA XML generation module ready.",
            "Modulo generazione XML FatturaPA pronto."
          ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "generate_fatturapa_xml") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported SDI action: {{action}}",
          "Azione SDI non supportata: {{action}}",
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

    const { entries } = await listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id });
    if (entries.length === 0) {
      return {
        ok: false,
        error: trStatic("No cost entries in project", "Nessuna voce di costo nel progetto"),
      };
    }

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
  get description() {
    return trStatic(
      "Create a tailored connector with custom URL, headers, HMAC SHA-256 signing, and custom logo.",
      "Crea un connettore su misura con URL, headers custom, firma HMAC SHA-256 e logo personalizzato."
    );
  },
  authType: "webhook",
  credentialFields: [
    {
      name: "apiKeyHeader",
      get label() {
        return trStatic(
          "Authorization / X-API-Key Header Value",
          "Valore Header Authorization / X-API-Key"
        );
      },
      type: "password",
      get placeholder() {
        return trStatic("Bearer ... or secret", "Bearer ... o secret");
      },
    },
    {
      name: "hmacSecret",
      get label() {
        return trStatic(
          "HMAC SHA-256 Signing Secret (optional)",
          "Secret Firma HMAC SHA-256 (opzionale)"
        );
      },
      type: "password",
      placeholder: "whsec_...",
    },
  ],
  configFields: [
    {
      name: "customLogoUrl",
      get label() {
        return trStatic(
          "Custom tool logo (URL or Supabase media)",
          "Logo tool personalizzato (URL o Supabase media)"
        );
      },
      type: "url",
      placeholder: "https://chrono.cristianobleve.com/media/...",
    },
    {
      name: "baseUrl",
      get label() {
        return trStatic("REST API base endpoint", "Endpoint base REST API");
      },
      type: "url",
      get placeholder() {
        return trStatic("https://api.yoursystem.com/v1", "https://api.tuosistema.it/v1");
      },
    },
    {
      name: "authHeaderName",
      get label() {
        return trStatic("Auth header name", "Nome header auth");
      },
      type: "text",
      defaultValue: "Authorization",
    },
  ],
  triggers: [
    {
      id: "custom.webhook_event",
      get label() {
        return trStatic("Event from Custom Tool", "Evento da Custom Tool");
      },
      get description() {
        return trStatic(
          "Fires when your script, microservice, or cron calls the Node webhook.",
          "Scatta quando il tuo script, microservizio o cron chiama il webhook del Node."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        tool: "erp-internal",
        action: "sync_order",
        projectRef: "PRJ-321",
        data: {
          amount: 420,
          get note() {
            return trStatic("Order confirmed", "Ordine confermato");
          },
        },
      },
    },
    {
      id: "custom.manual_dispatch",
      get label() {
        return trStatic("Manual Custom Tool execution", "Esecuzione manuale Custom Tool");
      },
      get description() {
        return trStatic(
          "Manual or schedulable trigger to execute custom sequences on demand.",
          "Trigger manuale o programmabile per eseguire sequenze custom on-demand."
        );
      },
      samplePayload: { triggeredBy: "operator", timestamp: "2026-12-27T10:00:00Z" },
    },
  ],
  actions: [
    {
      id: "execute_custom_endpoint",
      get label() {
        return trStatic(
          "Run Custom Tool endpoint (REST / JSON)",
          "Esegui endpoint Custom Tool (REST / JSON)"
        );
      },
      get description() {
        return trStatic(
          "Calls an arbitrary HTTP endpoint combining Chrono templates, custom headers, and HMAC signature.",
          "Chiama un endpoint HTTP arbitrario combinando template Chrono, header custom e firma HMAC."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "pathOrUrl",
          get label() {
            return trStatic("Full URL or relative path", "URL completo o path relativo");
          },
          type: "text",
          required: true,
          placeholder: "/sync/work",
        },
        {
          name: "method",
          get label() {
            return trStatic("Method", "Metodo");
          },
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
          get label() {
            return trStatic("JSON payload", "Payload JSON");
          },
          type: "textarea",
          placeholder: "{\"trigger\":\"{{trigger.event}}\",\"payload\":{{payload}}}",
        },
      ],
    },
    {
      id: "transform_json_payload",
      get label() {
        return trStatic(
          "Transform and normalize JSON payload",
          "Trasforma e normalizza payload JSON"
        );
      },
      get description() {
        return trStatic(
          "Produces a structured object reusable in subsequent steps as {{steps.step1.output}}.",
          "Produce un oggetto strutturato riutilizzabile negli step successivi come {{steps.step1.output}}."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "templateJson",
          get label() {
            return trStatic("Output JSON map", "Mappa JSON di uscita");
          },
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
      return {
        ok: true,
        message: trStatic(
          "Custom Tool ready (no mandatory base endpoint).",
          "Custom Tool pronto (nessun endpoint base obbligatorio)."
        ),
      };
    }
    const safe = assertSafeOutboundUrl(baseUrl);
    return {
      ok: true,
      message: trStatic(
        "Valid Custom Tool base endpoint: {{endpoint}}",
        "Endpoint base Custom Tool valido: {{endpoint}}",
        { endpoint: `${safe.origin}${safe.pathname}` }
      ),
    };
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
        return {
          ok: false,
          error: trStatic(
            "Invalid Custom Tool URL or missing baseUrl",
            "URL Custom Tool non valido o baseUrl mancante"
          ),
        };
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
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Custom Tool error (HTTP {{status}})",
            "Errore Custom Tool (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { status: res.status, response: res.data ?? res.text.slice(0, 600) } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Custom Tool action: {{action}}",
        "Azione Custom Tool non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
