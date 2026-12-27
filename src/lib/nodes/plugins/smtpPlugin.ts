import type { NodePluginDefinition } from "@/lib/nodes/types";
import { readTemplateParam } from "@/lib/nodes/plugins/shared";
import { renderRichEmailPayload } from "@/lib/nodes/plugins/richText";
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

export const smtpPlugin: NodePluginDefinition = {
  id: "smtp",
  name: "SMTP Personalizzato",
  category: "email",
  description:
    "Server SMTP personalizzato per email transazionali e notifiche dai workflow con supporto TLS, STARTTLS e cifratura credenziali lato server.",
  authType: "api_key",
  credentialFields: [
    {
      name: "smtpUser",
      label: "Username SMTP",
      type: "text",
      placeholder: "utente@dominio.it",
    },
    {
      name: "smtpPass",
      label: "Password SMTP",
      type: "password",
      required: true,
      placeholder: "Password o app password",
    },
  ],
  configFields: [
    {
      name: "smtpHost",
      label: "Host server SMTP",
      type: "text",
      required: true,
      placeholder: "smtp.tuodominio.it",
    },
    {
      name: "smtpPort",
      label: "Porta SMTP",
      type: "number",
      required: true,
      defaultValue: 587,
    },
    {
      name: "encryption",
      label: "Crittografia",
      type: "select",
      defaultValue: "starttls",
      options: [
        { value: "starttls", label: "STARTTLS (consigliata, porta 587)" },
        { value: "tls", label: "TLS / SSL implicito (porta 465)" },
        { value: "none", label: "Nessuna / opportunistica (porta 25)" },
      ],
    },
    {
      name: "fromEmail",
      label: "Indirizzo mittente",
      type: "text",
      required: true,
      placeholder: "notifiche@tuodominio.it",
    },
    {
      name: "fromName",
      label: "Nome mittente",
      type: "text",
      placeholder: "Chrono Notifiche",
    },
    {
      name: "rejectUnauthorized",
      label: "Verifica rigorosa certificato TLS",
      type: "boolean",
      defaultValue: true,
    },
  ],
  triggers: [],
  actions: [
    {
      id: "send_email",
      label: "Invia Email via SMTP",
      description: "Invia una email tramite il server SMTP personalizzato del workspace.",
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
          placeholder: "[{{project.identifier}}] Aggiornamento attività",
        },
        EMAIL_FORMAT_FIELD,
        {
          name: "body",
          label: "Testo email",
          type: "textarea",
          required: true,
          placeholder: "Stato aggiornato per {{issue.title}}.",
        },
        {
          name: "replyTo",
          label: "Reply-To (opzionale)",
          type: "text",
          placeholder: "risposte@tuodominio.it",
        },
      ],
    },
    {
      id: "send_digest_report",
      label: "Invia report riepilogo commessa via SMTP",
      description: "Formatta un resoconto rapido di stato progetto o costi da spedire al responsabile.",
      requiresConnection: true,
      paramFields: [
        { name: "to", label: "Destinatario", type: "text", required: true },
        { name: "projectName", label: "Nome progetto", type: "text", placeholder: "{{project.name}}" },
        EMAIL_FORMAT_FIELD,
        { name: "summary", label: "Contenuto riepilogo", type: "textarea", required: true, placeholder: "{{update.body}}" },
      ],
    },
  ],
  async testConnection({ config, credentials }) {
    const host = sanitizeHeaderText(config.smtpHost, 253);
    const rawPort = Number(config.smtpPort || 587);
    const encryption = normalizeSmtpEncryption(config.encryption, rawPort);
    const port = normalizeSmtpPort(rawPort, encryption);

    return verifySmtpConnection({
      host,
      port,
      encryption,
      user: sanitizeHeaderText(credentials.smtpUser || "", 200),
      pass: credentials.smtpPass || "",
      fromEmail: sanitizeHeaderText(config.fromEmail, 180),
      fromName: sanitizeHeaderText(config.fromName, 100),
      rejectUnauthorized: normalizeRejectUnauthorized(config.rejectUnauthorized),
    });
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "send_email" && actionId !== "send_digest_report") {
      return { ok: false, error: `Azione SMTP non supportata: ${actionId}` };
    }

    const to = readTemplateParam(params, "to", ctx);
    const subject =
      actionId === "send_digest_report"
        ? `Riepilogo commessa: ${readTemplateParam(params, "projectName", ctx, "Chrono")}`
        : readTemplateParam(params, "subject", ctx) || "Aggiornamento da Chrono";
    const rawBody =
      actionId === "send_digest_report"
        ? readTemplateParam(params, "summary", ctx) || ""
        : readTemplateParam(params, "body", ctx) || "";
    const format = readTemplateParam(params, "format", ctx, "plain");
    const rendered = renderRichEmailPayload({ body: rawBody, format });
    const replyTo = readTemplateParam(params, "replyTo", ctx);
    if (!to) return { ok: false, error: "Destinatario email mancante." };

    const cfg = ctx.connection?.config || {};
    const creds = ctx.connection?.credentials || {};
    const host = sanitizeHeaderText(cfg.smtpHost || process.env.SMTP_HOST || "", 253);
    const rawPort = Number(cfg.smtpPort || process.env.SMTP_PORT || 587);
    const encryption = normalizeSmtpEncryption(cfg.encryption, rawPort);
    const port = normalizeSmtpPort(rawPort, encryption);
    const user = sanitizeHeaderText(creds.smtpUser || process.env.SMTP_USER || "", 200);
    const pass = creds.smtpPass || process.env.SMTP_PASS || "";

    if (!host) {
      return { ok: false, error: "Host SMTP non configurato nella connessione." };
    }

    const transporter = createSmtpTransporter({
      host,
      port,
      encryption,
      user,
      pass,
      fromEmail: sanitizeHeaderText(cfg.fromEmail, 180) || user,
      fromName: sanitizeHeaderText(cfg.fromName, 100),
      rejectUnauthorized: normalizeRejectUnauthorized(cfg.rejectUnauthorized),
    });

    try {
      const from = formatFromIdentity(
        sanitizeHeaderText(cfg.fromEmail, 180) || user,
        sanitizeHeaderText(cfg.fromName, 100)
      );
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        text: rendered.text,
        ...(rendered.html ? { html: rendered.html } : {}),
        replyTo: replyTo || undefined,
      });
      return {
        ok: true,
        output: {
          provider: "smtp",
          host,
          port,
          encryption,
          messageId: info.messageId,
          to,
        },
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Invio email SMTP fallito.",
      };
    } finally {
      transporter.close();
    }
  },
};
