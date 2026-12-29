import { trStatic } from "@/i18n/translator";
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

export const smtpPlugin: NodePluginDefinition = {
  id: "smtp",
  get name() {
    return trStatic("Custom SMTP", "SMTP Personalizzato");
  },
  category: "email",
  get description() {
    return trStatic(
      "Custom SMTP server for transactional emails and workflow notifications with TLS, STARTTLS, and server-side credential encryption.",
      "Server SMTP personalizzato per email transazionali e notifiche dai workflow con supporto TLS, STARTTLS e cifratura credenziali lato server."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "smtpUser",
      get label() {
        return trStatic("SMTP Username", "Username SMTP");
      },
      type: "text",
      get placeholder() {
        return trStatic("user@domain.com", "utente@dominio.it");
      },
    },
    {
      name: "smtpPass",
      get label() {
        return trStatic("SMTP Password", "Password SMTP");
      },
      type: "password",
      required: true,
      get placeholder() {
        return trStatic("Password or app password", "Password o app password");
      },
    },
  ],
  configFields: [
    {
      name: "smtpHost",
      get label() {
        return trStatic("SMTP server host", "Host server SMTP");
      },
      type: "text",
      required: true,
      get placeholder() {
        return trStatic("smtp.yourdomain.com", "smtp.tuodominio.it");
      },
    },
    {
      name: "smtpPort",
      get label() {
        return trStatic("SMTP port", "Porta SMTP");
      },
      type: "number",
      required: true,
      defaultValue: 587,
    },
    {
      name: "encryption",
      get label() {
        return trStatic("Encryption", "Crittografia");
      },
      type: "select",
      defaultValue: "starttls",
      options: [
        {
          value: "starttls",
          get label() {
            return trStatic("STARTTLS (recommended, port 587)", "STARTTLS (consigliata, porta 587)");
          },
        },
        {
          value: "tls",
          get label() {
            return trStatic("TLS / Implicit SSL (port 465)", "TLS / SSL implicito (porta 465)");
          },
        },
        {
          value: "none",
          get label() {
            return trStatic("None / opportunistic (port 25)", "Nessuna / opportunistica (porta 25)");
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
      required: true,
      get placeholder() {
        return trStatic("notifications@yourdomain.com", "notifiche@tuodominio.it");
      },
    },
    {
      name: "fromName",
      get label() {
        return trStatic("Sender name", "Nome mittente");
      },
      type: "text",
      get placeholder() {
        return trStatic("Chrono Notifications", "Chrono Notifiche");
      },
    },
    {
      name: "rejectUnauthorized",
      get label() {
        return trStatic("Strict TLS certificate check", "Verifica rigorosa certificato TLS");
      },
      type: "boolean",
      defaultValue: true,
    },
  ],
  triggers: [],
  actions: [
    {
      id: "send_email",
      get label() {
        return trStatic("Send Email via SMTP", "Invia Email via SMTP");
      },
      get description() {
        return trStatic(
          "Sends an email through the workspace custom SMTP server.",
          "Invia una email tramite il server SMTP personalizzato del workspace."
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
              "[{{project.identifier}}] Activity update",
              "[{{project.identifier}}] Aggiornamento attività"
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
              "Status updated for {{issue.title}}.",
              "Stato aggiornato per {{issue.title}}."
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
            return trStatic("replies@yourdomain.com", "risposte@tuodominio.it");
          },
        },
      ],
    },
    {
      id: "send_digest_report",
      get label() {
        return trStatic(
          "Send project summary report via SMTP",
          "Invia report riepilogo commessa via SMTP"
        );
      },
      get description() {
        return trStatic(
          "Formats a quick project status or cost report to send to the manager.",
          "Formatta un resoconto rapido di stato progetto o costi da spedire al responsabile."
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
        },
        {
          name: "projectName",
          get label() {
            return trStatic("Project name", "Nome progetto");
          },
          type: "text",
          placeholder: "{{project.name}}",
        },
        EMAIL_FORMAT_FIELD,
        {
          name: "summary",
          get label() {
            return trStatic("Summary content", "Contenuto riepilogo");
          },
          type: "textarea",
          required: true,
          placeholder: "{{update.body}}",
        },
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
      return {
        ok: false,
        error: trStatic(
          "Unsupported SMTP action: {{action}}",
          "Azione SMTP non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const to = readTemplateParam(params, "to", ctx);
    const subject =
      actionId === "send_digest_report"
        ? trStatic("Project summary: {{name}}", "Riepilogo commessa: {{name}}", {
            name: readTemplateParam(params, "projectName", ctx, "Chrono"),
          })
        : readTemplateParam(params, "subject", ctx) ||
          trStatic("Update from Chrono", "Aggiornamento da Chrono");
    const rawBody =
      actionId === "send_digest_report"
        ? readTemplateParam(params, "summary", ctx) || ""
        : readTemplateParam(params, "body", ctx) || "";
    const format = readTemplateParam(params, "format", ctx, "plain");
    const rendered = renderRichEmailPayload({ body: rawBody, format });
    const replyTo = readTemplateParam(params, "replyTo", ctx);
    if (!to) {
      return {
        ok: false,
        error: trStatic("Recipient email missing.", "Destinatario email mancante."),
      };
    }

    const cfg = ctx.connection?.config || {};
    const creds = ctx.connection?.credentials || {};
    const host = sanitizeHeaderText(cfg.smtpHost || process.env.SMTP_HOST || "", 253);
    const rawPort = Number(cfg.smtpPort || process.env.SMTP_PORT || 587);
    const encryption = normalizeSmtpEncryption(cfg.encryption, rawPort);
    const port = normalizeSmtpPort(rawPort, encryption);
    const user = sanitizeHeaderText(creds.smtpUser || process.env.SMTP_USER || "", 200);
    const pass = creds.smtpPass || process.env.SMTP_PASS || "";

    if (!host) {
      return {
        ok: false,
        error: trStatic(
          "SMTP host not configured in connection.",
          "Host SMTP non configurato nella connessione."
        ),
      };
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
        error:
          err instanceof Error
            ? err.message
            : trStatic("SMTP email sending failed.", "Invio email SMTP fallito."),
      };
    } finally {
      transporter.close();
    }
  },
};
