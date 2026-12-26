import { isDesktopApp } from "@/lib/desktop";
import { refreshSupabaseClient, supabase } from "@/lib/supabase";

/**
 * Signs out the active user via same-origin server endpoint on Web to avoid
 * client-side cross-origin fetch aborts during navigation, clears cached local
 * workspace state, and redirects cleanly.
 */
export async function performClientSignOut(redirectTo = "/login"): Promise<void> {
  if (!isDesktopApp()) {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });
    } catch {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Proceed with local cleanup even if remote revoke fails.
      }
    }
  } else {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Proceed with desktop local cleanup.
    }
  }

  refreshSupabaseClient();

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("chrono_app_store_v8");
    } catch {
      // Ignore storage access restrictions.
    }
    window.location.replace(redirectTo);
  }
}
