import { trStatic } from "@/i18n/translator";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import {
  getValidGoogleAccessToken,
  googleAuthorizedFetch,
  GoogleOAuthError,
} from "@/lib/nodes/googleOAuth";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";
import {
  encodeBase64UrlEmail,
  renderRichEmailPayload,
} from "@/lib/nodes/plugins/richText";
import {
  createSmtpTransporter,
  formatFromIdentity,
  normalizeRejectUnauthorized,
  normalizeSmtpEncryption,
  normalizeSmtpPort,
  sanitizeHeaderText,
  verifySmtpConnection,
} from "@/lib/smtpTransport";

const EMAIL_FORMAT_FIELD = {
  name: "format",
  get label() {
    return trStatic("Email format", "Formato email");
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
        return trStatic("Markdown (HTML Email)", "Markdown (Email HTML)");
      },
    },
    {
      value: "html",
      get label() {
        return trStatic("Custom HTML", "HTML personalizzato");
      },
    },
  ],
};

export const gmailPlugin: NodePluginDefinition = {
  id: "gmail",
  name: "Gmail / Email SMTP",
  category: "email",
  get description() {
    return trStatic(
      "Receive incoming emails to update work in Chrono or send email notifications via Gmail API or dedicated SMTP.",
      "Ricevi email in ingresso per aggiornare lavori su Chrono oppure invia notifiche email via Gmail API o SMTP dedicato."
    );
  },
  authType: "oauth2",
  credentialFields: [
    {
      name: "smtpUser",
      get label() {
        return trStatic(
          "SMTP User (optional SMTP mode only)",
          "Utente SMTP (solo modalita SMTP opzionale)"
        );
      },
      type: "text",
      get placeholder() {
        return trStatic("name@domain.com", "nome@dominio.it");
      },
    },
    {
      name: "smtpPass",
      get label() {
        return trStatic(
          "SMTP Password or App Password (SMTP mode only)",
          "Password SMTP o App Password (solo modalita SMTP)"
        );
      },
      type: "password",
      get placeholder() {
        return trStatic(
          "Leave empty if using Connect Google OAuth account",
          "Lascia vuoto se usi Collega account Google OAuth"
        );
      },
    },
  ],
  configFields: [
    {
      name: "smtpHost",
      get label() {
        return trStatic("SMTP Host", "Host SMTP");
      },
      type: "text",
      defaultValue: "smtp.gmail.com",
    },
    {
      name: "smtpPort",
      get label() {
        return trStatic("SMTP Port", "Porta SMTP");
      },
      type: "number",
      defaultValue: 465,
    },
    {
      name: "encryption",
      get label() {
        return trStatic("Encryption", "Crittografia");
      },
      type: "select",
      defaultValue: "tls",
      options: [
        {
          value: "tls",
          get label() {
            return trStatic("TLS / Implicit SSL (465)", "TLS / SSL implicito (465)");
          },
        },
        { value: "starttls", label: "STARTTLS (587)" },
        {
          value: "none",
          get label() {
            return trStatic("None / opportunistic", "Nessuna / opportunistica");
          },
        },
      ],
    },
    {
      name: "fromEmail",
      get label() {
        return trStatic("Sender address", "Indirizzo mittente");
      },
      type: "text",
      get placeholder() {
        return trStatic("ops@company.com", "ops@azienda.it");
      },
    },
    {
      name: "fromName",
      get label() {
        return trStatic("Sender name", "Nome mittente");
      },
      type: "text",
      placeholder: "Chrono Ops",
    },
    {
      name: "rejectUnauthorized",
      get label() {
        return trStatic("Verify TLS certificate", "Verifica certificato TLS");
      },
      type: "boolean",
      defaultValue: true,
    },
  ],
  triggers: [
    {
      id: "gmail.inbound_email",
      get label() {
        return trStatic(
          "Email received (Gmail / Inbound Parse)",
          "Email ricevuta (Gmail / Inbound Parse)"
        );
      },
      get description() {
        return trStatic(
          "Fires when an email forward or Gmail Watch sends a message to the webhook.",
          "Scatta quando un inoltro email o Gmail Watch invia un messaggio al webhook."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        get from() {
          return trStatic("supplier@example.com", "fornitore@esempio.it");
        },
        get subject() {
          return trStatic("Delivery confirmation order #402", "Conferma consegna ordine #402");
        },
        get text() {
          return trStatic(
            "Delivered 4 inverters at 350 EUR each for project Alpha. Work ready for inspection.",
            "Consegnati 4 inverter da 350 euro per il progetto Alpha. Lavoro pronto per verifica."
          );
        },
        threadId: "gmail:thread:18fa20c9",
      },
    },
  ],
  actions: [
    {
      id: "send_email",
      get label() {
        return trStatic("Send Email", "Invia Email");
      },
      get description() {
        return trStatic(
          "Sends an email using Gmail OAuth, connected SMTP, or system SMTP relay.",
          "Spedisce una email usando Gmail OAuth, SMTP connesso o relay SMTP di sistema."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          get label() {
            return trStatic("Recipient", "Destinatario");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic("client@company.com", "cliente@azienda.it");
          },
        },
        {
          name: "subject",
          get label() {
            return trStatic("Subject", "Oggetto");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic(
              "[{{project.identifier}}] Work status update",
              "[{{project.identifier}}] Aggiornamento stato lavoro"
            );
          },
        },
        EMAIL_FORMAT_FIELD,
        {
          name: "body",
          get label() {
            return trStatic("Email body", "Testo email");
          },
          type: "textarea",
          required: true,
          get placeholder() {
            return trStatic(
              "Hello, updating the status of {{issue.title}} to {{issue.status}}.",
              "Salve, aggiorniamo lo stato di {{issue.title}} a {{issue.status}}."
            );
          },
        },
        {
          name: "replyTo",
          get label() {
            return trStatic("Reply-To (optional)", "Reply-To (opzionale)");
          },
          type: "text",
          get placeholder() {
            return trStatic("replies@company.com", "risposte@azienda.it");
          },
        },
      ],
    },
    {
      id: "send_ddt_notification_email",
      get label() {
        return trStatic(
          "Send DDT delivery notification to client via Gmail",
          "Invia notifica consegna DDT al cliente via Gmail"
        );
      },
      get description() {
        return trStatic(
          "Pre-fills subject and DDT summary automatically and sends it via Gmail/SMTP.",
          "Precompila automaticamente oggetto e riepilogo DDT inviandolo via Gmail/SMTP."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          get label() {
            return trStatic("Client or site email", "Email cliente o cantiere");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic("billing@client.com", "amministrazione@cliente.it");
          },
        },
        {
          name: "documentNumber",
          get label() {
            return trStatic("DDT Number", "Numero DDT");
          },
          type: "text",
          placeholder: "{{documentNumber}}",
        },
        {
          name: "recipientName",
          get label() {
            return trStatic("Company name", "Ragione sociale");
          },
          type: "text",
          placeholder: "{{project.name}}",
        },
        EMAIL_FORMAT_FIELD,
      ],
    },
  ],
  async testConnection({ config, credentials }) {
    const oauthToken = (credentials.oauthAccessToken || "").trim();
    if (oauthToken) {
      const res = await fetchJsonWithTimeout(
        "https://gmail.googleapis.com/gmail/v1/users/me/profile",
        {
          method: "GET",
          headers: { Authorization: `Bearer ${oauthToken}` },
        }
      );
      if (!res.ok) {
        return {
          ok: false,
          message: trStatic(
            "Invalid Gmail OAuth token (HTTP {{status}})",
            "Token OAuth Gmail non valido (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return {
        ok: true,
        message: trStatic(
          "Gmail connected ({{email}})",
          "Gmail connesso ({{email}})",
          { email: res.data?.emailAddress || "" }
        ),
        details: { emailAddress: res.data?.emailAddress },
      };
    }

    const smtpUser = sanitizeHeaderText(credentials.smtpUser || "", 200);
    const smtpPass = (credentials.smtpPass || "").trim();
    const smtpHost = sanitizeHeaderText(config.smtpHost || "smtp.gmail.com", 253);
    const rawPort = Number(config.smtpPort || 465);
    const encryption = normalizeSmtpEncryption(config.encryption, rawPort);
    const smtpPort = normalizeSmtpPort(rawPort, encryption);

    if (!smtpUser || !smtpPass) {
      return {
        ok: false,
        message: trStatic(
          "Enter a Gmail OAuth Token or SMTP credentials (username + password).",
          "Inserisci un OAuth Token Gmail oppure credenziali SMTP (utente + password)."
        ),
      };
    }

    return verifySmtpConnection({
      host: smtpHost,
      port: smtpPort,
      encryption,
      user: smtpUser,
      pass: smtpPass,
      fromEmail: sanitizeHeaderText(config.fromEmail, 180),
      fromName: sanitizeHeaderText(config.fromName, 100),
      rejectUnauthorized: normalizeRejectUnauthorized(config.rejectUnauthorized),
    });
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "send_email" && actionId !== "send_ddt_notification_email") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported Gmail/Email action: {{action}}",
          "Azione Gmail/Email non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const to = readTemplateParam(params, "to", ctx);
    const docNum = readTemplateParam(params, "documentNumber", ctx, "Chrono");
    const recipientName = readTemplateParam(
      params,
      "recipientName",
      ctx,
      trStatic("Client", "Cliente")
    );
    const ddtDocLabel = readTemplateParam(params, "documentNumber", ctx, "DDT");
    const subject =
      actionId === "send_ddt_notification_email"
        ? trStatic(
            "DDT {{num}} - Delivery summary",
            "DDT {{num}} - Riepilogo consegna",
            { num: docNum }
          )
        : readTemplateParam(params, "subject", ctx) ||
          trStatic("Update from Chrono", "Aggiornamento da Chrono");
    const rawBody =
      actionId === "send_ddt_notification_email"
        ? trStatic(
            "Dear {{name}},\nwe confirm issuance of document **{{doc}}**.",
            "Gentile {{name}},\ninviamo conferma di emissione documento **{{doc}}**.",
            { name: recipientName, doc: ddtDocLabel }
          )
        : readTemplateParam(params, "body", ctx) || "";
    const format = readTemplateParam(params, "format", ctx, "plain");
    const replyTo = sanitizeHeaderText(readTemplateParam(params, "replyTo", ctx), 180);
    if (!to) {
      return {
        ok: false,
        error: trStatic("Recipient email missing", "Destinatario email mancante"),
      };
    }

    const rendered = renderRichEmailPayload({ body: rawBody, format });
    const creds = ctx.connection?.credentials || {};
    const cfg = ctx.connection?.config || {};
    const identityId = ctx.connection?.oauthIdentityId?.trim() || "";
    const legacyOauthToken = (creds.oauthAccessToken || "").trim();
    const fromEmail = sanitizeHeaderText(cfg.fromEmail || creds.smtpUser || process.env.SMTP_FROM || "", 180);
    const fromName = sanitizeHeaderText(cfg.fromName, 100);

    if (identityId) {
      try {
        const tokenInfo = await getValidGoogleAccessToken({
          workspaceId: ctx.workspaceId,
          identityId,
          requiredScopes: ["https://www.googleapis.com/auth/gmail.send"],
        });
        const senderEmail = fromEmail || tokenInfo.email;
        const fromHeader = formatFromIdentity(senderEmail, fromName);
        const raw = encodeBase64UrlEmail({
          from: fromHeader || undefined,
          to,
          replyTo: replyTo || undefined,
          subject,
          text: rendered.text,
          html: rendered.html,
        });
        const res = await googleAuthorizedFetch({
          workspaceId: ctx.workspaceId,
          identityId,
          requiredScopes: ["https://www.googleapis.com/auth/gmail.send"],
          url: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
          init: {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ raw }),
          },
        });
        if (!res.ok) {
          return {
            ok: false,
            error: trStatic(
              "Gmail API error (HTTP {{status}}): {{detail}}",
              "Errore Gmail API (HTTP {{status}}): {{detail}}",
              { status: res.status, detail: res.text.slice(0, 200) }
            ),
          };
        }
        const msgObj = (res.data || {}) as { id?: string };
        return {
          ok: true,
          output: { provider: "gmail_oauth", id: msgObj.id, to, from: senderEmail },
        };
      } catch (err: unknown) {
        if (err instanceof GoogleOAuthError) {
          return { ok: false, error: err.message };
        }
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : trStatic("Gmail OAuth sending error", "Errore invio Gmail OAuth"),
        };
      }
    }

    if (legacyOauthToken) {
      const fromHeader = formatFromIdentity(fromEmail, fromName);
      const raw = encodeBase64UrlEmail({
        from: fromHeader || undefined,
        to,
        replyTo: replyTo || undefined,
        subject,
        text: rendered.text,
        html: rendered.html,
      });
      const res = await fetchJsonWithTimeout(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${legacyOauthToken}`,
          },
          body: JSON.stringify({ raw }),
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Gmail API error (HTTP {{status}}): {{detail}}",
            "Errore Gmail API (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }

      return { ok: true, output: { provider: "gmail_api", id: res.data?.id, to } };
    }

    const smtpHost = sanitizeHeaderText(cfg.smtpHost || process.env.SMTP_HOST || "smtp.gmail.com", 253);
    const rawPort = Number(cfg.smtpPort || process.env.SMTP_PORT || 465);
    const encryption = normalizeSmtpEncryption(cfg.encryption, rawPort);
    const smtpPort = normalizeSmtpPort(rawPort, encryption);
    const smtpUser = sanitizeHeaderText(creds.smtpUser || process.env.SMTP_USER || "", 200);
    const smtpPass = (creds.smtpPass || process.env.SMTP_PASS || "").trim();

    if (!smtpPass) {
      return {
        ok: false,
        error: trStatic(
          "SMTP credentials or Gmail OAuth token missing",
          "Credenziali SMTP o token OAuth Gmail mancanti"
        ),
      };
    }

    const transporter = createSmtpTransporter({
      host: smtpHost,
      port: smtpPort,
      encryption,
      user: smtpUser,
      pass: smtpPass,
      fromEmail: fromEmail || smtpUser,
      fromName,
      rejectUnauthorized: normalizeRejectUnauthorized(cfg.rejectUnauthorized),
    });

    try {
      const info = await transporter.sendMail({
        from: formatFromIdentity(fromEmail || smtpUser, fromName),
        to,
        replyTo: replyTo || undefined,
        subject,
        text: rendered.text,
        ...(rendered.html ? { html: rendered.html } : {}),
      });

      return { ok: true, output: { provider: "smtp", messageId: info.messageId, to } };
    } finally {
      transporter.close();
    }
  },
};

export async function verifyGmailOAuthConnection(params: {
  workspaceId: string;
  identityId: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    const tokenInfo = await getValidGoogleAccessToken({
      workspaceId: params.workspaceId,
      identityId: params.identityId,
      requiredScopes: ["https://www.googleapis.com/auth/gmail.send"],
    });
    return {
      ok: true,
      message: trStatic(
        "Gmail OAuth active for sending emails ({{email}}).",
        "Gmail OAuth attivo per invio email ({{email}}).",
        { email: tokenInfo.email }
      ),
    };
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return { ok: false, message: err.message };
    }
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : trStatic("Gmail OAuth verification failed.", "Verifica Gmail OAuth fallita."),
    };
  }
}
