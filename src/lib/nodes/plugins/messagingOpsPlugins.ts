import { trStatic } from "@/i18n/translator";
import { assertSafeOutboundUrl } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const slackPlugin: NodePluginDefinition = {
  id: "slack",
  name: "Slack",
  category: "communication",
  get description() {
    return trStatic(
      "Send alerts to Slack channels via Incoming Webhook or Bot Token and receive operational commands.",
      "Invia avvisi su canali Slack tramite Incoming Webhook o Bot Token e ricevi comandi operativi."
    );
  },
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
      get label() {
        return trStatic("Default channel (e.g. #operations)", "Canale predefinito (es. #operazioni)");
      },
      type: "text",
      get placeholder() {
        return trStatic("#general", "#generale");
      },
    },
  ],
  triggers: [
    {
      id: "slack.message",
      get label() {
        return trStatic("Message on Slack channel", "Messaggio su canale Slack");
      },
      get description() {
        return trStatic(
          "Fires via Events API when a message is posted in the monitored channel.",
          "Scatta via Events API quando un messaggio viene inviato nel canale monitorato."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        channel: "C01234567",
        user: "U891011",
        get text() {
          return trStatic(
            "Urgent: verify North site delivery before 17:00",
            "Urgente: verificare consegna cantiere Nord prima delle 17"
          );
        },
      },
    },
    {
      id: "slack.slash_command",
      get label() {
        return trStatic("Slack Slash Command (/chrono)", "Slash Command Slack (/chrono)");
      },
      get description() {
        return trStatic(
          "Fires when a member runs a slash command connected to the Chrono webhook.",
          "Scatta quando un membro lancia uno slash command connesso al webhook Chrono."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        command: "/chrono",
        get text() {
          return trStatic(
            "open issue electrical panel checks PRJ-321",
            "apri issue verifiche quadristica PRJ-321"
          );
        },
        user_name: "cristiano",
      },
    },
  ],
  actions: [
    {
      id: "post_message",
      get label() {
        return trStatic(
          "Send Slack message (Webhook or Bot)",
          "Invia messaggio Slack (Webhook o Bot)"
        );
      },
      get description() {
        return trStatic(
          "Posts a formatted message to the configured Slack channel or webhook.",
          "Pubblica un messaggio formattato sul canale o sul webhook Slack configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "channel",
          get label() {
            return trStatic("Channel (only when using Bot Token)", "Canale (solo se usi Bot Token)");
          },
          type: "text",
          get placeholder() {
            return trStatic("#general", "#generale");
          },
        },
        {
          name: "text",
          get label() {
            return trStatic("Message text", "Testo messaggio");
          },
          type: "textarea",
          required: true,
          placeholder: "[{{project.identifier}}] {{issue.title}} -> {{issue.status}}",
        },
      ],
    },
    {
      id: "post_block_update",
      get label() {
        return trStatic("Post summary card on Slack", "Pubblica scheda riepilogo su Slack");
      },
      get description() {
        return trStatic(
          "Sends a structured Slack block with project header and status.",
          "Invia un blocco Slack strutturato con intestazione progetto e stato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "header",
          get label() {
            return trStatic("Card header", "Intestazione scheda");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic("Update {{project.name}}", "Aggiornamento {{project.name}}");
          },
        },
        {
          name: "body",
          get label() {
            return trStatic("Detail content", "Contenuto dettaglio");
          },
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
        return {
          ok: false,
          message: trStatic(
            "Invalid Slack token: {{err}}",
            "Token Slack non valido: {{err}}",
            { err: res.data?.error || res.status }
          ),
        };
      }
      return {
        ok: true,
        message: trStatic("Connected Slack workspace: {{team}}", "Connesso workspace Slack: {{team}}", {
          team: res.data.team || "",
        }),
      };
    }
    if (webhookUrl) {
      const safe = assertSafeOutboundUrl(webhookUrl);
      if (!safe.hostname.endsWith("slack.com")) {
        return {
          ok: false,
          message: trStatic(
            "Webhook URL does not belong to slack.com",
            "L'URL Webhook non appartiene a slack.com"
          ),
        };
      }
      return {
        ok: true,
        message: trStatic(
          "Slack Webhook URL is valid and ready.",
          "Webhook URL Slack formalmente valido e pronto."
        ),
      };
    }
    return {
      ok: false,
      message: trStatic(
        "Enter a Slack Bot Token or Incoming Webhook URL.",
        "Inserisci un Bot Token o Incoming Webhook URL Slack."
      ),
    };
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
          : readTemplateParam(params, "text", ctx) ||
            trStatic("Update from Chrono", "Aggiornamento da Chrono");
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
          return {
            ok: false,
            error: trStatic(
              "Slack API error: {{err}}",
              "Errore Slack API: {{err}}",
              { err: res.data?.error || res.status }
            ),
          };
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
          return {
            ok: false,
            error: trStatic(
              "Slack Webhook error (HTTP {{status}})",
              "Errore Slack Webhook (HTTP {{status}})",
              { status: res.status }
            ),
          };
        }
        return { ok: true, output: { delivered: true } };
      }

      return {
        ok: false,
        error: trStatic(
          "Webhook URL or Bot Token + channel missing in Slack connection",
          "Webhook URL o Bot Token + canale mancanti nella connessione Slack"
        ),
      };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Slack action: {{action}}",
        "Azione Slack non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};

export const whatsappPlugin: NodePluginDefinition = {
  id: "whatsapp",
  name: "WhatsApp Cloud API",
  category: "communication",
  get description() {
    return trStatic(
      "Send WhatsApp messages and DDT/PDF links via Meta Graph API and receive field updates.",
      "Invia messaggi WhatsApp e link DDT/PDF via Meta Graph API e ricevi aggiornamenti dai cantieri."
    );
  },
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
      get label() {
        return trStatic(
          "Default recipient number (+39...)",
          "Numero destinatario predefinito (+39...)"
        );
      },
      type: "text",
      placeholder: "393401234567",
    },
  ],
  triggers: [
    {
      id: "whatsapp.message",
      get label() {
        return trStatic("Inbound WhatsApp message", "Messaggio WhatsApp in ingresso");
      },
      get description() {
        return trStatic(
          "Fires when a client or technician sends a message to the WhatsApp Business number.",
          "Scatta quando un cliente o tecnico invia un messaggio al numero WhatsApp Business."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        from: "393401234567",
        get text() {
          return trStatic(
            "Confirming DDT signature for North site visit",
            "Confermo firma DDT per intervento sede Nord"
          );
        },
        messageId: "wamid.HBg...",
      },
    },
    {
      id: "whatsapp.status",
      get label() {
        return trStatic(
          "WhatsApp delivery or read receipt",
          "Conferma consegna o lettura WhatsApp"
        );
      },
      get description() {
        return trStatic(
          "Fires when a message reaches delivered or read status.",
          "Scatta quando un messaggio raggiunge stato delivered o read."
        );
      },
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
      get label() {
        return trStatic("Send WhatsApp text message", "Invia messaggio testuale WhatsApp");
      },
      get description() {
        return trStatic(
          "Sends a direct message via Meta WhatsApp Cloud API.",
          "Invia un messaggio diretto tramite Meta WhatsApp Cloud API."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          get label() {
            return trStatic(
              "Recipient number (empty = default)",
              "Numero destinatario (vuoto = predefinito)"
            );
          },
          type: "text",
          placeholder: "393401234567",
        },
        {
          name: "text",
          get label() {
            return trStatic("Message text", "Testo messaggio");
          },
          type: "textarea",
          required: true,
          placeholder: "Chrono {{issue.identifier}}: {{issue.title}}",
        },
      ],
    },
    {
      id: "send_document_link",
      get label() {
        return trStatic("Send PDF document on WhatsApp", "Invia documento PDF su WhatsApp");
      },
      get description() {
        return trStatic(
          "Shares a DDT or PDF invoice directly in chat with the client or technician.",
          "Condivide un DDT o fattura PDF direttamente in chat con il cliente o tecnico."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          get label() {
            return trStatic("Recipient number", "Numero destinatario");
          },
          type: "text",
          placeholder: "393401234567",
        },
        {
          name: "documentUrl",
          get label() {
            return trStatic("Public PDF URL", "URL PDF pubblico");
          },
          type: "url",
          required: true,
          placeholder: "https://chrono.cristianobleve.com/media/...",
        },
        {
          name: "caption",
          get label() {
            return trStatic("Caption", "Didascalia");
          },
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
      return {
        ok: false,
        message: trStatic(
          "Meta Access Token and Phone Number ID required.",
          "Access Token e Phone Number ID Meta richiesti."
        ),
      };
    }
    const res = await fetchJsonWithTimeout(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}`,
      { method: "GET", headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "Meta WhatsApp verification failed (HTTP {{status}})",
          "Verifica Meta WhatsApp fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "Connected number: {{phone}}",
        "Numero collegato: {{phone}}",
        { phone: res.data?.display_phone_number || phoneId }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.accessToken || "").trim();
    const phoneId = String(ctx.connection?.config?.phoneNumberId || "").trim();
    if (!token || !phoneId) {
      return {
        ok: false,
        error: trStatic(
          "WhatsApp token or Phone Number ID missing",
          "Token o Phone Number ID WhatsApp mancanti"
        ),
      };
    }

    const to = (
      readTemplateParam(params, "to", ctx) ||
      String(ctx.connection?.config?.defaultRecipient || "")
    ).replace(/[^0-9]/g, "");
    if (!to) {
      return {
        ok: false,
        error: trStatic("Recipient number missing", "Numero destinatario mancante"),
      };
    }

    const bodyPayload =
      actionId === "send_document_link"
        ? {
            messaging_product: "whatsapp",
            to,
            type: "document",
            document: {
              link: readTemplateParam(params, "documentUrl", ctx),
              caption:
                readTemplateParam(params, "caption", ctx) ||
                trStatic("Chrono Document", "Documento Chrono"),
            },
          }
        : {
            messaging_product: "whatsapp",
            to,
            type: "text",
            text: {
              body:
                readTemplateParam(params, "text", ctx) ||
                trStatic("Update from Chrono", "Aggiornamento da Chrono"),
            },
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
      return {
        ok: false,
        error: trStatic(
          "WhatsApp API error (HTTP {{status}}): {{detail}}",
          "Errore WhatsApp API (HTTP {{status}}): {{detail}}",
          { status: res.status, detail: res.text.slice(0, 200) }
        ),
      };
    }
    return { ok: true, output: { messageId: res.data?.messages?.[0]?.id, to } };
  },
};

export const notionPlugin: NodePluginDefinition = {
  id: "notion",
  name: "Notion",
  category: "storage",
  get description() {
    return trStatic(
      "Create records in Notion databases, update project statuses, and append note blocks from Chrono issues.",
      "Crea schede in database Notion, aggiorna stati progetto e aggiunge blocchi note dalle issue di Chrono."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "integrationSecret",
      get label() {
        return trStatic(
          "Internal Integration Secret (secret_... or ntn_...)",
          "Internal Integration Secret (secret_... o ntn_...)"
        );
      },
      type: "password",
      required: true,
      placeholder: "ntn_...",
    },
  ],
  configFields: [
    {
      name: "defaultDatabaseId",
      get label() {
        return trStatic("Default Notion Database ID", "Database ID Notion predefinito");
      },
      type: "text",
      placeholder: "1a2b3c4d...",
    },
  ],
  triggers: [
    {
      id: "notion.page_updated",
      get label() {
        return trStatic("Notion database page modified", "Pagina database Notion modificata");
      },
      get description() {
        return trStatic(
          "Fires when a Notion automation or webhook notifies a page change.",
          "Scatta quando un automazione o webhook Notion notifica un cambio pagina."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        pageId: "notion-page-123",
        get title() {
          return trStatic("PDF Module Technical Spec", "Specifica tecnica Modulo PDF");
        },
        status: "Approved",
      },
    },
  ],
  actions: [
    {
      id: "create_database_page",
      get label() {
        return trStatic("Create record in Notion Database", "Crea record nel Database Notion");
      },
      get description() {
        return trStatic(
          "Inserts a new page with the Name property into the configured database.",
          "Inserisce una nuova pagina con proprieta Name dentro al database configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "databaseId",
          get label() {
            return trStatic("Database ID (empty = default)", "Database ID (vuoto = predefinito)");
          },
          type: "text",
        },
        {
          name: "title",
          get label() {
            return trStatic("Page title", "Titolo pagina");
          },
          type: "text",
          required: true,
          placeholder: "[{{issue.identifier}}] {{issue.title}}",
        },
      ],
    },
    {
      id: "append_block_note",
      get label() {
        return trStatic(
          "Append note to a Notion page",
          "Aggiungi nota in fondo a una pagina Notion"
        );
      },
      get description() {
        return trStatic(
          "Appends a text paragraph to an existing Notion page.",
          "Appende un paragrafo di testo su una pagina Notion esistente."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "pageId",
          get label() {
            return trStatic("Notion Page ID", "Page ID Notion");
          },
          type: "text",
          required: true,
        },
        {
          name: "content",
          get label() {
            return trStatic("Paragraph text", "Testo paragrafo");
          },
          type: "textarea",
          required: true,
          placeholder: "{{update.body}}",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const secret = (credentials.integrationSecret || "").trim();
    if (!secret) {
      return {
        ok: false,
        message: trStatic(
          "Notion integration token missing",
          "Token integrazione Notion mancante"
        ),
      };
    }
    const res = await fetchJsonWithTimeout("https://api.notion.com/v1/users/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Notion-Version": "2022-06-28",
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "Notion authentication failed (HTTP {{status}})",
          "Autenticazione Notion fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic("Notion connected: {{name}}", "Notion connesso: {{name}}", {
        name: res.data?.name || "Bot Workspace",
      }),
    };
  },
  async executeAction(actionId, params, ctx) {
    const secret = (ctx.connection?.credentials?.integrationSecret || "").trim();
    if (!secret) {
      return {
        ok: false,
        error: trStatic(
          "Notion secret missing in connection",
          "Secret Notion mancante nella connessione"
        ),
      };
    }

    if (actionId === "create_database_page") {
      const dbId =
        readTemplateParam(params, "databaseId", ctx) ||
        String(ctx.connection?.config?.defaultDatabaseId || "").trim();
      const title =
        readTemplateParam(params, "title", ctx) ||
        trStatic("Note from Chrono", "Nota da Chrono");
      if (!dbId) {
        return {
          ok: false,
          error: trStatic("Notion Database ID missing", "Database ID Notion mancante"),
        };
      }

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
        return {
          ok: false,
          error: trStatic(
            "Notion API error (HTTP {{status}}): {{detail}}",
            "Errore Notion API (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }
      return { ok: true, output: { pageId: res.data?.id, url: res.data?.url } };
    }

    if (actionId === "append_block_note") {
      const pageId = readTemplateParam(params, "pageId", ctx);
      const content = readTemplateParam(params, "content", ctx);
      if (!pageId || !content) {
        return {
          ok: false,
          error: trStatic("Page ID and text required", "Page ID e testo richiesti"),
        };
      }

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
        return {
          ok: false,
          error: trStatic(
            "Notion Blocks error (HTTP {{status}})",
            "Errore Notion Blocks (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { appended: true, pageId } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Notion action: {{action}}",
        "Azione Notion non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
