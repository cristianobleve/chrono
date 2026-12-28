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
  label: "Formato email",
  type: "select" as const,
  defaultValue: "plain",
  options: [
    { value: "plain", label: "Testo semplice" },
    { value: "markdown", label: "Markdown (Email HTML)" },
    { value: "html", label: "HTML personalizzato" },
  ],
};

export const gmailPlugin: NodePluginDefinition = {
  id: "gmail",
  name: "Gmail / Email SMTP",
  category: "email",
  description:
    "Ricevi email in ingresso per aggiornare lavori su Chrono oppure invia notifiche email via Gmail API o SMTP dedicato.",
  authType: "oauth2",
  credentialFields: [
    {
      name: "smtpUser",
      label: "Utente SMTP (solo modalita SMTP opzionale)",
      type: "text",
      placeholder: "nome@dominio.it",
    },
    {
      name: "smtpPass",
      label: "Password SMTP o App Password (solo modalita SMTP)",
      type: "password",
      placeholder: "Lascia vuoto se usi Collega account Google OAuth",
    },
  ],
  configFields: [
    {
      name: "smtpHost",
      label: "Host SMTP",
      type: "text",
      defaultValue: "smtp.gmail.com",
    },
    {
      name: "smtpPort",
      label: "Porta SMTP",
      type: "number",
      defaultValue: 465,
    },
    {
      name: "encryption",
      label: "Crittografia",
      type: "select",
      defaultValue: "tls",
      options: [
        { value: "tls", label: "TLS / SSL implicito (465)" },
        { value: "starttls", label: "STARTTLS (587)" },
        { value: "none", label: "Nessuna / opportunistica" },
      ],
    },
    {
      name: "fromEmail",
      label: "Indirizzo mittente",
      type: "text",
      placeholder: "ops@azienda.it",
    },
    {
      name: "fromName",
      label: "Nome mittente",
      type: "text",
      placeholder: "Chrono Ops",
    },
    {
      name: "rejectUnauthorized",
      label: "Verifica certificato TLS",
      type: "boolean",
      defaultValue: true,
    },
  ],
  triggers: [
    {
      id: "gmail.inbound_email",
      label: "Email ricevuta (Gmail / Inbound Parse)",
      description: "Scatta quando un inoltro email o Gmail Watch invia un messaggio al webhook.",
      inboundWebhook: true,
      samplePayload: {
        from: "fornitore@esempio.it",
        subject: "Conferma consegna ordine #402",
        text: "Consegnati 4 inverter da 350 euro per il progetto Alpha. Lavoro pronto per verifica.",
        threadId: "gmail:thread:18fa20c9",
      },
    },
  ],
  actions: [
    {
      id: "send_email",
      label: "Invia Email",
      description: "Spedisce una email usando Gmail OAuth, SMTP connesso o relay SMTP di sistema.",
      requiresConnection: true,
      paramFields: [
        {
          name: "to",
          label: "Destinatario",
          type: "text",
          required: true,
          placeholder: "cliente@azienda.it",
        },
        {
          name: "subject",
          label: "Oggetto",
          type: "text",
          required: true,
          placeholder: "[{{project.identifier}}] Aggiornamento stato lavoro",
        },
        EMAIL_FORMAT_FIELD,
        {
          name: "body",
          label: "Testo email",
          type: "textarea",
          required: true,
          placeholder: "Salve, aggiorniamo lo stato di {{issue.title}} a {{issue.status}}.",
        },
        {
          name: "replyTo",
          label: "Reply-To (opzionale)",
          type: "text",
          placeholder: "risposte@azienda.it",
        },
      ],
    },
    {
      id: "send_ddt_notification_email",
      label: "Invia notifica consegna DDT al cliente via Gmail",
      description: "Precompila automaticamente oggetto e riepilogo DDT inviandolo via Gmail/SMTP.",
      requiresConnection: true,
      paramFields: [
        { name: "to", label: "Email cliente o cantiere", type: "text", required: true, placeholder: "amministrazione@cliente.it" },
        { name: "documentNumber", label: "Numero DDT", type: "text", placeholder: "{{documentNumber}}" },
        { name: "recipientName", label: "Ragione sociale", type: "text", placeholder: "{{project.name}}" },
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
        return { ok: false, message: `Token OAuth Gmail non valido (HTTP ${res.status})` };
      }
      return {
        ok: true,
        message: `Gmail connesso (${res.data?.emailAddress})`,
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
        message: "Inserisci un OAuth Token Gmail oppure credenziali SMTP (utente + password).",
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
      return { ok: false, error: `Azione Gmail/Email non supportata: ${actionId}` };
    }

    const to = readTemplateParam(params, "to", ctx);
    const subject =
      actionId === "send_ddt_notification_email"
        ? `DDT ${readTemplateParam(params, "documentNumber", ctx, "Chrono")} - Riepilogo consegna`
        : readTemplateParam(params, "subject", ctx) || "Aggiornamento da Chrono";
    const rawBody =
      actionId === "send_ddt_notification_email"
        ? `Gentile ${readTemplateParam(params, "recipientName", ctx, "Cliente")},\ninviamo conferma di emissione documento **${readTemplateParam(params, "documentNumber", ctx, "DDT")}**.`
        : readTemplateParam(params, "body", ctx) || "";
    const format = readTemplateParam(params, "format", ctx, "plain");
    const replyTo = sanitizeHeaderText(readTemplateParam(params, "replyTo", ctx), 180);
    if (!to) return { ok: false, error: "Destinatario email mancante" };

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
            error: `Errore Gmail API (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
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
          error: err instanceof Error ? err.message : "Errore invio Gmail OAuth",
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
          error: `Errore Gmail API (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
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
      return { ok: false, error: "Credenziali SMTP o token OAuth Gmail mancanti" };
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
      message: `Gmail OAuth attivo per invio email (${tokenInfo.email}).`,
    };
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return { ok: false, message: err.message };
    }
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Verifica Gmail OAuth fallita.",
    };
  }
}
