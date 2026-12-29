import { trStatic } from "@/i18n/translator";
import { assertSafeOutboundUrl } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const discordPlugin: NodePluginDefinition = {
  id: "discord",
  name: "Discord",
  category: "communication",
  get description() {
    return trStatic(
      "Send progress notifications to Discord channels and receive commands or messages into Chrono.",
      "Invia notifiche di avanzamento su canali Discord e ricevi comandi o messaggi verso Chrono."
    );
  },
  authType: "bot_token",
  credentialFields: [
    {
      name: "webhookUrl",
      get label() {
        return trStatic(
          "Discord Webhook URL (recommended for quick sending)",
          "Discord Webhook URL (consigliato per invio rapido)"
        );
      },
      type: "password",
      placeholder: "https://discord.com/api/webhooks/...",
      get helpText() {
        return trStatic("Optional if using a Bot Token.", "Opzionale se usi un Bot Token.");
      },
    },
    {
      name: "botToken",
      label: "Discord Bot Token",
      type: "password",
      placeholder: "MTI...",
      get helpText() {
        return trStatic(
          "Required for direct sending via Bot API or commands.",
          "Necessario per invio diretto via API Bot o comandi."
        );
      },
    },
  ],
  configFields: [
    {
      name: "defaultChannelId",
      get label() {
        return trStatic("Default Channel ID", "Channel ID predefinito");
      },
      type: "text",
      placeholder: "123456789012345678",
    },
    {
      name: "username",
      get label() {
        return trStatic("Bot display name", "Nome visualizzato bot");
      },
      type: "text",
      defaultValue: "Chrono",
    },
  ],
  triggers: [
    {
      id: "discord.command",
      get label() {
        return trStatic("Discord command or event", "Comando o evento Discord");
      },
      get description() {
        return trStatic(
          "Fires when a Discord bot or relay sends a command to the Node webhook.",
          "Scatta quando un bot o relay Discord invia un comando al webhook del Node."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        channelId: "1234567890",
        author: "cristiano",
        command: "update",
        get text() {
          return trStatic(
            "Completed electrical panel installation on site, cable cost 120 EUR",
            "Completato montaggio quadro elettrico in cantiere, costo cavi 120 EUR"
          );
        },
        externalId: "discord:msg:987654",
      },
    },
    {
      id: "discord.thread_created",
      get label() {
        return trStatic(
          "New Discord thread or forum post",
          "Nuovo thread o ticket forum Discord"
        );
      },
      get description() {
        return trStatic(
          "Fires when a support thread or bug report is opened on Discord.",
          "Scatta quando viene aperto un thread di supporto o segnalazione bug su Discord."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        threadId: "thr_9981",
        get title() {
          return trStatic("PDF export error on Chrome", "Errore esportazione PDF su Chrome");
        },
        author: "dev_team",
      },
    },
  ],
  actions: [
    {
      id: "send_webhook_message",
      get label() {
        return trStatic("Send message via Webhook", "Invia messaggio via Webhook");
      },
      get description() {
        return trStatic(
          "Posts a formatted message to the configured Discord channel.",
          "Pubblica un messaggio formattato sul canale Discord configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "title",
          get label() {
            return trStatic("Embed title (optional)", "Titolo embed (opzionale)");
          },
          type: "text",
          get placeholder() {
            return trStatic("Update {{issue.identifier}}", "Aggiornamento {{issue.identifier}}");
          },
        },
        {
          name: "content",
          get label() {
            return trStatic("Message", "Messaggio");
          },
          type: "textarea",
          required: true,
          get placeholder() {
            return trStatic(
              "{{issue.title}} - status: {{issue.status}}",
              "{{issue.title}} - stato: {{issue.status}}"
            );
          },
        },
      ],
    },
    {
      id: "send_channel_message",
      get label() {
        return trStatic("Send message with Bot Token", "Invia messaggio con Bot Token");
      },
      get description() {
        return trStatic(
          "Uses the Bot Token to post in a specific Channel ID.",
          "Usa il Bot Token per scrivere in uno specifico Channel ID."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "channelId",
          get label() {
            return trStatic("Channel ID (empty = use default)", "Channel ID (vuoto = usa predefinito)");
          },
          type: "text",
          placeholder: "123456789012345678",
        },
        {
          name: "content",
          get label() {
            return trStatic("Message", "Messaggio");
          },
          type: "textarea",
          required: true,
          get placeholder() {
            return trStatic("Update from Chrono: {{project.name}}", "Aggiornamento da Chrono: {{project.name}}");
          },
        },
      ],
    },
    {
      id: "send_release_changelog",
      get label() {
        return trStatic(
          "Post Release / Changelog card on Discord",
          "Pubblica scheda Rilascio / Changelog su Discord"
        );
      },
      get description() {
        return trStatic(
          "Sends a structured embed for Vercel/GitHub deployments or milestone completions.",
          "Invia un embed strutturato per deploy Vercel/GitHub o completamento milestone."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "version",
          get label() {
            return trStatic("Version / Milestone", "Versione / Milestone");
          },
          type: "text",
          required: true,
          placeholder: "v2.4.0",
        },
        {
          name: "notes",
          get label() {
            return trStatic("Release notes", "Note di rilascio");
          },
          type: "textarea",
          required: true,
          placeholder: "{{update.body}}",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const webhookUrl = (credentials.webhookUrl || "").trim();
    const botToken = (credentials.botToken || "").trim();

    if (webhookUrl) {
      const parsed = assertSafeOutboundUrl(webhookUrl);
      if (!parsed.hostname.endsWith("discord.com") && !parsed.hostname.endsWith("discordapp.com")) {
        return {
          ok: false,
          message: trStatic(
            "The URL does not belong to discord.com",
            "L'URL non appartiene a discord.com"
          ),
        };
      }
      const res = await fetchJsonWithTimeout(parsed.toString(), { method: "GET" });
      if (!res.ok) {
        return {
          ok: false,
          message: trStatic(
            "Invalid Discord webhook (HTTP {{status}})",
            "Webhook Discord non valido (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return {
        ok: true,
        message: trStatic(
          "Valid Discord webhook ({{name}})",
          "Webhook Discord valido ({{name}})",
          { name: res.data?.name || trStatic("connected channel", "canale collegato") }
        ),
        details: { channelId: res.data?.channel_id, guildId: res.data?.guild_id },
      };
    }

    if (botToken) {
      const res = await fetchJsonWithTimeout("https://discord.com/api/v10/users/@me", {
        method: "GET",
        headers: { Authorization: `Bot ${botToken}` },
      });
      if (!res.ok) {
        return {
          ok: false,
          message: trStatic(
            "Invalid Bot Token (HTTP {{status}})",
            "Bot Token non valido (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return {
        ok: true,
        message: trStatic(
          "Discord Bot authenticated as {{username}}",
          "Bot Discord autenticato come {{username}}",
          { username: res.data?.username || "" }
        ),
        details: { botId: res.data?.id },
      };
    }

    return {
      ok: false,
      message: trStatic(
        "Enter at least a Webhook URL or a Bot Token.",
        "Inserisci almeno un Webhook URL oppure un Bot Token."
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    const creds = ctx.connection?.credentials || {};
    const cfg = ctx.connection?.config || {};

    if (actionId === "send_webhook_message") {
      const webhookUrl = (creds.webhookUrl || "").trim();
      if (!webhookUrl) {
        return {
          ok: false,
          error: trStatic(
            "Webhook URL missing in Discord connection",
            "Webhook URL mancante nella connessione Discord"
          ),
        };
      }
      const safeUrl = assertSafeOutboundUrl(webhookUrl);
      const title = readTemplateParam(params, "title", ctx);
      const content =
        readTemplateParam(params, "content", ctx) ||
        trStatic("Update from Chrono", "Aggiornamento da Chrono");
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
          error: trStatic(
            "Discord Webhook error (HTTP {{status}}): {{detail}}",
            "Errore invio Discord Webhook (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }

      return { ok: true, output: { delivered: true, status: res.status } };
    }

    if (actionId === "send_channel_message") {
      const botToken = (creds.botToken || "").trim();
      if (!botToken) {
        return {
          ok: false,
          error: trStatic(
            "Bot Token missing in Discord connection",
            "Bot Token mancante nella connessione Discord"
          ),
        };
      }
      const channelId =
        readTemplateParam(params, "channelId", ctx) || String(cfg.defaultChannelId || "").trim();
      if (!channelId) {
        return {
          ok: false,
          error: trStatic("Channel ID not specified", "Channel ID non specificato"),
        };
      }

      const content =
        readTemplateParam(params, "content", ctx) ||
        trStatic("Update from Chrono", "Aggiornamento da Chrono");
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
          error: trStatic(
            "Discord API error (HTTP {{status}}): {{detail}}",
            "Errore API Discord (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }

      return { ok: true, output: { messageId: res.data?.id, channelId } };
    }

    if (actionId === "send_release_changelog") {
      const webhookUrl = (creds.webhookUrl || "").trim();
      if (!webhookUrl) {
        return {
          ok: false,
          error: trStatic(
            "Webhook URL missing to send Discord changelog",
            "Webhook URL mancante per inviare il changelog Discord"
          ),
        };
      }
      const safeUrl = assertSafeOutboundUrl(webhookUrl);
      const version =
        readTemplateParam(params, "version", ctx) || trStatic("Release", "Rilascio");
      const notes =
        readTemplateParam(params, "notes", ctx) ||
        trStatic("Update completed.", "Aggiornamento completato.");
      const res = await fetchJsonWithTimeout(safeUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: String(cfg.username || "Chrono Releases"),
          embeds: [
            {
              title: trStatic("Release {{version}}", "Rilascio {{version}}", { version }),
              description: notes,
              color: 0xf1f3f5,
            },
          ],
        }),
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Discord Changelog error (HTTP {{status}})",
            "Errore Discord Changelog (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { delivered: true, version } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Discord action: {{action}}",
        "Azione Discord non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
