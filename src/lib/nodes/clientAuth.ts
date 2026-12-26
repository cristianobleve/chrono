import { getSupabaseClient } from "@/lib/supabase";

export async function buildClientAuthHeaders(
  extra: Record<string, string> = {}
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extra };
  try {
    const { data } = await getSupabaseClient().auth.getSession();
    if (data?.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  } catch {
    // Cookie session fallback on web
  }
  return headers;
}
