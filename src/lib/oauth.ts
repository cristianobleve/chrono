import {
  beginDesktopOAuthLoopback,
  cancelDesktopOAuthLoopback,
  completeDesktopOAuthLoopback,
  isDesktopApp,
} from "./desktop";
import {
  getCloudConfig,
  hasNetworkConnection,
  isSupabaseConfigured,
  probeChronoServer,
  saveCloudConfig,
} from "./cloudConfig";
import { refreshSupabaseClient, supabase } from "./supabase";

export type ChronoOAuthProvider = "google" | "github" | "discord";

export interface ChronoOAuthOptions {
  provider: ChronoOAuthProvider;
  nextPath?: string;
  serverUrl?: string;
}

export interface ChronoOAuthResult {
  ok: boolean;
  redirected: boolean;
  email?: string | null;
  error?: string;
}

const DEFAULT_PUBLIC_CHRONO_URL = "https://chrono.cristianobleve.com";

export async function signInWithChronoOAuth({
  provider,
  nextPath = "/projects",
  serverUrl,
}: ChronoOAuthOptions): Promise<ChronoOAuthResult> {
  if (!hasNetworkConnection()) {
    return {
      ok: false,
      redirected: false,
      error: "Connessione internet assente. Accesso OAuth non disponibile offline.",
    };
  }

  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/projects";

  const desktop = isDesktopApp();
  if (!desktop) {
    saveCloudConfig({ mode: "cloud", offlineMode: false });
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
      },
    });

    if (error) {
      return {
        ok: false,
        redirected: false,
        error: error.message,
      };
    }

    if (data?.url) {
      window.location.assign(data.url);
      return { ok: true, redirected: true };
    }

    return {
      ok: false,
      redirected: false,
      error: "URL di autorizzazione non restituito dal provider.",
    };
  }

  // Desktop Tauri flow: resolve cloud endpoint if missing, open system default browser,
  // and receive PKCE code via the temporary 127.0.0.1 loopback server.
  const currentCfg = getCloudConfig();
  const explicitServer = serverUrl?.trim() || "";
  if (explicitServer || !isSupabaseConfigured()) {
    const candidateServer = explicitServer || currentCfg.serverUrl || DEFAULT_PUBLIC_CHRONO_URL;
    const probed = await probeChronoServer(candidateServer);
    if (!probed.ok || !probed.supabaseUrl || !probed.supabaseAnonKey) {
      return {
        ok: false,
        redirected: false,
        error:
          probed.error ||
          "Configura prima un URL istanza Chrono valido oppure usa la modalita locale.",
      };
    }
    saveCloudConfig({
      mode: "cloud",
      offlineMode: false,
      serverUrl: probed.serverUrl,
      supabaseUrl: probed.supabaseUrl,
      supabaseAnonKey: probed.supabaseAnonKey,
    });
    refreshSupabaseClient();
  } else {
    saveCloudConfig({
      mode: "cloud",
      offlineMode: false,
      serverUrl: currentCfg.serverUrl || DEFAULT_PUBLIC_CHRONO_URL,
    });
  }

  let sessionStarted = false;
  try {
    const loopback = await beginDesktopOAuthLoopback();
    sessionStarted = true;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: loopback.redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data?.url) {
      await cancelDesktopOAuthLoopback();
      sessionStarted = false;
      return {
        ok: false,
        redirected: false,
        error: error?.message || "Impossibile avviare il flusso OAuth nel browser.",
      };
    }

    const callback = await completeDesktopOAuthLoopback(loopback.sessionId, data.url);
    sessionStarted = false;

    if (!callback.ok || !callback.code) {
      return {
        ok: false,
        redirected: false,
        error:
          callback.errorDescription ||
          callback.error ||
          "Autorizzazione OAuth non completata.",
      };
    }

    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(callback.code);

    if (exchangeError || !exchangeData.session) {
      return {
        ok: false,
        redirected: false,
        error:
          exchangeError?.message ||
          "Impossibile scambiare il codice OAuth con una sessione valida.",
      };
    }

    const linkedEmail = exchangeData.session.user?.email || null;
    saveCloudConfig({
      mode: "cloud",
      offlineMode: false,
      linkedEmail,
    });
    refreshSupabaseClient();

    return {
      ok: true,
      redirected: false,
      email: linkedEmail,
    };
  } catch (err: unknown) {
    if (sessionStarted) {
      await cancelDesktopOAuthLoopback();
    }
    return {
      ok: false,
      redirected: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Errore imprevisto durante l'accesso OAuth.",
    };
  }
}
