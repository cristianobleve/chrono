import { assertSafeOutboundUrl } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const discordPlugin: NodePluginDefinition = {
  id: "discord",
  name: "Discord",
  category: "communication",
  description:
    "Invia notifiche di avanzamento su canali Discord e ricevi comandi o messaggi verso Chrono.",
  authType: "bot_token",
  credentialFields: [
    {
      name: "webhookUrl",
      label: "Discord Webhook URL (consigliato per invio rapido)",
      type: "password",
      placeholder: "https://discord.com/api/webhooks/...",
      helpText: "Opzionale se usi un Bot Token.",
    },
    {
      name: "botToken",
      label: "Discord Bot Token",
      type: "password",
      placeholder: "MTI...",
      helpText: "Necessario per invio diretto via API Bot o comandi.",
    },
  ],
  configFields: [
    {
      name: "defaultChannelId",
      label: "Channel ID predefinito",
      type: "text",
      placeholder: "123456789012345678",
    },
    {
      name: "username",
      label: "Nome visualizzato bot",
      type: "text",
      defaultValue: "Chrono",
    },
  ],
  triggers: [
    {
      id: "discord.command",
      label: "Comando o evento Discord",
      description: "Scatta quando un bot o relay Discord invia un comando al webhook del Node.",
      inboundWebhook: true,
      samplePayload: {
        channelId: "1234567890",
        author: "cristiano",
        command: "update",
        text: "Completato montaggio quadro elettrico in cantiere, costo cavi 120 EUR",
        externalId: "discord:msg:987654",
      },
    },
    {
      id: "discord.thread_created",
      label: "Nuovo thread o ticket forum Discord",
      description: "Scatta quando viene aperto un thread di supporto o segnalazione bug su Discord.",
      inboundWebhook: true,
      samplePayload: {
        threadId: "thr_9981",
        title: "Errore esportazione PDF su Chrome",
        author: "dev_team",
      },
    },
  ],
  actions: [
    {
      id: "send_webhook_message",
      label: "Invia messaggio via Webhook",
      description: "Pubblica un messaggio formattato sul canale Discord configurato.",
      requiresConnection: true,
      paramFields: [
        {
          name: "title",
          label: "Titolo embed (opzionale)",
          type: "text",
          placeholder: "Aggiornamento {{issue.identifier}}",
        },
        {
          name: "content",
          label: "Messaggio",
          type: "textarea",
          required: true,
          placeholder: "{{issue.title}} - stato: {{issue.status}}",
        },
      ],
    },
    {
      id: "send_channel_message",
      label: "Invia messaggio con Bot Token",
      description: "Usa il Bot Token per scrivere in uno specifico Channel ID.",
      requiresConnection: true,
      paramFields: [
        {
          name: "channelId",
          label: "Channel ID (vuoto = usa predefinito)",
          type: "text",
          placeholder: "123456789012345678",
        },
        {
          name: "content",
          label: "Messaggio",
          type: "textarea",
          required: true,
          placeholder: "Aggiornamento da Chrono: {{project.name}}",
        },
      ],
    },
    {
      id: "send_release_changelog",
      label: "Pubblica scheda Rilascio / Changelog su Discord",
      description: "Invia un embed strutturato per deploy Vercel/GitHub o completamento milestone.",
      requiresConnection: true,
      paramFields: [
        { name: "version", label: "Versione / Milestone", type: "text", required: true, placeholder: "v2.4.0" },
        { name: "notes", label: "Note di rilascio", type: "textarea", required: true, placeholder: "{{update.body}}" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const webhookUrl = (credentials.webhookUrl || "").trim();
    const botToken = (credentials.botToken || "").trim();

    if (webhookUrl) {
      const parsed = assertSafeOutboundUrl(webhookUrl);
      if (!parsed.hostname.endsWith("discord.com") && !parsed.hostname.endsWith("discordapp.com")) {
        return { ok: false, message: "L'URL non appartiene a discord.com" };
      }
      const res = await fetchJsonWithTimeout(parsed.toString(), { method: "GET" });
      if (!res.ok) {
        return { ok: false, message: `Webhook Discord non valido (HTTP ${res.status})` };
      }
      return {
        ok: true,
        message: `Webhook Discord valido (${res.data?.name || "canale collegato"})`,
        details: { channelId: res.data?.channel_id, guildId: res.data?.guild_id },
      };
    }

    if (botToken) {
      const res = await fetchJsonWithTimeout("https://discord.com/api/v10/users/@me", {
        method: "GET",
        headers: { Authorization: `Bot ${botToken}` },
      });
      if (!res.ok) {
        return { ok: false, message: `Bot Token non valido (HTTP ${res.status})` };
      }
      return {
        ok: true,
        message: `Bot Discord autenticato come ${res.data?.username}`,
        details: { botId: res.data?.id },
      };
    }

    return { ok: false, message: "Inserisci almeno un Webhook URL oppure un Bot Token." };
  },
  async executeAction(actionId, params, ctx) {
    const creds = ctx.connection?.credentials || {};
    const cfg = ctx.connection?.config || {};

    if (actionId === "send_webhook_message") {
      const webhookUrl = (creds.webhookUrl || "").trim();
      if (!webhookUrl) {
        return { ok: false, error: "Webhook URL mancante nella connessione Discord" };
      }
      const safeUrl = assertSafeOutboundUrl(webhookUrl);
      const title = readTemplateParam(params, "title", ctx);
      const content = readTemplateParam(params, "content", ctx) || "Aggiornamento da Chrono";
      const username = String(cfg.username || "Chrono");

      const body = title
        ? {
            username,
            embeds: [{ title, description: content, color: 0xffffff }],
          }
        : { username, content };

      const res = await fetchJsonWithTimeout(safeUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        return {
          ok: false,
          error: `Errore invio Discord Webhook (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
        };
      }

      return { ok: true, output: { delivered: true, status: res.status } };
    }

    if (actionId === "send_channel_message") {
      const botToken = (creds.botToken || "").trim();
      if (!botToken) {
        return { ok: false, error: "Bot Token mancante nella connessione Discord" };
      }
      const channelId =
        readTemplateParam(params, "channelId", ctx) || String(cfg.defaultChannelId || "").trim();
      if (!channelId) {
        return { ok: false, error: "Channel ID non specificato" };
      }

      const content = readTemplateParam(params, "content", ctx) || "Aggiornamento da Chrono";
      const res = await fetchJsonWithTimeout(
        `https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bot ${botToken}`,
          },
          body: JSON.stringify({ content: content.slice(0, 1900) }),
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          error: `Errore API Discord (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
        };
      }

      return { ok: true, output: { messageId: res.data?.id, channelId } };
    }

    if (actionId === "send_release_changelog") {
      const webhookUrl = (creds.webhookUrl || "").trim();
      if (!webhookUrl) {
        return { ok: false, error: "Webhook URL mancante per inviare il changelog Discord" };
      }
      const safeUrl = assertSafeOutboundUrl(webhookUrl);
      const version = readTemplateParam(params, "version", ctx) || "Rilascio";
      const notes = readTemplateParam(params, "notes", ctx) || "Aggiornamento completato.";
      const res = await fetchJsonWithTimeout(safeUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: String(cfg.username || "Chrono Releases"),
          embeds: [{ title: `Rilascio ${version}`, description: notes, color: 0xf1f3f5 }],
        }),
      });
      if (!res.ok) {
        return { ok: false, error: `Errore Discord Changelog (HTTP ${res.status})` };
      }
      return { ok: true, output: { delivered: true, version } };
    }

    return { ok: false, error: `Azione Discord non supportata: ${actionId}` };
  },
};
