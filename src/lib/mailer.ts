import nodemailer, { type SendMailOptions } from "nodemailer";
import path from "path";
import fs from "fs";

export interface WorkspaceInviteEmailParams {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}

export interface PasswordRecoveryEmailParams {
  to: string;
  resetUrl: string;
}

export interface WelcomeEmailParams {
  to: string;
  name?: string;
  siteUrl?: string;
}

export interface EmailRenderOptions {
  isWebPreview?: boolean;
  logoUrl?: string;
  footerLogoUrl?: string;
  shieldIconUrl?: string;
  badgeIconUrl?: string;
}

function getTransporter() {
  const host = process.env.SMTP_HOST || "smtp.resend.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER || "resend";
  const pass = process.env.SMTP_PASS;

  if (!pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
}

function getFromAddress() {
  const rawFrom = process.env.SMTP_FROM || "Chrono <chrono@cristianobleve.com>";
  if (rawFrom.includes("<") && rawFrom.includes(">")) {
    return rawFrom;
  }
  const parts = rawFrom.trim().split(/\s+/);
  const emailPart = parts.find((p) => p.includes("@"));
  if (emailPart && parts.length > 1) {
    const namePart = parts.filter((p) => p !== emailPart).join(" ");
    return `${namePart} <${emailPart}>`;
  }
  return rawFrom;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRole(role: string): string {
  const normalized = (role || "").toLowerCase().trim();
  switch (normalized) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin";
    case "guest":
      return "Ospite";
    case "member":
    default:
      return "Associato";
  }
}

function getEmailAttachments(type: "invite" | "recovery" | "welcome"): SendMailOptions["attachments"] {
  const publicDir = path.join(process.cwd(), "public");
  const attachments: NonNullable<SendMailOptions["attachments"]> = [];

  // Main Chrono Logo
  const mainLogo = path.join(publicDir, "chrono-logo-black.png");
  if (fs.existsSync(mainLogo)) {
    attachments.push({
      filename: "chrono-logo.png",
      content: fs.readFileSync(mainLogo),
      cid: "chrono-logo",
      contentType: "image/png",
    });
  }

  // Footer Logo (square)
  const footerLogo = path.join(publicDir, "email-footer-logo.png");
  if (fs.existsSync(footerLogo)) {
    attachments.push({
      filename: "chrono-footer-logo.png",
      content: fs.readFileSync(footerLogo),
      cid: "chrono-footer-logo",
      contentType: "image/png",
    });
  }

  // Shield Icon
  const shieldIcon = path.join(publicDir, "email-shield.png");
  if (fs.existsSync(shieldIcon)) {
    attachments.push({
      filename: "email-shield.png",
      content: fs.readFileSync(shieldIcon),
      cid: "email-shield",
      contentType: "image/png",
    });
  }

  // Type specific badge metadata asset if needed by legacy clients
  const badgeMap: Record<string, string> = {
    invite: "email-rocket.png",
    welcome: "email-sparkles.png",
    recovery: "email-key.png",
  };
  const badgeFile = badgeMap[type];
  if (badgeFile) {
    const badgePath = path.join(publicDir, badgeFile);
    if (fs.existsSync(badgePath)) {
      attachments.push({
        filename: badgeFile,
        content: fs.readFileSync(badgePath),
        cid: "email-badge",
        contentType: "image/png",
      });
    }
  }

  return attachments;
}

function getBaseStyles(isWebPreview = false): string {
  const fontPrefix = isWebPreview ? "/fonts" : "https://chrono.cristianobleve.com/fonts";

  return `
    @font-face {
      font-family: 'Söhne';
      src: url('${fontPrefix}/TestS%C3%B6hne-Buch.otf') format('opentype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Söhne';
      src: url('${fontPrefix}/TestS%C3%B6hne-Halbfett.otf') format('opentype');
      font-weight: 600;
      font-style: normal;
    }
    @font-face {
      font-family: 'Inter Display';
      src: url('${fontPrefix}/InterDisplay-Regular.woff2') format('woff2');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Inter Display';
      src: url('${fontPrefix}/InterDisplay-SemiBold.woff2') format('woff2');
      font-weight: 600;
      font-style: normal;
    }

    body, table, td, p, a, span {
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
      font-family: 'Söhne', 'Inter Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      margin: 0;
      padding: 0;
      width: 100% !important;
      background-color: #f4f4f5;
      color: #18181b;
    }
    table {
      border-spacing: 0;
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    img {
      -ms-interpolation-mode: bicubic;
      border: 0;
      outline: none;
      text-decoration: none;
      display: block;
      max-width: 100%;
    }
    a {
      color: inherit;
    }

    .email-wrapper {
      width: 100%;
      background-color: #f4f4f5;
      padding: 28px 16px;
    }

    .email-container {
      width: 100%;
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid #e4e4e7;
    }

    .content {
      padding: 36px 34px 30px 34px;
    }

    .brand {
      padding-bottom: 24px;
      border-bottom: 1px solid #f4f4f5;
      margin-bottom: 26px;
    }

    .brand-logo {
      width: 122px;
      height: 21px;
      display: block;
    }

    .title {
      margin: 0;
      font-family: 'Söhne', 'Inter Display', sans-serif;
      text-align: left;
      font-size: 22px;
      line-height: 28px;
      font-weight: 700;
      color: #09090b;
      letter-spacing: -0.025em;
    }

    .subtitle {
      margin: 6px 0 0;
      text-align: left;
      font-size: 13px;
      line-height: 20px;
      color: #52525b;
    }

    .body-copy {
      padding-top: 22px;
    }

    .body-copy p {
      margin: 0 0 14px;
      font-size: 14px;
      line-height: 22px;
      color: #27272a;
    }

    .meta-card {
      width: 100%;
      background-color: #fafafa;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      margin: 18px 0 24px;
    }

    .meta-row td {
      padding: 10px 14px;
      font-size: 13px;
      line-height: 18px;
      border-bottom: 1px solid #e4e4e7;
    }

    .meta-row-last td {
      padding: 10px 14px;
      font-size: 13px;
      line-height: 18px;
    }

    .meta-label {
      color: #71717a;
      width: 42%;
    }

    .meta-value {
      color: #09090b;
      font-weight: 600;
      text-align: right;
    }

    .verify-button-wrapper {
      text-align: left;
      padding: 0 0 22px;
    }

    .verify-button {
      display: inline-block;
      background-color: #09090b;
      color: #ffffff !important;
      text-decoration: none;
      font-size: 13px;
      line-height: 18px;
      font-weight: 600;
      padding: 12px 24px;
      border-radius: 8px;
      letter-spacing: -0.01em;
    }

    .copy-link {
      text-align: left;
      padding: 0 0 24px;
    }

    .copy-link p {
      margin: 0 0 6px;
      font-size: 12px;
      line-height: 18px;
      color: #71717a;
    }

    .verification-url {
      font-size: 12px;
      line-height: 18px;
      color: #18181b;
      word-break: break-all;
    }

    .verification-url a {
      color: #18181b;
      text-decoration: underline;
    }

    .security-box {
      background-color: #fafafa;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      padding: 14px 16px;
    }

    .security-table {
      width: 100%;
    }

    .security-icon {
      width: 20px;
      vertical-align: top;
      padding-right: 12px;
      padding-top: 2px;
    }

    .security-title {
      margin: 0 0 3px;
      font-size: 12px;
      line-height: 17px;
      font-weight: 600;
      color: #09090b;
    }

    .security-text {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: #52525b;
    }

    .divider {
      height: 1px;
      background-color: #e4e4e7;
      margin: 26px 0 22px;
    }

    .gmail-section {
      width: 100%;
    }

    .gmail-left {
      width: 80%;
      vertical-align: top;
      padding-right: 16px;
    }

    .gmail-right {
      width: 20%;
      vertical-align: middle;
      text-align: right;
    }

    .gmail-address {
      margin: 0;
      font-size: 11px;
      line-height: 17px;
      color: #71717a;
    }

    .chrono-footer-logo {
      width: 40px;
      height: 40px;
      border-radius: 9px;
      margin-left: auto;
      display: inline-block;
    }

    @media only screen and (max-width: 600px) {
      .email-wrapper {
        padding: 16px 8px !important;
      }
      .content {
        padding: 26px 20px 22px 20px !important;
      }
      .title {
        font-size: 20px !important;
      }
      .gmail-left,
      .gmail-right {
        display: block !important;
        width: 100% !important;
        padding: 0 !important;
      }
      .gmail-right {
        padding-top: 14px !important;
        text-align: left !important;
      }
      .chrono-footer-logo {
        margin-left: 0 !important;
      }
    }
  `;
}

function renderEmailFooter(userEmail: string, footerLogoSrc: string): string {
  const currentYear = new Date().getFullYear();
  const emailEscaped = escapeHtml(userEmail || "utente@dominio.it");

  return `
    <table role="presentation" class="gmail-section" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td class="gmail-left">
          <p class="gmail-address" style="margin:0 0 8px;font-size:11px;line-height:17px;color:#71717a;">
            Messaggio inviato a <span style="color:#09090b;font-weight:500;">${emailEscaped}</span> per il tuo account Chrono.
            Se non hai richiesto questa operazione, puoi ignorare l'email senza alcuna modifica al profilo.
          </p>
          <p class="gmail-address" style="margin:0 0 10px;font-size:11px;line-height:17px;color:#71717a;">
            &copy; ${currentYear} Chrono, <a href="https://cristianobleve.com" target="_blank" style="color:#52525b;text-decoration:none;font-weight:500;">cristianobleve.com</a>
          </p>
          <p style="margin:0;font-size:11px;line-height:17px;">
            <a href="https://chrono.cristianobleve.com/resources" target="_blank" style="color:#18181b;text-decoration:underline;margin-right:12px;">Centro assistenza</a>
            <a href="https://chrono.cristianobleve.com/privacy" target="_blank" style="color:#18181b;text-decoration:underline;margin-right:12px;">Privacy</a>
            <a href="https://chrono.cristianobleve.com/settings/preferences" target="_blank" style="color:#18181b;text-decoration:underline;">Preferenze notifiche</a>
          </p>
        </td>
        <td class="gmail-right">
          <img
            src="${escapeHtml(footerLogoSrc)}"
            alt="Chrono"
            class="chrono-footer-logo"
            width="40"
            height="40"
            style="width:40px;height:40px;border-radius:9px;display:inline-block;"
          />
        </td>
      </tr>
    </table>
  `;
}

export function renderWorkspaceInviteEmailHtml(
  params: WorkspaceInviteEmailParams,
  options?: EmailRenderOptions
): {
  subject: string;
  text: string;
  html: string;
} {
  const workspaceName = escapeHtml(params.workspaceName);
  const inviterName = escapeHtml(params.inviterName);
  const roleLabel = formatRole(params.role);
  const inviteUrl = params.inviteUrl;

  const subject = `Invito a ${params.workspaceName} su Chrono (${roleLabel})`;
  const preheader = `${params.inviterName} ti ha invitato nel workspace ${params.workspaceName}.`;

  const logoSrc = options?.logoUrl || (options?.isWebPreview ? "/chrono-logo-black.png" : "cid:chrono-logo");
  const footerLogoSrc = options?.footerLogoUrl || (options?.isWebPreview ? "/email-footer-logo.png" : "cid:chrono-footer-logo");
  const shieldIconSrc = options?.shieldIconUrl || (options?.isWebPreview ? "/email-shield.png" : "cid:email-shield");
  const currentYear = new Date().getFullYear();

  const text = [
    `Partecipa a ${params.workspaceName}`,
    ``,
    `Ciao,`,
    `${params.inviterName} ti ha invitato a collaborare nel workspace ${params.workspaceName} con ruolo ${roleLabel}. Avrai accesso a progetti, issue e roadmap.`,
    ``,
    `Workspace: ${params.workspaceName}`,
    `Ruolo assegnato: ${roleLabel}`,
    `Scadenza: 7 giorni`,
    ``,
    `Accetta invito:`,
    inviteUrl,
    ``,
    `Questo link è destinato a ${params.to} e scade tra 7 giorni. Non condividere questo messaggio.`,
    ``,
    `© ${currentYear} Chrono, cristianobleve.com.`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${escapeHtml(subject)}</title>
  <style>
    ${getBaseStyles(Boolean(options?.isWebPreview))}
  </style>
</head>
<body>
  <div style="display:none;font-size:1px;color:#f4f4f5;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td class="email-wrapper">
        <table role="presentation" class="email-container" width="100%" cellpadding="0" cellspacing="0" border="0" align="center">
          <tr>
            <td class="content">
              <div class="brand">
                <img src="${escapeHtml(logoSrc)}" alt="Chrono" class="brand-logo" width="122" height="21">
              </div>

              <h1 class="title">Partecipa a ${workspaceName}</h1>
              <p class="subtitle">Invito al workspace condiviso</p>

              <div class="body-copy">
                <p>Ciao,</p>
                <p>
                  ${inviterName} ti ha invitato a collaborare nel workspace ${workspaceName} come <strong style="color:#09090b;">${roleLabel}</strong>, con visibilità su progetti, issue e roadmap.
                </p>
              </div>

              <table role="presentation" class="meta-card" cellpadding="0" cellspacing="0" border="0">
                <tr class="meta-row">
                  <td class="meta-label">Workspace</td>
                  <td class="meta-value">${workspaceName}</td>
                </tr>
                <tr class="meta-row">
                  <td class="meta-label">Ruolo assegnato</td>
                  <td class="meta-value">${roleLabel}</td>
                </tr>
                <tr class="meta-row-last">
                  <td class="meta-label">Validità invito</td>
                  <td class="meta-value">7 giorni</td>
                </tr>
              </table>

              <div class="verify-button-wrapper">
                <a href="${escapeHtml(inviteUrl)}" target="_blank" class="verify-button">
                  Accetta invito
                </a>
              </div>

              <div class="copy-link">
                <p>Oppure copia questo collegamento nel browser:</p>
                <div class="verification-url">
                  <a href="${escapeHtml(inviteUrl)}" target="_blank">${escapeHtml(inviteUrl)}</a>
                </div>
              </div>

              <div class="security-box">
                <table role="presentation" class="security-table" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="security-icon">
                      <img src="${escapeHtml(shieldIconSrc)}" alt="Sicurezza" width="18" height="18" style="display:block;border:0;" />
                    </td>
                    <td>
                      <p class="security-title">Avviso di sicurezza</p>
                      <p class="security-text">
                        Questo link è riservato a ${escapeHtml(params.to)} e scade tra 7 giorni. Non inoltrare questa email ad altre persone.
                      </p>
                    </td>
                  </tr>
                </table>
              </div>

              <div class="divider"></div>
              ${renderEmailFooter(params.to, footerLogoSrc)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export function renderPasswordRecoveryEmailHtml(
  params: PasswordRecoveryEmailParams,
  options?: EmailRenderOptions
): {
  subject: string;
  text: string;
  html: string;
} {
  const resetUrl = params.resetUrl;
  const subject = "Reimposta la password di Chrono";
  const preheader = "Il collegamento per impostare una nuova password scade tra 24 ore.";

  const logoSrc = options?.logoUrl || (options?.isWebPreview ? "/chrono-logo-black.png" : "cid:chrono-logo");
  const footerLogoSrc = options?.footerLogoUrl || (options?.isWebPreview ? "/email-footer-logo.png" : "cid:chrono-footer-logo");
  const shieldIconSrc = options?.shieldIconUrl || (options?.isWebPreview ? "/email-shield.png" : "cid:email-shield");
  const currentYear = new Date().getFullYear();

  const text = [
    `Reimposta la password`,
    ``,
    `Ciao,`,
    `Abbiamo ricevuto una richiesta per reimpostare la password del tuo account Chrono. Apri il collegamento qui sotto per sceglierne una nuova.`,
    ``,
    `Operazione: Recupero password`,
    `Validità: 24 ore`,
    ``,
    `Imposta nuova password:`,
    resetUrl,
    ``,
    `Il collegamento scade tra 24 ore. Se non hai richiesto il recupero, puoi ignorare questa email senza alcuna modifica al tuo account.`,
    ``,
    `© ${currentYear} Chrono, cristianobleve.com.`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${escapeHtml(subject)}</title>
  <style>
    ${getBaseStyles(Boolean(options?.isWebPreview))}
  </style>
</head>
<body>
  <div style="display:none;font-size:1px;color:#f4f4f5;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td class="email-wrapper">
        <table role="presentation" class="email-container" width="100%" cellpadding="0" cellspacing="0" border="0" align="center">
          <tr>
            <td class="content">
              <div class="brand">
                <img src="${escapeHtml(logoSrc)}" alt="Chrono" class="brand-logo" width="122" height="21">
              </div>

              <h1 class="title">Reimposta la tua password</h1>
              <p class="subtitle">Richiesta di verifica accesso</p>

              <div class="body-copy">
                <p>Ciao,</p>
                <p>
                  Abbiamo ricevuto una richiesta di reimpostazione della password per il tuo account Chrono. Usa il pulsante qui sotto per impostare una nuova chiave di accesso.
                </p>
              </div>

              <table role="presentation" class="meta-card" cellpadding="0" cellspacing="0" border="0">
                <tr class="meta-row">
                  <td class="meta-label">Operazione</td>
                  <td class="meta-value">Recupero password</td>
                </tr>
                <tr class="meta-row-last">
                  <td class="meta-label">Scadenza link</td>
                  <td class="meta-value">24 ore</td>
                </tr>
              </table>

              <div class="verify-button-wrapper">
                <a href="${escapeHtml(resetUrl)}" target="_blank" class="verify-button">
                  Imposta nuova password
                </a>
              </div>

              <div class="copy-link">
                <p>Oppure copia questo collegamento nel browser:</p>
                <div class="verification-url">
                  <a href="${escapeHtml(resetUrl)}" target="_blank">${escapeHtml(resetUrl)}</a>
                </div>
              </div>

              <div class="security-box">
                <table role="presentation" class="security-table" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="security-icon">
                      <img src="${escapeHtml(shieldIconSrc)}" alt="Sicurezza" width="18" height="18" style="display:block;border:0;" />
                    </td>
                    <td>
                      <p class="security-title">Avviso di sicurezza</p>
                      <p class="security-text">
                        Il link di recupero scade tra 24 ore. Non inoltrare questa email ad altre persone.
                      </p>
                    </td>
                  </tr>
                </table>
              </div>

              <div class="divider"></div>
              ${renderEmailFooter(params.to, footerLogoSrc)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export function renderWelcomeEmailHtml(
  params: WelcomeEmailParams,
  options?: EmailRenderOptions
): {
  subject: string;
  text: string;
  html: string;
} {
  const displayName = params.name ? escapeHtml(params.name) : "";
  const siteUrl = params.siteUrl || "https://chrono.cristianobleve.com";
  const subject = params.name ? `Account Chrono attivo (${params.name})` : "Account Chrono attivo";
  const preheader = "Il tuo workspace Chrono è pronto.";

  const logoSrc = options?.logoUrl || (options?.isWebPreview ? "/chrono-logo-black.png" : "cid:chrono-logo");
  const footerLogoSrc = options?.footerLogoUrl || (options?.isWebPreview ? "/email-footer-logo.png" : "cid:chrono-footer-logo");
  const shieldIconSrc = options?.shieldIconUrl || (options?.isWebPreview ? "/email-shield.png" : "cid:email-shield");
  const currentYear = new Date().getFullYear();

  const text = [
    `Workspace Chrono attivo`,
    ``,
    displayName ? `Ciao ${params.name},` : `Ciao,`,
    `Il tuo account Chrono è configurato. Puoi ora organizzare progetti, gestire issue e seguire la timeline del team.`,
    ``,
    `Stato account: Attivo`,
    `Moduli: Progetti, Issue, Timeline, Agent`,
    ``,
    `Apri Chrono:`,
    siteUrl,
    ``,
    `© ${currentYear} Chrono, cristianobleve.com.`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${escapeHtml(subject)}</title>
  <style>
    ${getBaseStyles(Boolean(options?.isWebPreview))}
  </style>
</head>
<body>
  <div style="display:none;font-size:1px;color:#f4f4f5;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td class="email-wrapper">
        <table role="presentation" class="email-container" width="100%" cellpadding="0" cellspacing="0" border="0" align="center">
          <tr>
            <td class="content">
              <div class="brand">
                <img src="${escapeHtml(logoSrc)}" alt="Chrono" class="brand-logo" width="122" height="21">
              </div>

              <h1 class="title">Workspace configurato</h1>
              <p class="subtitle">Accesso attivo al sistema Chrono</p>

              <div class="body-copy">
                <p>${displayName ? `Ciao ${displayName},` : "Ciao,"}</p>
                <p>
                  Il tuo account Chrono è attivo. Da subito puoi creare progetti, assegnare issue e monitorare le milestone del workspace.
                </p>
              </div>

              <table role="presentation" class="meta-card" cellpadding="0" cellspacing="0" border="0">
                <tr class="meta-row">
                  <td class="meta-label">Stato account</td>
                  <td class="meta-value">Attivo</td>
                </tr>
                <tr class="meta-row-last">
                  <td class="meta-label">Moduli inclusi</td>
                  <td class="meta-value">Progetti, Issue, Timeline, Agent</td>
                </tr>
              </table>

              <div class="verify-button-wrapper">
                <a href="${escapeHtml(siteUrl)}" target="_blank" class="verify-button">
                  Apri Chrono
                </a>
              </div>

              <div class="copy-link">
                <p>Oppure apri questo collegamento nel browser:</p>
                <div class="verification-url">
                  <a href="${escapeHtml(siteUrl)}" target="_blank">${escapeHtml(siteUrl)}</a>
                </div>
              </div>

              <div class="security-box">
                <table role="presentation" class="security-table" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="security-icon">
                      <img src="${escapeHtml(shieldIconSrc)}" alt="Sicurezza" width="18" height="18" style="display:block;border:0;" />
                    </td>
                    <td>
                      <p class="security-title">Avviso di sicurezza</p>
                      <p class="security-text">
                        Il tuo profilo utilizza autenticazione protetta. Se non riconosci questa registrazione, contatta il supporto.
                      </p>
                    </td>
                  </tr>
                </table>
              </div>

              <div class="divider"></div>
              ${renderEmailFooter(params.to, footerLogoSrc)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export async function sendWorkspaceInviteEmail(
  params: WorkspaceInviteEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, error: "SMTP_PASS is not configured on the server." };
  }

  const { subject, text, html } = renderWorkspaceInviteEmailHtml(params, { isWebPreview: false });

  try {
    await transporter.sendMail({
      from: getFromAddress(),
      to: params.to,
      subject,
      text,
      html,
      attachments: getEmailAttachments("invite"),
    });
    return { sent: true };
  } catch (err: any) {
    console.error("[Mailer] sendWorkspaceInviteEmail error:", err);
    return { sent: false, error: err?.message || "Failed to send email via SMTP." };
  }
}

export async function sendPasswordRecoveryEmail(
  params: PasswordRecoveryEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, error: "SMTP_PASS is not configured on the server." };
  }

  const { subject, text, html } = renderPasswordRecoveryEmailHtml(params, { isWebPreview: false });

  try {
    await transporter.sendMail({
      from: getFromAddress(),
      to: params.to,
      subject,
      text,
      html,
      attachments: getEmailAttachments("recovery"),
    });
    return { sent: true };
  } catch (err: any) {
    console.error("[Mailer] sendPasswordRecoveryEmail error:", err);
    return { sent: false, error: err?.message || "Failed to send email via SMTP." };
  }
}

export async function sendWelcomeEmail(
  params: WelcomeEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, error: "SMTP_PASS is not configured on the server." };
  }

  const { subject, text, html } = renderWelcomeEmailHtml(params, { isWebPreview: false });

  try {
    await transporter.sendMail({
      from: getFromAddress(),
      to: params.to,
      subject,
      text,
      html,
      attachments: getEmailAttachments("welcome"),
    });
    return { sent: true };
  } catch (err: any) {
    console.error("[Mailer] sendWelcomeEmail error:", err);
    return { sent: false, error: err?.message || "Failed to send email via SMTP." };
  }
}
