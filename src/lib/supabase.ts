import { createBrowserClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { trStatic } from "@/i18n/translator";
import { isDesktopApp } from "./desktop";
import {
  getEffectiveSupabaseCredentials,
  isOfflineModeActive,
  isSupabaseConfigured,
  subscribeCloudConfig,
} from "./cloudConfig";

export { isSupabaseConfigured };

type AnySupabaseClient = SupabaseClient<any, "public", any>;

let cachedClient: AnySupabaseClient | null = null;
let cachedSignature = "";

function createUnconfiguredClient(): AnySupabaseClient {
  const getUnconfiguredResult = () => ({
    data: null,
    error: {
      message: trStatic(
        "Local mode active: no Chrono cloud account configured.",
        "Modalità locale attiva: nessun account Chrono cloud configurato."
      ),
    },
  });

  const createQueryBuilder = (): any => {
    const builder: any = new Proxy(
      () => builder,
      {
        get(_target, prop) {
          if (prop === "then") {
            const p = Promise.resolve(getUnconfiguredResult());
            return p.then.bind(p);
          }
          if (prop === "catch") {
            const p = Promise.resolve(getUnconfiguredResult());
            return p.catch.bind(p);
          }
          if (prop === "finally") {
            const p = Promise.resolve(getUnconfiguredResult());
            return p.finally.bind(p);
          }
          return () => builder;
        },
        apply() {
          return builder;
        },
      }
    );
    return builder;
  };

  const noopChannel: any = {
    on: () => noopChannel,
    subscribe: () => noopChannel,
    unsubscribe: async () => "ok",
  };

  const stub: any = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
      signInWithPassword: async () => ({
        data: { user: null, session: null },
        error: new Error(
          trStatic(
            "No Supabase server or Chrono instance configured.",
            "Nessun server Supabase o istanza Chrono configurata."
          )
        ),
      }),
      signInWithOAuth: async () => ({
        data: { provider: "google", url: null },
        error: new Error(
          trStatic(
            "No Supabase server configured for OAuth.",
            "Nessun server Supabase configurato per OAuth."
          )
        ),
      }),
      signUp: async () => ({
        data: { user: null, session: null },
        error: new Error(
          trStatic(
            "No Supabase server or Chrono instance configured.",
            "Nessun server Supabase o istanza Chrono configurata."
          )
        ),
      }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({
        data: null,
        error: new Error(
          trStatic("No Supabase server configured.", "Nessun server Supabase configurato.")
        ),
      }),
      updateUser: async () => ({
        data: { user: null },
        error: new Error(
          trStatic("No Supabase server configured.", "Nessun server Supabase configurato.")
        ),
      }),
    },
    from: () => createQueryBuilder(),
    channel: () => noopChannel,
    removeChannel: async () => "ok",
    rpc: async () => getUnconfiguredResult(),
  };

  return stub as AnySupabaseClient;
}

const unconfiguredFallback = createUnconfiguredClient();

export function refreshSupabaseClient(): void {
  cachedClient = null;
  cachedSignature = "";
}

if (typeof window !== "undefined") {
  subscribeCloudConfig(() => {
    refreshSupabaseClient();
  });
}

export function getSupabaseClient(): AnySupabaseClient {
  const creds = getEffectiveSupabaseCredentials();
  if (!creds) {
    return unconfiguredFallback;
  }

  const desktop = isDesktopApp();
  const signature = `${creds.url}|${creds.anonKey}|${desktop ? "desktop" : "web"}`;
  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  if (desktop) {
    cachedClient = createClient(creds.url, creds.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey: "chrono-desktop-auth",
        flowType: "pkce",
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    }) as AnySupabaseClient;
  } else {
    cachedClient = createBrowserClient(creds.url, creds.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        flowType: "pkce",
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    }) as AnySupabaseClient;
  }

  cachedSignature = signature;
  return cachedClient;
}

export const supabase: AnySupabaseClient = new Proxy({} as AnySupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseClient();
    // In local or offline mode, keep auth available on demand,
    // and route data and realtime calls to the no-op local stub.
    if (
      isOfflineModeActive() &&
      (prop === "from" || prop === "channel" || prop === "rpc" || prop === "removeChannel")
    ) {
      const localValue = Reflect.get(unconfiguredFallback, prop, unconfiguredFallback);
      return typeof localValue === "function" ? localValue.bind(unconfiguredFallback) : localValue;
    }

    const value = Reflect.get(client, prop, client);
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});
