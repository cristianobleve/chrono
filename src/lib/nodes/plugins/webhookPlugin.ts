import { assertSafeOutboundUrl, signHmacSha256 } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const webhookPlugin: NodePluginDefinition = {
  id: "webhook",
  name: "Webhook HTTP / REST",
  category: "automation",
  description:
    "Riceve payload JSON da qualsiasi servizio esterno (n8n, Make, Zapier, form web) o invia chiamate HTTP firmate.",
  authType: "webhook",
  credentialFields: [
    {
      name: "signingSecret",
      label: "HMAC Signing Secret (opzionale)",
      type: "password",
      placeholder: "whsec_...",
    },
    {
      name: "bearerToken",
      label: "Authorization Bearer Token (opzionale)",
      type: "password",
      placeholder: "token_...",
    },
  ],
  configFields: [
    {
      name: "baseUrl",
      label: "URL Endpoint predefinito",
      type: "url",
      placeholder: "https://hook.eu2.make.com/...",
    },
    {
      name: "customLogoUrl",
      label: "Logo personalizzato (URL o Supabase media)",
      type: "url",
      placeholder: "https://chrono.cristianobleve.com/media/...",
    },
  ],
  triggers: [
    {
      id: "inbound.webhook",
      label: "Webhook HTTP in ingresso",
      description: "Espone un endpoint dedicato su Chrono per ricevere eventi JSON esterni.",
      inboundWebhook: true,
      samplePayload: {
        event: "custom.event",
        projectRef: "PRJ-1",
        title: "Richiesta dal sito web",
        text: "Richiesto preventivo per fornitura 8 sensori",
        externalId: "web:form:1001",
      },
    },
    {
      id: "inbound.health_ping",
      label: "Heartbeat / Monitoraggio uptime esterno",
      description: "Scatta quando un monitor esterno invia uno stato UP/DOWN o latenza al webhook.",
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
      label: "Invia richiesta HTTP JSON",
      description: "Chiama un URL esterno inviando il payload formattato e firma X-Chrono-Signature.",
      requiresConnection: false,
      paramFields: [
        {
          name: "url",
          label: "URL destinazione (vuoto = usa endpoint connessione)",
          type: "url",
          required: false,
          placeholder: "https://api.esempio.it/hooks/chrono",
        },
        {
          name: "method",
          label: "Metodo HTTP",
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
          label: "Payload JSON (vuoto = invia payload evento)",
          type: "textarea",
          placeholder: "{\"event\":\"{{trigger.event}}\",\"payload\":{{payload}}}",
        },
      ],
    },
    {
      id: "poll_json_endpoint",
      label: "Leggi dati JSON da API GET esterna",
      description: "Scarica un feed JSON da una API REST e rende i dati disponibili negli step successivi.",
      requiresConnection: false,
      paramFields: [
        { name: "url", label: "URL GET API", type: "url", required: true, placeholder: "https://api.esempio.it/status" },
      ],
    },
  ],
  async testConnection({ config }) {
    const baseUrl = String(config.baseUrl || "").trim();
    if (!baseUrl) {
      return { ok: true, message: "Configurazione webhook pronta (nessun URL predefinito impostato)." };
    }
    const parsed = assertSafeOutboundUrl(baseUrl);
    return { ok: true, message: `Endpoint valido: ${parsed.origin}${parsed.pathname}` };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "poll_json_endpoint") {
      const target =
        readTemplateParam(params, "url", ctx) ||
        String(ctx.connection?.config?.baseUrl || "").trim();
      if (!target) return { ok: false, error: "URL API mancante" };
      const safe = assertSafeOutboundUrl(target);
      const bearer = (ctx.connection?.credentials?.bearerToken || "").trim();
      const res = await fetchJsonWithTimeout(safe.toString(), {
        method: "GET",
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
      });
      if (!res.ok) return { ok: false, error: `Errore GET API (HTTP ${res.status})` };
      return { ok: true, output: { status: res.status, data: res.data ?? res.text.slice(0, 600) } };
    }

    if (actionId !== "http_request") {
      return { ok: false, error: `Azione Webhook non supportata: ${actionId}` };
    }

    const rawUrl =
      readTemplateParam(params, "url", ctx) ||
      String(ctx.connection?.config?.baseUrl || "").trim();
    if (!rawUrl) {
      return { ok: false, error: "URL destinazione mancante" };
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
        error: `Endpoint ha risposto HTTP ${res.status}: ${res.text.slice(0, 200)}`,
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
