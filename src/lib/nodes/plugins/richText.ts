import { trStatic } from "@/i18n/translator";

export type EmailBodyFormat = "plain" | "markdown" | "html";
export type TelegramParseFormat = "plain" | "markdown" | "HTML" | "MarkdownV2";

export function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeLinkUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  return /^(https?:|mailto:|tg:)/i.test(trimmed);
}

function sanitizeHeaderValue(value: string): string {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

function applyInlineMarkdown(
  escapedText: string,
  target: "telegram" | "email"
): string {
  const placeholders: string[] = [];
  const store = (html: string) => {
    const idx = placeholders.length;
    placeholders.push(html);
    return `\u0000RT${idx}\u0000`;
  };

  let out = escapedText.replace(/`([^`\n]+)`/g, (_m, code) =>
    store(
      target === "email"
        ? `<code style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; background: #f4f4f5; padding: 2px 5px; border-radius: 4px; color: #18181b;">${code}</code>`
        : `<code>${code}</code>`
    )
  );

  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label, rawUrl) => {
    if (!isSafeLinkUrl(rawUrl)) return label;
    const safeHref = rawUrl.replace(/"/g, "&quot;");
    return store(
      target === "email"
        ? `<a href="${safeHref}" style="color: #111827; text-decoration: underline;">${label}</a>`
        : `<a href="${safeHref}">${label}</a>`
    );
  });

  const boldOpen = target === "email" ? "<strong>" : "<b>";
  const boldClose = target === "email" ? "</strong>" : "</b>";
  const italicOpen = target === "email" ? "<em>" : "<i>";
  const italicClose = target === "email" ? "</em>" : "</i>";

  out = out.replace(/\*\*(.+?)\*\*/g, `${boldOpen}$1${boldClose}`);
  out = out.replace(/__(.+?)__/g, `${boldOpen}$1${boldClose}`);
  out = out.replace(/~~(.+?)~~/g, "<s>$1</s>");

  out = out.replace(/(^|[^*\w])\*([^*\n]+)\*(?=[^*\w]|$)/g, `$1${italicOpen}$2${italicClose}`);
  out = out.replace(/(^|[^_\w])_([^_\n]+)_(?=[^_\w]|$)/g, `$1${italicOpen}$2${italicClose}`);

  out = out.replace(/\u0000RT(\d+)\u0000/g, (_m, idx) => placeholders[Number(idx)] || "");
  return out;
}

export function markdownToTelegramHtml(markdownText: string): string {
  const source = String(markdownText || "").replace(/\r\n/g, "\n");
  if (!source.trim()) return "";

  const blocks: string[] = [];
  const stashBlock = (html: string) => {
    const idx = blocks.length;
    blocks.push(html);
    return `\u0000BLK${idx}\u0000`;
  };

  const withCodeBlocks = source.replace(
    /```[a-zA-Z0-9_-]*\n([\s\S]*?)```/g,
    (_m, body) => stashBlock(`<pre><code>${escapeHtml(String(body).trimEnd())}</code></pre>`)
  );

  const lines = escapeHtml(withCodeBlocks).split("\n");
  const formattedLines = lines.map((line) => {
    if (line.includes("\u0000BLK")) return line;
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      return `<b>${applyInlineMarkdown(headingMatch[1], "telegram")}</b>`;
    }
    const quoteMatch = line.match(/^&gt;\s?(.*)$/);
    if (quoteMatch) {
      return `<blockquote>${applyInlineMarkdown(quoteMatch[1], "telegram")}</blockquote>`;
    }
    const listMatch = line.match(/^[-*]\s+(.+)$/);
    if (listMatch) {
      return `- ${applyInlineMarkdown(listMatch[1], "telegram")}`;
    }
    return applyInlineMarkdown(line, "telegram");
  });

  return formattedLines
    .join("\n")
    .replace(/\u0000BLK(\d+)\u0000/g, (_m, idx) => blocks[Number(idx)] || "");
}

export function markdownToEmailHtml(markdownText: string): string {
  const source = String(markdownText || "").replace(/\r\n/g, "\n");
  if (!source.trim()) return "";

  const codeBlocks: string[] = [];
  const prepared = source.replace(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/g, (_m, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(
      `<pre style="margin: 12px 0; padding: 12px 14px; background: #14151a; color: #f1f3f5; border-radius: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; line-height: 1.5; overflow-x: auto;"><code>${escapeHtml(
        String(code).trimEnd()
      )}</code></pre>`
    );
    return `\n\u0000EBLK${idx}\u0000\n`;
  });

  const lines = escapeHtml(prepared).split("\n");
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      htmlParts.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      htmlParts.push("</ol>");
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const blockMatch = trimmed.match(/^\u0000EBLK(\d+)\u0000$/);
    if (blockMatch) {
      closeLists();
      htmlParts.push(codeBlocks[Number(blockMatch[1])] || "");
      continue;
    }

    if (!trimmed) {
      closeLists();
      continue;
    }

    const h3 = trimmed.match(/^###\s+(.+)$/);
    if (h3) {
      closeLists();
      htmlParts.push(
        `<h3 style="margin: 16px 0 6px; font-size: 15px; font-weight: 600; color: #111827;">${applyInlineMarkdown(h3[1], "email")}</h3>`
      );
      continue;
    }
    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      closeLists();
      htmlParts.push(
        `<h2 style="margin: 18px 0 8px; font-size: 17px; font-weight: 600; color: #111827;">${applyInlineMarkdown(h2[1], "email")}</h2>`
      );
      continue;
    }
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1) {
      closeLists();
      htmlParts.push(
        `<h1 style="margin: 18px 0 10px; font-size: 20px; font-weight: 700; color: #111827;">${applyInlineMarkdown(h1[1], "email")}</h1>`
      );
      continue;
    }

    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      if (inOl) {
        htmlParts.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push('<ul style="margin: 8px 0 12px; padding-left: 20px;">');
        inUl = true;
      }
      htmlParts.push(
        `<li style="margin: 4px 0;">${applyInlineMarkdown(ulMatch[1], "email")}</li>`
      );
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inUl) {
        htmlParts.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push('<ol style="margin: 8px 0 12px; padding-left: 20px;">');
        inOl = true;
      }
      htmlParts.push(
        `<li style="margin: 4px 0;">${applyInlineMarkdown(olMatch[1], "email")}</li>`
      );
      continue;
    }

    const quoteMatch = trimmed.match(/^&gt;\s?(.*)$/);
    if (quoteMatch) {
      closeLists();
      htmlParts.push(
        `<blockquote style="margin: 10px 0; padding: 6px 12px; border-left: 3px solid #d4d4d8; color: #52525b;">${applyInlineMarkdown(quoteMatch[1], "email")}</blockquote>`
      );
      continue;
    }

    closeLists();
    htmlParts.push(
      `<p style="margin: 0 0 10px; color: #18181b;">${applyInlineMarkdown(trimmed, "email")}</p>`
    );
  }

  closeLists();

  return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #18181b; font-size: 14px; line-height: 1.6;">${htmlParts.join("")}</div>`;
}

export function sanitizeEmailHtml(rawHtml: string): string {
  return String(rawHtml || "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<(iframe|object|embed|form|meta|link)\b[^>]*>/gi, "")
    .replace(/<\/(iframe|object|embed|form)>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|src)\s*=\s*(?:(['"])\s*(?:javascript|vbscript|data):[^'"]*\2|(?:javascript|vbscript|data):[^\s>]+)/gi, "");
}

export function stripMarkupToPlainText(input: string, isHtml = false): string {
  if (!input) return "";
  if (isHtml) {
    return input
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h1|h2|h3|blockquote|pre)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return input
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .trim();
}

export function renderRichEmailPayload(params: {
  body: string;
  format?: string | null;
}): { text: string; html?: string } {
  const fmt = String(params.format || "plain").toLowerCase();
  const raw = String(params.body || "");

  if (fmt === "markdown") {
    return {
      text: stripMarkupToPlainText(raw, false),
      html: markdownToEmailHtml(raw),
    };
  }

  if (fmt === "html") {
    const safeHtml = sanitizeEmailHtml(raw);
    return {
      text: stripMarkupToPlainText(safeHtml, true) || trStatic("Message from Chrono", "Messaggio da Chrono"),
      html: safeHtml,
    };
  }

  return { text: raw };
}

export function encodeBase64UrlEmail(params: {
  from?: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
}): string {
  const encodedSubject = `=?UTF-8?B?${Buffer.from(
    sanitizeHeaderValue(params.subject),
    "utf8"
  ).toString("base64")}?=`;

  const commonHeaders = [
    params.from ? `From: ${sanitizeHeaderValue(params.from)}` : null,
    `To: ${sanitizeHeaderValue(params.to)}`,
    params.replyTo ? `Reply-To: ${sanitizeHeaderValue(params.replyTo)}` : null,
    `Subject: ${encodedSubject}`,
    "MIME-Version: 1.0",
  ].filter((line): line is string => line !== null);

  let rawMessage: string;
  if (params.html) {
    const boundary = `chrono_alt_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    rawMessage = [
      ...commonHeaders,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      params.text,
      "",
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      params.html,
      "",
      `--${boundary}--`,
    ].join("\r\n");
  } else {
    rawMessage = [
      ...commonHeaders,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      params.text,
    ].join("\r\n");
  }

  return Buffer.from(rawMessage, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
