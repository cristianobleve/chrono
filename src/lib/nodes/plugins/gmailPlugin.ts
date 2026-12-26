import nodemailer from "nodemailer";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

function encodeBase64UrlEmail(params: {
  from?: string;
  to: string;
  subject: string;
  body: string;
}): string {
  const headers = [
    params.from ? `From: ${params.from}` : null,
    `To: ${params.to}`,
    `Subject: =?UTF-8?B?${Buffer.from(params.subject, "utf8").toString("base64")}?=`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    params.body,
  ]
    .filter((line) => line !== null)
    .join("\r\n");

  return Buffer.from(headers, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export const gmailPlugin: NodePluginDefinition = {
  id: "gmail",
  name: "Gmail / Email SMTP",
  category: "email",
  description:
    "Ricevi email in ingresso per aggiornare lavori su Chrono oppure invia notifiche email via Gmail API o SMTP dedicato.",
  authType: "oauth2",
  credentialFields: [
    {
      name: "oauthAccessToken",
      label: "Gmail OAuth Access Token (opzionale)",
      type: "password",
      placeholder: "ya29.a0...",
    },
    {
      name: "smtpUser",
      label: "Utente SMTP / Email Gmail",
      type: "text",
      placeholder: "nome@gmail.com",
    },
    {
      name: "smtpPass",
      label: "App Password Gmail o password SMTP",
      type: "password",
      placeholder: "xxxx xxxx xxxx xxxx",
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
      name: "fromEmail",
      label: "Indirizzo mittente",
      type: "text",
      placeholder: "Chrono Ops <ops@azienda.it>",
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
        {
          name: "body",
          label: "Testo email",
          type: "textarea",
          required: true,
          placeholder: "Salve, aggiorniamo lo stato di {{issue.title}} a {{issue.status}}.",
        },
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

    const smtpUser = (credentials.smtpUser || "").trim();
    const smtpPass = (credentials.smtpPass || "").trim();
    const smtpHost = String(config.smtpHost || "smtp.gmail.com").trim();
    const smtpPort = Number(config.smtpPort || 465);

    if (!smtpUser || !smtpPass) {
      return {
        ok: false,
        message: "Inserisci un OAuth Token Gmail oppure credenziali SMTP (utente + App Password).",
      };
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.verify();
    return { ok: true, message: `Connessione SMTP verificata su ${smtpHost}:${smtpPort}` };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "send_email") {
      return { ok: false, error: `Azione Gmail/Email non supportata: ${actionId}` };
    }

    const to = readTemplateParam(params, "to", ctx);
    const subject = readTemplateParam(params, "subject", ctx) || "Aggiornamento da Chrono";
    const body = readTemplateParam(params, "body", ctx) || "";
    if (!to) return { ok: false, error: "Destinatario email mancante" };

    const creds = ctx.connection?.credentials || {};
    const cfg = ctx.connection?.config || {};
    const oauthToken = (creds.oauthAccessToken || "").trim();
    const fromEmail = String(cfg.fromEmail || creds.smtpUser || process.env.SMTP_FROM || "").trim();

    if (oauthToken) {
      const raw = encodeBase64UrlEmail({ from: fromEmail || undefined, to, subject, body });
      const res = await fetchJsonWithTimeout(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${oauthToken}`,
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

    const smtpHost = String(cfg.smtpHost || process.env.SMTP_HOST || "smtp.gmail.com").trim();
    const smtpPort = Number(cfg.smtpPort || process.env.SMTP_PORT || 465);
    const smtpUser = (creds.smtpUser || process.env.SMTP_USER || "").trim();
    const smtpPass = (creds.smtpPass || process.env.SMTP_PASS || "").trim();

    if (!smtpPass) {
      return { ok: false, error: "Credenziali SMTP o token OAuth Gmail mancanti" };
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    const info = await transporter.sendMail({
      from: fromEmail || smtpUser || "Chrono <chrono@cristianobleve.com>",
      to,
      subject,
      text: body,
    });

    return { ok: true, output: { provider: "smtp", messageId: info.messageId, to } };
  },
};
