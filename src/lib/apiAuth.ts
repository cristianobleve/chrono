import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseAdmin } from "./supabaseStorage";

export type ApiScope = "read" | "write" | "upload";

export interface AuthenticatedApiContext {
  authType: "api_key" | "supabase_jwt" | "session_cookie";
  accountId: string;
  workspaceId: string;
  role: string;
  email: string;
  keyId?: string;
  scopes: ApiScope[];
}

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

export function generateApiKey(): {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const secretHex = randomBytes(24).toString("hex");
  const rawKey = `chr_live_${secretHex}`;
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

function parseScopes(raw: unknown): ApiScope[] {
  if (!Array.isArray(raw)) return ["read", "write", "upload"];
  const valid = raw.filter(
    (s): s is ApiScope => s === "read" || s === "write" || s === "upload"
  );
  return valid.length > 0 ? valid : ["read"];
}

export function extractBearerOrApiKey(req: Request): string | null {
  const xApiKey = req.headers.get("x-api-key")?.trim();
  if (xApiKey) return xApiKey;

  const authHeader = req.headers.get("authorization");
  const bearerMatch = authHeader?.match(/^Bearer\s+(.+)$/i);
  return bearerMatch ? bearerMatch[1].trim() : null;
}

interface WorkspaceMembershipRow {
  workspace_id: string;
  role: string | null;
  joined_at: string | null;
}

interface VerifiedJwtIdentity {
  email: string;
  metadata?: Record<string, unknown>;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function verifySymmetricJwtWithSecret(token: string): VerifiedJwtIdentity | null {
  const secret = (process.env.SUPABASE_JWT_SECRET || "").trim();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [rawHeader, rawPayload, rawSig] = parts;
  const header = decodeBase64UrlJson(rawHeader);
  if (!header || header.alg !== "HS256") return null;

  const expectedSig = createHmac("sha256", secret)
    .update(`${rawHeader}.${rawPayload}`)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(rawSig, "base64url");
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length || !timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  const payload = decodeBase64UrlJson(rawPayload);
  if (!payload) return null;

  const exp = typeof payload.exp === "number" ? payload.exp : Number(payload.exp);
  if (Number.isFinite(exp) && exp * 1000 <= Date.now()) {
    return null;
  }

  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  if (!email) return null;

  const metadata =
    payload.user_metadata && typeof payload.user_metadata === "object"
      ? (payload.user_metadata as Record<string, unknown>)
      : undefined;
  return { email, metadata };
}

function pickWorkspaceFromMemberships(
  memberships: WorkspaceMembershipRow[],
  requestedWorkspaceId?: string | null
): { workspaceId: string; role: string } | null {
  if (requestedWorkspaceId) {
    const matched = memberships.find((m) => m.workspace_id === requestedWorkspaceId);
    if (!matched) return null;
    return { workspaceId: matched.workspace_id, role: matched.role || "member" };
  }

  if (memberships.length === 0) return null;
  const sorted = [...memberships].sort((a, b) =>
    String(a.joined_at || "").localeCompare(String(b.joined_at || ""))
  );
  const first = sorted[0];
  return first ? { workspaceId: first.workspace_id, role: first.role || "member" } : null;
}

async function resolveAccountAndWorkspaceByEmail(
  email: string,
  requestedWorkspaceId?: string | null,
  metadata?: Record<string, unknown>
): Promise<{ accountId: string; email: string; workspaceId: string; role: string } | null> {
  const supabase = getSupabaseAdmin();

  const { data: embeddedAccount, error: embedError } = await supabase
    .from("accounts")
    .select("id, role, email, name, username, workspace_members(workspace_id, role, joined_at)")
    .ilike("email", email)
    .maybeSingle();

  if (!embedError && embeddedAccount) {
    const memberships = Array.isArray(embeddedAccount.workspace_members)
      ? (embeddedAccount.workspace_members as WorkspaceMembershipRow[])
      : [];
    const ws = pickWorkspaceFromMemberships(memberships, requestedWorkspaceId);
    if (!ws) return null;
    return {
      accountId: String(embeddedAccount.id),
      email: String(embeddedAccount.email),
      workspaceId: ws.workspaceId,
      role: ws.role,
    };
  }

  const account = await resolveAccountByEmail(email, metadata);
  if (!account) return null;

  const ws = await resolveWorkspaceForAccount(account.id, requestedWorkspaceId);
  if (!ws) return null;

  return {
    accountId: String(account.id),
    email: String(account.email),
    workspaceId: ws.workspaceId,
    role: ws.role,
  };
}

async function verifySupabaseJwtIdentity(token: string): Promise<VerifiedJwtIdentity | null> {
  const symmetric = verifySymmetricJwtWithSecret(token);
  if (symmetric) return symmetric;

  const supabase = getSupabaseAdmin();
  try {
    const { data, error } = await supabase.auth.getClaims(token);
    if (!error && data?.claims) {
      const claims = data.claims as Record<string, unknown>;
      const email = typeof claims.email === "string" ? claims.email.trim() : "";
      if (email) {
        const metadata =
          claims.user_metadata && typeof claims.user_metadata === "object"
            ? (claims.user_metadata as Record<string, unknown>)
            : undefined;
        return { email, metadata };
      }
    }
    if (error && /expired|invalid jwt|signature/i.test(error.message || "")) {
      return null;
    }
  } catch {
    // Fall back to getUser below
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user?.email) return null;

  return {
    email: user.email,
    metadata:
      user.user_metadata && typeof user.user_metadata === "object"
        ? (user.user_metadata as Record<string, unknown>)
        : undefined,
  };
}

async function resolveAccountByEmail(email: string, metadata?: Record<string, unknown>) {
  const supabase = getSupabaseAdmin();
  let { data: account } = await supabase
    .from("accounts")
    .select("id, role, email, name, username")
    .ilike("email", email)
    .maybeSingle();

  if (!account) {
    const baseUsername = (email.split("@")[0] || "user")
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .slice(0, 40);
    const { data: created } = await supabase
      .from("accounts")
      .insert({
        name: metadata?.full_name || metadata?.name || baseUsername,
        username: `${baseUsername}_${randomBytes(3).toString("hex")}`,
        email,
        role: "member",
      })
      .select("id, role, email, name, username")
      .single();
    account = created;
  }

  return account;
}

async function resolveWorkspaceForAccount(
  accountId: string,
  requestedWorkspaceId?: string | null
): Promise<{ workspaceId: string; role: string } | null> {
  const supabase = getSupabaseAdmin();

  if (requestedWorkspaceId) {
    const { data: member } = await supabase
      .from("workspace_members")
      .select("workspace_id, role")
      .eq("workspace_id", requestedWorkspaceId)
      .eq("account_id", accountId)
      .maybeSingle();

    if (!member) return null;
    return { workspaceId: member.workspace_id, role: member.role || "member" };
  }

  const { data: firstMember } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("account_id", accountId)
    .order("joined_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!firstMember) return null;
  return { workspaceId: firstMember.workspace_id, role: firstMember.role || "member" };
}

export async function authenticateApiRequest(
  req: Request,
  options: { requiredScope?: ApiScope; allowCookieSession?: boolean; requestedWorkspaceId?: string | null } = {}
): Promise<AuthenticatedApiContext | null> {
  const supabase = getSupabaseAdmin();
  const token = extractBearerOrApiKey(req);
  const requestedWs =
    options.requestedWorkspaceId ||
    req.headers.get("x-workspace-id")?.trim() ||
    null;

  // 1. Chrono Workspace API Key (chr_live_...)
  if (token && token.startsWith("chr_")) {
    const keyHash = hashApiKey(token);
    const { data: keyRow, error: keyErr } = await supabase
      .from("api_keys")
      .select("id, workspace_id, account_id, scopes, revoked_at, expires_at")
      .eq("key_hash", keyHash)
      .maybeSingle();

    if (keyErr || !keyRow || keyRow.revoked_at) {
      return null;
    }

    if (keyRow.expires_at && new Date(keyRow.expires_at).getTime() <= Date.now()) {
      return null;
    }

    if (requestedWs && requestedWs !== keyRow.workspace_id) {
      return null;
    }

    const scopes = parseScopes(keyRow.scopes);
    if (options.requiredScope && !scopes.includes(options.requiredScope)) {
      return null;
    }

    const [{ data: account }, { data: membership }] = await Promise.all([
      supabase
        .from("accounts")
        .select("id, email, role")
        .eq("id", keyRow.account_id)
        .maybeSingle(),
      supabase
        .from("workspace_members")
        .select("role")
        .eq("workspace_id", keyRow.workspace_id)
        .eq("account_id", keyRow.account_id)
        .maybeSingle(),
    ]);

    if (!account || !membership) {
      return null;
    }

    // Fire-and-forget usage timestamp
    void supabase
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", keyRow.id)
      .then(() => undefined, () => undefined);

    return {
      authType: "api_key",
      accountId: account.id,
      workspaceId: keyRow.workspace_id,
      role: membership.role || account.role || "member",
      email: account.email,
      keyId: keyRow.id,
      scopes,
    };
  }

  // 2. Supabase User Bearer JWT (verified locally via cached JWKS / JWT secret first)
  if (token) {
    const identity = await verifySupabaseJwtIdentity(token);
    if (!identity) return null;

    const resolved = await resolveAccountAndWorkspaceByEmail(
      identity.email,
      requestedWs,
      identity.metadata
    );
    if (!resolved) return null;

    return {
      authType: "supabase_jwt",
      accountId: resolved.accountId,
      workspaceId: resolved.workspaceId,
      role: resolved.role,
      email: resolved.email,
      scopes: ["read", "write", "upload"],
    };
  }

  // 3. Browser Cookie Session (used by Web UI settings / upload)
  if (options.allowCookieSession) {
    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
    const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
    if (!supabaseUrl || !supabaseAnonKey) return null;

    const cookieStore = await cookies();
    const ssrClient = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Route handlers read cookies only
        },
      },
    });

    const {
      data: { session },
    } = await ssrClient.auth.getSession();

    let identity: VerifiedJwtIdentity | null = null;
    if (session?.access_token) {
      identity = await verifySupabaseJwtIdentity(session.access_token);
    }
    if (!identity) {
      const {
        data: { user },
        error,
      } = await ssrClient.auth.getUser();
      if (error || !user?.email) return null;
      identity = {
        email: user.email,
        metadata:
          user.user_metadata && typeof user.user_metadata === "object"
            ? (user.user_metadata as Record<string, unknown>)
            : undefined,
      };
    }

    const resolved = await resolveAccountAndWorkspaceByEmail(
      identity.email,
      requestedWs,
      identity.metadata
    );
    if (!resolved) return null;

    return {
      authType: "session_cookie",
      accountId: resolved.accountId,
      workspaceId: resolved.workspaceId,
      role: resolved.role,
      email: resolved.email,
      scopes: ["read", "write", "upload"],
    };
  }

  return null;
}

export async function getDefaultTeamId(workspaceId: string): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("teams")
    .select("id")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return data?.id || `team-${workspaceId}`;
}

async function getNextNumericIdentifier(
  table: "projects" | "issues",
  workspaceId: string,
  prefix: string
): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from(table)
    .select("identifier")
    .eq("workspace_id", workspaceId);

  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, "i");
  for (const row of data || []) {
    const match = typeof row.identifier === "string" ? row.identifier.match(regex) : null;
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

export async function getNextProjectIdentifier(workspaceId: string): Promise<string> {
  return getNextNumericIdentifier("projects", workspaceId, "PRJ");
}

export async function getNextIssueIdentifier(workspaceId: string): Promise<string> {
  return getNextNumericIdentifier("issues", workspaceId, "CHR");
}

export function slugifyName(input: string, fallbackPrefix = "project"): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || `${fallbackPrefix}-${Date.now()}`;
}
