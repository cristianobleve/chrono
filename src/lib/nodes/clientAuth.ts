import { subscribeCloudConfig } from "@/lib/cloudConfig";
import { getSupabaseClient } from "@/lib/supabase";

interface CachedClientToken {
  accessToken: string;
  expiresAtMs: number;
}

const TOKEN_REFRESH_SAFETY_WINDOW_MS = 45_000;
let cachedToken: CachedClientToken | null = null;
let listenerInitialized = false;

function setCachedSessionToken(accessToken?: string | null, expiresAtSec?: number | null): void {
  if (!accessToken) {
    cachedToken = null;
    return;
  }
  const expiresAtMs =
    typeof expiresAtSec === "number" && Number.isFinite(expiresAtSec)
      ? expiresAtSec * 1000
      : Date.now() + 5 * 60_000;
  cachedToken = { accessToken, expiresAtMs };
}

function ensureAuthCacheListeners(): void {
  if (listenerInitialized || typeof window === "undefined") return;
  listenerInitialized = true;

  subscribeCloudConfig(() => {
    cachedToken = null;
  });

  try {
    getSupabaseClient().auth.onAuthStateChange((_event, session) => {
      setCachedSessionToken(session?.access_token, session?.expires_at);
    });
  } catch {
    // Ignore when auth client is stubbed in offline mode
  }
}

export async function buildClientAuthHeaders(
  extra: Record<string, string> = {}
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extra };
  ensureAuthCacheListeners();

  if (cachedToken && cachedToken.expiresAtMs - Date.now() > TOKEN_REFRESH_SAFETY_WINDOW_MS) {
    headers.Authorization = `Bearer ${cachedToken.accessToken}`;
    return headers;
  }

  try {
    const { data } = await getSupabaseClient().auth.getSession();
    setCachedSessionToken(data?.session?.access_token, data?.session?.expires_at);
    if (data?.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  } catch {
    // Cookie session fallback on web
  }
  return headers;
}
