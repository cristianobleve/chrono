import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";
import { markdownToTelegramHtml } from "@/lib/nodes/plugins/richText";

const TELEGRAM_PARSE_MODE_FIELD = {
  name: "parseMode",
  label: "Formato testo",
  type: "select" as const,
  defaultValue: "plain",
  options: [
    { value: "plain", label: "Testo semplice" },
    { value: "markdown", label: "Markdown (convertito in HTML)" },
    { value: "HTML", label: "HTML Telegram diretto" },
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
  description: "Invia notifiche operative su chat o gruppi Telegram e ricevi messaggi dal campo.",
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
      label: "Chat ID predefinito",
      type: "text",
      placeholder: "-100123456789",
    },
  ],
  triggers: [
    {
      id: "telegram.message",
      label: "Messaggio ricevuto su Bot Telegram",
      description: "Scatta quando il webhook Telegram riceve un update o messaggio.",
      inboundWebhook: true,
      samplePayload: {
        message: {
          message_id: 101,
          text: "Consegnati 5 pannelli al cliente Rossi per 40 euro ciascuno",
          from: { username: "tecnico_campo" },
        },
      },
    },
    {
      id: "telegram.callback_query",
      label: "Conferma bottone inline Telegram",
      description: "Scatta quando un operatore preme un pulsante di approvazione su bot Telegram.",
      inboundWebhook: true,
      samplePayload: {
        callback_query: { id: "cb_1", data: "approve_ddt:PRJ-321", from: { username: "responsabile" } },
      },
    },
  ],
  actions: [
    {
      id: "send_message",
      label: "Invia messaggio Telegram",
      description: "Invia un messaggio testuale su una chat o gruppo.",
      requiresConnection: true,
      paramFields: [
        {
          name: "chatId",
          label: "Chat ID (vuoto = predefinito)",
          type: "text",
          placeholder: "-100123456789",
        },
        TELEGRAM_PARSE_MODE_FIELD,
        {
          name: "text",
          label: "Testo messaggio",
          type: "textarea",
          required: true,
          placeholder: "{{issue.identifier}}: {{issue.title}} ({{issue.status}})",
        },
      ],
    },
    {
      id: "send_document_or_link",
      label: "Invia file o PDF su Telegram Bot",
      description: "Inoltra un URL documento pubblico (DDT PDF, report o video) su una chat Telegram.",
      requiresConnection: true,
      paramFields: [
        { name: "chatId", label: "Chat ID (vuoto = predefinito)", type: "text" },
        TELEGRAM_PARSE_MODE_FIELD,
        { name: "documentUrl", label: "URL documento o PDF", type: "url", required: true },
        { name: "caption", label: "Didascalia", type: "textarea", placeholder: "Documento {{project.name}}" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.botToken || "").trim();
    if (!token) return { ok: false, message: "Bot Token mancante" };

    const res = await fetchJsonWithTimeout(`https://api.telegram.org/bot${token}/getMe`, {
      method: "GET",
    });
    if (!res.ok || !res.data?.ok) {
      return { ok: false, message: `Token Telegram non valido (HTTP ${res.status})` };
    }
    return {
      ok: true,
      message: `Bot Telegram attivo: @${res.data.result?.username}`,
      details: { botId: res.data.result?.id },
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.botToken || "").trim();
    if (!token) return { ok: false, error: "Bot Token mancante nella connessione Telegram" };

    const chatId =
      readTemplateParam(params, "chatId", ctx) ||
      String(ctx.connection?.config?.defaultChatId || "").trim();
    if (!chatId) return { ok: false, error: "Chat ID Telegram mancante" };

    const parseModeRaw = readTemplateParam(params, "parseMode", ctx, "plain");

    if (actionId === "send_document_or_link") {
      const documentUrl = readTemplateParam(params, "documentUrl", ctx);
      const rawCaption = readTemplateParam(params, "caption", ctx);
      if (!documentUrl) return { ok: false, error: "URL documento Telegram mancante" };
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
        return { ok: false, error: `Errore Telegram sendDocument (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
      }
      return { ok: true, output: { messageId: res.data?.result?.message_id, chatId } };
    }

    if (actionId !== "send_message") {
      return { ok: false, error: `Azione Telegram non supportata: ${actionId}` };
    }

    const rawText = readTemplateParam(params, "text", ctx) || "Notifica da Chrono";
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
        error: `Errore Telegram API (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
      };
    }

    return { ok: true, output: { messageId: res.data?.result?.message_id, chatId } };
  },
};
