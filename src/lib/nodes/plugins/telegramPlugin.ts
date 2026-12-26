import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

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
        {
          name: "text",
          label: "Testo messaggio",
          type: "textarea",
          required: true,
          placeholder: "{{issue.identifier}}: {{issue.title}} ({{issue.status}})",
        },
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
    if (actionId !== "send_message") {
      return { ok: false, error: `Azione Telegram non supportata: ${actionId}` };
    }

    const token = (ctx.connection?.credentials?.botToken || "").trim();
    if (!token) return { ok: false, error: "Bot Token mancante nella connessione Telegram" };

    const chatId =
      readTemplateParam(params, "chatId", ctx) ||
      String(ctx.connection?.config?.defaultChatId || "").trim();
    if (!chatId) return { ok: false, error: "Chat ID Telegram mancante" };

    const text = readTemplateParam(params, "text", ctx) || "Notifica da Chrono";
    const res = await fetchJsonWithTimeout(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 4000),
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
