import { timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";
import { authenticateApiRequest, type AuthenticatedApiContext } from "@/lib/apiAuth";

export interface SetupAuthorizationResult {
  authorized: boolean;
  isUnconfiguredBootstrap: boolean;
  auth: AuthenticatedApiContext | null;
  status: number;
  error?: string;
}

export function isServerSupabaseConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const secret = (process.env.SUPABASE_SECRET_KEY || "").trim();
  return Boolean(url && anon && secret);
}

function safeMatchesSetupSecret(candidate: string): boolean {
  const expected = (process.env.CHRONO_SETUP_SECRET || "").trim();
  if (!expected || !candidate) return false;
  const a = Buffer.from(candidate.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function authorizeSetupRequest(
  req: NextRequest
): Promise<SetupAuthorizationResult> {
  if (!isServerSupabaseConfigured()) {
    return {
      authorized: true,
      isUnconfiguredBootstrap: true,
      auth: null,
      status: 200,
    };
  }

  const setupHeader = req.headers.get("x-chrono-setup-secret") || "";
  if (safeMatchesSetupSecret(setupHeader)) {
    return {
      authorized: true,
      isUnconfiguredBootstrap: false,
      auth: null,
      status: 200,
    };
  }

  const requestedWorkspaceId = req.nextUrl.searchParams.get("workspaceId");
  const auth = await authenticateApiRequest(req, {
    requiredScope: "write",
    allowCookieSession: true,
    requestedWorkspaceId,
  });

  if (!auth) {
    return {
      authorized: false,
      isUnconfiguredBootstrap: false,
      auth: null,
      status: 401,
      error: "Authentication required. Sign in as a workspace owner or admin.",
    };
  }

  if (auth.role !== "owner" && auth.role !== "admin") {
    return {
      authorized: false,
      isUnconfiguredBootstrap: false,
      auth,
      status: 403,
      error: "Workspace owner or admin role is required to modify instance settings.",
    };
  }

  return {
    authorized: true,
    isUnconfiguredBootstrap: false,
    auth,
    status: 200,
  };
}

export function cleanTrimmedString(val: unknown, maxLen = 512): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export function formatEnvFileLine(key: string, value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n");
  return `${key}="${escaped}"`;
}
