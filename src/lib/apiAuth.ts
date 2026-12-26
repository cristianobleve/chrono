import { createHash, randomBytes } from "crypto";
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

async function resolveAccountByEmail(email: string, metadata?: Record<string, any>) {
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

  // 2. Supabase User Bearer JWT
  if (token) {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);
    if (error || !user?.email) return null;

    const account = await resolveAccountByEmail(user.email, user.user_metadata);
    if (!account) return null;

    const ws = await resolveWorkspaceForAccount(account.id, requestedWs);
    if (!ws) return null;

    return {
      authType: "supabase_jwt",
      accountId: account.id,
      workspaceId: ws.workspaceId,
      role: ws.role,
      email: account.email,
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
      data: { user },
      error,
    } = await ssrClient.auth.getUser();
    if (error || !user?.email) return null;

    const account = await resolveAccountByEmail(user.email, user.user_metadata);
    if (!account) return null;

    const ws = await resolveWorkspaceForAccount(account.id, requestedWs);
    if (!ws) return null;

    return {
      authType: "session_cookie",
      accountId: account.id,
      workspaceId: ws.workspaceId,
      role: ws.role,
      email: account.email,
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
