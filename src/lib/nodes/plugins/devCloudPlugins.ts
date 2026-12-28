import { assertSafeOutboundUrl } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

function buildLinearAuthHeader(key: string): string {
  const trimmed = key.trim();
  if (/^Bearer\s+/i.test(trimmed)) return trimmed;
  return trimmed.startsWith("lin_api_") ? trimmed : `Bearer ${trimmed}`;
}

export const linearPlugin: NodePluginDefinition = {
  id: "linear",
  name: "Linear",
  category: "dev",
  description:
    "Sincronizzazione bidirezionale issue tramite GraphQL API e webhook di stato Linear.",
  authType: "api_key",
  credentialFields: [
    {
      name: "apiKey",
      label: "Linear Personal API Key",
      type: "password",
      required: true,
      placeholder: "lin_api_...",
    },
  ],
  configFields: [
    {
      name: "defaultTeamId",
      label: "Team ID predefinito",
      type: "text",
      placeholder: "team-uuid...",
    },
  ],
  triggers: [
    {
      id: "linear.issue_webhook",
      label: "Evento Issue Linear",
      description: "Scatta quando Linear invia un webhook create o update su una issue.",
      inboundWebhook: true,
      samplePayload: {
        action: "update",
        type: "Issue",
        data: { id: "lin-101", identifier: "ENG-42", title: "Fix OAuth callback", state: { name: "Done" } },
      },
    },
  ],
  actions: [
    {
      id: "graphql_create_issue",
      label: "Crea Issue su Linear",
      description: "Esegue una mutation issueCreate sul team Linear configurato.",
      requiresConnection: true,
      paramFields: [
        { name: "teamId", label: "Team ID (vuoto = predefinito)", type: "text" },
        { name: "title", label: "Titolo issue", type: "text", required: true, placeholder: "{{issue.title}}" },
        { name: "description", label: "Descrizione", type: "textarea", placeholder: "{{issue.description}}" },
      ],
    },
    {
      id: "graphql_add_comment",
      label: "Aggiungi commento su Issue Linear",
      description: "Appende un commento tecnico su una issue Linear per sincronizzare i team.",
      requiresConnection: true,
      paramFields: [
        { name: "issueId", label: "Issue ID Linear", type: "text", required: true },
        { name: "body", label: "Commento Markdown", type: "textarea", required: true },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const key = (credentials.apiKey || "").trim();
    if (!key) return { ok: false, message: "API Key Linear mancante" };
    const res = await fetchJsonWithTimeout("https://api.linear.app/graphql", {
      method: "POST",
      headers: { Authorization: buildLinearAuthHeader(key), "Content-Type": "application/json" },
      body: JSON.stringify({ query: "{ viewer { id name email } }" }),
    });
    if (!res.ok || res.data?.errors) {
      return { ok: false, message: "Chiave API Linear non valida" };
    }
    return { ok: true, message: `Linear connesso: ${res.data?.data?.viewer?.name}` };
  },
  async executeAction(actionId, params, ctx) {
    const key = (ctx.connection?.credentials?.apiKey || "").trim();
    if (!key) return { ok: false, error: "API Key Linear mancante" };

    if (actionId === "graphql_create_issue") {
      const teamId =
        readTemplateParam(params, "teamId", ctx) ||
        String(ctx.connection?.config?.defaultTeamId || "").trim();
      const title = readTemplateParam(params, "title", ctx) || "Issue da Chrono";
      const description = readTemplateParam(params, "description", ctx) || "";
      if (!teamId) return { ok: false, error: "Team ID Linear mancante" };

      const res = await fetchJsonWithTimeout("https://api.linear.app/graphql", {
        method: "POST",
        headers: { Authorization: buildLinearAuthHeader(key), "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            "mutation($teamId: String!, $title: String!, $description: String) { issueCreate(input: { teamId: $teamId, title: $title, description: $description }) { success issue { id identifier url } } }",
          variables: { teamId, title, description },
        }),
      });
      if (!res.ok || res.data?.errors) {
        return { ok: false, error: `Errore Linear GraphQL (HTTP ${res.status})` };
      }
      return { ok: true, output: res.data?.data?.issueCreate?.issue || { success: true } };
    }

    if (actionId === "graphql_add_comment") {
      const issueId = readTemplateParam(params, "issueId", ctx);
      const body = readTemplateParam(params, "body", ctx);
      if (!issueId || !body) return { ok: false, error: "Issue ID e testo richiesti" };

      const res = await fetchJsonWithTimeout("https://api.linear.app/graphql", {
        method: "POST",
        headers: { Authorization: buildLinearAuthHeader(key), "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            "mutation($issueId: String!, $body: String!) { commentCreate(input: { issueId: $issueId, body: $body }) { success comment { id } } }",
          variables: { issueId, body },
        }),
      });
      if (!res.ok || res.data?.errors) {
        return { ok: false, error: `Errore Linear Comment (HTTP ${res.status})` };
      }
      return { ok: true, output: { commentId: res.data?.data?.commentCreate?.comment?.id } };
    }

    return { ok: false, error: `Azione Linear non supportata: ${actionId}` };
  },
};

function buildGitLabAuthHeaders(token: string): Record<string, string> {
  const trimmed = token.trim();
  if (trimmed.startsWith("glpat-") || trimmed.startsWith("glptt-")) {
    return { "PRIVATE-TOKEN": trimmed };
  }
  return { Authorization: `Bearer ${trimmed.replace(/^Bearer\s+/i, "")}` };
}

export const gitlabPlugin: NodePluginDefinition = {
  id: "gitlab",
  name: "GitLab",
  category: "dev",
  description:
    "Ricevi webhook Merge Request/Push e lancia issue, commenti o pipeline CI/CD su GitLab.",
  authType: "api_key",
  credentialFields: [
    {
      name: "privateToken",
      label: "GitLab Personal/Project Access Token",
      type: "password",
      required: true,
      placeholder: "glpat-...",
    },
  ],
  configFields: [
    { name: "baseUrl", label: "Istanza GitLab", type: "url", defaultValue: "https://gitlab.com" },
    { name: "defaultProjectId", label: "Project ID GitLab", type: "text", placeholder: "12345678" },
  ],
  triggers: [
    {
      id: "gitlab.push",
      label: "Push su repository GitLab",
      description: "Scatta quando GitLab invia un webhook push.",
      inboundWebhook: true,
      samplePayload: { object_kind: "push", ref: "refs/heads/main", total_commits_count: 2 },
    },
    {
      id: "gitlab.merge_request",
      label: "Merge Request aperta o unita",
      description: "Scatta sugli eventi Merge Request Hooks di GitLab.",
      inboundWebhook: true,
      samplePayload: {
        object_kind: "merge_request",
        object_attributes: { iid: 14, title: "Fix worker build", state: "merged" },
      },
    },
  ],
  actions: [
    {
      id: "create_issue",
      label: "Apri Issue su GitLab",
      description: "Crea un ticket sul progetto GitLab configurato.",
      requiresConnection: true,
      paramFields: [
        { name: "projectId", label: "Project ID GitLab", type: "text" },
        { name: "title", label: "Titolo", type: "text", required: true, placeholder: "{{issue.title}}" },
        { name: "description", label: "Descrizione", type: "textarea", placeholder: "{{issue.description}}" },
      ],
    },
    {
      id: "trigger_pipeline",
      label: "Avvia Pipeline CI GitLab",
      description: "Lancia una nuova pipeline su branch o tag GitLab.",
      requiresConnection: true,
      paramFields: [
        { name: "projectId", label: "Project ID GitLab", type: "text" },
        { name: "ref", label: "Branch o Tag", type: "text", defaultValue: "main" },
      ],
    },
  ],
  async testConnection({ credentials, config }) {
    const token = (credentials.privateToken || "").trim();
    const base = String(config.baseUrl || "https://gitlab.com").replace(/\/+$/, "");
    if (!token) return { ok: false, message: "Access Token GitLab mancante" };
    assertSafeOutboundUrl(base);
    const res = await fetchJsonWithTimeout(`${base}/api/v4/user`, {
      method: "GET",
      headers: buildGitLabAuthHeaders(token),
    });
    if (!res.ok) return { ok: false, message: `Autenticazione GitLab fallita (HTTP ${res.status})` };
    return { ok: true, message: `GitLab connesso come @${res.data?.username}` };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.privateToken || "").trim();
    const base = String(ctx.connection?.config?.baseUrl || "https://gitlab.com").replace(/\/+$/, "");
    const projectId =
      readTemplateParam(params, "projectId", ctx) ||
      String(ctx.connection?.config?.defaultProjectId || "").trim();
    if (!token || !projectId) {
      return { ok: false, error: "Token o Project ID GitLab mancanti" };
    }
    assertSafeOutboundUrl(base);

    if (actionId === "create_issue") {
      const title = readTemplateParam(params, "title", ctx) || "Issue da Chrono";
      const description = readTemplateParam(params, "description", ctx) || "";
      const res = await fetchJsonWithTimeout(
        `${base}/api/v4/projects/${encodeURIComponent(projectId)}/issues`,
        {
          method: "POST",
          headers: { ...buildGitLabAuthHeaders(token), "Content-Type": "application/json" },
          body: JSON.stringify({ title, description }),
        }
      );
      if (!res.ok) return { ok: false, error: `Errore GitLab Issue (HTTP ${res.status})` };
      return { ok: true, output: { iid: res.data?.iid, webUrl: res.data?.web_url } };
    }

    if (actionId === "trigger_pipeline") {
      const ref = readTemplateParam(params, "ref", ctx, "main") || "main";
      const res = await fetchJsonWithTimeout(
        `${base}/api/v4/projects/${encodeURIComponent(projectId)}/pipeline?ref=${encodeURIComponent(ref)}`,
        { method: "POST", headers: buildGitLabAuthHeaders(token) }
      );
      if (!res.ok) return { ok: false, error: `Errore Pipeline GitLab (HTTP ${res.status})` };
      return { ok: true, output: { pipelineId: res.data?.id, status: res.data?.status, webUrl: res.data?.web_url } };
    }

    return { ok: false, error: `Azione GitLab non supportata: ${actionId}` };
  },
};

export const vercelPlugin: NodePluginDefinition = {
  id: "vercel",
  name: "Vercel",
  category: "dev",
  description:
    "Monitora deployment in produzione, reagisci a build fallite ed esegui Deploy Hooks su Vercel.",
  authType: "api_key",
  credentialFields: [
    { name: "accessToken", label: "Vercel API Token", type: "password", placeholder: "vcp_..." },
    {
      name: "deployHookUrl",
      label: "Deploy Hook URL",
      type: "url",
      placeholder: "https://api.vercel.com/v1/integrations/deploy/...",
    },
  ],
  configFields: [
    { name: "projectId", label: "Vercel Project ID (opzionale)", type: "text" },
  ],
  triggers: [
    {
      id: "vercel.deployment_ready",
      label: "Deployment completato su Vercel",
      description: "Scatta quando una build Vercel raggiunge lo stato READY.",
      inboundWebhook: true,
      samplePayload: {
        type: "deployment.succeeded",
        payload: { deployment: { url: "chrono-app.vercel.app", meta: { githubCommitRef: "main" } } },
      },
    },
    {
      id: "vercel.deployment_error",
      label: "Errore build deployment Vercel",
      description: "Scatta quando un deploy Vercel fallisce in fase di compilazione.",
      inboundWebhook: true,
      samplePayload: {
        type: "deployment.error",
        payload: { deployment: { id: "dpl_err123", name: "chrono" } },
      },
    },
  ],
  actions: [
    {
      id: "trigger_deploy_hook",
      label: "Attiva Deploy Hook Vercel",
      description: "Lancia un redeploy immediato chiamando il Deploy Hook del progetto.",
      requiresConnection: true,
      paramFields: [
        { name: "deployHookUrl", label: "Override Deploy Hook URL", type: "url" },
      ],
    },
    {
      id: "inspect_deployment",
      label: "Leggi ultimo stato deployment",
      description: "Interroga l'API Vercel per recuperare stato e URL dell'ultimo deploy.",
      requiresConnection: true,
      paramFields: [
        { name: "projectId", label: "Vercel Project ID", type: "text" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.accessToken || "").trim();
    const hook = (credentials.deployHookUrl || "").trim();
    if (token) {
      const res = await fetchJsonWithTimeout("https://api.vercel.com/v2/user", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        return { ok: true, message: `Vercel connesso (${res.data?.user?.username || "account"})` };
      }
      const oidcRes = await fetchJsonWithTimeout("https://api.vercel.com/login/oauth/userinfo", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (oidcRes.ok) {
        return {
          ok: true,
          message: `Vercel OAuth connesso (${oidcRes.data?.email || oidcRes.data?.preferred_username || "account"})`,
        };
      }
      return { ok: false, message: `Token Vercel non valido (HTTP ${res.status})` };
    }
    if (hook) {
      assertSafeOutboundUrl(hook);
      return { ok: true, message: "Deploy Hook Vercel configurato." };
    }
    return { ok: false, message: "Inserisci un Token API oppure un Deploy Hook URL Vercel." };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "trigger_deploy_hook") {
      const hook =
        readTemplateParam(params, "deployHookUrl", ctx) ||
        (ctx.connection?.credentials?.deployHookUrl || "").trim();
      if (!hook) return { ok: false, error: "Deploy Hook URL mancante" };
      const safe = assertSafeOutboundUrl(hook);
      const res = await fetchJsonWithTimeout(safe.toString(), { method: "POST" });
      if (!res.ok) return { ok: false, error: `Errore Deploy Hook (HTTP ${res.status})` };
      return { ok: true, output: { job: res.data?.job || { state: "PENDING" } } };
    }

    if (actionId === "inspect_deployment") {
      const token = (ctx.connection?.credentials?.accessToken || "").trim();
      if (!token) return { ok: false, error: "Vercel API Token mancante" };
      const pid =
        readTemplateParam(params, "projectId", ctx) ||
        String(ctx.connection?.config?.projectId || "").trim();
      const qs = pid ? `?projectId=${encodeURIComponent(pid)}&limit=1` : "?limit=1";
      const res = await fetchJsonWithTimeout(`https://api.vercel.com/v6/deployments${qs}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { ok: false, error: `Errore Vercel API (HTTP ${res.status})` };
      const latest = res.data?.deployments?.[0];
      return { ok: true, output: { deployment: latest || null } };
    }

    return { ok: false, error: `Azione Vercel non supportata: ${actionId}` };
  },
};

export const supabasePlugin: NodePluginDefinition = {
  id: "supabase",
  name: "Supabase",
  category: "dev",
  description:
    "Esegue insert su tabelle PostgreSQL via PostgREST, invoca Edge Functions e reagisce ai Database Webhooks.",
  authType: "api_key",
  credentialFields: [
    { name: "serviceKey", label: "Supabase API / Service Role Key", type: "password", required: true },
  ],
  configFields: [
    { name: "projectUrl", label: "Supabase Project URL", type: "url", placeholder: "https://xxx.supabase.co" },
  ],
  triggers: [
    {
      id: "supabase.db_webhook",
      label: "Database Webhook (INSERT / UPDATE)",
      description: "Scatta su eventi PostgreSQL inviati dai Supabase Database Webhooks.",
      inboundWebhook: true,
      samplePayload: { type: "INSERT", table: "orders", record: { id: "ord_10", total: 240 } },
    },
    {
      id: "supabase.storage_upload",
      label: "Nuovo file su Storage Bucket",
      description: "Scatta al caricamento di un file su un bucket Supabase configurato.",
      inboundWebhook: true,
      samplePayload: { bucketId: "chrono-media", path: "contracts/doc.pdf" },
    },
  ],
  actions: [
    {
      id: "insert_table_row",
      label: "Inserisci record in tabella Supabase",
      description: "Esegue POST su /rest/v1/<table> con payload JSON renderizzato.",
      requiresConnection: true,
      paramFields: [
        { name: "table", label: "Nome tabella", type: "text", required: true, placeholder: "audit_events" },
        {
          name: "rowJson",
          label: "Payload JSON",
          type: "textarea",
          required: true,
          placeholder: "{\"event\":\"{{trigger.event}}\",\"source\":\"chrono\"}",
        },
      ],
    },
    {
      id: "invoke_edge_function",
      label: "Invoca Edge Function Supabase",
      description: "Chiama una funzione Deno/Edge su /functions/v1/<fnName>.",
      requiresConnection: true,
      paramFields: [
        { name: "functionName", label: "Nome Edge Function", type: "text", required: true },
        { name: "payloadJson", label: "Body JSON", type: "textarea", placeholder: "{\"payload\":{{payload}}}" },
      ],
    },
  ],
  async testConnection({ credentials, config }) {
    const url = String(config.projectUrl || "").replace(/\/+$/, "");
    const key = (credentials.serviceKey || "").trim();
    if (!url || !key) return { ok: false, message: "Project URL e API Key Supabase richiesti" };
    assertSafeOutboundUrl(url);
    const res = await fetchJsonWithTimeout(`${url}/rest/v1/`, {
      method: "GET",
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return { ok: false, message: `Connessione Supabase fallita (HTTP ${res.status})` };
    return { ok: true, message: "Endpoint Supabase PostgREST raggiungibile e autenticato." };
  },
  async executeAction(actionId, params, ctx) {
    const url = String(ctx.connection?.config?.projectUrl || "").replace(/\/+$/, "");
    const key = (ctx.connection?.credentials?.serviceKey || "").trim();
    if (!url || !key) return { ok: false, error: "Configurazione Supabase incompleta" };
    assertSafeOutboundUrl(url);

    if (actionId === "insert_table_row") {
      const table = readTemplateParam(params, "table", ctx);
      const raw = readTemplateParam(params, "rowJson", ctx) || "{}";
      if (!table) return { ok: false, error: "Nome tabella mancante" };
      const res = await fetchJsonWithTimeout(`${url}/rest/v1/${encodeURIComponent(table)}`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: raw,
      });
      if (!res.ok) return { ok: false, error: `Errore insert Supabase (HTTP ${res.status})` };
      return { ok: true, output: { inserted: res.data } };
    }

    if (actionId === "invoke_edge_function") {
      const fn = readTemplateParam(params, "functionName", ctx);
      const body = readTemplateParam(params, "payloadJson", ctx) || "{}";
      if (!fn) return { ok: false, error: "Nome Edge Function mancante" };
      const res = await fetchJsonWithTimeout(`${url}/functions/v1/${encodeURIComponent(fn)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) return { ok: false, error: `Errore Edge Function (HTTP ${res.status})` };
      return { ok: true, output: { result: res.data ?? res.text } };
    }

    return { ok: false, error: `Azione Supabase non supportata: ${actionId}` };
  },
};

export const cloudflarePlugin: NodePluginDefinition = {
  id: "cloudflare",
  name: "Cloudflare",
  category: "dev",
  description:
    "Svuota la cache CDN dopo rilasci di progetto, scrivi su Workers KV o chiama Workers custom.",
  authType: "api_key",
  credentialFields: [
    { name: "apiToken", label: "Cloudflare API Token (Zone Cache Purge / KV)", type: "password", required: true },
  ],
  configFields: [
    { name: "zoneId", label: "Zone ID Cloudflare", type: "text", placeholder: "023e105f4ecef8ad9ca31a8372d0c353" },
  ],
  triggers: [
    {
      id: "cloudflare.worker_alert",
      label: "Allarme Logpush / Cloudflare Worker",
      description: "Scatta quando un Worker Cloudflare invia un evento errore o latenza al Node.",
      inboundWebhook: true,
      samplePayload: { worker: "chrono-cdn-proxy", status: 502, region: "MXP" },
    },
  ],
  actions: [
    {
      id: "purge_cache",
      label: "Svuota cache CDN Cloudflare",
      description: "Invalida la cache di tutta la Zone o di URL specifici (es. img/cdn.cristianobleve.com).",
      requiresConnection: true,
      paramFields: [
        { name: "zoneId", label: "Zone ID (vuoto = predefinito)", type: "text" },
        {
          name: "filesCsv",
          label: "URL da svuotare separati da virgola (vuoto = Purge Everything)",
          type: "text",
        },
      ],
    },
    {
      id: "dispatch_worker_webhook",
      label: "Invia comando a Cloudflare Worker",
      description: "Inoltra il payload JSON a un endpoint Workers (*.workers.dev o dominio custom).",
      requiresConnection: false,
      paramFields: [
        { name: "workerUrl", label: "URL Worker", type: "url", required: true },
        { name: "payloadJson", label: "Body JSON", type: "textarea" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.apiToken || "").trim();
    if (!token) return { ok: false, message: "Cloudflare API Token mancante" };
    const res = await fetchJsonWithTimeout("https://api.cloudflare.com/client/v4/user/tokens/verify", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok || !res.data?.success) {
      return { ok: false, message: `Token Cloudflare non valido (HTTP ${res.status})` };
    }
    return { ok: true, message: `Token Cloudflare attivo: ${res.data?.result?.status}` };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "purge_cache") {
      const token = (ctx.connection?.credentials?.apiToken || "").trim();
      const zoneId =
        readTemplateParam(params, "zoneId", ctx) ||
        String(ctx.connection?.config?.zoneId || "").trim();
      if (!token || !zoneId) return { ok: false, error: "Token o Zone ID Cloudflare mancanti" };

      const filesRaw = readTemplateParam(params, "filesCsv", ctx);
      const body = filesRaw
        ? { files: filesRaw.split(",").map((u) => u.trim()).filter(Boolean) }
        : { purge_everything: true };

      const res = await fetchJsonWithTimeout(
        `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/purge_cache`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok || !res.data?.success) {
        return { ok: false, error: `Errore Cloudflare Purge (HTTP ${res.status})` };
      }
      return { ok: true, output: { purged: true, zoneId } };
    }

    if (actionId === "dispatch_worker_webhook") {
      const url = readTemplateParam(params, "workerUrl", ctx);
      if (!url) return { ok: false, error: "URL Worker mancante" };
      const safe = assertSafeOutboundUrl(url);
      const body = readTemplateParam(params, "payloadJson", ctx) || JSON.stringify(ctx.payload);
      const res = await fetchJsonWithTimeout(safe.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) return { ok: false, error: `Errore Cloudflare Worker (HTTP ${res.status})` };
      return { ok: true, output: { status: res.status, response: res.data ?? res.text.slice(0, 300) } };
    }

    return { ok: false, error: `Azione Cloudflare non supportata: ${actionId}` };
  },
};
