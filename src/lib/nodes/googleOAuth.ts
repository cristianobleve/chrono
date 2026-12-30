import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";
import { trStatic } from "@/i18n/translator";
import { ensureRuntimeConfigLoaded, getRuntimeEnv } from "@/lib/runtimeConfig";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import type {
  GoogleOAuthIdentitySummary,
  GoogleOAuthServiceId,
} from "@/types";

export const GOOGLE_BASE_SCOPES: readonly string[] = [
  "openid",
  "email",
  "profile",
] as const;

export const GOOGLE_SERVICE_SCOPE_MAP: Record<GoogleOAuthServiceId, readonly string[]> = {
  google_drive: ["https://www.googleapis.com/auth/drive.file"],
  google_sheets: [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.file",
  ],
  gmail: ["https://www.googleapis.com/auth/gmail.send"],
};

export const GOOGLE_SCOPE_LABELS: Record<string, string> = {
  get "https://www.googleapis.com/auth/drive.file"() {
    return trStatic(
      "Google Drive (authorized files and folders)",
      "Google Drive (file e cartelle autorizzati)"
    );
  },
  get "https://www.googleapis.com/auth/spreadsheets"() {
    return trStatic("Google Sheets (spreadsheets)", "Google Sheets (fogli di calcolo)");
  },
  get "https://www.googleapis.com/auth/gmail.send"() {
    return trStatic("Gmail (send emails)", "Gmail (invio email)");
  },
};

const REFRESH_EARLY_WINDOW_MS = 5 * 60 * 1000;
const REFRESH_LEASE_DURATION_MS = 15 * 1000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export type GoogleOAuthErrorCode =
  | "NOT_CONFIGURED"
  | "INVALID_STATE"
  | "SESSION_MISMATCH"
  | "NEEDS_RECONNECT"
  | "MISSING_SCOPE"
  | "EXCHANGE_FAILED"
  | "REFRESH_FAILED"
  | "IDENTITY_NOT_FOUND";

export class GoogleOAuthError extends Error {
  readonly code: GoogleOAuthErrorCode;
  readonly missingScopes: string[];
  readonly statusCode: number;

  constructor(
    code: GoogleOAuthErrorCode,
    message: string,
    opts?: { missingScopes?: string[]; statusCode?: number }
  ) {
    super(redactGoogleSensitiveText(message));
    this.name = "GoogleOAuthError";
    this.code = code;
    this.missingScopes = opts?.missingScopes || [];
    this.statusCode = opts?.statusCode ?? 400;
  }
}

export function isGoogleOAuthServiceId(value: string): value is GoogleOAuthServiceId {
  return value === "google_drive" || value === "google_sheets" || value === "gmail";
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    getRuntimeEnv("GOOGLE_CLIENT_ID") &&
      getRuntimeEnv("GOOGLE_CLIENT_SECRET")
  );
}

export function getGooglePickerPublicConfig(): {
  configured: boolean;
  apiKeyConfigured: boolean;
  apiKey: string | null;
  appId: string | null;
} {
  const apiKey =
    getRuntimeEnv("GOOGLE_PICKER_API_KEY") ||
    getRuntimeEnv("NEXT_PUBLIC_GOOGLE_PICKER_API_KEY");
  const appId =
    getRuntimeEnv("GOOGLE_APP_ID") ||
    getRuntimeEnv("NEXT_PUBLIC_GOOGLE_APP_ID");
  return {
    configured: isGoogleOAuthConfigured(),
    apiKeyConfigured: Boolean(apiKey),
    apiKey: apiKey || null,
    appId: appId || null,
  };
}

export function redactGoogleSensitiveText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bya29\.[A-Za-z0-9._~+/=-]{8,}/g, "ya29.[REDACTED]")
    .replace(/\b1\/\/[A-Za-z0-9._~+/=-]{8,}/g, "1//[REDACTED]")
    .replace(/\bAIza[0-9A-Za-z_-]{12,}/g, "AIza[REDACTED]")
    .replace(/\bGOCSPX-[0-9A-Za-z_-]{8,}/g, "GOCSPX-[REDACTED]")
    .replace(/\b(ghp|gho|ghu|ghs|ghr|github_pat)_[0-9A-Za-z_]{10,}/g, "$1_[REDACTED]")
    .replace(/\bglpat-[0-9A-Za-z_-]{8,}/g, "glpat-[REDACTED]")
    .replace(/\blin_api_[0-9A-Za-z_-]{8,}/g, "lin_api_[REDACTED]")
    .replace(/\b(ntn|secret)_[0-9A-Za-z]{12,}/g, "$1_[REDACTED]")
    .replace(/\bsbp_[0-9A-Za-z]{12,}/g, "sbp_[REDACTED]")
    .replace(/\bvcp_[0-9A-Za-z]{10,}/g, "vcp_[REDACTED]")
    .replace(/\bxox[bpas]-[0-9A-Za-z-]{10,}/g, "xoxb-[REDACTED]")
    .replace(/"(access_token|refresh_token|id_token|client_secret)"\s*:\s*"[^"]*"/gi, '"$1":"[REDACTED]"');
}

export function validateSafeRedirectPath(raw: string | null | undefined): string {
  const trimmed = (raw || "").trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/settings/nodes";
  }
  if (!/^\/(settings\/nodes|nodes|projects|demo)(\/[a-zA-Z0-9_-]*)*(\?[a-zA-Z0-9_=&%.-]*)?$/.test(trimmed)) {
    return "/settings/nodes";
  }
  return trimmed;
}

interface ParsedKeyRing {
  activeVersion: number;
  keysByVersion: Map<number, Buffer>;
}

function deriveKeyFromSecret(secret: string, version: number): Buffer {
  return createHash("sha256")
    .update(`chrono-google-oauth-vault:v${version}:${secret}`)
    .digest();
}

function resolveOAuthKeyRing(): ParsedKeyRing {
  const keysByVersion = new Map<number, Buffer>();
  const ringJson = (process.env.OAUTH_ENCRYPTION_KEYS_JSON || "").trim();
  let highestVersion = 0;

  if (ringJson) {
    try {
      const parsed = JSON.parse(ringJson) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        const ver = Number(k);
        if (Number.isInteger(ver) && ver > 0 && typeof v === "string" && v.trim()) {
          keysByVersion.set(ver, deriveKeyFromSecret(v.trim(), ver));
          if (ver > highestVersion) highestVersion = ver;
        }
      }
    } catch {
      throw new Error(
        trStatic(
          "OAUTH_ENCRYPTION_KEYS_JSON does not contain valid JSON.",
          "OAUTH_ENCRYPTION_KEYS_JSON non contiene JSON valido."
        )
      );
    }
  }

  const primary =
    getRuntimeEnv("OAUTH_ENCRYPTION_KEY") ||
    getRuntimeEnv("NODES_ENCRYPTION_KEY") ||
    getRuntimeEnv("SUPABASE_SECRET_KEY");

  if (primary && !keysByVersion.has(1)) {
    keysByVersion.set(1, deriveKeyFromSecret(primary, 1));
    if (highestVersion === 0) highestVersion = 1;
  }

  if (keysByVersion.size === 0 || highestVersion === 0) {
    throw new Error(
      trStatic(
        "Configure OAUTH_ENCRYPTION_KEY or NODES_ENCRYPTION_KEY to encrypt OAuth tokens.",
        "Configura OAUTH_ENCRYPTION_KEY o NODES_ENCRYPTION_KEY per cifrare i token OAuth."
      )
    );
  }

  return { activeVersion: highestVersion, keysByVersion };
}

export function encryptOAuthSecret(plaintext: string): {
  ciphertext: string;
  keyVersion: number;
} {
  const ring = resolveOAuthKeyRing();
  const key = ring.keysByVersion.get(ring.activeVersion);
  if (!key) {
    throw new Error(
      trStatic(
        "Active OAuth encryption key not found.",
        "Chiave di cifratura OAuth attiva non trovata."
      )
    );
  }

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    keyVersion: ring.activeVersion,
    ciphertext: `ov${ring.activeVersion}:${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`,
  };
}

export function decryptOAuthSecret(payload: string, expectedVersion?: number | null): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || !parts[0].startsWith("ov")) {
    throw new Error(
      trStatic("Unsupported OAuth secret format.", "Formato segreto OAuth non supportato.")
    );
  }
  const parsedVer = Number(parts[0].slice(2));
  const version = Number.isInteger(parsedVer) && parsedVer > 0 ? parsedVer : expectedVersion || 1;
  const ring = resolveOAuthKeyRing();
  const candidateKeys: Buffer[] = [];
  const exact = ring.keysByVersion.get(version);
  if (exact) candidateKeys.push(exact);
  for (const [kVer, kBuf] of ring.keysByVersion.entries()) {
    if (kVer !== version) candidateKeys.push(kBuf);
  }

  const iv = Buffer.from(parts[1], "base64");
  const authTag = Buffer.from(parts[2], "base64");
  const encrypted = Buffer.from(parts[3], "base64");

  for (const key of candidateKeys) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(authTag);
      const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      return plain.toString("utf8");
    } catch {
      // Try next key in rotation ring
    }
  }

  throw new Error(
    trStatic(
      "Unable to decrypt OAuth token with the configured keys.",
      "Impossibile decifrare il token OAuth con le chiavi configurate."
    )
  );
}

export function hashOAuthState(rawState: string): string {
  return createHash("sha256").update(rawState).digest("hex");
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { codeVerifier: verifier, codeChallenge: challenge };
}

function resolveGoogleOAuthClientConfig(appOrigin: string): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = getRuntimeEnv("GOOGLE_CLIENT_ID");
  const clientSecret = getRuntimeEnv("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    throw new GoogleOAuthError(
      "NOT_CONFIGURED",
      trStatic(
        "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured on the server.",
        "Variabili GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET non configurate sul server."
      ),
      { statusCode: 503 }
    );
  }
  const cleanOrigin =
    (getRuntimeEnv("NEXT_PUBLIC_APP_URL") || getRuntimeEnv("NEXT_PUBLIC_SITE_URL")).replace(
      /\/+$/,
      ""
    ) || appOrigin.replace(/\/+$/, "");
  return {
    clientId,
    clientSecret,
    redirectUri: `${cleanOrigin}/api/nodes/oauth/google/callback`,
  };
}

interface GoogleTokenResponseJson {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  id_token?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfoJson {
  sub?: string;
  email?: string;
  name?: string;
}

function parseScopesString(scopeRaw: string | undefined): string[] {
  if (!scopeRaw) return [];
  return Array.from(
    new Set(
      scopeRaw
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

function decodeJwtPayload(jwtToken: string | undefined): GoogleUserInfoJson | null {
  if (!jwtToken) return null;
  const parts = jwtToken.split(".");
  if (parts.length < 2) return null;
  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    return JSON.parse(json) as GoogleUserInfoJson;
  } catch {
    return null;
  }
}

export function mapOAuthIdentityRow(row: Record<string, unknown>): GoogleOAuthIdentitySummary {
  const rawStatus = String(row.status || "active");
  const status: GoogleOAuthIdentitySummary["status"] =
    rawStatus === "needs_reconnect" || rawStatus === "revoked" ? rawStatus : "active";

  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    providerFamily: typeof row.provider_family === "string" ? row.provider_family : "google",
    email: String(row.email || ""),
    displayName: typeof row.display_name === "string" ? row.display_name : null,
    grantedScopes: Array.isArray(row.granted_scopes)
      ? row.granted_scopes.filter((s): s is string => typeof s === "string")
      : [],
    status,
    lastError: typeof row.last_error === "string" ? redactGoogleSensitiveText(row.last_error) : null,
    tokenExpiresAt: typeof row.token_expires_at === "string" ? row.token_expires_at : null,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function createGoogleOAuthStart(params: {
  workspaceId: string;
  accountId: string;
  service: GoogleOAuthServiceId;
  appOrigin: string;
  connectionId?: string | null;
  identityId?: string | null;
  redirectAfter?: string | null;
  forceConsent?: boolean;
}): Promise<{ authorizeUrl: string; expiresAt: string }> {
  await ensureRuntimeConfigLoaded();
  const client = resolveGoogleOAuthClientConfig(params.appOrigin);
  const supabase = getSupabaseAdmin();

  const rawState = randomBytes(32).toString("base64url");
  const stateHash = hashOAuthState(rawState);
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const { ciphertext: encryptedVerifier } = encryptOAuthSecret(codeVerifier);
  const safeRedirectAfter = validateSafeRedirectPath(params.redirectAfter);
  const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS).toISOString();

  let targetIdentityId = params.identityId?.trim() || null;
  if (!targetIdentityId && params.connectionId) {
    const { data: connRow } = await supabase
      .from("node_connections")
      .select("oauth_identity_id")
      .eq("id", params.connectionId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();
    if (typeof connRow?.oauth_identity_id === "string" && connRow.oauth_identity_id) {
      targetIdentityId = connRow.oauth_identity_id;
    }
  }

  let existingIdentity: {
    id: string;
    email: string;
    status: string;
    granted_scopes: string[];
  } | null = null;
  let hasStoredRefreshToken = false;

  if (targetIdentityId) {
    const [{ data: idRow }, { data: tokRow }] = await Promise.all([
      supabase
        .from("node_oauth_identities")
        .select("id, email, status, granted_scopes")
        .eq("id", targetIdentityId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle(),
      supabase
        .from("node_oauth_tokens")
        .select("identity_id")
        .eq("identity_id", targetIdentityId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle(),
    ]);
    if (idRow) {
      existingIdentity = {
        id: String(idRow.id),
        email: String(idRow.email || ""),
        status: String(idRow.status || "active"),
        granted_scopes: Array.isArray(idRow.granted_scopes)
          ? idRow.granted_scopes.filter((s): s is string => typeof s === "string")
          : [],
      };
      hasStoredRefreshToken = Boolean(tokRow?.identity_id);
    }
  }

  const serviceScopes = GOOGLE_SERVICE_SCOPE_MAP[params.service];
  const requestedScopes = Array.from(
    new Set([
      ...GOOGLE_BASE_SCOPES,
      ...(existingIdentity?.granted_scopes || []),
      ...serviceScopes,
    ])
  );

  const stateId = `oauthst-${Date.now()}-${randomBytes(3).toString("hex")}`;
  const { error: insertErr } = await supabase.from("node_oauth_states").insert({
    id: stateId,
    state_hash: stateHash,
    workspace_id: params.workspaceId,
    account_id: params.accountId,
    provider_family: "google",
    target_service: params.service,
    existing_connection_id: params.connectionId?.trim() || null,
    code_verifier_encrypted: encryptedVerifier,
    redirect_after: safeRedirectAfter,
    requested_scopes: requestedScopes,
    expires_at: expiresAt,
  });

  if (insertErr) {
    throw new Error(
      trStatic("Unable to initialize OAuth state: {{msg}}", "Impossibile avviare stato OAuth: {{msg}}", {
        msg: insertErr.message,
      })
    );
  }

  const authParams = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    response_type: "code",
    scope: requestedScopes.join(" "),
    state: rawState,
    access_type: "offline",
    include_granted_scopes: "true",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  const needsPromptConsent =
    Boolean(params.forceConsent) ||
    !existingIdentity ||
    existingIdentity.status !== "active" ||
    !hasStoredRefreshToken;

  if (needsPromptConsent) {
    authParams.set(
      "prompt",
      existingIdentity?.email ? "consent" : "consent select_account"
    );
  }
  if (existingIdentity?.email) {
    authParams.set("login_hint", existingIdentity.email);
  }

  return {
    authorizeUrl: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
    expiresAt,
  };
}

export async function handleGoogleOAuthCallback(params: {
  rawState: string;
  code: string;
  currentAccountId: string | null;
  appOrigin: string;
}): Promise<{
  workspaceId: string;
  service: GoogleOAuthServiceId;
  connectionId: string;
  identityId: string;
  email: string;
  grantedScopes: string[];
  redirectAfter: string;
}> {
  await ensureRuntimeConfigLoaded();
  const supabase = getSupabaseAdmin();
  const stateHash = hashOAuthState(params.rawState);
  const nowIso = new Date().toISOString();

  // Single-use atomic claim: only unconsumed and non-expired states can be claimed once
  const { data: stateRow, error: stateErr } = await supabase
    .from("node_oauth_states")
    .update({ consumed_at: nowIso })
    .eq("state_hash", stateHash)
    .is("consumed_at", null)
    .gt("expires_at", nowIso)
    .select("*")
    .maybeSingle();

  if (stateErr || !stateRow) {
    throw new GoogleOAuthError(
      "INVALID_STATE",
      trStatic(
        "Invalid, expired, or already used OAuth state. Start the connection again.",
        "Stato OAuth non valido, scaduto o già utilizzato. Avvia nuovamente il collegamento."
      ),
      { statusCode: 400 }
    );
  }

  const expectedAccountId = String(stateRow.account_id);
  if (params.currentAccountId && params.currentAccountId !== expectedAccountId) {
    throw new GoogleOAuthError(
      "SESSION_MISMATCH",
      trStatic(
        "User session differs from the session that initiated the OAuth connection.",
        "Sessione utente diversa rispetto a quella che ha avviato il collegamento OAuth."
      ),
      { statusCode: 403 }
    );
  }

  const workspaceId = String(stateRow.workspace_id);
  const serviceRaw = String(stateRow.target_service);
  if (!isGoogleOAuthServiceId(serviceRaw)) {
    throw new GoogleOAuthError(
      "INVALID_STATE",
      trStatic("Invalid OAuth target service.", "Servizio target OAuth non valido."),
      { statusCode: 400 }
    );
  }
  const existingConnectionId =
    typeof stateRow.existing_connection_id === "string"
      ? stateRow.existing_connection_id
      : null;
  const redirectAfter = validateSafeRedirectPath(
    typeof stateRow.redirect_after === "string" ? stateRow.redirect_after : null
  );
  const codeVerifier = decryptOAuthSecret(String(stateRow.code_verifier_encrypted));
  const client = resolveGoogleOAuthClientConfig(params.appOrigin);

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      code: params.code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: client.redirectUri,
    }).toString(),
  });

  const tokenBodyText = await tokenRes.text();
  let tokenJson: GoogleTokenResponseJson = {};
  try {
    tokenJson = tokenBodyText ? (JSON.parse(tokenBodyText) as GoogleTokenResponseJson) : {};
  } catch {
    tokenJson = {};
  }

  if (!tokenRes.ok || !tokenJson.access_token) {
    const errMsg =
      tokenJson.error_description ||
      tokenJson.error ||
      trStatic(
        "OAuth token exchange failed (HTTP {{status}})",
        "Scambio token OAuth fallito (HTTP {{status}})",
        { status: tokenRes.status }
      );
    throw new GoogleOAuthError("EXCHANGE_FAILED", errMsg, { statusCode: 400 });
  }

  const accessToken = tokenJson.access_token;
  const expiresInSecs =
    typeof tokenJson.expires_in === "number" && tokenJson.expires_in > 0
      ? tokenJson.expires_in
      : 3600;
  const tokenExpiresAt = new Date(Date.now() + expiresInSecs * 1000).toISOString();

  let userInfo: GoogleUserInfoJson = decodeJwtPayload(tokenJson.id_token) || {};
  if (!userInfo.sub || !userInfo.email) {
    const uiRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (uiRes.ok) {
      const remoteUi = (await uiRes.json().catch(() => ({}))) as GoogleUserInfoJson;
      userInfo = { ...userInfo, ...remoteUi };
    }
  }

  if (!userInfo.sub || !userInfo.email) {
    throw new GoogleOAuthError(
      "EXCHANGE_FAILED",
      trStatic(
        "Unable to identify Google account (missing sub or email).",
        "Impossibile identificare account Google (sub o email mancanti)."
      ),
      { statusCode: 400 }
    );
  }

  const googleSub = String(userInfo.sub);
  const email = String(userInfo.email);
  const displayName = typeof userInfo.name === "string" ? userInfo.name : null;

  const { data: priorIdentity } = await supabase
    .from("node_oauth_identities")
    .select("id, granted_scopes")
    .eq("workspace_id", workspaceId)
    .eq("provider_family", "google")
    .eq("google_sub", googleSub)
    .maybeSingle();

  const priorScopes = Array.isArray(priorIdentity?.granted_scopes)
    ? priorIdentity.granted_scopes.filter((s): s is string => typeof s === "string")
    : [];
  const returnedScopes = parseScopesString(tokenJson.scope);
  const mergedScopes = Array.from(new Set([...priorScopes, ...returnedScopes]));

  const identityId = priorIdentity?.id
    ? String(priorIdentity.id)
    : `goid-${Date.now()}-${randomBytes(3).toString("hex")}`;

  // Check existing refresh token so incremental re-auth never wipes a valid stored refresh_token
  const { data: existingTokenRow } = await supabase
    .from("node_oauth_tokens")
    .select("refresh_token_encrypted, key_version")
    .eq("identity_id", identityId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  const newRefreshPlain = tokenJson.refresh_token?.trim() || null;
  if (!newRefreshPlain && !existingTokenRow?.refresh_token_encrypted) {
    throw new GoogleOAuthError(
      "EXCHANGE_FAILED",
      trStatic(
        "Google did not return a valid refresh_token. Try again by granting permissions.",
        "Google non ha restituito un refresh_token valido. Riprova concedendo nuovamente i permessi."
      ),
      { statusCode: 400 }
    );
  }

  const encAccess = encryptOAuthSecret(accessToken);
  const encRefresh = newRefreshPlain
    ? encryptOAuthSecret(newRefreshPlain)
    : {
        ciphertext: String(existingTokenRow?.refresh_token_encrypted),
        keyVersion: Number(existingTokenRow?.key_version || encAccess.keyVersion),
      };

  const { error: upsertIdErr } = await supabase.from("node_oauth_identities").upsert(
    {
      id: identityId,
      workspace_id: workspaceId,
      provider_family: "google",
      google_sub: googleSub,
      email,
      display_name: displayName,
      granted_scopes: mergedScopes,
      status: "active",
      last_error: null,
      token_expires_at: tokenExpiresAt,
      refresh_lease_until: null,
      refresh_lease_owner: null,
      created_by: expectedAccountId,
      updated_at: nowIso,
    },
    { onConflict: "workspace_id,provider_family,google_sub" }
  );

  if (upsertIdErr) {
    throw new Error(
      trStatic("Error saving Google identity: {{msg}}", "Errore salvataggio identita Google: {{msg}}", {
        msg: upsertIdErr.message,
      })
    );
  }

  const { error: upsertTokErr } = await supabase.from("node_oauth_tokens").upsert({
    identity_id: identityId,
    workspace_id: workspaceId,
    key_version: encRefresh.keyVersion,
    access_token_encrypted: encAccess.ciphertext,
    refresh_token_encrypted: encRefresh.ciphertext,
    token_expires_at: tokenExpiresAt,
    updated_at: nowIso,
  });

  if (upsertTokErr) {
    throw new Error(
      trStatic("Error saving encrypted token: {{msg}}", "Errore salvataggio token cifrato: {{msg}}", {
        msg: upsertTokErr.message,
      })
    );
  }

  const requiredScopes = GOOGLE_SERVICE_SCOPE_MAP[serviceRaw];
  const missingScopes = requiredScopes.filter((s) => !mergedScopes.includes(s));
  const connStatus = missingScopes.length === 0 ? "active" : "error";
  const connLastError =
    missingScopes.length === 0
      ? null
      : trStatic(
          "Missing permission for {{service}}: {{scopes}}",
          "Permesso mancante per {{service}}: {{scopes}}",
          { service: serviceRaw, scopes: missingScopes.join(", ") }
        );

  // Mark any previously failed connections pointing to the same identity as active if scopes are satisfied
  await supabase
    .from("node_connections")
    .update({ status: "active", last_error: null, updated_at: nowIso })
    .eq("workspace_id", workspaceId)
    .eq("oauth_identity_id", identityId)
    .eq("status", "error");

  let finalConnectionId = existingConnectionId || "";
  if (existingConnectionId) {
    const { data: updatedConn } = await supabase
      .from("node_connections")
      .update({
        oauth_identity_id: identityId,
        auth_type: "oauth2",
        status: connStatus,
        has_credentials: true,
        credential_hint: email,
        last_tested_at: nowIso,
        last_error: connLastError,
        updated_at: nowIso,
      })
      .eq("id", existingConnectionId)
      .eq("workspace_id", workspaceId)
      .select("id")
      .maybeSingle();

    if (updatedConn?.id) {
      finalConnectionId = String(updatedConn.id);
    } else {
      finalConnectionId = "";
    }
  }

  if (!finalConnectionId) {
    // Reuse an existing connection for this provider + identity if present, else create one cleanly
    const { data: sameConn } = await supabase
      .from("node_connections")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("provider", serviceRaw)
      .eq("oauth_identity_id", identityId)
      .limit(1)
      .maybeSingle();

    if (sameConn?.id) {
      finalConnectionId = String(sameConn.id);
      await supabase
        .from("node_connections")
        .update({
          status: connStatus,
          has_credentials: true,
          credential_hint: email,
          last_tested_at: nowIso,
          last_error: connLastError,
          updated_at: nowIso,
        })
        .eq("id", finalConnectionId);
    } else {
      const defaultNames: Record<GoogleOAuthServiceId, string> = {
        google_drive: `Google Drive (${email})`,
        google_sheets: `Google Sheets (${email})`,
        gmail: `Gmail (${email})`,
      };
      const newConnId = `nconn-${Date.now()}-${randomBytes(2).toString("hex")}`;
      const { error: createConnErr } = await supabase.from("node_connections").insert({
        id: newConnId,
        workspace_id: workspaceId,
        provider: serviceRaw,
        name: defaultNames[serviceRaw],
        status: connStatus,
        auth_type: "oauth2",
        config: {
          identifier: `${serviceRaw.replace(/_/g, "-")}-${newConnId.slice(-4)}`,
        },
        has_credentials: true,
        credential_hint: email,
        oauth_identity_id: identityId,
        created_by: expectedAccountId,
        last_tested_at: nowIso,
        last_error: connLastError,
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (createConnErr) {
        throw new Error(
          trStatic("Error linking connection: {{msg}}", "Errore collegamento connessione: {{msg}}", {
            msg: createConnErr.message,
          })
        );
      }
      finalConnectionId = newConnId;
    }
  }

  return {
    workspaceId,
    service: serviceRaw,
    connectionId: finalConnectionId,
    identityId,
    email,
    grantedScopes: mergedScopes,
    redirectAfter,
  };
}

export async function getValidGoogleAccessToken(params: {
  workspaceId: string;
  identityId: string;
  requiredScopes?: readonly string[];
  forceRefresh?: boolean;
  appOrigin?: string;
}): Promise<{
  accessToken: string;
  expiresAt: string;
  email: string;
  identityId: string;
  grantedScopes: string[];
}> {
  await ensureRuntimeConfigLoaded();
  const supabase = getSupabaseAdmin();

  const loadIdentityAndTokens = async () => {
    const [{ data: idRow, error: idErr }, { data: tokRow, error: tokErr }] = await Promise.all([
      supabase
        .from("node_oauth_identities")
        .select("*")
        .eq("id", params.identityId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle(),
      supabase
        .from("node_oauth_tokens")
        .select("*")
        .eq("identity_id", params.identityId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle(),
    ]);
    if (idErr || !idRow) {
      throw new GoogleOAuthError(
        "IDENTITY_NOT_FOUND",
        trStatic(
          "Google identity not found in workspace.",
          "Identita Google non trovata nel workspace."
        ),
        { statusCode: 404 }
      );
    }
    if (tokErr || !tokRow?.refresh_token_encrypted) {
      throw new GoogleOAuthError(
        "NEEDS_RECONNECT",
        trStatic(
          "Google refresh token missing. Reconnect your Google account.",
          "Token di aggiornamento Google assente. Ricollega il tuo account Google."
        ),
        { statusCode: 401 }
      );
    }
    return { idRow, tokRow };
  };

  let { idRow, tokRow } = await loadIdentityAndTokens();

  if (idRow.status !== "active") {
    throw new GoogleOAuthError(
      "NEEDS_RECONNECT",
      String(
        idRow.last_error ||
          trStatic(
            "Google connection expired or revoked. Reconnect your account from settings.",
            "Collegamento Google scaduto o revocato. Ricollega il tuo account dalle impostazioni."
          )
      ),
      { statusCode: 401 }
    );
  }

  const grantedScopes: string[] = Array.isArray(idRow.granted_scopes)
    ? idRow.granted_scopes.filter((s: unknown): s is string => typeof s === "string")
    : [];

  if (params.requiredScopes && params.requiredScopes.length > 0) {
    const missingScopes = params.requiredScopes.filter((s) => !grantedScopes.includes(s));
    if (missingScopes.length > 0) {
      throw new GoogleOAuthError(
        "MISSING_SCOPE",
        trStatic(
          "Incremental authorization required for this Google service ({{scopes}}).",
          "Autorizzazione incrementale richiesta per questo servizio Google ({{scopes}}).",
          { scopes: missingScopes.join(", ") }
        ),
        { missingScopes, statusCode: 403 }
      );
    }
  }

  const expiresMs = tokRow.token_expires_at ? Date.parse(String(tokRow.token_expires_at)) : 0;
  if (
    !params.forceRefresh &&
    tokRow.access_token_encrypted &&
    Number.isFinite(expiresMs) &&
    expiresMs > Date.now() + REFRESH_EARLY_WINDOW_MS
  ) {
    const cachedAccess = decryptOAuthSecret(
      String(tokRow.access_token_encrypted),
      typeof tokRow.key_version === "number" ? tokRow.key_version : 1
    );
    return {
      accessToken: cachedAccess,
      expiresAt: String(tokRow.token_expires_at),
      email: String(idRow.email || ""),
      identityId: String(idRow.id),
      grantedScopes,
    };
  }

  // Acquire short DB refresh lease to prevent concurrent parallel refresh storms
  const leaseOwner = `lease-${Date.now()}-${randomBytes(4).toString("hex")}`;
  const nowIso = new Date().toISOString();
  const leaseUntilIso = new Date(Date.now() + REFRESH_LEASE_DURATION_MS).toISOString();

  const { data: leasedRow } = await supabase
    .from("node_oauth_identities")
    .update({
      refresh_lease_until: leaseUntilIso,
      refresh_lease_owner: leaseOwner,
      updated_at: nowIso,
    })
    .eq("id", params.identityId)
    .eq("workspace_id", params.workspaceId)
    .or(`refresh_lease_until.is.null,refresh_lease_until.lt.${nowIso}`)
    .select("id")
    .maybeSingle();

  if (!leasedRow) {
    // Another worker is refreshing right now: wait briefly and re-read fresh token
    for (let attempt = 0; attempt < 6; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const reloaded = await loadIdentityAndTokens();
      idRow = reloaded.idRow;
      tokRow = reloaded.tokRow;
      if (idRow.status !== "active") {
        throw new GoogleOAuthError(
          "NEEDS_RECONNECT",
          trStatic(
            "Google connection expired or revoked during refresh.",
            "Collegamento Google scaduto o revocato durante il rinnovo."
          ),
          { statusCode: 401 }
        );
      }
      const nextExp = tokRow.token_expires_at ? Date.parse(String(tokRow.token_expires_at)) : 0;
      if (
        tokRow.access_token_encrypted &&
        Number.isFinite(nextExp) &&
        nextExp > Date.now() + REFRESH_EARLY_WINDOW_MS
      ) {
        return {
          accessToken: decryptOAuthSecret(
            String(tokRow.access_token_encrypted),
            typeof tokRow.key_version === "number" ? tokRow.key_version : 1
          ),
          expiresAt: String(tokRow.token_expires_at),
          email: String(idRow.email || ""),
          identityId: String(idRow.id),
          grantedScopes,
        };
      }
    }
  }

  try {
    const client = resolveGoogleOAuthClientConfig(
      params.appOrigin ||
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        "http://localhost:3000"
    );
    const refreshToken = decryptOAuthSecret(
      String(tokRow.refresh_token_encrypted),
      typeof tokRow.key_version === "number" ? tokRow.key_version : 1
    );

    const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: client.clientId,
        client_secret: client.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });

    const rawBody = await refreshRes.text();
    let parsed: GoogleTokenResponseJson = {};
    try {
      parsed = rawBody ? (JSON.parse(rawBody) as GoogleTokenResponseJson) : {};
    } catch {
      parsed = {};
    }

    if (!refreshRes.ok || !parsed.access_token) {
      const errorCode = (parsed.error || "").trim();
      const errDetail = redactGoogleSensitiveText(
        parsed.error_description ||
          errorCode ||
          trStatic(
            "Google refresh token failed (HTTP {{status}})",
            "Refresh token Google fallito (HTTP {{status}})",
            { status: refreshRes.status }
          )
      );
      const isRevokedOrInvalidGrant =
        errorCode === "invalid_grant" ||
        errorCode === "unauthorized_client" ||
        refreshRes.status === 400 ||
        refreshRes.status === 401;

      if (isRevokedOrInvalidGrant) {
        const failIso = new Date().toISOString();
        const reconnectMsg = trStatic(
          "Google authorization expired or revoked ({{code}}). Reconnect your account.",
          "Autorizzazione Google scaduta o revocata ({{code}}). Ricollega il tuo account.",
          { code: errorCode || "invalid_grant" }
        );
        await Promise.all([
          supabase
            .from("node_oauth_identities")
            .update({
              status: "needs_reconnect",
              last_error: reconnectMsg,
              refresh_lease_until: null,
              refresh_lease_owner: null,
              updated_at: failIso,
            })
            .eq("id", params.identityId)
            .eq("workspace_id", params.workspaceId),
          supabase
            .from("node_connections")
            .update({
              status: "error",
              last_error: reconnectMsg,
              updated_at: failIso,
            })
            .eq("oauth_identity_id", params.identityId)
            .eq("workspace_id", params.workspaceId),
        ]);
        throw new GoogleOAuthError("NEEDS_RECONNECT", reconnectMsg, { statusCode: 401 });
      }

      throw new GoogleOAuthError("REFRESH_FAILED", errDetail, { statusCode: 502 });
    }

    const newAccessToken = parsed.access_token;
    const expiresInSecs =
      typeof parsed.expires_in === "number" && parsed.expires_in > 0
        ? parsed.expires_in
        : 3600;
    const newExpiresAt = new Date(Date.now() + expiresInSecs * 1000).toISOString();
    const newEncAccess = encryptOAuthSecret(newAccessToken);
    const updatedScopes = parsed.scope
      ? Array.from(new Set([...grantedScopes, ...parseScopesString(parsed.scope)]))
      : grantedScopes;
    const doneIso = new Date().toISOString();

    const tokenUpdatePayload: Record<string, string | number> = {
      access_token_encrypted: newEncAccess.ciphertext,
      key_version: newEncAccess.keyVersion,
      token_expires_at: newExpiresAt,
      updated_at: doneIso,
    };
    if (parsed.refresh_token && parsed.refresh_token.trim()) {
      const rotRefresh = encryptOAuthSecret(parsed.refresh_token.trim());
      tokenUpdatePayload.refresh_token_encrypted = rotRefresh.ciphertext;
      tokenUpdatePayload.key_version = rotRefresh.keyVersion;
    }

    await Promise.all([
      supabase
        .from("node_oauth_tokens")
        .update(tokenUpdatePayload)
        .eq("identity_id", params.identityId)
        .eq("workspace_id", params.workspaceId),
      supabase
        .from("node_oauth_identities")
        .update({
          granted_scopes: updatedScopes,
          status: "active",
          last_error: null,
          token_expires_at: newExpiresAt,
          refresh_lease_until: null,
          refresh_lease_owner: null,
          updated_at: doneIso,
        })
        .eq("id", params.identityId)
        .eq("workspace_id", params.workspaceId),
    ]);

    return {
      accessToken: newAccessToken,
      expiresAt: newExpiresAt,
      email: String(idRow.email || ""),
      identityId: String(idRow.id),
      grantedScopes: updatedScopes,
    };
  } finally {
    // Ensure stale lease by this owner is always cleared on transient failures
    await supabase
      .from("node_oauth_identities")
      .update({
        refresh_lease_until: null,
        refresh_lease_owner: null,
      })
      .eq("id", params.identityId)
      .eq("refresh_lease_owner", leaseOwner);
  }
}

export async function disconnectGoogleOAuth(params: {
  workspaceId: string;
  connectionId?: string | null;
  identityId?: string | null;
  revokeRemote?: boolean;
}): Promise<{ disconnectedConnectionId: string | null; revokedIdentityId: string | null }> {
  const supabase = getSupabaseAdmin();
  let targetIdentityId = params.identityId?.trim() || null;
  const targetConnId = params.connectionId?.trim() || null;

  if (!targetIdentityId && targetConnId) {
    const { data: connRow } = await supabase
      .from("node_connections")
      .select("oauth_identity_id")
      .eq("id", targetConnId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();
    if (typeof connRow?.oauth_identity_id === "string" && connRow.oauth_identity_id) {
      targetIdentityId = connRow.oauth_identity_id;
    }
  }

  const nowIso = new Date().toISOString();

  if (targetConnId && !params.identityId) {
    await supabase
      .from("node_connections")
      .update({
        oauth_identity_id: null,
        status: "paused",
        has_credentials: false,
        credential_hint: null,
        last_error: null,
        updated_at: nowIso,
      })
      .eq("id", targetConnId)
      .eq("workspace_id", params.workspaceId);

    // Only revoke entire Google identity when no remaining workspace connections use it
    if (targetIdentityId) {
      const { count } = await supabase
        .from("node_connections")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", params.workspaceId)
        .eq("oauth_identity_id", targetIdentityId);
      if ((count || 0) > 0) {
        return {
          disconnectedConnectionId: targetConnId,
          revokedIdentityId: null,
        };
      }
    }
  }

  if (!targetIdentityId) {
    return {
      disconnectedConnectionId: targetConnId,
      revokedIdentityId: null,
    };
  }

  if (params.revokeRemote !== false) {
    const { data: tokRow } = await supabase
      .from("node_oauth_tokens")
      .select("refresh_token_encrypted, access_token_encrypted, key_version")
      .eq("identity_id", targetIdentityId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();

    const rawCipher =
      tokRow?.refresh_token_encrypted || tokRow?.access_token_encrypted || null;
    if (typeof rawCipher === "string" && rawCipher) {
      try {
        const plainToken = decryptOAuthSecret(
          rawCipher,
          typeof tokRow?.key_version === "number" ? tokRow.key_version : 1
        );
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: plainToken }).toString(),
        });
      } catch {
        // Ignore remote revoke failures while still deleting local tokens
      }
    }
  }

  await Promise.all([
    supabase
      .from("node_oauth_tokens")
      .delete()
      .eq("identity_id", targetIdentityId)
      .eq("workspace_id", params.workspaceId),
    supabase
      .from("node_oauth_identities")
      .update({
        status: "revoked",
        granted_scopes: [],
        token_expires_at: null,
        refresh_lease_until: null,
        refresh_lease_owner: null,
        last_error: trStatic("Account disconnected by user.", "Account scollegato dall'utente."),
        updated_at: nowIso,
      })
      .eq("id", targetIdentityId)
      .eq("workspace_id", params.workspaceId),
    supabase
      .from("node_connections")
      .update({
        oauth_identity_id: null,
        status: "paused",
        has_credentials: false,
        credential_hint: null,
        last_error: null,
        updated_at: nowIso,
      })
      .eq("workspace_id", params.workspaceId)
      .eq("oauth_identity_id", targetIdentityId),
  ]);

  return {
    disconnectedConnectionId: targetConnId,
    revokedIdentityId: targetIdentityId,
  };
}

export async function googleAuthorizedFetch(params: {
  workspaceId: string;
  identityId: string;
  requiredScopes: readonly string[];
  url: string;
  init?: RequestInit;
  timeoutMs?: number;
}): Promise<{ status: number; ok: boolean; data: unknown; text: string }> {
  const executeWithToken = async (accessToken: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 12000);
    try {
      const headers = new Headers(params.init?.headers);
      headers.set("Authorization", `Bearer ${accessToken}`);
      const res = await fetch(params.url, {
        ...params.init,
        headers,
        signal: controller.signal,
      });
      const text = await res.text();
      let data: unknown = null;
      try {
        data = text ? (JSON.parse(text) as unknown) : null;
      } catch {
        data = null;
      }
      return {
        status: res.status,
        ok: res.ok,
        data,
        text: redactGoogleSensitiveText(text),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const firstToken = await getValidGoogleAccessToken({
    workspaceId: params.workspaceId,
    identityId: params.identityId,
    requiredScopes: params.requiredScopes,
  });

  const firstRes = await executeWithToken(firstToken.accessToken);
  if (firstRes.status !== 401) {
    return firstRes;
  }

  // Single forced refresh retry on transient 401
  const refreshedToken = await getValidGoogleAccessToken({
    workspaceId: params.workspaceId,
    identityId: params.identityId,
    requiredScopes: params.requiredScopes,
    forceRefresh: true,
  });

  return executeWithToken(refreshedToken.accessToken);
}
