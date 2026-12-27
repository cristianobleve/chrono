import { assertSafeOutboundUrl } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const slackPlugin: NodePluginDefinition = {
  id: "slack",
  name: "Slack",
  category: "communication",
  description:
    "Invia avvisi su canali Slack tramite Incoming Webhook o Bot Token e ricevi comandi operativi.",
  authType: "bot_token",
  credentialFields: [
    {
      name: "webhookUrl",
      label: "Incoming Webhook URL",
      type: "url",
      placeholder: "https://hooks.slack.com/services/T000/B000/XXX",
    },
    {
      name: "botToken",
      label: "Slack Bot OAuth Token (xoxb-...)",
      type: "password",
      placeholder: "xoxb-...",
    },
  ],
  configFields: [
    {
      name: "defaultChannel",
      label: "Canale predefinito (es. #operazioni)",
      type: "text",
      placeholder: "#generale",
    },
  ],
  triggers: [
    {
      id: "slack.message",
      label: "Messaggio su canale Slack",
      description: "Scatta via Events API quando un messaggio viene inviato nel canale monitorato.",
      inboundWebhook: true,
      samplePayload: {
        channel: "C01234567",
        user: "U891011",
        text: "Urgente: verificare consegna cantiere Nord prima delle 17",
      },
    },
    {
      id: "slack.slash_command",
      label: "Slash Command Slack (/chrono)",
      description: "Scatta quando un membro lancia uno slash command connesso al webhook Chrono.",
      inboundWebhook: true,
      samplePayload: {
        command: "/chrono",
        text: "apri issue verifiche quadristica PRJ-321",
        user_name: "cristiano",
      },
    },
  ],
  actions: [
    {
      id: "post_message",
      label: "Invia messaggio Slack (Webhook o Bot)",
      description: "Pubblica un messaggio formattato sul canale o sul webhook Slack configurato.",
      requiresConnection: true,
      paramFields: [
        {
          name: "channel",
          label: "Canale (solo se usi Bot Token)",
          type: "text",
          placeholder: "#generale",
        },
        {
          name: "text",
          label: "Testo messaggio",
          type: "textarea",
          required: true,
          placeholder: "[{{project.identifier}}] {{issue.title}} -> {{issue.status}}",
        },
      ],
    },
    {
      id: "post_block_update",
      label: "Pubblica scheda riepilogo su Slack",
      description: "Invia un blocco Slack strutturato con intestazione progetto e stato.",
      requiresConnection: true,
      paramFields: [
        {
          name: "header",
          label: "Intestazione scheda",
          type: "text",
          required: true,
          placeholder: "Aggiornamento {{project.name}}",
        },
        {
          name: "body",
          label: "Contenuto dettaglio",
          type: "textarea",
          required: true,
          placeholder: "{{update.body}} ({{update.status}})",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const botToken = (credentials.botToken || "").trim();
    const webhookUrl = (credentials.webhookUrl || "").trim();
    if (botToken) {
      const res = await fetchJsonWithTimeout("https://slack.com/api/auth.test", {
        method: "POST",
        headers: { Authorization: `Bearer ${botToken}` },
      });
      if (!res.ok || !res.data?.ok) {
        return { ok: false, message: `Token Slack non valido: ${res.data?.error || res.status}` };
      }
      return { ok: true, message: `Connesso workspace Slack: ${res.data.team}` };
    }
    if (webhookUrl) {
      const safe = assertSafeOutboundUrl(webhookUrl);
      if (!safe.hostname.endsWith("slack.com")) {
        return { ok: false, message: "L'URL Webhook non appartiene a slack.com" };
      }
      return { ok: true, message: "Webhook URL Slack formalmente valido e pronto." };
    }
    return { ok: false, message: "Inserisci un Bot Token o Incoming Webhook URL Slack." };
  },
  async executeAction(actionId, params, ctx) {
    const creds = ctx.connection?.credentials || {};
    const cfg = ctx.connection?.config || {};
    const botToken = (creds.botToken || "").trim();
    const webhookUrl = (creds.webhookUrl || "").trim();

    if (actionId === "post_message" || actionId === "post_block_update") {
      const text =
        actionId === "post_block_update"
          ? `*${readTemplateParam(params, "header", ctx) || "Chrono"}*\n${readTemplateParam(params, "body", ctx)}`
          : readTemplateParam(params, "text", ctx) || "Aggiornamento da Chrono";
      const channel =
        readTemplateParam(params, "channel", ctx) || String(cfg.defaultChannel || "").trim();

      if (botToken && channel) {
        const res = await fetchJsonWithTimeout("https://slack.com/api/chat.postMessage", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${botToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ channel, text }),
        });
        if (!res.ok || !res.data?.ok) {
          return { ok: false, error: `Errore Slack API: ${res.data?.error || res.status}` };
        }
        return { ok: true, output: { ts: res.data.ts, channel: res.data.channel } };
      }

      if (webhookUrl) {
        const safe = assertSafeOutboundUrl(webhookUrl);
        const res = await fetchJsonWithTimeout(safe.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (!res.ok) {
          return { ok: false, error: `Errore Slack Webhook (HTTP ${res.status})` };
        }
        return { ok: true, output: { delivered: true } };
      }

      return { ok: false, error: "Webhook URL o Bot Token + canale mancanti nella connessione Slack" };
    }

    return { ok: false, error: `Azione Slack non supportata: ${actionId}` };
  },
};

export const whatsappPlugin: NodePluginDefinition = {
  id: "whatsapp",
  name: "WhatsApp Cloud API",
  category: "communication",
  description:
    "Invia messaggi WhatsApp e link DDT/PDF via Meta Graph API e ricevi aggiornamenti dai cantieri.",
  authType: "oauth2",
  credentialFields: [
    {
      name: "accessToken",
      label: "Meta Cloud Access Token",
      type: "password",
      required: true,
      placeholder: "EAAB...",
    },
  ],
  configFields: [
    {
      name: "phoneNumberId",
      label: "Phone Number ID (Meta)",
      type: "text",
      placeholder: "1029384756123",
    },
    {
      name: "defaultRecipient",
      label: "Numero destinatario predefinito (+39...)",
      type: "text",
      placeholder: "393401234567",
    },
  ],
  triggers: [
    {
      id: "whatsapp.message",
      label: "Messaggio WhatsApp in ingresso",
      description: "Scatta quando un cliente o tecnico invia un messaggio al numero WhatsApp Business.",
      inboundWebhook: true,
      samplePayload: {
        from: "393401234567",
        text: "Confermo firma DDT per intervento sede Nord",
        messageId: "wamid.HBg...",
      },
    },
    {
      id: "whatsapp.status",
      label: "Conferma consegna o lettura WhatsApp",
      description: "Scatta quando un messaggio raggiunge stato delivered o read.",
      inboundWebhook: true,
      samplePayload: {
        status: "read",
        recipientId: "393401234567",
      },
    },
  ],
  actions: [
    {
      id: "send_text_message",
      label: "Invia messaggio testuale WhatsApp",
      description: "Invia un messaggio diretto tramite Meta WhatsApp Cloud API.",
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          label: "Numero destinatario (vuoto = predefinito)",
          type: "text",
          placeholder: "393401234567",
        },
        {
          name: "text",
          label: "Testo messaggio",
          type: "textarea",
          required: true,
          placeholder: "Chrono {{issue.identifier}}: {{issue.title}}",
        },
      ],
    },
    {
      id: "send_document_link",
      label: "Invia documento PDF su WhatsApp",
      description: "Condivide un DDT o fattura PDF direttamente in chat con il cliente o tecnico.",
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          label: "Numero destinatario",
          type: "text",
          placeholder: "393401234567",
        },
        {
          name: "documentUrl",
          label: "URL PDF pubblico",
          type: "url",
          required: true,
          placeholder: "https://chrono.cristianobleve.com/media/...",
        },
        {
          name: "caption",
          label: "Didascalia",
          type: "text",
          placeholder: "DDT {{documentNumber}}",
        },
      ],
    },
  ],
  async testConnection({ credentials, config }) {
    const token = (credentials.accessToken || "").trim();
    const phoneId = String(config.phoneNumberId || "").trim();
    if (!token || !phoneId) {
      return { ok: false, message: "Access Token e Phone Number ID Meta richiesti." };
    }
    const res = await fetchJsonWithTimeout(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}`,
      { method: "GET", headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) {
      return { ok: false, message: `Verifica Meta WhatsApp fallita (HTTP ${res.status})` };
    }
    return {
      ok: true,
      message: `Numero collegato: ${res.data?.display_phone_number || phoneId}`,
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.accessToken || "").trim();
    const phoneId = String(ctx.connection?.config?.phoneNumberId || "").trim();
    if (!token || !phoneId) {
      return { ok: false, error: "Token o Phone Number ID WhatsApp mancanti" };
    }

    const to = (
      readTemplateParam(params, "to", ctx) ||
      String(ctx.connection?.config?.defaultRecipient || "")
    ).replace(/[^0-9]/g, "");
    if (!to) return { ok: false, error: "Numero destinatario mancante" };

    const bodyPayload =
      actionId === "send_document_link"
        ? {
            messaging_product: "whatsapp",
            to,
            type: "document",
            document: {
              link: readTemplateParam(params, "documentUrl", ctx),
              caption: readTemplateParam(params, "caption", ctx) || "Documento Chrono",
            },
          }
        : {
            messaging_product: "whatsapp",
            to,
            type: "text",
            text: { body: readTemplateParam(params, "text", ctx) || "Aggiornamento da Chrono" },
          };

    const res = await fetchJsonWithTimeout(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
      }
    );

    if (!res.ok) {
      return { ok: false, error: `Errore WhatsApp API (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
    }
    return { ok: true, output: { messageId: res.data?.messages?.[0]?.id, to } };
  },
};

export const notionPlugin: NodePluginDefinition = {
  id: "notion",
  name: "Notion",
  category: "storage",
  description:
    "Crea schede in database Notion, aggiorna stati progetto e aggiunge blocchi note dalle issue di Chrono.",
  authType: "api_key",
  credentialFields: [
    {
      name: "integrationSecret",
      label: "Internal Integration Secret (secret_... o ntn_...)",
      type: "password",
      required: true,
      placeholder: "ntn_...",
    },
  ],
  configFields: [
    {
      name: "defaultDatabaseId",
      label: "Database ID Notion predefinito",
      type: "text",
      placeholder: "1a2b3c4d...",
    },
  ],
  triggers: [
    {
      id: "notion.page_updated",
      label: "Pagina database Notion modificata",
      description: "Scatta quando un automazione o webhook Notion notifica un cambio pagina.",
      inboundWebhook: true,
      samplePayload: {
        pageId: "notion-page-123",
        title: "Specifica tecnica Modulo PDF",
        status: "Approved",
      },
    },
  ],
  actions: [
    {
      id: "create_database_page",
      label: "Crea record nel Database Notion",
      description: "Inserisce una nuova pagina con proprieta Name dentro al database configurato.",
      requiresConnection: true,
      paramFields: [
        {
          name: "databaseId",
          label: "Database ID (vuoto = predefinito)",
          type: "text",
        },
        {
          name: "title",
          label: "Titolo pagina",
          type: "text",
          required: true,
          placeholder: "[{{issue.identifier}}] {{issue.title}}",
        },
      ],
    },
    {
      id: "append_block_note",
      label: "Aggiungi nota in fondo a una pagina Notion",
      description: "Appende un paragrafo di testo su una pagina Notion esistente.",
      requiresConnection: true,
      paramFields: [
        {
          name: "pageId",
          label: "Page ID Notion",
          type: "text",
          required: true,
        },
        {
          name: "content",
          label: "Testo paragrafo",
          type: "textarea",
          required: true,
          placeholder: "{{update.body}}",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const secret = (credentials.integrationSecret || "").trim();
    if (!secret) return { ok: false, message: "Token integrazione Notion mancante" };
    const res = await fetchJsonWithTimeout("https://api.notion.com/v1/users/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Notion-Version": "2022-06-28",
      },
    });
    if (!res.ok) {
      return { ok: false, message: `Autenticazione Notion fallita (HTTP ${res.status})` };
    }
    return { ok: true, message: `Notion connesso: ${res.data?.name || "Bot Workspace"}` };
  },
  async executeAction(actionId, params, ctx) {
    const secret = (ctx.connection?.credentials?.integrationSecret || "").trim();
    if (!secret) return { ok: false, error: "Secret Notion mancante nella connessione" };

    if (actionId === "create_database_page") {
      const dbId =
        readTemplateParam(params, "databaseId", ctx) ||
        String(ctx.connection?.config?.defaultDatabaseId || "").trim();
      const title = readTemplateParam(params, "title", ctx) || "Nota da Chrono";
      if (!dbId) return { ok: false, error: "Database ID Notion mancante" };

      const res = await fetchJsonWithTimeout("https://api.notion.com/v1/pages", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Notion-Version": "2022-06-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          parent: { database_id: dbId },
          properties: {
            Name: { title: [{ text: { content: title } }] },
          },
        }),
      });
      if (!res.ok) {
        return { ok: false, error: `Errore Notion API (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
      }
      return { ok: true, output: { pageId: res.data?.id, url: res.data?.url } };
    }

    if (actionId === "append_block_note") {
      const pageId = readTemplateParam(params, "pageId", ctx);
      const content = readTemplateParam(params, "content", ctx);
      if (!pageId || !content) return { ok: false, error: "Page ID e testo richiesti" };

      const res = await fetchJsonWithTimeout(
        `https://api.notion.com/v1/blocks/${encodeURIComponent(pageId)}/children`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${secret}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            children: [
              {
                object: "block",
                type: "paragraph",
                paragraph: { rich_text: [{ type: "text", text: { content: content.slice(0, 1900) } }] },
              },
            ],
          }),
        }
      );
      if (!res.ok) {
        return { ok: false, error: `Errore Notion Blocks (HTTP ${res.status})` };
      }
      return { ok: true, output: { appended: true, pageId } };
    }

    return { ok: false, error: `Azione Notion non supportata: ${actionId}` };
  },
};
