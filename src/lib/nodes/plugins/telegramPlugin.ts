import { trStatic } from "@/i18n/translator";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";
import { markdownToTelegramHtml } from "@/lib/nodes/plugins/richText";

const TELEGRAM_PARSE_MODE_FIELD = {
  name: "parseMode",
  get label() {
    return trStatic("Text format", "Formato testo");
  },
  type: "select" as const,
  defaultValue: "plain",
  options: [
    {
      value: "plain",
      get label() {
        return trStatic("Plain text", "Testo semplice");
      },
    },
    {
      value: "markdown",
      get label() {
        return trStatic("Markdown (converted to HTML)", "Markdown (convertito in HTML)");
      },
    },
    {
      value: "HTML",
      get label() {
        return trStatic("Direct Telegram HTML", "HTML Telegram diretto");
      },
    },
    { value: "MarkdownV2", label: "MarkdownV2" },
  ],
};

function formatTelegramText(
  rawText: string,
  parseMode: string
): { text: string; parseMode?: "HTML" | "MarkdownV2" } {
  if (parseMode === "markdown") {
    return {
      text: markdownToTelegramHtml(rawText),
      parseMode: "HTML",
    };
  }
  if (parseMode === "HTML" || parseMode === "MarkdownV2") {
    return {
      text: rawText,
      parseMode,
    };
  }
  return { text: rawText };
}

export const telegramPlugin: NodePluginDefinition = {
  id: "telegram",
  name: "Telegram Bot",
  category: "communication",
  get description() {
    return trStatic(
      "Send operational notifications to Telegram chats or groups and receive messages from the field.",
      "Invia notifiche operative su chat o gruppi Telegram e ricevi messaggi dal campo."
    );
  },
  authType: "bot_token",
  credentialFields: [
    {
      name: "botToken",
      label: "Bot Token (@BotFather)",
      type: "password",
      required: true,
      placeholder: "123456:ABC-DEF...",
    },
  ],
  configFields: [
    {
      name: "defaultChatId",
      get label() {
        return trStatic("Default Chat ID", "Chat ID predefinito");
      },
      type: "text",
      placeholder: "-100123456789",
    },
  ],
  triggers: [
    {
      id: "telegram.message",
      get label() {
        return trStatic("Message received on Telegram Bot", "Messaggio ricevuto su Bot Telegram");
      },
      get description() {
        return trStatic(
          "Fires when the Telegram webhook receives an update or message.",
          "Scatta quando il webhook Telegram riceve un update o messaggio."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        message: {
          message_id: 101,
          get text() {
            return trStatic(
              "Delivered 5 panels to client Rossi for 40 EUR each",
              "Consegnati 5 pannelli al cliente Rossi per 40 euro ciascuno"
            );
          },
          from: {
            get username() {
              return trStatic("field_tech", "tecnico_campo");
            },
          },
        },
      },
    },
    {
      id: "telegram.callback_query",
      get label() {
        return trStatic(
          "Telegram inline button confirmation",
          "Conferma bottone inline Telegram"
        );
      },
      get description() {
        return trStatic(
          "Fires when an operator presses an approval button on the Telegram bot.",
          "Scatta quando un operatore preme un pulsante di approvazione su bot Telegram."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        callback_query: {
          id: "cb_1",
          data: "approve_ddt:PRJ-101",
          from: {
            get username() {
              return trStatic("manager", "responsabile");
            },
          },
        },
      },
    },
  ],
  actions: [
    {
      id: "send_message",
      get label() {
        return trStatic("Send Telegram message", "Invia messaggio Telegram");
      },
      get description() {
        return trStatic(
          "Sends a text message to a chat or group.",
          "Invia un messaggio testuale su una chat o gruppo."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "chatId",
          get label() {
            return trStatic("Chat ID (empty = default)", "Chat ID (vuoto = predefinito)");
          },
          type: "text",
          placeholder: "-100123456789",
        },
        TELEGRAM_PARSE_MODE_FIELD,
        {
          name: "text",
          get label() {
            return trStatic("Message text", "Testo messaggio");
          },
          type: "textarea",
          required: true,
          placeholder: "{{issue.identifier}}: {{issue.title}} ({{issue.status}})",
        },
      ],
    },
    {
      id: "send_document_or_link",
      get label() {
        return trStatic("Send file or PDF on Telegram Bot", "Invia file o PDF su Telegram Bot");
      },
      get description() {
        return trStatic(
          "Forwards a public document URL (delivery note PDF, report, or video) to a Telegram chat.",
          "Inoltra un URL documento pubblico (DDT PDF, report o video) su una chat Telegram."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "chatId",
          get label() {
            return trStatic("Chat ID (empty = default)", "Chat ID (vuoto = predefinito)");
          },
          type: "text",
        },
        TELEGRAM_PARSE_MODE_FIELD,
        {
          name: "documentUrl",
          get label() {
            return trStatic("Document or PDF URL", "URL documento o PDF");
          },
          type: "url",
          required: true,
        },
        {
          name: "caption",
          get label() {
            return trStatic("Caption", "Didascalia");
          },
          type: "textarea",
          get placeholder() {
            return trStatic("Document {{project.name}}", "Documento {{project.name}}");
          },
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.botToken || "").trim();
    if (!token) {
      return { ok: false, message: trStatic("Bot Token missing", "Bot Token mancante") };
    }

    const res = await fetchJsonWithTimeout(`https://api.telegram.org/bot${token}/getMe`, {
      method: "GET",
    });
    if (!res.ok || !res.data?.ok) {
      return {
        ok: false,
        message: trStatic(
          "Invalid Telegram token (HTTP {{status}})",
          "Token Telegram non valido (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "Telegram Bot active: @{{username}}",
        "Bot Telegram attivo: @{{username}}",
        { username: res.data.result?.username || "" }
      ),
      details: { botId: res.data.result?.id },
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.botToken || "").trim();
    if (!token) {
      return {
        ok: false,
        error: trStatic(
          "Bot Token missing in Telegram connection",
          "Bot Token mancante nella connessione Telegram"
        ),
      };
    }

    const chatId =
      readTemplateParam(params, "chatId", ctx) ||
      String(ctx.connection?.config?.defaultChatId || "").trim();
    if (!chatId) {
      return {
        ok: false,
        error: trStatic("Telegram Chat ID missing", "Chat ID Telegram mancante"),
      };
    }

    const parseModeRaw = readTemplateParam(params, "parseMode", ctx, "plain");

    if (actionId === "send_document_or_link") {
      const documentUrl = readTemplateParam(params, "documentUrl", ctx);
      const rawCaption = readTemplateParam(params, "caption", ctx);
      if (!documentUrl) {
        return {
          ok: false,
          error: trStatic("Telegram document URL missing", "URL documento Telegram mancante"),
        };
      }
      const formattedCap = rawCaption
        ? formatTelegramText(rawCaption, parseModeRaw)
        : null;
      const res = await fetchJsonWithTimeout(`https://api.telegram.org/bot${token}/sendDocument`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          document: documentUrl,
          caption: formattedCap ? formattedCap.text.slice(0, 1024) : undefined,
          ...(formattedCap?.parseMode ? { parse_mode: formattedCap.parseMode } : {}),
        }),
      });
      if (!res.ok || !res.data?.ok) {
        return {
          ok: false,
          error: trStatic(
            "Telegram sendDocument error (HTTP {{status}}): {{detail}}",
            "Errore Telegram sendDocument (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }
      return { ok: true, output: { messageId: res.data?.result?.message_id, chatId } };
    }

    if (actionId !== "send_message") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported Telegram action: {{action}}",
          "Azione Telegram non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const rawText =
      readTemplateParam(params, "text", ctx) ||
      trStatic("Notification from Chrono", "Notifica da Chrono");
    const formattedMsg = formatTelegramText(rawText, parseModeRaw);
    const res = await fetchJsonWithTimeout(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: formattedMsg.text.slice(0, 4096),
        ...(formattedMsg.parseMode ? { parse_mode: formattedMsg.parseMode } : {}),
      }),
    });

    if (!res.ok || !res.data?.ok) {
      return {
        ok: false,
        error: trStatic(
          "Telegram API error (HTTP {{status}}): {{detail}}",
          "Errore Telegram API (HTTP {{status}}): {{detail}}",
          { status: res.status, detail: res.text.slice(0, 200) }
        ),
      };
    }

    return { ok: true, output: { messageId: res.data?.result?.message_id, chatId } };
  },
};
