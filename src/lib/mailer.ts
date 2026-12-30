import { type SendMailOptions } from "nodemailer";
import path from "path";
import fs from "fs";
import { getRuntimeLanguage, pickLang, tf, type SupportedLanguage } from "@/i18n/translator";
import {
  createSmtpTransporter,
  formatFromIdentity,
  loadWorkspaceSmtpParams,
} from "@/lib/smtpTransport";

export interface WorkspaceInviteEmailParams {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
  workspaceId?: string | null;
  lang?: SupportedLanguage;
}

export interface PasswordRecoveryEmailParams {
  to: string;
  resetUrl: string;
  workspaceId?: string | null;
  lang?: SupportedLanguage;
}

export interface WelcomeEmailParams {
  to: string;
  name?: string;
  siteUrl?: string;
  workspaceId?: string | null;
  lang?: SupportedLanguage;
}

export interface EmailRenderOptions {
  isWebPreview?: boolean;
  logoUrl?: string;
  footerLogoUrl?: string;
  shieldIconUrl?: string;
  badgeIconUrl?: string;
  lang?: SupportedLanguage;
}

function resolveEmailLang(
  paramLang?: SupportedLanguage,
  optionLang?: SupportedLanguage
): SupportedLanguage {
  return paramLang || optionLang || getRuntimeLanguage();
}

async function resolveMailDelivery(workspaceId?: string | null) {
  const loaded = await loadWorkspaceSmtpParams(workspaceId);
  if (!loaded) return null;
  const { params } = loaded;
  return {
    transporter: createSmtpTransporter(params),
    from: formatFromIdentity(params.fromEmail || params.user, params.fromName),
  };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRole(role: string, lang: SupportedLanguage): string {
  const normalized = (role || "").toLowerCase().trim();
  switch (normalized) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin";
    case "guest":
      return pickLang(lang, "Guest", "Ospite");
    case "member":
    default:
      return pickLang(lang, "Member", "Associato");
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
  const fontPrefix = isWebPreview ? "/fonts" : `${(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "")}/fonts`;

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

function renderEmailFooter(
  userEmail: string,
  footerLogoSrc: string,
  lang: SupportedLanguage,
  siteUrl?: string
): string {
  const currentYear = new Date().getFullYear();
  const sampleEmail = pickLang(lang, "user@domain.com", "utente@dominio.it");
  const emailEscaped = escapeHtml(userEmail || sampleEmail);
  const resolvedSite = (siteUrl || process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  const sentToNotice = tf(
    lang,
    'Message sent to <span style="color:#09090b;font-weight:500;">{{email}}</span> for your Chrono account. If you did not request this action, you can ignore this email without any changes to your profile.',
    'Messaggio inviato a <span style="color:#09090b;font-weight:500;">{{email}}</span> per il tuo account Chrono. Se non hai richiesto questa operazione, puoi ignorare l\'email senza alcuna modifica al profilo.',
    { email: emailEscaped }
  );
  const helpLabel = tf(lang, "Help Center", "Centro assistenza");
  const prefsLabel = tf(lang, "Notification preferences", "Preferenze notifiche");
  const linksMarkup = resolvedSite
    ? `<p style="margin:0;font-size:11px;line-height:17px;">
            <a href="${escapeHtml(resolvedSite)}/resources" target="_blank" style="color:#18181b;text-decoration:underline;margin-right:12px;">${helpLabel}</a>
            <a href="${escapeHtml(resolvedSite)}/privacy" target="_blank" style="color:#18181b;text-decoration:underline;margin-right:12px;">Privacy</a>
            <a href="${escapeHtml(resolvedSite)}/settings/preferences" target="_blank" style="color:#18181b;text-decoration:underline;">${prefsLabel}</a>
          </p>`
    : "";

  return `
    <table role="presentation" class="gmail-section" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td class="gmail-left">
          <p class="gmail-address" style="margin:0 0 8px;font-size:11px;line-height:17px;color:#71717a;">
            ${sentToNotice}
          </p>
          <p class="gmail-address" style="margin:0 0 10px;font-size:11px;line-height:17px;color:#71717a;">
            &copy; ${currentYear} Chrono
          </p>
          ${linksMarkup}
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
  const lang = resolveEmailLang(params.lang, options?.lang);
  const workspaceName = escapeHtml(params.workspaceName);
  const inviterName = escapeHtml(params.inviterName);
  const roleLabel = formatRole(params.role, lang);
  const inviteUrl = params.inviteUrl;

  const subject = tf(
    lang,
    "Invitation to {{workspace}} on Chrono ({{role}})",
    "Invito a {{workspace}} su Chrono ({{role}})",
    { workspace: params.workspaceName, role: roleLabel }
  );
  const preheader = tf(
    lang,
    "{{inviter}} invited you to the {{workspace}} workspace.",
    "{{inviter}} ti ha invitato nel workspace {{workspace}}.",
    { inviter: params.inviterName, workspace: params.workspaceName }
  );

  const logoSrc = options?.logoUrl || (options?.isWebPreview ? "/chrono-logo-black.png" : "cid:chrono-logo");
  const footerLogoSrc = options?.footerLogoUrl || (options?.isWebPreview ? "/email-footer-logo.png" : "cid:chrono-footer-logo");
  const shieldIconSrc = options?.shieldIconUrl || (options?.isWebPreview ? "/email-shield.png" : "cid:email-shield");
  const currentYear = new Date().getFullYear();

  const text = [
    tf(lang, "Join {{workspace}}", "Partecipa a {{workspace}}", { workspace: params.workspaceName }),
    ``,
    tf(lang, "Hello,", "Ciao,"),
    tf(
      lang,
      "{{inviter}} invited you to collaborate in the {{workspace}} workspace as {{role}}. You will have access to projects, issues, and roadmaps.",
      "{{inviter}} ti ha invitato a collaborare nel workspace {{workspace}} con ruolo {{role}}. Avrai accesso a progetti, issue e roadmap.",
      { inviter: params.inviterName, workspace: params.workspaceName, role: roleLabel }
    ),
    ``,
    `Workspace: ${params.workspaceName}`,
    tf(lang, "Assigned role: {{role}}", "Ruolo assegnato: {{role}}", { role: roleLabel }),
    tf(lang, "Expiration: 7 days", "Scadenza: 7 giorni"),
    ``,
    tf(lang, "Accept invitation:", "Accetta invito:"),
    inviteUrl,
    ``,
    tf(
      lang,
      "This link is intended for {{email}} and expires in 7 days. Do not share this message.",
      "Questo link è destinato a {{email}} e scade tra 7 giorni. Non condividere questo messaggio.",
      { email: params.to }
    ),
    ``,
    `© ${currentYear} Chrono`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="${lang}">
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

              <h1 class="title">${tf(lang, "Join {{workspace}}", "Partecipa a {{workspace}}", { workspace: workspaceName })}</h1>
              <p class="subtitle">${tf(lang, "Shared workspace invitation", "Invito al workspace condiviso")}</p>

              <div class="body-copy">
                <p>${tf(lang, "Hello,", "Ciao,")}</p>
                <p>
                  ${tf(
                    lang,
                    '{{inviter}} invited you to collaborate in the {{workspace}} workspace as <strong style="color:#09090b;">{{role}}</strong>, with visibility over projects, issues, and roadmaps.',
                    '{{inviter}} ti ha invitato a collaborare nel workspace {{workspace}} come <strong style="color:#09090b;">{{role}}</strong>, con visibilità su progetti, issue e roadmap.',
                    { inviter: inviterName, workspace: workspaceName, role: roleLabel }
                  )}
                </p>
              </div>

              <table role="presentation" class="meta-card" cellpadding="0" cellspacing="0" border="0">
                <tr class="meta-row">
                  <td class="meta-label">Workspace</td>
                  <td class="meta-value">${workspaceName}</td>
                </tr>
                <tr class="meta-row">
                  <td class="meta-label">${tf(lang, "Assigned role", "Ruolo assegnato")}</td>
                  <td class="meta-value">${roleLabel}</td>
                </tr>
                <tr class="meta-row-last">
                  <td class="meta-label">${tf(lang, "Invite validity", "Validità invito")}</td>
                  <td class="meta-value">${tf(lang, "7 days", "7 giorni")}</td>
                </tr>
              </table>

              <div class="verify-button-wrapper">
                <a href="${escapeHtml(inviteUrl)}" target="_blank" class="verify-button">
                  ${tf(lang, "Accept invitation", "Accetta invito")}
                </a>
              </div>

              <div class="copy-link">
                <p>${tf(lang, "Or copy this link into your browser:", "Oppure copia questo collegamento nel browser:")}</p>
                <div class="verification-url">
                  <a href="${escapeHtml(inviteUrl)}" target="_blank">${escapeHtml(inviteUrl)}</a>
                </div>
              </div>

              <div class="security-box">
                <table role="presentation" class="security-table" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="security-icon">
                      <img src="${escapeHtml(shieldIconSrc)}" alt="${tf(lang, "Security", "Sicurezza")}" width="18" height="18" style="display:block;border:0;" />
                    </td>
                    <td>
                      <p class="security-title">${tf(lang, "Security notice", "Avviso di sicurezza")}</p>
                      <p class="security-text">
                        ${tf(
                          lang,
                          "This link is reserved for {{email}} and expires in 7 days. Do not forward this email to other people.",
                          "Questo link è riservato a {{email}} e scade tra 7 giorni. Non inoltrare questa email ad altre persone.",
                          { email: escapeHtml(params.to) }
                        )}
                      </p>
                    </td>
                  </tr>
                </table>
              </div>

              <div class="divider"></div>
              ${renderEmailFooter(params.to, footerLogoSrc, lang)}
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
  const lang = resolveEmailLang(params.lang, options?.lang);
  const resetUrl = params.resetUrl;
  const subject = tf(
    lang,
    "Reset your Chrono password",
    "Reimposta la password di Chrono"
  );
  const preheader = tf(
    lang,
    "The link to set a new password expires in 24 hours.",
    "Il collegamento per impostare una nuova password scade tra 24 ore."
  );

  const logoSrc = options?.logoUrl || (options?.isWebPreview ? "/chrono-logo-black.png" : "cid:chrono-logo");
  const footerLogoSrc = options?.footerLogoUrl || (options?.isWebPreview ? "/email-footer-logo.png" : "cid:chrono-footer-logo");
  const shieldIconSrc = options?.shieldIconUrl || (options?.isWebPreview ? "/email-shield.png" : "cid:email-shield");
  const currentYear = new Date().getFullYear();

  const text = [
    tf(lang, "Reset your password", "Reimposta la password"),
    ``,
    tf(lang, "Hello,", "Ciao,"),
    tf(
      lang,
      "We received a request to reset the password for your Chrono account. Open the link below to choose a new one.",
      "Abbiamo ricevuto una richiesta per reimpostare la password del tuo account Chrono. Apri il collegamento qui sotto per sceglierne una nuova."
    ),
    ``,
    tf(lang, "Action: Password recovery", "Operazione: Recupero password"),
    tf(lang, "Validity: 24 hours", "Validità: 24 ore"),
    ``,
    tf(lang, "Set new password:", "Imposta nuova password:"),
    resetUrl,
    ``,
    tf(
      lang,
      "This link expires in 24 hours. If you did not request a password reset, you can ignore this email without any changes to your account.",
      "Il collegamento scade tra 24 ore. Se non hai richiesto il recupero, puoi ignorare questa email senza alcuna modifica al tuo account."
    ),
    ``,
    `© ${currentYear} Chrono`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="${lang}">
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

              <h1 class="title">${tf(lang, "Reset your password", "Reimposta la tua password")}</h1>
              <p class="subtitle">${tf(lang, "Access verification request", "Richiesta di verifica accesso")}</p>

              <div class="body-copy">
                <p>${tf(lang, "Hello,", "Ciao,")}</p>
                <p>
                  ${tf(
                    lang,
                    "We received a password reset request for your Chrono account. Use the button below to set a new access password.",
                    "Abbiamo ricevuto una richiesta di reimpostazione della password per il tuo account Chrono. Usa il pulsante qui sotto per impostare una nuova chiave di accesso."
                  )}
                </p>
              </div>

              <table role="presentation" class="meta-card" cellpadding="0" cellspacing="0" border="0">
                <tr class="meta-row">
                  <td class="meta-label">${tf(lang, "Action", "Operazione")}</td>
                  <td class="meta-value">${tf(lang, "Password recovery", "Recupero password")}</td>
                </tr>
                <tr class="meta-row-last">
                  <td class="meta-label">${tf(lang, "Link expiration", "Scadenza link")}</td>
                  <td class="meta-value">${tf(lang, "24 hours", "24 ore")}</td>
                </tr>
              </table>

              <div class="verify-button-wrapper">
                <a href="${escapeHtml(resetUrl)}" target="_blank" class="verify-button">
                  ${tf(lang, "Set new password", "Imposta nuova password")}
                </a>
              </div>

              <div class="copy-link">
                <p>${tf(lang, "Or copy this link into your browser:", "Oppure copia questo collegamento nel browser:")}</p>
                <div class="verification-url">
                  <a href="${escapeHtml(resetUrl)}" target="_blank">${escapeHtml(resetUrl)}</a>
                </div>
              </div>

              <div class="security-box">
                <table role="presentation" class="security-table" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="security-icon">
                      <img src="${escapeHtml(shieldIconSrc)}" alt="${tf(lang, "Security", "Sicurezza")}" width="18" height="18" style="display:block;border:0;" />
                    </td>
                    <td>
                      <p class="security-title">${tf(lang, "Security notice", "Avviso di sicurezza")}</p>
                      <p class="security-text">
                        ${tf(
                          lang,
                          "This recovery link expires in 24 hours. Do not forward this email to other people.",
                          "Il link di recupero scade tra 24 ore. Non inoltrare questa email ad altre persone."
                        )}
                      </p>
                    </td>
                  </tr>
                </table>
              </div>

              <div class="divider"></div>
              ${renderEmailFooter(params.to, footerLogoSrc, lang)}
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
  const lang = resolveEmailLang(params.lang, options?.lang);
  const displayName = params.name ? escapeHtml(params.name) : "";
  const siteUrl = params.siteUrl || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const subject = params.name
    ? tf(lang, "Chrono account active ({{name}})", "Account Chrono attivo ({{name}})", {
        name: params.name,
      })
    : tf(lang, "Chrono account active", "Account Chrono attivo");
  const preheader = tf(lang, "Your Chrono workspace is ready.", "Il tuo workspace Chrono è pronto.");

  const logoSrc = options?.logoUrl || (options?.isWebPreview ? "/chrono-logo-black.png" : "cid:chrono-logo");
  const footerLogoSrc = options?.footerLogoUrl || (options?.isWebPreview ? "/email-footer-logo.png" : "cid:chrono-footer-logo");
  const shieldIconSrc = options?.shieldIconUrl || (options?.isWebPreview ? "/email-shield.png" : "cid:email-shield");
  const currentYear = new Date().getFullYear();

  const text = [
    tf(lang, "Chrono workspace active", "Workspace Chrono attivo"),
    ``,
    displayName
      ? tf(lang, "Hello {{name}},", "Ciao {{name}},", { name: params.name || "" })
      : tf(lang, "Hello,", "Ciao,"),
    tf(
      lang,
      "Your Chrono account is configured. You can now organize projects, manage issues, and follow the team timeline.",
      "Il tuo account Chrono è configurato. Puoi ora organizzare progetti, gestire issue e seguire la timeline del team."
    ),
    ``,
    tf(lang, "Account status: Active", "Stato account: Attivo"),
    tf(lang, "Modules: Projects, Issues, Timeline, Agent", "Moduli: Progetti, Issue, Timeline, Agent"),
    ``,
    tf(lang, "Open Chrono:", "Apri Chrono:"),
    siteUrl,
    ``,
    `© ${currentYear} Chrono`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="${lang}">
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

              <h1 class="title">${tf(lang, "Workspace configured", "Workspace configurato")}</h1>
              <p class="subtitle">${tf(lang, "Active access to Chrono", "Accesso attivo al sistema Chrono")}</p>

              <div class="body-copy">
                <p>${displayName ? tf(lang, "Hello {{name}},", "Ciao {{name}},", { name: displayName }) : tf(lang, "Hello,", "Ciao,")}</p>
                <p>
                  ${tf(
                    lang,
                    "Your Chrono account is active. You can immediately create projects, assign issues, and track workspace milestones.",
                    "Il tuo account Chrono è attivo. Da subito puoi creare progetti, assegnare issue e monitorare le milestone del workspace."
                  )}
                </p>
              </div>

              <table role="presentation" class="meta-card" cellpadding="0" cellspacing="0" border="0">
                <tr class="meta-row">
                  <td class="meta-label">${tf(lang, "Account status", "Stato account")}</td>
                  <td class="meta-value">${tf(lang, "Active", "Attivo")}</td>
                </tr>
                <tr class="meta-row-last">
                  <td class="meta-label">${tf(lang, "Included modules", "Moduli inclusi")}</td>
                  <td class="meta-value">${tf(lang, "Projects, Issues, Timeline, Agent", "Progetti, Issue, Timeline, Agent")}</td>
                </tr>
              </table>

              <div class="verify-button-wrapper">
                <a href="${escapeHtml(siteUrl)}" target="_blank" class="verify-button">
                  ${tf(lang, "Open Chrono", "Apri Chrono")}
                </a>
              </div>

              <div class="copy-link">
                <p>${tf(lang, "Or open this link in your browser:", "Oppure apri questo collegamento nel browser:")}</p>
                <div class="verification-url">
                  <a href="${escapeHtml(siteUrl)}" target="_blank">${escapeHtml(siteUrl)}</a>
                </div>
              </div>

              <div class="security-box">
                <table role="presentation" class="security-table" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="security-icon">
                      <img src="${escapeHtml(shieldIconSrc)}" alt="${tf(lang, "Security", "Sicurezza")}" width="18" height="18" style="display:block;border:0;" />
                    </td>
                    <td>
                      <p class="security-title">${tf(lang, "Security notice", "Avviso di sicurezza")}</p>
                      <p class="security-text">
                        ${tf(
                          lang,
                          "Your profile uses protected authentication. If you do not recognize this registration, contact support.",
                          "Il tuo profilo utilizza autenticazione protetta. Se non riconosci questa registrazione, contatta il supporto."
                        )}
                      </p>
                    </td>
                  </tr>
                </table>
              </div>

              <div class="divider"></div>
              ${renderEmailFooter(params.to, footerLogoSrc, lang)}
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
  const lang = params.lang || getRuntimeLanguage();
  const delivery = await resolveMailDelivery(params.workspaceId);
  if (!delivery) {
    return {
      sent: false,
      error: tf(lang, "No SMTP server configured on the server.", "Nessun server SMTP configurato sul server."),
    };
  }

  const { subject, text, html } = renderWorkspaceInviteEmailHtml(params, { isWebPreview: false, lang });

  try {
    await delivery.transporter.sendMail({
      from: delivery.from,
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
  } finally {
    delivery.transporter.close();
  }
}

export async function sendPasswordRecoveryEmail(
  params: PasswordRecoveryEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const lang = params.lang || getRuntimeLanguage();
  const delivery = await resolveMailDelivery(params.workspaceId);
  if (!delivery) {
    return {
      sent: false,
      error: tf(lang, "No SMTP server configured on the server.", "Nessun server SMTP configurato sul server."),
    };
  }

  const { subject, text, html } = renderPasswordRecoveryEmailHtml(params, { isWebPreview: false, lang });

  try {
    await delivery.transporter.sendMail({
      from: delivery.from,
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
  } finally {
    delivery.transporter.close();
  }
}

export async function sendWelcomeEmail(
  params: WelcomeEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const lang = params.lang || getRuntimeLanguage();
  const delivery = await resolveMailDelivery(params.workspaceId);
  if (!delivery) {
    return {
      sent: false,
      error: tf(lang, "No SMTP server configured on the server.", "Nessun server SMTP configurato sul server."),
    };
  }

  const { subject, text, html } = renderWelcomeEmailHtml(params, { isWebPreview: false, lang });

  try {
    await delivery.transporter.sendMail({
      from: delivery.from,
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
  } finally {
    delivery.transporter.close();
  }
}
