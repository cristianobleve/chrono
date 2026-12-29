import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "crypto";
import { trStatic } from "@/i18n/translator";

const LEGACY_PREFIX = "v1";
const DEDICATED_PREFIX = "v2";

export function hasDedicatedNodesEncryptionKey(): boolean {
  return Boolean((process.env.NODES_ENCRYPTION_KEY || "").trim());
}

function deriveKey(secret: string): Buffer {
  return createHash("sha256")
    .update(`chrono-nodes-secret-v1:${secret}`)
    .digest();
}

function getEncryptionTarget(): { prefix: string; key: Buffer } {
  const dedicated = (process.env.NODES_ENCRYPTION_KEY || "").trim();
  if (dedicated) {
    return { prefix: DEDICATED_PREFIX, key: deriveKey(dedicated) };
  }

  const fallback = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!fallback) {
    throw new Error(
      trStatic(
        "Missing NODES_ENCRYPTION_KEY or SUPABASE_SECRET_KEY for node secret encryption",
        "NODES_ENCRYPTION_KEY o SUPABASE_SECRET_KEY mancante per la cifratura dei segreti Node"
      )
    );
  }

  return { prefix: LEGACY_PREFIX, key: deriveKey(fallback) };
}

function getDecryptionCandidateKeys(prefix: string): Buffer[] {
  const dedicated = (process.env.NODES_ENCRYPTION_KEY || "").trim();
  const fallback = (process.env.SUPABASE_SECRET_KEY || "").trim();

  if (prefix === DEDICATED_PREFIX) {
    if (!dedicated) {
      throw new Error(
        trStatic(
          "Missing NODES_ENCRYPTION_KEY: unable to decrypt saved credentials.",
          "NODES_ENCRYPTION_KEY mancante: impossibile decifrare le credenziali salvate."
        )
      );
    }
    return [deriveKey(dedicated)];
  }

  const candidates: Buffer[] = [];
  if (fallback) candidates.push(deriveKey(fallback));
  if (dedicated) candidates.push(deriveKey(dedicated));
  if (candidates.length === 0) {
    throw new Error(
      trStatic(
        "Missing NODES_ENCRYPTION_KEY or SUPABASE_SECRET_KEY for node secret decryption",
        "NODES_ENCRYPTION_KEY o SUPABASE_SECRET_KEY mancante per la decifratura dei segreti Node"
      )
    );
  }
  return candidates;
}

/**
 * Encrypts a credential map with AES-256-GCM using NODES_ENCRYPTION_KEY (v2) when set,
 * or SUPABASE_SECRET_KEY fallback (v1).
 */
export function encryptSecrets(secrets: Record<string, string>): string {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(secrets)) {
    if (typeof value === "string" && value.trim().length > 0) {
      clean[key] = value.trim();
    }
  }

  const { prefix, key } = getEncryptionTarget();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(clean), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    prefix,
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

/**
 * Decrypts a stored AES-256-GCM credential payload (supports v2 dedicated key and v1 fallback).
 */
export function decryptSecrets(payload: string | null | undefined): Record<string, string> {
  if (!payload || typeof payload !== "string") return {};

  const parts = payload.split(":");
  if (
    parts.length !== 4 ||
    (parts[0] !== LEGACY_PREFIX && parts[0] !== DEDICATED_PREFIX)
  ) {
    throw new Error(
      trStatic(
        "Unsupported encrypted secret format",
        "Formato segreto cifrato non supportato"
      )
    );
  }

  const [prefix, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");
  const keys = getDecryptionCandidateKeys(prefix);

  let decrypted: Buffer | null = null;
  for (const key of keys) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(authTag);
      decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      break;
    } catch {
      // Try next candidate key for v1 migration continuity
    }
  }

  if (!decrypted) {
    throw new Error(
      trStatic(
        "Unable to decrypt plugin credentials with the configured key.",
        "Impossibile decifrare le credenziali del plugin con la chiave configurata."
      )
    );
  }

  const parsed = JSON.parse(decrypted.toString("utf8"));

  if (!parsed || typeof parsed === "object") {
    const result: Record<string, string> = {};
    if (parsed && typeof parsed === "object") {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") result[k] = v;
      }
    }
    return result;
  }
  return {};
}

export function buildCredentialHint(secrets: Record<string, string>): string | null {
  for (const value of Object.values(secrets)) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length >= 6) {
      return `...${trimmed.slice(-4)}`;
    }
    if (trimmed.length > 0) {
      return trStatic("configured", "configurata");
    }
  }
  return null;
}

export function hashInboundToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function generateInboundToken(): { rawToken: string; tokenHash: string } {
  const rawToken = `chn_wh_${randomBytes(24).toString("hex")}`;
  return {
    rawToken,
    tokenHash: hashInboundToken(rawToken),
  };
}

export function signHmacSha256(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function verifyHmacSha256(
  secret: string,
  body: string,
  signatureHeader: string | null | undefined
): boolean {
  if (!secret || !signatureHeader) return false;
  const normalized = signatureHeader.replace(/^sha256=/i, "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalized)) return false;

  const expected = signHmacSha256(secret, body);
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(normalized, "hex"));
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Blocks SSRF targets (loopback, link-local metadata, private IPv4/IPv6 ranges).
 */
export function assertSafeOutboundUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(trStatic("Invalid destination URL", "URL destinazione non valido"));
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(
      trStatic("Only http or https URLs are supported", "Sono supportati solo URL http o https")
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error(
      trStatic(
        "Local or internal host is not allowed for SSRF protection",
        "Host locale o interno non consentito per sicurezza SSRF"
      )
    );
  }

  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    throw new Error(
      trStatic("Private IP address is not allowed", "Indirizzo IP privato non consentito")
    );
  }

  const match172 = host.match(/^172\.(\d+)\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      throw new Error(
        trStatic("Private IP address is not allowed", "Indirizzo IP privato non consentito")
      );
    }
  }

  return parsed;
}

function getByPath(obj: unknown, pathExpr: string): unknown {
  const segments = pathExpr.split(".").map((s) => s.trim()).filter(Boolean);
  let current: unknown = obj;
  for (const segment of segments) {
    if (current && typeof current === "object" && segment in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

/**
 * Replaces {{path.to.field}} placeholders inside template strings.
 */
export function interpolateTemplate(
  template: string,
  contextData: Record<string, unknown>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, expr: string) => {
    const value = getByPath(contextData, expr);
    if (value === undefined || value === null) return "";
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  });
}
