import { apiFetch } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type { OAuthProviderId, ProviderResourceOption } from "@/types";

export interface ProviderOAuthFlowResult {
  ok: boolean;
  redirected?: boolean;
  workspaceId?: string;
  provider?: OAuthProviderId;
  connectionId?: string;
  identityId?: string;
  email?: string;
  grantedScopes?: string[];
  error?: string;
}

export interface ProviderOAuthUiMeta {
  id: OAuthProviderId;
  label: string;
  envHint: string;
  resourceActionLabel: string;
  resourceFieldLabel: string;
  manualFallbackLabel: string;
  notes: string;
}

export const PROVIDER_OAUTH_UI_META: Record<OAuthProviderId, ProviderOAuthUiMeta> = {
  vercel: {
    id: "vercel",
    label: "Vercel",
    envHint: "VERCEL_CLIENT_ID e VERCEL_CLIENT_SECRET",
    resourceActionLabel: "Carica progetti Vercel",
    resourceFieldLabel: "Progetto Vercel associato",
    manualFallbackLabel: "Token API o Deploy Hook manuale",
    notes: "Puoi comunque aggiungere un Deploy Hook URL manuale nei campi sotto.",
  },
  github: {
    id: "github",
    label: "GitHub",
    envHint: "GITHUB_CLIENT_ID e GITHUB_CLIENT_SECRET",
    resourceActionLabel: "Carica repository GitHub",
    resourceFieldLabel: "Repository predefinito",
    manualFallbackLabel: "Personal Access Token manuale",
    notes: "Accesso OAuth con scope repo senza copiare token manualmente.",
  },
  gitlab: {
    id: "gitlab",
    label: "GitLab",
    envHint: "GITLAB_CLIENT_ID e GITLAB_CLIENT_SECRET",
    resourceActionLabel: "Carica progetti GitLab",
    resourceFieldLabel: "Progetto GitLab predefinito",
    manualFallbackLabel: "Personal Access Token manuale",
    notes: "Supporta gitlab.com o istanza self-hosted via GITLAB_BASE_URL.",
  },
  linear: {
    id: "linear",
    label: "Linear",
    envHint: "LINEAR_CLIENT_ID e LINEAR_CLIENT_SECRET",
    resourceActionLabel: "Carica team Linear",
    resourceFieldLabel: "Team predefinito",
    manualFallbackLabel: "Personal API Key manuale",
    notes: "Risoluzione automatica dei team e refresh trasparente del token.",
  },
  notion: {
    id: "notion",
    label: "Notion",
    envHint: "NOTION_CLIENT_ID e NOTION_CLIENT_SECRET",
    resourceActionLabel: "Carica database Notion",
    resourceFieldLabel: "Database Notion predefinito",
    manualFallbackLabel: "Internal Integration Secret manuale",
    notes: "Durante l'autorizzazione seleziona su Notion le pagine e i database da condividere.",
  },
  supabase: {
    id: "supabase",
    label: "Supabase",
    envHint: "SUPABASE_OAUTH_CLIENT_ID e SUPABASE_OAUTH_CLIENT_SECRET",
    resourceActionLabel: "Carica progetti Supabase",
    resourceFieldLabel: "Progetto Supabase",
    manualFallbackLabel: "Service Role Key e Project URL manuali",
    notes: "I workflow risolvono le API key lato server senza esporle nel browser.",
  },
  fatture_in_cloud: {
    id: "fatture_in_cloud",
    label: "Fatture in Cloud",
    envHint: "FIC_CLIENT_ID e FIC_CLIENT_SECRET",
    resourceActionLabel: "Carica aziende FIC",
    resourceFieldLabel: "Azienda predefinita",
    manualFallbackLabel: "Access Token manuale",
    notes: "Seleziona l'azienda dopo il login per impostare Company ID automaticamente.",
  },
  slack: {
    id: "slack",
    label: "Slack",
    envHint: "SLACK_CLIENT_ID e SLACK_CLIENT_SECRET",
    resourceActionLabel: "Carica canali Slack",
    resourceFieldLabel: "Canale predefinito",
    manualFallbackLabel: "Bot Token o Webhook manuale",
    notes: "Collega workspace Slack e scegli il canale di destinazione.",
  },
  discord: {
    id: "discord",
    label: "Discord",
    envHint: "DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET",
    resourceActionLabel: "Verifica canale webhook",
    resourceFieldLabel: "Canale collegato",
    manualFallbackLabel: "Webhook URL o Bot Token manuale",
    notes: "Discord genera un Incoming Webhook sicuro direttamente durante l'autorizzazione.",
  },
};

export function isProviderOAuthIdClient(value: string): value is OAuthProviderId {
  return Object.prototype.hasOwnProperty.call(PROVIDER_OAUTH_UI_META, value);
}

export async function startProviderOAuthFlow(params: {
  workspaceId: string;
  provider: OAuthProviderId;
  connectionId?: string | null;
  redirectAfter?: string | null;
}): Promise<ProviderOAuthFlowResult> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const startRes = await apiFetch(
    `/api/nodes/oauth/${encodeURIComponent(params.provider)}/start`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: params.workspaceId,
        connectionId: params.connectionId || null,
        redirectAfter: params.redirectAfter || "/settings/nodes",
      }),
    }
  );

  const startData = (await startRes.json().catch(() => ({}))) as {
    authorizeUrl?: string;
    error?: string;
  };
  if (!startRes.ok || !startData.authorizeUrl) {
    return {
      ok: false,
      error: startData.error || `Impossibile avviare OAuth ${params.provider}.`,
    };
  }

  const width = 600;
  const height = 720;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    startData.authorizeUrl,
    `chrono_${params.provider}_oauth`,
    `width=${width},height=${height},left=${left},top=${top},popup=yes,resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    window.location.assign(startData.authorizeUrl);
    return { ok: true, redirected: true };
  }

  return new Promise<ProviderOAuthFlowResult>((resolve) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(closeWatcher);
      window.clearTimeout(safetyTimeout);
    };

    const finish = (result: ProviderOAuthFlowResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || data.type !== "chrono:provider-oauth-result") return;
      if (typeof data.provider === "string" && data.provider !== params.provider) return;

      if (data.ok === true) {
        finish({
          ok: true,
          workspaceId: typeof data.workspaceId === "string" ? data.workspaceId : undefined,
          provider: params.provider,
          connectionId: typeof data.connectionId === "string" ? data.connectionId : undefined,
          identityId: typeof data.identityId === "string" ? data.identityId : undefined,
          email: typeof data.email === "string" ? data.email : undefined,
          grantedScopes: Array.isArray(data.grantedScopes)
            ? data.grantedScopes.filter((s): s is string => typeof s === "string")
            : undefined,
        });
      } else {
        finish({
          ok: false,
          error:
            typeof data.error === "string"
              ? data.error
              : `Autorizzazione ${params.provider} non completata.`,
        });
      }
    };

    const closeWatcher = window.setInterval(() => {
      if (popup.closed) {
        finish({ ok: false, error: "Finestra di autorizzazione chiusa prima del completamento." });
      }
    }, 500);

    const safetyTimeout = window.setTimeout(() => {
      finish({ ok: false, error: "Tempo massimo di attesa OAuth superato." });
    }, 5 * 60 * 1000);

    window.addEventListener("message", onMessage);
  });
}

export async function disconnectProviderOAuthFlow(params: {
  workspaceId: string;
  provider: OAuthProviderId;
  connectionId?: string | null;
  identityId?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch(
    `/api/nodes/oauth/${encodeURIComponent(params.provider)}/disconnect`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        workspaceId: params.workspaceId,
        connectionId: params.connectionId || null,
        identityId: params.identityId || null,
        revokeRemote: true,
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    return { ok: false, error: data.error || "Errore durante la disconnessione." };
  }
  return { ok: true };
}

export async function discoverProviderResourcesClient(params: {
  workspaceId: string;
  provider: string;
  identityId?: string | null;
  connectionId?: string | null;
  inlineToken?: string | null;
  baseUrl?: string | null;
}): Promise<{
  ok: boolean;
  targetField?: string | null;
  resources: ProviderResourceOption[];
  error?: string;
}> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch("/api/nodes/oauth/resources", {
    method: "POST",
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    targetField?: string | null;
    resources?: ProviderResourceOption[];
    error?: string;
  };
  if (!res.ok) {
    return {
      ok: false,
      resources: [],
      error: data.error || "Impossibile recuperare la lista risorse.",
    };
  }
  return {
    ok: true,
    targetField: data.targetField || null,
    resources: Array.isArray(data.resources) ? data.resources : [],
  };
}
