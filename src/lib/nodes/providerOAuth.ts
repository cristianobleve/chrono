import { randomBytes } from "crypto";
import { trStatic } from "@/i18n/translator";
import { assertSafeOutboundUrl, encryptSecrets } from "@/lib/nodes/crypto";
import { ensureRuntimeConfigLoaded, getRuntimeEnv } from "@/lib/runtimeConfig";
import {
  decryptOAuthSecret,
  encryptOAuthSecret,
  generatePkcePair,
  hashOAuthState,
  redactGoogleSensitiveText,
  validateSafeRedirectPath,
} from "@/lib/nodes/googleOAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import type {
  GoogleOAuthIdentitySummary,
  OAuthProviderId,
  ProviderResourceOption,
} from "@/types";

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const REFRESH_EARLY_WINDOW_MS = 5 * 60 * 1000;
const REFRESH_LEASE_DURATION_MS = 15 * 1000;
const EXTERNAL_FETCH_TIMEOUT_MS = 15 * 1000;

export interface OAuthProviderSpec {
  id: OAuthProviderId;
  label: string;
  credentialFieldKey: string | null;
  defaultConfigFieldKey: string | null;
  resourceLabel: string;
  authorizeUrl: string;
  tokenUrl: string;
  revokeUrl?: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  defaultScopes: readonly string[];
  scopeSeparator: " " | ",";
  usePkce: boolean;
  tokenAuthStyle: "body" | "basic";
  tokenContentType: "form" | "json";
  extraAuthorizeParams?: Record<string, string>;
  defaultExpiresInSeconds: number | null;
}

export const PROVIDER_OAUTH_SPECS: Record<OAuthProviderId, OAuthProviderSpec> = {
  vercel: {
    id: "vercel",
    label: "Vercel",
    credentialFieldKey: "accessToken",
    defaultConfigFieldKey: "projectId",
    get resourceLabel() {
      return trStatic("Vercel projects", "Progetti Vercel");
    },
    authorizeUrl: "https://vercel.com/oauth/authorize",
    tokenUrl: "https://api.vercel.com/login/oauth/token",
    revokeUrl: "https://api.vercel.com/login/oauth/token/revoke",
    clientIdEnv: "VERCEL_CLIENT_ID",
    clientSecretEnv: "VERCEL_CLIENT_SECRET",
    defaultScopes: ["openid", "email", "profile", "offline_access"],
    scopeSeparator: " ",
    usePkce: true,
    tokenAuthStyle: "body",
    tokenContentType: "form",
    defaultExpiresInSeconds: 3600,
  },
  github: {
    id: "github",
    label: "GitHub",
    credentialFieldKey: "personalAccessToken",
    defaultConfigFieldKey: "defaultRepo",
    get resourceLabel() {
      return trStatic("GitHub repositories", "Repository GitHub");
    },
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    clientIdEnv: "GITHUB_CLIENT_ID",
    clientSecretEnv: "GITHUB_CLIENT_SECRET",
    defaultScopes: ["repo", "read:user", "user:email"],
    scopeSeparator: " ",
    usePkce: false,
    tokenAuthStyle: "body",
    tokenContentType: "form",
    defaultExpiresInSeconds: null,
  },
  gitlab: {
    id: "gitlab",
    label: "GitLab",
    credentialFieldKey: "privateToken",
    defaultConfigFieldKey: "defaultProjectId",
    get resourceLabel() {
      return trStatic("GitLab projects", "Progetti GitLab");
    },
    authorizeUrl: "https://gitlab.com/oauth/authorize",
    tokenUrl: "https://gitlab.com/oauth/token",
    revokeUrl: "https://gitlab.com/oauth/revoke",
    clientIdEnv: "GITLAB_CLIENT_ID",
    clientSecretEnv: "GITLAB_CLIENT_SECRET",
    defaultScopes: ["api", "read_user"],
    scopeSeparator: " ",
    usePkce: true,
    tokenAuthStyle: "body",
    tokenContentType: "form",
    defaultExpiresInSeconds: 7200,
  },
  linear: {
    id: "linear",
    label: "Linear",
    credentialFieldKey: "apiKey",
    defaultConfigFieldKey: "defaultTeamId",
    get resourceLabel() {
      return trStatic("Linear teams", "Team Linear");
    },
    authorizeUrl: "https://linear.app/oauth/authorize",
    tokenUrl: "https://api.linear.app/oauth/token",
    revokeUrl: "https://api.linear.app/oauth/revoke",
    clientIdEnv: "LINEAR_CLIENT_ID",
    clientSecretEnv: "LINEAR_CLIENT_SECRET",
    defaultScopes: ["read", "write", "issues:create", "comments:create"],
    scopeSeparator: ",",
    usePkce: true,
    tokenAuthStyle: "body",
    tokenContentType: "form",
    extraAuthorizeParams: { prompt: "consent" },
    defaultExpiresInSeconds: 86400,
  },
  notion: {
    id: "notion",
    label: "Notion",
    credentialFieldKey: "integrationSecret",
    defaultConfigFieldKey: "defaultDatabaseId",
    get resourceLabel() {
      return trStatic("Notion databases", "Database Notion");
    },
    authorizeUrl: "https://api.notion.com/v1/oauth/authorize",
    tokenUrl: "https://api.notion.com/v1/oauth/token",
    clientIdEnv: "NOTION_CLIENT_ID",
    clientSecretEnv: "NOTION_CLIENT_SECRET",
    defaultScopes: [],
    scopeSeparator: " ",
    usePkce: false,
    tokenAuthStyle: "basic",
    tokenContentType: "json",
    extraAuthorizeParams: { owner: "user" },
    defaultExpiresInSeconds: null,
  },
  supabase: {
    id: "supabase",
    label: "Supabase",
    credentialFieldKey: null,
    defaultConfigFieldKey: "projectUrl",
    get resourceLabel() {
      return trStatic("Supabase projects", "Progetti Supabase");
    },
    authorizeUrl: "https://api.supabase.com/v1/oauth/authorize",
    tokenUrl: "https://api.supabase.com/v1/oauth/token",
    clientIdEnv: "SUPABASE_OAUTH_CLIENT_ID",
    clientSecretEnv: "SUPABASE_OAUTH_CLIENT_SECRET",
    defaultScopes: [],
    scopeSeparator: " ",
    usePkce: true,
    tokenAuthStyle: "basic",
    tokenContentType: "form",
    defaultExpiresInSeconds: 3600,
  },
  fatture_in_cloud: {
    id: "fatture_in_cloud",
    label: "Fatture in Cloud",
    credentialFieldKey: "accessToken",
    defaultConfigFieldKey: "companyId",
    get resourceLabel() {
      return trStatic("Fatture in Cloud companies", "Aziende Fatture in Cloud");
    },
    authorizeUrl: "https://api-v2.fattureincloud.it/oauth/authorize",
    tokenUrl: "https://api-v2.fattureincloud.it/oauth/token",
    clientIdEnv: "FIC_CLIENT_ID",
    clientSecretEnv: "FIC_CLIENT_SECRET",
    defaultScopes: [
      "situation:r",
      "entity.clients:r",
      "issued_documents.delivery_notes:a",
      "issued_documents.invoices:a",
      "settings:r",
    ],
    scopeSeparator: " ",
    usePkce: false,
    tokenAuthStyle: "body",
    tokenContentType: "json",
    defaultExpiresInSeconds: 86400,
  },
  slack: {
    id: "slack",
    label: "Slack",
    credentialFieldKey: "botToken",
    defaultConfigFieldKey: "defaultChannel",
    get resourceLabel() {
      return trStatic("Slack channels", "Canali Slack");
    },
    authorizeUrl: "https://slack.com/oauth/v2/authorize",
    tokenUrl: "https://slack.com/api/oauth.v2.access",
    revokeUrl: "https://slack.com/api/auth.revoke",
    clientIdEnv: "SLACK_CLIENT_ID",
    clientSecretEnv: "SLACK_CLIENT_SECRET",
    defaultScopes: ["chat:write", "incoming-webhook", "channels:read", "groups:read"],
    scopeSeparator: ",",
    usePkce: false,
    tokenAuthStyle: "body",
    tokenContentType: "form",
    defaultExpiresInSeconds: null,
  },
  discord: {
    id: "discord",
    label: "Discord",
    credentialFieldKey: null,
    defaultConfigFieldKey: "defaultChannelId",
    get resourceLabel() {
      return trStatic("Discord webhooks & channels", "Webhook e canali Discord");
    },
    authorizeUrl: "https://discord.com/oauth2/authorize",
    tokenUrl: "https://discord.com/api/v10/oauth2/token",
    revokeUrl: "https://discord.com/api/v10/oauth2/token/revoke",
    clientIdEnv: "DISCORD_CLIENT_ID",
    clientSecretEnv: "DISCORD_CLIENT_SECRET",
    defaultScopes: ["identify", "webhook.incoming"],
    scopeSeparator: " ",
    usePkce: false,
    tokenAuthStyle: "body",
    tokenContentType: "form",
    defaultExpiresInSeconds: 604800,
  },
};

export type ProviderOAuthErrorCode =
  | "UNSUPPORTED_PROVIDER"
  | "NOT_CONFIGURED"
  | "INVALID_STATE"
  | "SESSION_MISMATCH"
  | "NEEDS_RECONNECT"
  | "EXCHANGE_FAILED"
  | "REFRESH_FAILED"
  | "IDENTITY_NOT_FOUND";

export class ProviderOAuthError extends Error {
  readonly code: ProviderOAuthErrorCode;
  readonly statusCode: number;

  constructor(code: ProviderOAuthErrorCode, message: string, statusCode = 400) {
    super(redactGoogleSensitiveText(message));
    this.name = "ProviderOAuthError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function isProviderOAuthSupported(value: string): value is OAuthProviderId {
  return Object.prototype.hasOwnProperty.call(PROVIDER_OAUTH_SPECS, value);
}

export function getProviderOAuthSpec(provider: OAuthProviderId): OAuthProviderSpec {
  return PROVIDER_OAUTH_SPECS[provider];
}

export function getGitLabBaseUrl(): string {
  const raw = (getRuntimeEnv("GITLAB_BASE_URL") || "https://gitlab.com")
    .trim()
    .replace(/\/+$/, "");
  assertSafeOutboundUrl(raw);
  return raw;
}

function resolveProviderEndpoints(provider: OAuthProviderId): {
  authorizeUrl: string;
  tokenUrl: string;
  revokeUrl?: string;
} {
  const spec = PROVIDER_OAUTH_SPECS[provider];
  if (provider === "gitlab") {
    const base = getGitLabBaseUrl();
    return {
      authorizeUrl: `${base}/oauth/authorize`,
      tokenUrl: `${base}/oauth/token`,
      revokeUrl: `${base}/oauth/revoke`,
    };
  }
  return {
    authorizeUrl: spec.authorizeUrl,
    tokenUrl: spec.tokenUrl,
    revokeUrl: spec.revokeUrl,
  };
}

export function isProviderOAuthConfigured(provider: OAuthProviderId): boolean {
  const spec = PROVIDER_OAUTH_SPECS[provider];
  return Boolean(getRuntimeEnv(spec.clientIdEnv) && getRuntimeEnv(spec.clientSecretEnv));
}

export function getConfiguredOAuthProvidersMap(): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const key of Object.keys(PROVIDER_OAUTH_SPECS) as OAuthProviderId[]) {
    result[key] = isProviderOAuthConfigured(key);
  }
  return result;
}

function resolveProviderClientConfig(
  provider: OAuthProviderId,
  appOrigin: string
): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const spec = PROVIDER_OAUTH_SPECS[provider];
  const clientId = getRuntimeEnv(spec.clientIdEnv);
  const clientSecret = getRuntimeEnv(spec.clientSecretEnv);
  if (!clientId || !clientSecret) {
    throw new ProviderOAuthError(
      "NOT_CONFIGURED",
      trStatic(
        "Variables {{idEnv}} and {{secretEnv}} are not configured on the server.",
        "Variabili {{idEnv}} e {{secretEnv}} non configurate sul server.",
        { idEnv: spec.clientIdEnv, secretEnv: spec.clientSecretEnv }
      ),
      503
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
    redirectUri: `${cleanOrigin}/api/nodes/oauth/${provider}/callback`,
  };
}

export function buildProviderAuthorizeUrl(params: {
  provider: OAuthProviderId;
  clientId: string;
  redirectUri: string;
  rawState: string;
  codeChallenge?: string | null;
}): string {
  const spec = PROVIDER_OAUTH_SPECS[params.provider];
  const endpoints = resolveProviderEndpoints(params.provider);

  const authParams = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    response_type: "code",
    state: params.rawState,
  });

  if (spec.defaultScopes.length > 0) {
    authParams.set("scope", spec.defaultScopes.join(spec.scopeSeparator));
  }

  if (spec.usePkce && params.codeChallenge) {
    authParams.set("code_challenge", params.codeChallenge);
    authParams.set("code_challenge_method", "S256");
  }

  if (spec.extraAuthorizeParams) {
    for (const [k, v] of Object.entries(spec.extraAuthorizeParams)) {
      authParams.set(k, v);
    }
  }

  return `${endpoints.authorizeUrl}?${authParams.toString()}`;
}

export interface TokenExchangeRequestPayload {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export function buildProviderTokenRequest(params: {
  provider: OAuthProviderId;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code?: string;
  codeVerifier?: string | null;
  refreshToken?: string;
  grantType: "authorization_code" | "refresh_token";
}): TokenExchangeRequestPayload {
  const spec = PROVIDER_OAUTH_SPECS[params.provider];
  const endpoints = resolveProviderEndpoints(params.provider);
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  const fields: Record<string, string> = {
    grant_type: params.grantType,
  };

  if (params.grantType === "authorization_code") {
    if (params.code) fields.code = params.code;
    fields.redirect_uri = params.redirectUri;
    if (spec.usePkce && params.codeVerifier) {
      fields.code_verifier = params.codeVerifier;
    }
  } else if (params.refreshToken) {
    fields.refresh_token = params.refreshToken;
  }

  if (spec.tokenAuthStyle === "basic") {
    const basic = Buffer.from(`${params.clientId}:${params.clientSecret}`, "utf8").toString(
      "base64"
    );
    headers.Authorization = `Basic ${basic}`;
  } else {
    fields.client_id = params.clientId;
    fields.client_secret = params.clientSecret;
  }

  if (spec.tokenContentType === "json") {
    headers["Content-Type"] = "application/json";
    return {
      url: endpoints.tokenUrl,
      headers,
      body: JSON.stringify(fields),
    };
  }

  headers["Content-Type"] = "application/x-www-form-urlencoded";
  return {
    url: endpoints.tokenUrl,
    headers,
    body: new URLSearchParams(fields).toString(),
  };
}

async function fetchJsonSafe(
  url: string,
  init: RequestInit
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXTERNAL_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const raw = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const candidate = raw ? (JSON.parse(raw) as unknown) : null;
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        parsed = candidate as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, data: parsed };
  } finally {
    clearTimeout(timer);
  }
}

export function mapProviderOAuthIdentityRow(
  row: Record<string, unknown>
): GoogleOAuthIdentitySummary {
  const rawStatus = String(row.status || "active");
  const status: GoogleOAuthIdentitySummary["status"] =
    rawStatus === "needs_reconnect" || rawStatus === "revoked" ? rawStatus : "active";

  const rawMeta = row.provider_metadata;
  const metadata: Record<string, string | null> = {};
  if (rawMeta && typeof rawMeta === "object" && !Array.isArray(rawMeta)) {
    for (const [k, v] of Object.entries(rawMeta)) {
      if (typeof v === "string" || v === null) {
        metadata[k] = v;
      }
    }
  }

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
    metadata,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function createProviderOAuthStart(params: {
  workspaceId: string;
  accountId: string;
  provider: OAuthProviderId;
  appOrigin: string;
  connectionId?: string | null;
  redirectAfter?: string | null;
}): Promise<{ authorizeUrl: string; expiresAt: string }> {
  await ensureRuntimeConfigLoaded();
  const client = resolveProviderClientConfig(params.provider, params.appOrigin);
  const spec = PROVIDER_OAUTH_SPECS[params.provider];
  const supabase = getSupabaseAdmin();

  const rawState = randomBytes(32).toString("base64url");
  const stateHash = hashOAuthState(rawState);
  const pkce = spec.usePkce ? generatePkcePair() : null;
  const verifierPlain = pkce ? pkce.codeVerifier : "no-pkce";
  const { ciphertext: encryptedVerifier } = encryptOAuthSecret(verifierPlain);
  const safeRedirectAfter = validateSafeRedirectPath(params.redirectAfter);
  const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS).toISOString();

  const stateId = `oauthst-${Date.now()}-${randomBytes(3).toString("hex")}`;
  const { error: insertErr } = await supabase.from("node_oauth_states").insert({
    id: stateId,
    state_hash: stateHash,
    workspace_id: params.workspaceId,
    account_id: params.accountId,
    provider_family: params.provider,
    target_service: params.provider,
    existing_connection_id: params.connectionId?.trim() || null,
    code_verifier_encrypted: encryptedVerifier,
    redirect_after: safeRedirectAfter,
    requested_scopes: [...spec.defaultScopes],
    expires_at: expiresAt,
  });

  if (insertErr) {
    throw new Error(
      trStatic("Unable to initialize OAuth state: {{msg}}", "Impossibile avviare stato OAuth: {{msg}}", {
        msg: insertErr.message,
      })
    );
  }

  const authorizeUrl = buildProviderAuthorizeUrl({
    provider: params.provider,
    clientId: client.clientId,
    redirectUri: client.redirectUri,
    rawState,
    codeChallenge: pkce?.codeChallenge || null,
  });

  return { authorizeUrl, expiresAt };
}

interface ResolvedAccountProfile {
  externalSub: string;
  accountLabel: string;
  displayName: string | null;
  metadata: Record<string, string | null>;
}

async function resolveProviderAccountProfile(params: {
  provider: OAuthProviderId;
  accessToken: string;
  tokenData: Record<string, unknown>;
}): Promise<ResolvedAccountProfile> {
  const { provider, accessToken, tokenData } = params;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
  };

  if (provider === "vercel") {
    const uiRes = await fetchJsonSafe("https://api.vercel.com/login/oauth/userinfo", {
      method: "GET",
      headers,
    });
    const d = uiRes.data || {};
    const v2Res = !uiRes.ok
      ? await fetchJsonSafe("https://api.vercel.com/v2/user", { method: "GET", headers })
      : null;
    const v2User =
      v2Res?.data?.user && typeof v2Res.data.user === "object"
        ? (v2Res.data.user as Record<string, unknown>)
        : {};
    const sub = String(d.sub || v2User.id || `vercel-${randomBytes(3).toString("hex")}`);
    const email = String(d.email || v2User.email || d.preferred_username || v2User.username || sub);
    const name =
      typeof d.name === "string"
        ? d.name
        : typeof v2User.name === "string"
          ? v2User.name
          : typeof v2User.username === "string"
            ? v2User.username
            : null;
    return {
      externalSub: sub,
      accountLabel: email,
      displayName: name,
      metadata: {
        teamId: typeof tokenData.team_id === "string" ? tokenData.team_id : null,
      },
    };
  }

  if (provider === "github") {
    const ghHeaders = {
      ...headers,
      "User-Agent": "Chrono-App/3.0",
    };
    const uRes = await fetchJsonSafe("https://api.github.com/user", {
      method: "GET",
      headers: ghHeaders,
    });
    const u = uRes.data || {};
    const login = typeof u.login === "string" ? u.login : "";
    let email = typeof u.email === "string" && u.email ? u.email : "";
    if (!email) {
      const eRes = await fetchJsonSafe("https://api.github.com/user/emails", {
        method: "GET",
        headers: ghHeaders,
      });
      if (eRes.ok && Array.isArray(eRes.data)) {
        const primary = (eRes.data as Array<Record<string, unknown>>).find(
          (item) => item.primary === true && typeof item.email === "string"
        );
        if (primary && typeof primary.email === "string") email = primary.email;
      }
    }
    const sub = String(u.id || login || `github-${randomBytes(3).toString("hex")}`);
    return {
      externalSub: sub,
      accountLabel: email || (login ? `@${login}` : sub),
      displayName: typeof u.name === "string" ? u.name : login || null,
      metadata: { login: login || null },
    };
  }

  if (provider === "gitlab") {
    const base = getGitLabBaseUrl();
    const uRes = await fetchJsonSafe(`${base}/api/v4/user`, { method: "GET", headers });
    const u = uRes.data || {};
    const username = typeof u.username === "string" ? u.username : "";
    const email = typeof u.email === "string" ? u.email : "";
    const sub = String(u.id || username || `gitlab-${randomBytes(3).toString("hex")}`);
    return {
      externalSub: sub,
      accountLabel: email || (username ? `@${username}` : sub),
      displayName: typeof u.name === "string" ? u.name : username || null,
      metadata: { baseUrl: base, username: username || null },
    };
  }

  if (provider === "linear") {
    const gRes = await fetchJsonSafe("https://api.linear.app/graphql", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "{ viewer { id name email organization { id name } } }",
      }),
    });
    const dataObj =
      gRes.data?.data && typeof gRes.data.data === "object"
        ? (gRes.data.data as Record<string, unknown>)
        : {};
    const viewer =
      dataObj.viewer && typeof dataObj.viewer === "object"
        ? (dataObj.viewer as Record<string, unknown>)
        : {};
    const org =
      viewer.organization && typeof viewer.organization === "object"
        ? (viewer.organization as Record<string, unknown>)
        : {};
    const sub = String(viewer.id || `linear-${randomBytes(3).toString("hex")}`);
    const email = String(viewer.email || viewer.name || sub);
    return {
      externalSub: sub,
      accountLabel: email,
      displayName: typeof viewer.name === "string" ? viewer.name : null,
      metadata: {
        organizationName: typeof org.name === "string" ? org.name : null,
      },
    };
  }

  if (provider === "notion") {
    const wsId = typeof tokenData.workspace_id === "string" ? tokenData.workspace_id : "";
    const wsName = typeof tokenData.workspace_name === "string" ? tokenData.workspace_name : "";
    const botId = typeof tokenData.bot_id === "string" ? tokenData.bot_id : "";
    const ownerObj =
      tokenData.owner && typeof tokenData.owner === "object"
        ? (tokenData.owner as Record<string, unknown>)
        : {};
    const ownerUser =
      ownerObj.user && typeof ownerObj.user === "object"
        ? (ownerObj.user as Record<string, unknown>)
        : {};
    const ownerPerson =
      ownerUser.person && typeof ownerUser.person === "object"
        ? (ownerUser.person as Record<string, unknown>)
        : {};
    const ownerEmail =
      typeof ownerPerson.email === "string" && ownerPerson.email
        ? ownerPerson.email
        : null;
    const ownerName = typeof ownerUser.name === "string" ? ownerUser.name : null;
    const sub = wsId || botId || `notion-${randomBytes(3).toString("hex")}`;
    return {
      externalSub: sub,
      accountLabel: ownerEmail || wsName || `Notion (${sub.slice(0, 8)})`,
      displayName: wsName ? `${wsName}${ownerName ? ` (${ownerName})` : ""}` : ownerName,
      metadata: {
        workspaceId: wsId || null,
        workspaceName: wsName || null,
        botId: botId || null,
      },
    };
  }

  if (provider === "supabase") {
    const orgRes = await fetchJsonSafe("https://api.supabase.com/v1/organizations", {
      method: "GET",
      headers,
    });
    let orgName: string | null = null;
    let orgId = "";
    if (orgRes.ok && orgRes.data) {
      // Supabase /v1/organizations returns a JSON array; guard handle if parsed differently
    }
    const rawOrgRes = await fetch("https://api.supabase.com/v1/organizations", {
      method: "GET",
      headers,
    }).catch(() => null);
    if (rawOrgRes && rawOrgRes.ok) {
      const list = (await rawOrgRes.json().catch(() => [])) as Array<Record<string, unknown>>;
      if (Array.isArray(list) && list[0]) {
        orgId = String(list[0].id || "");
        orgName = typeof list[0].name === "string" ? list[0].name : null;
      }
    }
    const sub = orgId || `supa-${randomBytes(3).toString("hex")}`;
    return {
      externalSub: sub,
      accountLabel: orgName ? `Org ${orgName}` : `Supabase Org ${sub.slice(0, 8)}`,
      displayName: orgName,
      metadata: { organizationId: orgId || null, organizationName: orgName },
    };
  }

  if (provider === "fatture_in_cloud") {
    const uRes = await fetchJsonSafe("https://api-v2.fattureincloud.it/user/info", {
      method: "GET",
      headers,
    });
    const dataObj =
      uRes.data?.data && typeof uRes.data.data === "object"
        ? (uRes.data.data as Record<string, unknown>)
        : {};
    const sub = String(dataObj.id || `fic-${randomBytes(3).toString("hex")}`);
    const email = String(dataObj.email || dataObj.name || sub);
    return {
      externalSub: sub,
      accountLabel: email,
      displayName: typeof dataObj.name === "string" ? dataObj.name : null,
      metadata: {},
    };
  }

  if (provider === "slack") {
    const teamObj =
      tokenData.team && typeof tokenData.team === "object"
        ? (tokenData.team as Record<string, unknown>)
        : {};
    const teamId = typeof teamObj.id === "string" ? teamObj.id : "";
    const teamName = typeof teamObj.name === "string" ? teamObj.name : "";
    const incomingObj =
      tokenData.incoming_webhook && typeof tokenData.incoming_webhook === "object"
        ? (tokenData.incoming_webhook as Record<string, unknown>)
        : {};
    const channelName =
      typeof incomingObj.channel === "string" ? incomingObj.channel : null;
    const sub = teamId || `slack-${randomBytes(3).toString("hex")}`;
    return {
      externalSub: sub,
      accountLabel: teamName ? `Workspace ${teamName}` : `Slack ${sub}`,
      displayName: channelName ? `${teamName || "Slack"} (${channelName})` : teamName || null,
      metadata: {
        teamId: teamId || null,
        teamName: teamName || null,
        channelId: typeof incomingObj.channel_id === "string" ? incomingObj.channel_id : null,
      },
    };
  }

  // Discord
  const uRes = await fetchJsonSafe("https://discord.com/api/v10/users/@me", {
    method: "GET",
    headers,
  });
  const u = uRes.data || {};
  const webhookObj =
    tokenData.webhook && typeof tokenData.webhook === "object"
      ? (tokenData.webhook as Record<string, unknown>)
      : {};
  const username = typeof u.username === "string" ? u.username : "";
  const email = typeof u.email === "string" && u.email ? u.email : "";
  const sub = String(u.id || webhookObj.guild_id || `discord-${randomBytes(3).toString("hex")}`);
  return {
    externalSub: sub,
    accountLabel: email || (username ? `@${username}` : sub),
    displayName:
      typeof u.global_name === "string"
        ? u.global_name
        : username || (typeof webhookObj.name === "string" ? webhookObj.name : null),
    metadata: {
      guildId: typeof webhookObj.guild_id === "string" ? webhookObj.guild_id : null,
      channelId: typeof webhookObj.channel_id === "string" ? webhookObj.channel_id : null,
      webhookName: typeof webhookObj.name === "string" ? webhookObj.name : null,
    },
  };
}

function parseScopeList(raw: unknown, fallback: readonly string[]): string[] {
  if (typeof raw === "string" && raw.trim()) {
    return Array.from(
      new Set(
        raw
          .split(/[\s,]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
  }
  return [...fallback];
}

export async function handleProviderOAuthCallback(params: {
  provider: OAuthProviderId;
  rawState: string;
  code: string;
  currentAccountId: string | null;
  appOrigin: string;
}): Promise<{
  workspaceId: string;
  provider: OAuthProviderId;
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

  const { data: stateRow, error: stateErr } = await supabase
    .from("node_oauth_states")
    .update({ consumed_at: nowIso })
    .eq("state_hash", stateHash)
    .eq("provider_family", params.provider)
    .is("consumed_at", null)
    .gt("expires_at", nowIso)
    .select("*")
    .maybeSingle();

  if (stateErr || !stateRow) {
    throw new ProviderOAuthError(
      "INVALID_STATE",
      trStatic(
        "Invalid, expired, or already used OAuth state. Try again.",
        "Stato OAuth non valido, scaduto o già utilizzato. Riprova."
      ),
      400
    );
  }

  const expectedAccountId = String(stateRow.account_id);
  if (params.currentAccountId && params.currentAccountId !== expectedAccountId) {
    throw new ProviderOAuthError(
      "SESSION_MISMATCH",
      trStatic(
        "User session differs from the session that initiated the connection.",
        "Sessione utente diversa rispetto a quella che ha avviato il collegamento."
      ),
      403
    );
  }

  const workspaceId = String(stateRow.workspace_id);
  const existingConnectionId =
    typeof stateRow.existing_connection_id === "string"
      ? stateRow.existing_connection_id
      : null;
  const redirectAfter = validateSafeRedirectPath(
    typeof stateRow.redirect_after === "string" ? stateRow.redirect_after : null
  );
  const codeVerifier = decryptOAuthSecret(String(stateRow.code_verifier_encrypted));
  const client = resolveProviderClientConfig(params.provider, params.appOrigin);
  const spec = PROVIDER_OAUTH_SPECS[params.provider];

  const tokenReq = buildProviderTokenRequest({
    provider: params.provider,
    clientId: client.clientId,
    clientSecret: client.clientSecret,
    redirectUri: client.redirectUri,
    code: params.code,
    codeVerifier,
    grantType: "authorization_code",
  });

  const tokenRes = await fetchJsonSafe(tokenReq.url, {
    method: "POST",
    headers: tokenReq.headers,
    body: tokenReq.body,
  });

  const tokenData = tokenRes.data || {};
  const accessToken =
    typeof tokenData.access_token === "string" ? tokenData.access_token.trim() : "";

  if (!tokenRes.ok || !accessToken || tokenData.ok === false) {
    const errMsg =
      (typeof tokenData.error_description === "string" && tokenData.error_description) ||
      (typeof tokenData.error === "string" && tokenData.error) ||
      trStatic(
        "{{label}} token exchange failed (HTTP {{status}})",
        "Scambio token {{label}} fallito (HTTP {{status}})",
        { label: spec.label, status: tokenRes.status }
      );
    throw new ProviderOAuthError("EXCHANGE_FAILED", errMsg, 400);
  }

  const expiresIn =
    typeof tokenData.expires_in === "number" && tokenData.expires_in > 0
      ? tokenData.expires_in
      : spec.defaultExpiresInSeconds;
  const tokenExpiresAt = expiresIn
    ? new Date(Date.now() + expiresIn * 1000).toISOString()
    : null;

  const profile = await resolveProviderAccountProfile({
    provider: params.provider,
    accessToken,
    tokenData,
  });

  const { data: priorIdentity } = await supabase
    .from("node_oauth_identities")
    .select("id, granted_scopes")
    .eq("workspace_id", workspaceId)
    .eq("provider_family", params.provider)
    .eq("google_sub", profile.externalSub)
    .maybeSingle();

  const priorScopes = Array.isArray(priorIdentity?.granted_scopes)
    ? priorIdentity.granted_scopes.filter((s): s is string => typeof s === "string")
    : [];
  const returnedScopes = parseScopeList(tokenData.scope, spec.defaultScopes);
  const mergedScopes = Array.from(new Set([...priorScopes, ...returnedScopes]));

  const identityId = priorIdentity?.id
    ? String(priorIdentity.id)
    : `oid-${params.provider}-${Date.now()}-${randomBytes(3).toString("hex")}`;

  const { data: existingTokenRow } = await supabase
    .from("node_oauth_tokens")
    .select("refresh_token_encrypted, key_version")
    .eq("identity_id", identityId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  const newRefreshPlain =
    typeof tokenData.refresh_token === "string" && tokenData.refresh_token.trim()
      ? tokenData.refresh_token.trim()
      : null;

  const encAccess = encryptOAuthSecret(accessToken);
  const encryptedRefresh = newRefreshPlain
    ? encryptOAuthSecret(newRefreshPlain).ciphertext
    : existingTokenRow?.refresh_token_encrypted
      ? String(existingTokenRow.refresh_token_encrypted)
      : null;

  const { error: upsertIdErr } = await supabase.from("node_oauth_identities").upsert(
    {
      id: identityId,
      workspace_id: workspaceId,
      provider_family: params.provider,
      google_sub: profile.externalSub,
      email: profile.accountLabel,
      display_name: profile.displayName,
      granted_scopes: mergedScopes,
      provider_metadata: profile.metadata,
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

  if (!upsertIdErr) {
    // Saved identity
  } else {
    throw new Error(
      trStatic(
        "Error saving {{label}} identity: {{msg}}",
        "Errore salvataggio identita {{label}}: {{msg}}",
        { label: spec.label, msg: upsertIdErr.message }
      )
    );
  }

  const { error: upsertTokErr } = await supabase.from("node_oauth_tokens").upsert({
    identity_id: identityId,
    workspace_id: workspaceId,
    key_version: encAccess.keyVersion,
    access_token_encrypted: encAccess.ciphertext,
    refresh_token_encrypted: encryptedRefresh,
    token_expires_at: tokenExpiresAt,
    updated_at: nowIso,
  });

  if (upsertTokErr) {
    throw new Error(
      trStatic(
        "Error saving encrypted {{label}} token: {{msg}}",
        "Errore salvataggio token cifrato {{label}}: {{msg}}",
        { label: spec.label, msg: upsertTokErr.message }
      )
    );
  }

  // Extract optional OAuth-issued webhook URLs (Discord incoming webhook / Slack incoming webhook)
  const extraSecretsToStore: Record<string, string> = {};
  const extraConfigPatch: Record<string, string> = {};

  if (params.provider === "discord") {
    const whObj =
      tokenData.webhook && typeof tokenData.webhook === "object"
        ? (tokenData.webhook as Record<string, unknown>)
        : null;
    if (whObj && typeof whObj.url === "string" && whObj.url.trim()) {
      extraSecretsToStore.webhookUrl = whObj.url.trim();
    }
    if (whObj && typeof whObj.channel_id === "string" && whObj.channel_id.trim()) {
      extraConfigPatch.defaultChannelId = whObj.channel_id.trim();
    }
  } else if (params.provider === "slack") {
    const inWh =
      tokenData.incoming_webhook && typeof tokenData.incoming_webhook === "object"
        ? (tokenData.incoming_webhook as Record<string, unknown>)
        : null;
    if (inWh && typeof inWh.url === "string" && inWh.url.trim()) {
      extraSecretsToStore.webhookUrl = inWh.url.trim();
    }
    if (inWh && typeof inWh.channel_id === "string" && inWh.channel_id.trim()) {
      extraConfigPatch.defaultChannel = inWh.channel_id.trim();
    }
  } else if (params.provider === "gitlab") {
    extraConfigPatch.baseUrl = getGitLabBaseUrl();
  }

  let finalConnectionId = "";
  if (existingConnectionId) {
    const { data: existingConn } = await supabase
      .from("node_connections")
      .select("id, config")
      .eq("id", existingConnectionId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (existingConn?.id) {
      const mergedCfg = {
        ...(existingConn.config && typeof existingConn.config === "object"
          ? (existingConn.config as Record<string, unknown>)
          : {}),
        ...extraConfigPatch,
      };
      await supabase
        .from("node_connections")
        .update({
          oauth_identity_id: identityId,
          auth_type: "oauth2",
          status: "active",
          has_credentials: true,
          credential_hint: profile.accountLabel,
          config: mergedCfg,
          last_tested_at: nowIso,
          last_error: null,
          updated_at: nowIso,
        })
        .eq("id", existingConnectionId)
        .eq("workspace_id", workspaceId);
      finalConnectionId = String(existingConn.id);
    }
  }

  if (!finalConnectionId) {
    const { data: sameConn } = await supabase
      .from("node_connections")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("provider", params.provider)
      .eq("oauth_identity_id", identityId)
      .limit(1)
      .maybeSingle();

    if (sameConn?.id) {
      finalConnectionId = String(sameConn.id);
    } else {
      finalConnectionId = `nconn-${Date.now()}-${randomBytes(2).toString("hex")}`;
      const accountSlug = profile.accountLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 18);
      const uniqueIdentifier = accountSlug
        ? `${params.provider.replace(/_/g, "-")}-${accountSlug}-${finalConnectionId.slice(-4)}`
        : `${params.provider.replace(/_/g, "-")}-oauth-${finalConnectionId.slice(-4)}`;
      await supabase.from("node_connections").insert({
        id: finalConnectionId,
        workspace_id: workspaceId,
        provider: params.provider,
        name: `${spec.label} (${profile.accountLabel})`,
        status: "active",
        auth_type: "oauth2",
        config: {
          identifier: uniqueIdentifier,
          ...extraConfigPatch,
        },
        has_credentials: true,
        credential_hint: profile.accountLabel,
        oauth_identity_id: identityId,
        created_by: expectedAccountId,
        last_tested_at: nowIso,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  }

  if (Object.keys(extraSecretsToStore).length > 0 && finalConnectionId) {
    await supabase.from("node_connection_secrets").upsert({
      connection_id: finalConnectionId,
      workspace_id: workspaceId,
      credentials_encrypted: encryptSecrets(extraSecretsToStore),
      updated_at: nowIso,
    });
  }

  return {
    workspaceId,
    provider: params.provider,
    connectionId: finalConnectionId,
    identityId,
    email: profile.accountLabel,
    grantedScopes: mergedScopes,
    redirectAfter,
  };
}

export async function getValidProviderAccessToken(params: {
  workspaceId: string;
  identityId: string;
  provider: OAuthProviderId;
  forceRefresh?: boolean;
}): Promise<{
  accessToken: string;
  email: string;
  identityId: string;
}> {
  await ensureRuntimeConfigLoaded();
  const supabase = getSupabaseAdmin();
  const spec = PROVIDER_OAUTH_SPECS[params.provider];

  const loadPair = async () => {
    const [{ data: idRow }, { data: tokRow }] = await Promise.all([
      supabase
        .from("node_oauth_identities")
        .select("*")
        .eq("id", params.identityId)
        .eq("workspace_id", params.workspaceId)
        .eq("provider_family", params.provider)
        .maybeSingle(),
      supabase
        .from("node_oauth_tokens")
        .select("*")
        .eq("identity_id", params.identityId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle(),
    ]);
    if (!idRow || !tokRow) {
      throw new ProviderOAuthError(
        "IDENTITY_NOT_FOUND",
        trStatic(
          "{{label}} account not connected. Run Connect {{label}} account.",
          "Account {{label}} non collegato. Esegui Collega account {{label}}.",
          { label: spec.label }
        ),
        401
      );
    }
    return { idRow, tokRow };
  };

  let { idRow, tokRow } = await loadPair();
  if (idRow.status !== "active") {
    throw new ProviderOAuthError(
      "NEEDS_RECONNECT",
      String(
        idRow.last_error ||
          trStatic(
            "{{label}} authorization expired or revoked.",
            "Autorizzazione {{label}} scaduta o revocata.",
            { label: spec.label }
          )
      ),
      401
    );
  }

  const expiresMs = tokRow.token_expires_at ? Date.parse(String(tokRow.token_expires_at)) : NaN;
  const isNonExpiring = !tokRow.token_expires_at || !Number.isFinite(expiresMs);

  if (
    !params.forceRefresh &&
    tokRow.access_token_encrypted &&
    (isNonExpiring || expiresMs > Date.now() + REFRESH_EARLY_WINDOW_MS)
  ) {
    return {
      accessToken: decryptOAuthSecret(
        String(tokRow.access_token_encrypted),
        typeof tokRow.key_version === "number" ? tokRow.key_version : 1
      ),
      email: String(idRow.email || ""),
      identityId: String(idRow.id),
    };
  }

  if (!tokRow.refresh_token_encrypted) {
    const errMsg = trStatic(
      "{{label}} token expired without refresh_token. Reconnect your account.",
      "Token {{label}} scaduto e privo di refresh_token. Ricollega il tuo account.",
      { label: spec.label }
    );
    await supabase
      .from("node_oauth_identities")
      .update({ status: "needs_reconnect", last_error: errMsg, updated_at: new Date().toISOString() })
      .eq("id", params.identityId);
    throw new ProviderOAuthError("NEEDS_RECONNECT", errMsg, 401);
  }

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
    for (let attempt = 0; attempt < 6; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const reloaded = await loadPair();
      idRow = reloaded.idRow;
      tokRow = reloaded.tokRow;
      if (idRow.status !== "active") {
        throw new ProviderOAuthError(
          "NEEDS_RECONNECT",
          trStatic(
            "{{label}} connection expired during refresh.",
            "Collegamento {{label}} scaduto durante il rinnovo.",
            { label: spec.label }
          ),
          401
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
          email: String(idRow.email || ""),
          identityId: String(idRow.id),
        };
      }
    }
  }

  try {
    const refreshToken = decryptOAuthSecret(
      String(tokRow.refresh_token_encrypted),
      typeof tokRow.key_version === "number" ? tokRow.key_version : 1
    );
    const client = resolveProviderClientConfig(
      params.provider,
      process.env.NEXT_PUBLIC_APP_URL ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        "http://localhost:3000"
    );

    const reqPayload = buildProviderTokenRequest({
      provider: params.provider,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
      redirectUri: client.redirectUri,
      refreshToken,
      grantType: "refresh_token",
    });

    const refreshRes = await fetchJsonSafe(reqPayload.url, {
      method: "POST",
      headers: reqPayload.headers,
      body: reqPayload.body,
    });
    const refreshJson = refreshRes.data || {};
    const newAccess =
      typeof refreshJson.access_token === "string" ? refreshJson.access_token.trim() : "";

    if (!refreshRes.ok || !newAccess) {
      const errCode = typeof refreshJson.error === "string" ? refreshJson.error : "";
      const errDesc =
        typeof refreshJson.error_description === "string"
          ? refreshJson.error_description
          : trStatic(
              "{{label}} token refresh failed (HTTP {{status}})",
              "Rinnovo token {{label}} fallito (HTTP {{status}})",
              { label: spec.label, status: refreshRes.status }
            );
      const permanent =
        errCode === "invalid_grant" ||
        errCode === "invalid_token" ||
        refreshRes.status === 400 ||
        refreshRes.status === 401;
      if (permanent) {
        await supabase
          .from("node_oauth_identities")
          .update({
            status: "needs_reconnect",
            last_error: redactGoogleSensitiveText(errDesc),
            refresh_lease_until: null,
            refresh_lease_owner: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", params.identityId);
        throw new ProviderOAuthError("NEEDS_RECONNECT", errDesc, 401);
      }
      throw new ProviderOAuthError("REFRESH_FAILED", errDesc, 502);
    }

    const newRefresh =
      typeof refreshJson.refresh_token === "string" && refreshJson.refresh_token.trim()
        ? refreshJson.refresh_token.trim()
        : null;
    const expiresIn =
      typeof refreshJson.expires_in === "number" && refreshJson.expires_in > 0
        ? refreshJson.expires_in
        : spec.defaultExpiresInSeconds || 3600;
    const nextExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    const encAccess = encryptOAuthSecret(newAccess);
    const encryptedRefreshToSave = newRefresh
      ? encryptOAuthSecret(newRefresh).ciphertext
      : String(tokRow.refresh_token_encrypted);

    await Promise.all([
      supabase.from("node_oauth_tokens").upsert({
        identity_id: params.identityId,
        workspace_id: params.workspaceId,
        key_version: encAccess.keyVersion,
        access_token_encrypted: encAccess.ciphertext,
        refresh_token_encrypted: encryptedRefreshToSave,
        token_expires_at: nextExpiresAt,
        updated_at: new Date().toISOString(),
      }),
      supabase
        .from("node_oauth_identities")
        .update({
          status: "active",
          last_error: null,
          token_expires_at: nextExpiresAt,
          refresh_lease_until: null,
          refresh_lease_owner: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.identityId),
    ]);

    return {
      accessToken: newAccess,
      email: String(idRow.email || ""),
      identityId: String(idRow.id),
    };
  } finally {
    await supabase
      .from("node_oauth_identities")
      .update({ refresh_lease_until: null, refresh_lease_owner: null })
      .eq("id", params.identityId)
      .eq("refresh_lease_owner", leaseOwner);
  }
}

export async function disconnectProviderOAuth(params: {
  workspaceId: string;
  provider: OAuthProviderId;
  connectionId?: string | null;
  identityId?: string | null;
  revokeRemote?: boolean;
}): Promise<{ disconnectedConnections: number; revokedIdentity: boolean }> {
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  let targetIdentityId = params.identityId?.trim() || null;

  if (params.connectionId) {
    const { data: conn } = await supabase
      .from("node_connections")
      .select("oauth_identity_id")
      .eq("id", params.connectionId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();

    if (conn?.oauth_identity_id && !targetIdentityId) {
      targetIdentityId = String(conn.oauth_identity_id);
    }

    await supabase
      .from("node_connections")
      .update({
        oauth_identity_id: null,
        has_credentials: false,
        credential_hint: null,
        status: "paused",
        last_error: trStatic("{{label}} account disconnected.", "Account {{label}} scollegato.", {
          label: PROVIDER_OAUTH_SPECS[params.provider].label,
        }),
        updated_at: nowIso,
      })
      .eq("id", params.connectionId)
      .eq("workspace_id", params.workspaceId);

    if (!targetIdentityId) {
      return { disconnectedConnections: 1, revokedIdentity: false };
    }
  }

  if (!targetIdentityId) {
    return { disconnectedConnections: 0, revokedIdentity: false };
  }

  if (params.revokeRemote !== false) {
    const endpoints = resolveProviderEndpoints(params.provider);
    if (endpoints.revokeUrl) {
      const { data: tokRow } = await supabase
        .from("node_oauth_tokens")
        .select("access_token_encrypted, refresh_token_encrypted, key_version")
        .eq("identity_id", targetIdentityId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle();

      if (tokRow) {
        try {
          const kv = typeof tokRow.key_version === "number" ? tokRow.key_version : 1;
          const rawTok = tokRow.refresh_token_encrypted
            ? decryptOAuthSecret(String(tokRow.refresh_token_encrypted), kv)
            : tokRow.access_token_encrypted
              ? decryptOAuthSecret(String(tokRow.access_token_encrypted), kv)
              : "";
          if (rawTok) {
            const client = resolveProviderClientConfig(
              params.provider,
              process.env.NEXT_PUBLIC_APP_URL ||
                process.env.NEXT_PUBLIC_SITE_URL ||
                "http://localhost:3000"
            );
            await fetch(endpoints.revokeUrl, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({
                token: rawTok,
                client_id: client.clientId,
                client_secret: client.clientSecret,
              }).toString(),
            }).catch(() => undefined);
          }
        } catch {
          // Ignore decryption / network issue when disconnecting local vault
        }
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
        last_error: trStatic("Disconnected by user.", "Scollegato dall'utente."),
        updated_at: nowIso,
      })
      .eq("id", targetIdentityId)
      .eq("workspace_id", params.workspaceId),
    supabase
      .from("node_connections")
      .update({
        oauth_identity_id: null,
        has_credentials: false,
        credential_hint: null,
        status: "paused",
        last_error: trStatic("Account disconnected.", "Account scollegato."),
        updated_at: nowIso,
      })
      .eq("workspace_id", params.workspaceId)
      .eq("oauth_identity_id", targetIdentityId),
  ]);

  return { disconnectedConnections: 1, revokedIdentity: true };
}

export async function resolveSupabaseServiceKeyFromOAuth(params: {
  workspaceId: string;
  identityId: string;
  projectUrl?: string | null;
  projectRef?: string | null;
}): Promise<string | null> {
  let ref = (params.projectRef || "").trim();
  if (!ref && params.projectUrl) {
    const match = /https:\/\/([a-z0-9-]+)\.supabase\.(?:co|in|red)/i.exec(params.projectUrl);
    if (match?.[1]) ref = match[1];
  }
  if (!ref) return null;

  const { accessToken } = await getValidProviderAccessToken({
    workspaceId: params.workspaceId,
    identityId: params.identityId,
    provider: "supabase",
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXTERNAL_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://api.supabase.com/v1/projects/${encodeURIComponent(ref)}/api-keys`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const keys = (await res.json().catch(() => [])) as Array<Record<string, unknown>>;
    if (!Array.isArray(keys)) return null;
    const serviceRole = keys.find(
      (k) => k.name === "service_role" || k.type === "secret"
    );
    return typeof serviceRole?.api_key === "string" ? serviceRole.api_key.trim() : null;
  } finally {
    clearTimeout(timer);
  }
}

export async function discoverProviderResources(params: {
  workspaceId: string;
  provider: string;
  identityId?: string | null;
  connectionId?: string | null;
  inlineToken?: string | null;
  baseUrl?: string | null;
}): Promise<{ resources: ProviderResourceOption[]; targetField: string | null }> {
  const { provider } = params;

  const resolveToken = async (): Promise<string> => {
    if (params.inlineToken && params.inlineToken.trim()) {
      return params.inlineToken.trim();
    }
    if (isProviderOAuthSupported(provider) && params.identityId) {
      const tok = await getValidProviderAccessToken({
        workspaceId: params.workspaceId,
        identityId: params.identityId,
        provider,
      });
      return tok.accessToken;
    }
    if (params.connectionId) {
      const supabase = getSupabaseAdmin();
      const [{ data: conn }, { data: sec }] = await Promise.all([
        supabase
          .from("node_connections")
          .select("oauth_identity_id")
          .eq("id", params.connectionId)
          .eq("workspace_id", params.workspaceId)
          .maybeSingle(),
        supabase
          .from("node_connection_secrets")
          .select("credentials_encrypted")
          .eq("connection_id", params.connectionId)
          .eq("workspace_id", params.workspaceId)
          .maybeSingle(),
      ]);

      if (conn?.oauth_identity_id && isProviderOAuthSupported(provider)) {
        const tok = await getValidProviderAccessToken({
          workspaceId: params.workspaceId,
          identityId: String(conn.oauth_identity_id),
          provider,
        });
        return tok.accessToken;
      }
      if (sec?.credentials_encrypted) {
        const { decryptSecrets } = await import("@/lib/nodes/crypto");
        const creds = decryptSecrets(sec.credentials_encrypted);
        const candidate =
          creds.accessToken ||
          creds.personalAccessToken ||
          creds.privateToken ||
          creds.apiKey ||
          creds.integrationSecret ||
          creds.botToken ||
          creds.apiToken ||
          "";
        if (candidate) return candidate;
      }
    }
    throw new ProviderOAuthError(
      "IDENTITY_NOT_FOUND",
      trStatic(
        "Connect your account first or enter a token to discover resources.",
        "Collega prima l'account o inserisci un token per scoprire le risorse."
      ),
      400
    );
  };

  const token = await resolveToken();

  if (provider === "vercel") {
    const res = await fetchJsonSafe("https://api.vercel.com/v9/projects?limit=50", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    const list = Array.isArray(res.data?.projects)
      ? (res.data.projects as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "projectId",
      resources: list.map((p) => ({
        id: String(p.id || ""),
        label: String(p.name || p.id || ""),
        hint: typeof p.framework === "string" ? p.framework : null,
        extra: { projectId: String(p.id || "") },
      })),
    };
  }

  if (provider === "github") {
    const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Chrono-App/3.0",
      },
    });
    const list = res.ok
      ? ((await res.json().catch(() => [])) as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "defaultRepo",
      resources: (Array.isArray(list) ? list : []).map((r) => ({
        id: String(r.full_name || ""),
        label: String(r.full_name || ""),
        hint: r.private ? trStatic("Private", "Privato") : trStatic("Public", "Pubblico"),
        extra: { defaultRepo: String(r.full_name || "") },
      })),
    };
  }

  if (provider === "gitlab") {
    const base = params.baseUrl?.trim() ? params.baseUrl.trim().replace(/\/+$/, "") : getGitLabBaseUrl();
    assertSafeOutboundUrl(base);
    const hdr: Record<string, string> =
      token.startsWith("glpat-") || token.startsWith("glptt-")
        ? { "PRIVATE-TOKEN": token }
        : { Authorization: `Bearer ${token}` };
    const res = await fetch(
      `${base}/api/v4/projects?membership=true&simple=true&per_page=100&order_by=last_activity_at`,
      { method: "GET", headers: hdr }
    );
    const list = res.ok
      ? ((await res.json().catch(() => [])) as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "defaultProjectId",
      resources: (Array.isArray(list) ? list : []).map((p) => ({
        id: String(p.id || ""),
        label: String(p.path_with_namespace || p.name || p.id || ""),
        hint: `ID ${String(p.id || "")}`,
        extra: { defaultProjectId: String(p.id || ""), baseUrl: base },
      })),
    };
  }

  if (provider === "linear") {
    const authHdr = token.startsWith("lin_api_") ? token : `Bearer ${token}`;
    const res = await fetchJsonSafe("https://api.linear.app/graphql", {
      method: "POST",
      headers: { Authorization: authHdr, "Content-Type": "application/json" },
      body: JSON.stringify({ query: "{ teams(first: 50) { nodes { id name key } } }" }),
    });
    const dataObj =
      res.data?.data && typeof res.data.data === "object"
        ? (res.data.data as Record<string, unknown>)
        : {};
    const teamsObj =
      dataObj.teams && typeof dataObj.teams === "object"
        ? (dataObj.teams as Record<string, unknown>)
        : {};
    const nodes = Array.isArray(teamsObj.nodes)
      ? (teamsObj.nodes as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "defaultTeamId",
      resources: nodes.map((t) => ({
        id: String(t.id || ""),
        label: `${String(t.name || "")} (${String(t.key || "")})`,
        hint: String(t.key || ""),
        extra: { defaultTeamId: String(t.id || "") },
      })),
    };
  }

  if (provider === "notion") {
    const res = await fetchJsonSafe("https://api.notion.com/v1/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filter: { property: "object", value: "database" },
        page_size: 50,
      }),
    });
    const results = Array.isArray(res.data?.results)
      ? (res.data.results as Array<Record<string, unknown>>)
      : [];
    const extractNotionTitle = (db: Record<string, unknown>) => {
      if (Array.isArray(db.title)) {
        const text = (db.title as Array<Record<string, unknown>>)
          .map((item) => (typeof item.plain_text === "string" ? item.plain_text : ""))
          .join("")
          .trim();
        if (text) return text;
      }
      return String(db.id || "");
    };
    return {
      targetField: "defaultDatabaseId",
      resources: results.map((db) => ({
        id: String(db.id || ""),
        label: extractNotionTitle(db),
        hint: "Database",
        extra: { defaultDatabaseId: String(db.id || "") },
      })),
    };
  }

  if (provider === "supabase") {
    const res = await fetch("https://api.supabase.com/v1/projects", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    const list = res.ok
      ? ((await res.json().catch(() => [])) as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "projectUrl",
      resources: (Array.isArray(list) ? list : []).map((p) => {
        const ref = String(p.id || "");
        const url = `https://${ref}.supabase.co`;
        return {
          id: url,
          label: `${String(p.name || ref)} (${ref})`,
          hint: typeof p.region === "string" ? p.region : null,
          extra: { projectUrl: url, supabaseProjectRef: ref },
        };
      }),
    };
  }

  if (provider === "fatture_in_cloud") {
    const res = await fetchJsonSafe("https://api-v2.fattureincloud.it/user/companies", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    const dataObj =
      res.data?.data && typeof res.data.data === "object"
        ? (res.data.data as Record<string, unknown>)
        : {};
    const companies = Array.isArray(dataObj.companies)
      ? (dataObj.companies as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "companyId",
      resources: companies.map((c) => ({
        id: String(c.id || ""),
        label: String(c.name || c.id || ""),
        hint:
          typeof c.vat_number === "string" && c.vat_number
            ? trStatic("VAT {{vat}}", "P.IVA {{vat}}", { vat: c.vat_number })
            : `ID ${String(c.id || "")}`,
        extra: { companyId: String(c.id || "") },
      })),
    };
  }

  if (provider === "slack") {
    const res = await fetchJsonSafe(
      "https://slack.com/api/conversations.list?types=public_channel,private_channel&exclude_archived=true&limit=200",
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const channels = Array.isArray(res.data?.channels)
      ? (res.data.channels as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "defaultChannel",
      resources: channels.map((ch) => ({
        id: String(ch.id || ""),
        label: `#${String(ch.name || ch.id || "")}`,
        hint: ch.is_private ? trStatic("Private", "Privato") : trStatic("Public", "Pubblico"),
        extra: { defaultChannel: String(ch.id || "") },
      })),
    };
  }

  if (provider === "cloudflare") {
    const res = await fetchJsonSafe("https://api.cloudflare.com/client/v4/zones?per_page=50", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    const zones = Array.isArray(res.data?.result)
      ? (res.data.result as Array<Record<string, unknown>>)
      : [];
    return {
      targetField: "zoneId",
      resources: zones.map((z) => ({
        id: String(z.id || ""),
        label: String(z.name || z.id || ""),
        hint: typeof z.status === "string" ? z.status : null,
        extra: { zoneId: String(z.id || "") },
      })),
    };
  }

  return { targetField: null, resources: [] };
}
