import { trStatic } from "@/i18n/translator";
import { assertSafeOutboundUrl, signHmacSha256 } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const webhookPlugin: NodePluginDefinition = {
  id: "webhook",
  name: "Webhook HTTP / REST",
  category: "automation",
  get description() {
    return trStatic(
      "Receives JSON payloads from any external service (n8n, Make, Zapier, web forms) or sends signed HTTP calls.",
      "Riceve payload JSON da qualsiasi servizio esterno (n8n, Make, Zapier, form web) o invia chiamate HTTP firmate."
    );
  },
  authType: "webhook",
  credentialFields: [
    {
      name: "signingSecret",
      get label() {
        return trStatic("HMAC Signing Secret (optional)", "HMAC Signing Secret (opzionale)");
      },
      type: "password",
      placeholder: "whsec_...",
    },
    {
      name: "bearerToken",
      get label() {
        return trStatic(
          "Authorization Bearer Token (optional)",
          "Authorization Bearer Token (opzionale)"
        );
      },
      type: "password",
      placeholder: "token_...",
    },
  ],
  configFields: [
    {
      name: "baseUrl",
      get label() {
        return trStatic("Default Endpoint URL", "URL Endpoint predefinito");
      },
      type: "url",
      placeholder: "https://hook.eu2.make.com/...",
    },
    {
      name: "customLogoUrl",
      get label() {
        return trStatic(
          "Custom logo (URL or Supabase media)",
          "Logo personalizzato (URL o Supabase media)"
        );
      },
      type: "url",
      placeholder: "https://chrono.cristianobleve.com/media/...",
    },
  ],
  triggers: [
    {
      id: "inbound.webhook",
      get label() {
        return trStatic("Inbound HTTP Webhook", "Webhook HTTP in ingresso");
      },
      get description() {
        return trStatic(
          "Exposes a dedicated endpoint on Chrono to receive external JSON events.",
          "Espone un endpoint dedicato su Chrono per ricevere eventi JSON esterni."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        event: "custom.event",
        projectRef: "PRJ-1",
        get title() {
          return trStatic("Website inquiry", "Richiesta dal sito web");
        },
        get text() {
          return trStatic(
            "Quote requested for 8 sensors",
            "Richiesto preventivo per fornitura 8 sensori"
          );
        },
        externalId: "web:form:1001",
      },
    },
    {
      id: "inbound.health_ping",
      get label() {
        return trStatic(
          "Heartbeat / External uptime monitor",
          "Heartbeat / Monitoraggio uptime esterno"
        );
      },
      get description() {
        return trStatic(
          "Fires when an external monitor sends UP/DOWN status or latency to the webhook.",
          "Scatta quando un monitor esterno invia uno stato UP/DOWN o latenza al webhook."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        service: "api.cristianobleve.com",
        status: "degraded",
        latencyMs: 920,
      },
    },
  ],
  actions: [
    {
      id: "http_request",
      get label() {
        return trStatic("Send HTTP JSON request", "Invia richiesta HTTP JSON");
      },
      get description() {
        return trStatic(
          "Calls an external URL with the formatted payload and X-Chrono-Signature header.",
          "Chiama un URL esterno inviando il payload formattato e firma X-Chrono-Signature."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "url",
          get label() {
            return trStatic(
              "Destination URL (empty = use connection endpoint)",
              "URL destinazione (vuoto = usa endpoint connessione)"
            );
          },
          type: "url",
          required: false,
          get placeholder() {
            return trStatic(
              "https://api.example.com/hooks/chrono",
              "https://api.esempio.it/hooks/chrono"
            );
          },
        },
        {
          name: "method",
          get label() {
            return trStatic("HTTP Method", "Metodo HTTP");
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
            return trStatic(
              "JSON payload (empty = send event payload)",
              "Payload JSON (vuoto = invia payload evento)"
            );
          },
          type: "textarea",
          placeholder: "{\"event\":\"{{trigger.event}}\",\"payload\":{{payload}}}",
        },
      ],
    },
    {
      id: "poll_json_endpoint",
      get label() {
        return trStatic(
          "Read JSON data from external GET API",
          "Leggi dati JSON da API GET esterna"
        );
      },
      get description() {
        return trStatic(
          "Fetches a JSON feed from a REST API and exposes the data to subsequent steps.",
          "Scarica un feed JSON da una API REST e rende i dati disponibili negli step successivi."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "url",
          get label() {
            return trStatic("GET API URL", "URL GET API");
          },
          type: "url",
          required: true,
          get placeholder() {
            return trStatic("https://api.example.com/status", "https://api.esempio.it/status");
          },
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
          "Webhook configuration ready (no default URL set).",
          "Configurazione webhook pronta (nessun URL predefinito impostato)."
        ),
      };
    }
    const parsed = assertSafeOutboundUrl(baseUrl);
    return {
      ok: true,
      message: trStatic(
        "Valid endpoint: {{endpoint}}",
        "Endpoint valido: {{endpoint}}",
        { endpoint: `${parsed.origin}${parsed.pathname}` }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "poll_json_endpoint") {
      const target =
        readTemplateParam(params, "url", ctx) ||
        String(ctx.connection?.config?.baseUrl || "").trim();
      if (!target) return { ok: false, error: trStatic("Missing API URL", "URL API mancante") };
      const safe = assertSafeOutboundUrl(target);
      const bearer = (ctx.connection?.credentials?.bearerToken || "").trim();
      const res = await fetchJsonWithTimeout(safe.toString(), {
        method: "GET",
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "GET API error (HTTP {{status}})",
            "Errore GET API (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { status: res.status, data: res.data ?? res.text.slice(0, 600) } };
    }

    if (actionId !== "http_request") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported Webhook action: {{action}}",
          "Azione Webhook non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const rawUrl =
      readTemplateParam(params, "url", ctx) ||
      String(ctx.connection?.config?.baseUrl || "").trim();
    if (!rawUrl) {
      return {
        ok: false,
        error: trStatic("Missing destination URL", "URL destinazione mancante"),
      };
    }

    const safeUrl = assertSafeOutboundUrl(rawUrl);
    const method = readTemplateParam(params, "method", ctx, "POST").toUpperCase();
    const template = readTemplateParam(params, "bodyTemplate", ctx);
    const bodyString =
      method === "GET"
        ? undefined
        : template ||
          JSON.stringify({
            nodeId: ctx.nodeId,
            workspaceId: ctx.workspaceId,
            trigger: { provider: ctx.triggerProvider, event: ctx.triggerEvent },
            payload: ctx.payload,
            steps: ctx.stepOutputs,
          });

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "Chrono-Nodes/1.0",
    };

    const bearer = (ctx.connection?.credentials?.bearerToken || "").trim();
    if (bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }

    const secret = (ctx.connection?.credentials?.signingSecret || "").trim();
    if (secret && bodyString) {
      headers["X-Chrono-Signature"] = `sha256=${signHmacSha256(secret, bodyString)}`;
    }

    const res = await fetchJsonWithTimeout(safeUrl.toString(), {
      method,
      headers,
      body: bodyString,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: trStatic(
          "Endpoint returned HTTP {{status}}: {{detail}}",
          "Endpoint ha risposto HTTP {{status}}: {{detail}}",
          { status: res.status, detail: res.text.slice(0, 200) }
        ),
      };
    }

    return {
      ok: true,
      output: {
        status: res.status,
        response: res.data ?? res.text.slice(0, 500),
      },
    };
  },
};
