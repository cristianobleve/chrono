import { createBrowserClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isDesktopApp } from "./desktop";
import {
  getCloudConfig,
  getEffectiveSupabaseCredentials,
  isSupabaseConfigured,
  subscribeCloudConfig,
} from "./cloudConfig";

export { isSupabaseConfigured };

type AnySupabaseClient = SupabaseClient<any, "public", any>;

let cachedClient: AnySupabaseClient | null = null;
let cachedSignature = "";

function createUnconfiguredClient(): AnySupabaseClient {
  const unconfiguredResult = {
    data: null,
    error: { message: "Modalita locale attiva: nessun account Chrono cloud configurato." },
  };

  const createQueryBuilder = (): any => {
    const promise = Promise.resolve(unconfiguredResult);
    const builder: any = new Proxy(
      () => builder,
      {
        get(_target, prop) {
          if (prop === "then") return promise.then.bind(promise);
          if (prop === "catch") return promise.catch.bind(promise);
          if (prop === "finally") return promise.finally.bind(promise);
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
        error: new Error("Nessun server Supabase o istanza Chrono configurata."),
      }),
      signInWithOAuth: async () => ({
        data: { provider: "google", url: null },
        error: new Error("Nessun server Supabase configurato per OAuth."),
      }),
      signUp: async () => ({
        data: { user: null, session: null },
        error: new Error("Nessun server Supabase o istanza Chrono configurata."),
      }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({
        data: null,
        error: new Error("Nessun server Supabase configurato."),
      }),
      updateUser: async () => ({
        data: { user: null },
        error: new Error("Nessun server Supabase configurato."),
      }),
    },
    from: () => createQueryBuilder(),
    channel: () => noopChannel,
    removeChannel: async () => "ok",
    rpc: async () => unconfiguredResult,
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
    // In desktop standalone local mode, keep auth active so users can sign in on demand,
    // but route data and realtime calls to the no-op local stub until cloud mode is active.
    if (
      isDesktopApp() &&
      getCloudConfig().mode === "local" &&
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
