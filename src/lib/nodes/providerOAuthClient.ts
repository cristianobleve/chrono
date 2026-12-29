import { trStatic } from "@/i18n/translator";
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
    get envHint() {
      return trStatic(
        "VERCEL_CLIENT_ID and VERCEL_CLIENT_SECRET",
        "VERCEL_CLIENT_ID e VERCEL_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load Vercel projects", "Carica progetti Vercel");
    },
    get resourceFieldLabel() {
      return trStatic("Linked Vercel project", "Progetto Vercel associato");
    },
    get manualFallbackLabel() {
      return trStatic("manual API Token or Deploy Hook", "Token API o Deploy Hook manuale");
    },
    get notes() {
      return trStatic(
        "You can still add a manual Deploy Hook URL in the fields below.",
        "Puoi comunque aggiungere un Deploy Hook URL manuale nei campi sotto."
      );
    },
  },
  github: {
    id: "github",
    label: "GitHub",
    get envHint() {
      return trStatic(
        "GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET",
        "GITHUB_CLIENT_ID e GITHUB_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load GitHub repositories", "Carica repository GitHub");
    },
    get resourceFieldLabel() {
      return trStatic("Default repository", "Repository predefinito");
    },
    get manualFallbackLabel() {
      return trStatic("manual Personal Access Token", "Personal Access Token manuale");
    },
    get notes() {
      return trStatic(
        "OAuth access with repo scope without copying tokens manually.",
        "Accesso OAuth con scope repo senza copiare token manualmente."
      );
    },
  },
  gitlab: {
    id: "gitlab",
    label: "GitLab",
    get envHint() {
      return trStatic(
        "GITLAB_CLIENT_ID and GITLAB_CLIENT_SECRET",
        "GITLAB_CLIENT_ID e GITLAB_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load GitLab projects", "Carica progetti GitLab");
    },
    get resourceFieldLabel() {
      return trStatic("Default GitLab project", "Progetto GitLab predefinito");
    },
    get manualFallbackLabel() {
      return trStatic("manual Personal Access Token", "Personal Access Token manuale");
    },
    get notes() {
      return trStatic(
        "Supports gitlab.com or self-hosted instances via GITLAB_BASE_URL.",
        "Supporta gitlab.com o istanza self-hosted via GITLAB_BASE_URL."
      );
    },
  },
  linear: {
    id: "linear",
    label: "Linear",
    get envHint() {
      return trStatic(
        "LINEAR_CLIENT_ID and LINEAR_CLIENT_SECRET",
        "LINEAR_CLIENT_ID e LINEAR_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load Linear teams", "Carica team Linear");
    },
    get resourceFieldLabel() {
      return trStatic("Default team", "Team predefinito");
    },
    get manualFallbackLabel() {
      return trStatic("manual Personal API Key", "Personal API Key manuale");
    },
    get notes() {
      return trStatic(
        "Automatic team resolution and transparent token refresh.",
        "Risoluzione automatica dei team e refresh trasparente del token."
      );
    },
  },
  notion: {
    id: "notion",
    label: "Notion",
    get envHint() {
      return trStatic(
        "NOTION_CLIENT_ID and NOTION_CLIENT_SECRET",
        "NOTION_CLIENT_ID e NOTION_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load Notion databases", "Carica database Notion");
    },
    get resourceFieldLabel() {
      return trStatic("Default Notion database", "Database Notion predefinito");
    },
    get manualFallbackLabel() {
      return trStatic("manual Internal Integration Secret", "Internal Integration Secret manuale");
    },
    get notes() {
      return trStatic(
        "During authorization, select the Notion pages and databases to share.",
        "Durante l'autorizzazione seleziona su Notion le pagine e i database da condividere."
      );
    },
  },
  supabase: {
    id: "supabase",
    label: "Supabase",
    get envHint() {
      return trStatic(
        "SUPABASE_OAUTH_CLIENT_ID and SUPABASE_OAUTH_CLIENT_SECRET",
        "SUPABASE_OAUTH_CLIENT_ID e SUPABASE_OAUTH_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load Supabase projects", "Carica progetti Supabase");
    },
    get resourceFieldLabel() {
      return trStatic("Supabase project", "Progetto Supabase");
    },
    get manualFallbackLabel() {
      return trStatic(
        "manual Service Role Key and Project URL",
        "Service Role Key e Project URL manuali"
      );
    },
    get notes() {
      return trStatic(
        "Workflows resolve API keys server-side without exposing them in the browser.",
        "I workflow risolvono le API key lato server senza esporle nel browser."
      );
    },
  },
  fatture_in_cloud: {
    id: "fatture_in_cloud",
    label: "Fatture in Cloud",
    get envHint() {
      return trStatic("FIC_CLIENT_ID and FIC_CLIENT_SECRET", "FIC_CLIENT_ID e FIC_CLIENT_SECRET");
    },
    get resourceActionLabel() {
      return trStatic("Load FIC companies", "Carica aziende FIC");
    },
    get resourceFieldLabel() {
      return trStatic("Default company", "Azienda predefinita");
    },
    get manualFallbackLabel() {
      return trStatic("manual Access Token", "Access Token manuale");
    },
    get notes() {
      return trStatic(
        "Select your company after login to set Company ID automatically.",
        "Seleziona l'azienda dopo il login per impostare Company ID automaticamente."
      );
    },
  },
  slack: {
    id: "slack",
    label: "Slack",
    get envHint() {
      return trStatic(
        "SLACK_CLIENT_ID and SLACK_CLIENT_SECRET",
        "SLACK_CLIENT_ID e SLACK_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Load Slack channels", "Carica canali Slack");
    },
    get resourceFieldLabel() {
      return trStatic("Default channel", "Canale predefinito");
    },
    get manualFallbackLabel() {
      return trStatic("manual Bot Token or Webhook", "Bot Token o Webhook manuale");
    },
    get notes() {
      return trStatic(
        "Connect your Slack workspace and choose the target channel.",
        "Collega workspace Slack e scegli il canale di destinazione."
      );
    },
  },
  discord: {
    id: "discord",
    label: "Discord",
    get envHint() {
      return trStatic(
        "DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET",
        "DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET"
      );
    },
    get resourceActionLabel() {
      return trStatic("Verify webhook channel", "Verifica canale webhook");
    },
    get resourceFieldLabel() {
      return trStatic("Linked channel", "Canale collegato");
    },
    get manualFallbackLabel() {
      return trStatic("manual Webhook URL or Bot Token", "Webhook URL o Bot Token manuale");
    },
    get notes() {
      return trStatic(
        "Discord creates a secure Incoming Webhook directly during authorization.",
        "Discord genera un Incoming Webhook sicuro direttamente durante l'autorizzazione."
      );
    },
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
      error:
        startData.error ||
        trStatic(
          "Unable to start {{provider}} OAuth.",
          "Impossibile avviare OAuth {{provider}}.",
          { provider: params.provider }
        ),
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
              : trStatic(
                  "{{provider}} authorization not completed.",
                  "Autorizzazione {{provider}} non completata.",
                  { provider: params.provider }
                ),
        });
      }
    };

    const closeWatcher = window.setInterval(() => {
      if (popup.closed) {
        finish({
          ok: false,
          error: trStatic(
            "Authorization window closed before completion.",
            "Finestra di autorizzazione chiusa prima del completamento."
          ),
        });
      }
    }, 500);

    const safetyTimeout = window.setTimeout(() => {
      finish({
        ok: false,
        error: trStatic(
          "OAuth timeout exceeded.",
          "Tempo massimo di attesa OAuth superato."
        ),
      });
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
    return {
      ok: false,
      error: data.error || trStatic("Error during disconnection.", "Errore durante la disconnessione."),
    };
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
      error:
        data.error ||
        trStatic("Unable to fetch resource list.", "Impossibile recuperare la lista risorse."),
    };
  }
  return {
    ok: true,
    targetField: data.targetField || null,
    resources: Array.isArray(data.resources) ? data.resources : [],
  };
}
