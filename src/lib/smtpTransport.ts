import nodemailer from "nodemailer";
import { decryptSecrets } from "@/lib/nodes/crypto";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { ensureRuntimeConfigLoaded, getRuntimeEnv } from "@/lib/runtimeConfig";
import { getRuntimeLanguage, tf, type SupportedLanguage } from "@/i18n/translator";

export type SmtpEncryptionMode = "tls" | "starttls" | "none";

export interface SmtpTransportParams {
  host: string;
  port: number;
  encryption: SmtpEncryptionMode;
  user?: string;
  pass?: string;
  fromEmail?: string;
  fromName?: string;
  rejectUnauthorized?: boolean;
}

export interface SmtpVerifyResult {
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}

const HEADER_CONTROL_RE = /[\r\n\x00-\x1f]/g;

export function sanitizeHeaderText(value: unknown, maxLen = 180): string {
  if (typeof value !== "string") return "";
  return value.replace(HEADER_CONTROL_RE, " ").trim().slice(0, maxLen);
}

export function normalizeSmtpPort(rawPort: unknown, encryption?: SmtpEncryptionMode): number {
  const num = Number(rawPort);
  if (Number.isInteger(num) && num >= 1 && num <= 65535) {
    return num;
  }
  if (encryption === "tls") return 465;
  if (encryption === "none") return 25;
  return 587;
}

export function normalizeSmtpEncryption(
  rawMode: unknown,
  port?: number
): SmtpEncryptionMode {
  if (rawMode === "tls" || rawMode === "starttls" || rawMode === "none") {
    return rawMode;
  }
  if (rawMode === "ssl") return "tls";
  if (port === 465) return "tls";
  if (port === 587) return "starttls";
  if (port === 25) return "none";
  return "starttls";
}

export function normalizeRejectUnauthorized(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    return value !== "false" && value !== "0" && value !== "no";
  }
  return true;
}

export function formatFromIdentity(fromEmail?: string, fromName?: string): string {
  const fallback = sanitizeHeaderText(getRuntimeEnv("SMTP_FROM") || "Chrono <noreply@chrono.local>");
  const cleanEmail = sanitizeHeaderText(fromEmail || "", 180);
  const cleanName = sanitizeHeaderText(fromName || "", 100);

  if (!cleanEmail) return fallback;
  if (cleanEmail.includes("<") && cleanEmail.includes(">")) {
    return cleanEmail;
  }
  if (cleanName) {
    return `"${cleanName.replace(/"/g, "")}" <${cleanEmail}>`;
  }
  return cleanEmail;
}

export function validateSmtpParams(
  params: SmtpTransportParams,
  lang: SupportedLanguage = getRuntimeLanguage()
): string | null {
  const host = sanitizeHeaderText(params.host, 253);
  if (!host || /\s/.test(host)) {
    return tf(lang, "Missing or invalid SMTP host.", "Host SMTP mancante o non valido.");
  }
  if (!Number.isInteger(params.port) || params.port < 1 || params.port > 65535) {
    return tf(
      lang,
      "SMTP port must be between 1 and 65535.",
      "La porta SMTP deve essere compresa tra 1 e 65535."
    );
  }
  if (params.fromEmail && !params.fromEmail.includes("@")) {
    return tf(
      lang,
      "Enter a valid sender email address.",
      "Inserisci un indirizzo email mittente valido."
    );
  }
  return null;
}

export function createSmtpTransporter(params: SmtpTransportParams) {
  const host = sanitizeHeaderText(params.host, 253);
  const port = normalizeSmtpPort(params.port, params.encryption);
  const encryption = normalizeSmtpEncryption(params.encryption, port);
  const rejectUnauthorized = params.rejectUnauthorized !== false;
  const user = sanitizeHeaderText(params.user || "", 200);
  const pass = typeof params.pass === "string" ? params.pass : "";

  return nodemailer.createTransport({
    host,
    port,
    secure: encryption === "tls",
    requireTLS: encryption === "starttls",
    ignoreTLS: encryption === "none",
    auth: user || pass ? { user, pass } : undefined,
    tls: {
      rejectUnauthorized,
      minVersion: "TLSv1.2",
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function formatSmtpErrorMessage(
  err: unknown,
  host: string,
  port: number,
  lang: SupportedLanguage = getRuntimeLanguage()
): string {
  const raw =
    err instanceof Error
      ? err.message
      : String(err || tf(lang, "Unknown SMTP error", "Errore SMTP sconosciuto"));
  if (/EAUTH|535|Invalid login|Username and Password not accepted/i.test(raw)) {
    return tf(
      lang,
      "SMTP authentication rejected: verify username, password, or App Password.",
      "Autenticazione SMTP rifiutata: verifica username, password o App Password."
    );
  }
  if (/wrong version number|SSL routines|TLSV1_ALERT|self-signed|certificate/i.test(raw)) {
    return tf(
      lang,
      "TLS handshake error on {{host}}:{{port}}. Check TLS/STARTTLS mode or certificate verification.",
      "Errore handshake TLS su {{host}}:{{port}}. Controlla la modalità TLS/STARTTLS o la verifica del certificato.",
      { host, port }
    );
  }
  if (/ENOTFOUND|EAI_AGAIN/i.test(raw)) {
    return tf(
      lang,
      "SMTP host '{{host}}' is unreachable or does not exist.",
      "Host SMTP '{{host}}' non raggiungibile o inesistente.",
      { host }
    );
  }
  if (/ECONNREFUSED|ETIMEDOUT|timeout/i.test(raw)) {
    return tf(
      lang,
      "Connection refused or timed out to {{host}}:{{port}}.",
      "Connessione rifiutata o scaduta verso {{host}}:{{port}}.",
      { host, port }
    );
  }
  return tf(lang, "SMTP verification failed: {{raw}}", "Verifica SMTP fallita: {{raw}}", { raw });
}

export async function verifySmtpConnection(
  params: SmtpTransportParams,
  lang: SupportedLanguage = getRuntimeLanguage()
): Promise<SmtpVerifyResult> {
  const validationErr = validateSmtpParams(params, lang);
  if (validationErr) {
    return { ok: false, message: validationErr };
  }

  const transporter = createSmtpTransporter(params);
  try {
    await transporter.verify();
    const modeLabel =
      params.encryption === "tls"
        ? tf(lang, "Implicit TLS", "TLS implicito")
        : params.encryption === "starttls"
          ? "STARTTLS"
          : "Plain";
    return {
      ok: true,
      message: tf(
        lang,
        "SMTP connection verified on {{host}}:{{port}} ({{modeLabel}}).",
        "Connessione SMTP verificata su {{host}}:{{port}} ({{modeLabel}}).",
        { host: params.host, port: params.port, modeLabel }
      ),
      details: {
        host: params.host,
        port: params.port,
        encryption: params.encryption,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: formatSmtpErrorMessage(err, params.host, params.port, lang),
    };
  } finally {
    transporter.close();
  }
}

export async function sendSmtpTestEmail(
  params: SmtpTransportParams,
  recipientEmail: string,
  lang: SupportedLanguage = getRuntimeLanguage()
): Promise<SmtpVerifyResult> {
  const cleanRecipient = sanitizeHeaderText(recipientEmail, 254);
  if (!cleanRecipient || !cleanRecipient.includes("@")) {
    return {
      ok: false,
      message: tf(
        lang,
        "Enter a valid recipient email address for testing.",
        "Inserisci un indirizzo email destinatario valido per il test."
      ),
    };
  }
  const validationErr = validateSmtpParams(params, lang);
  if (validationErr) {
    return { ok: false, message: validationErr };
  }

  const transporter = createSmtpTransporter(params);
  try {
    await transporter.verify();
    const from = formatFromIdentity(params.fromEmail || params.user, params.fromName);
    const info = await transporter.sendMail({
      from,
      to: cleanRecipient,
      subject: tf(
        lang,
        "Custom SMTP server verification - Chrono",
        "Verifica server SMTP personalizzato - Chrono"
      ),
      text: [
        tf(
          lang,
          "This email confirms that the custom SMTP server is configured and working on Chrono.",
          "Questa email conferma che il server SMTP personalizzato è configurato e funzionante su Chrono."
        ),
        "",
        `Host: ${params.host}:${params.port}`,
        tf(lang, "Encryption: {{enc}}", "Crittografia: {{enc}}", {
          enc: params.encryption.toUpperCase(),
        }),
        tf(lang, "Sender: {{from}}", "Mittente: {{from}}", { from }),
      ].join("\n"),
    });
    return {
      ok: true,
      message: tf(
        lang,
        "Test email sent to {{recipient}}.",
        "Email di test inviata a {{recipient}}.",
        { recipient: cleanRecipient }
      ),
      details: { messageId: info.messageId },
    };
  } catch (err) {
    return {
      ok: false,
      message: formatSmtpErrorMessage(err, params.host, params.port, lang),
    };
  } finally {
    transporter.close();
  }
}

export function getEnvFallbackSmtpParams(): SmtpTransportParams | null {
  const pass = getRuntimeEnv("SMTP_PASS");
  if (!pass) return null;

  const host = sanitizeHeaderText(getRuntimeEnv("SMTP_HOST") || "smtp.resend.com", 253);
  const rawPort = Number(getRuntimeEnv("SMTP_PORT") || 465);
  const encryption = normalizeSmtpEncryption(getRuntimeEnv("SMTP_ENCRYPTION"), rawPort);
  const port = normalizeSmtpPort(rawPort, encryption);
  const user = sanitizeHeaderText(getRuntimeEnv("SMTP_USER") || "resend", 200);
  const rejectUnauthorized = normalizeRejectUnauthorized(
    getRuntimeEnv("SMTP_TLS_REJECT_UNAUTHORIZED")
  );

  return {
    host,
    port,
    encryption,
    user,
    pass,
    fromEmail: sanitizeHeaderText(getRuntimeEnv("SMTP_FROM") || "", 180) || undefined,
    rejectUnauthorized,
  };
}

export async function loadWorkspaceSmtpParams(
  workspaceId?: string | null
): Promise<{ params: SmtpTransportParams; source: "workspace" | "env" } | null> {
  await ensureRuntimeConfigLoaded();
  if (workspaceId) {
    try {
      const supabase = getSupabaseAdmin();
      const { data: conns } = await supabase
        .from("node_connections")
        .select("id, provider, config, status")
        .eq("workspace_id", workspaceId)
        .in("provider", ["smtp", "gmail"])
        .eq("status", "active")
        .order("updated_at", { ascending: false });

      const ordered = (conns || []).sort((a, b) => {
        if (a.provider === b.provider) return 0;
        return a.provider === "smtp" ? -1 : 1;
      });

      for (const conn of ordered) {
        const cfg = (conn.config && typeof conn.config === "object" ? conn.config : {}) as Record<
          string,
          unknown
        >;
        const host = sanitizeHeaderText(cfg.smtpHost, 253);
        if (!host) continue;

        const { data: secretRow } = await supabase
          .from("node_connection_secrets")
          .select("credentials_encrypted")
          .eq("connection_id", conn.id)
          .eq("workspace_id", workspaceId)
          .maybeSingle();

        const creds = secretRow?.credentials_encrypted
          ? decryptSecrets(secretRow.credentials_encrypted)
          : {};

        if (!creds.smtpPass && !creds.smtpUser) continue;

        const rawPort = Number(cfg.smtpPort || 587);
        const encryption = normalizeSmtpEncryption(cfg.encryption, rawPort);
        const port = normalizeSmtpPort(rawPort, encryption);

        return {
          source: "workspace",
          params: {
            host,
            port,
            encryption,
            user: sanitizeHeaderText(creds.smtpUser || "", 200),
            pass: creds.smtpPass || "",
            fromEmail: sanitizeHeaderText(cfg.fromEmail, 180) || creds.smtpUser || undefined,
            fromName: sanitizeHeaderText(cfg.fromName, 100) || undefined,
            rejectUnauthorized: normalizeRejectUnauthorized(cfg.rejectUnauthorized),
          },
        };
      }
    } catch (err) {
      console.warn("[SMTP] Fallback to env after workspace lookup error:", err);
    }
  }

  const envParams = getEnvFallbackSmtpParams();
  if (!envParams) return null;
  return { source: "env", params: envParams };
}
