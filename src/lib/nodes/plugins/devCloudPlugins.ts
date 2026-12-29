import { trStatic } from "@/i18n/translator";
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
  get description() {
    return trStatic(
      "Bidirectional issue sync via GraphQL API and Linear status webhooks.",
      "Sincronizzazione bidirezionale issue tramite GraphQL API e webhook di stato Linear."
    );
  },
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
      get label() {
        return trStatic("Default Team ID", "Team ID predefinito");
      },
      type: "text",
      placeholder: "team-uuid...",
    },
  ],
  triggers: [
    {
      id: "linear.issue_webhook",
      get label() {
        return trStatic("Linear Issue Event", "Evento Issue Linear");
      },
      get description() {
        return trStatic(
          "Fires when Linear sends a create or update webhook on an issue.",
          "Scatta quando Linear invia un webhook create o update su una issue."
        );
      },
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
      get label() {
        return trStatic("Create Issue on Linear", "Crea Issue su Linear");
      },
      get description() {
        return trStatic(
          "Executes an issueCreate mutation on the configured Linear team.",
          "Esegue una mutation issueCreate sul team Linear configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "teamId",
          get label() {
            return trStatic("Team ID (empty = default)", "Team ID (vuoto = predefinito)");
          },
          type: "text",
        },
        {
          name: "title",
          get label() {
            return trStatic("Issue title", "Titolo issue");
          },
          type: "text",
          required: true,
          placeholder: "{{issue.title}}",
        },
        {
          name: "description",
          get label() {
            return trStatic("Description", "Descrizione");
          },
          type: "textarea",
          placeholder: "{{issue.description}}",
        },
      ],
    },
    {
      id: "graphql_add_comment",
      get label() {
        return trStatic("Add comment on Linear Issue", "Aggiungi commento su Issue Linear");
      },
      get description() {
        return trStatic(
          "Appends a technical comment to a Linear issue to keep teams in sync.",
          "Appende un commento tecnico su una issue Linear per sincronizzare i team."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "issueId",
          label: "Linear Issue ID",
          type: "text",
          required: true,
        },
        {
          name: "body",
          get label() {
            return trStatic("Markdown comment", "Commento Markdown");
          },
          type: "textarea",
          required: true,
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const key = (credentials.apiKey || "").trim();
    if (!key) {
      return {
        ok: false,
        message: trStatic("Linear API Key missing", "API Key Linear mancante"),
      };
    }
    const res = await fetchJsonWithTimeout("https://api.linear.app/graphql", {
      method: "POST",
      headers: { Authorization: buildLinearAuthHeader(key), "Content-Type": "application/json" },
      body: JSON.stringify({ query: "{ viewer { id name email } }" }),
    });
    if (!res.ok || res.data?.errors) {
      return {
        ok: false,
        message: trStatic("Invalid Linear API key", "Chiave API Linear non valida"),
      };
    }
    return {
      ok: true,
      message: trStatic("Linear connected: {{name}}", "Linear connesso: {{name}}", {
        name: res.data?.data?.viewer?.name || "",
      }),
    };
  },
  async executeAction(actionId, params, ctx) {
    const key = (ctx.connection?.credentials?.apiKey || "").trim();
    if (!key) {
      return {
        ok: false,
        error: trStatic("Linear API Key missing", "API Key Linear mancante"),
      };
    }

    if (actionId === "graphql_create_issue") {
      const teamId =
        readTemplateParam(params, "teamId", ctx) ||
        String(ctx.connection?.config?.defaultTeamId || "").trim();
      const title =
        readTemplateParam(params, "title", ctx) ||
        trStatic("Issue from Chrono", "Issue da Chrono");
      const description = readTemplateParam(params, "description", ctx) || "";
      if (!teamId) {
        return {
          ok: false,
          error: trStatic("Linear Team ID missing", "Team ID Linear mancante"),
        };
      }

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
        return {
          ok: false,
          error: trStatic(
            "Linear GraphQL error (HTTP {{status}})",
            "Errore Linear GraphQL (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: res.data?.data?.issueCreate?.issue || { success: true } };
    }

    if (actionId === "graphql_add_comment") {
      const issueId = readTemplateParam(params, "issueId", ctx);
      const body = readTemplateParam(params, "body", ctx);
      if (!issueId || !body) {
        return {
          ok: false,
          error: trStatic("Issue ID and text required", "Issue ID e testo richiesti"),
        };
      }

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
        return {
          ok: false,
          error: trStatic(
            "Linear Comment error (HTTP {{status}})",
            "Errore Linear Comment (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { commentId: res.data?.data?.commentCreate?.comment?.id } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Linear action: {{action}}",
        "Azione Linear non supportata: {{action}}",
        { action: actionId }
      ),
    };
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
  get description() {
    return trStatic(
      "Receive Merge Request/Push webhooks and trigger issues, comments, or CI/CD pipelines on GitLab.",
      "Ricevi webhook Merge Request/Push e lancia issue, commenti o pipeline CI/CD su GitLab."
    );
  },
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
    {
      name: "baseUrl",
      get label() {
        return trStatic("GitLab Instance", "Istanza GitLab");
      },
      type: "url",
      defaultValue: "https://gitlab.com",
    },
    {
      name: "defaultProjectId",
      get label() {
        return trStatic("GitLab Project ID", "Project ID GitLab");
      },
      type: "text",
      placeholder: "12345678",
    },
  ],
  triggers: [
    {
      id: "gitlab.push",
      get label() {
        return trStatic("Push on GitLab repository", "Push su repository GitLab");
      },
      get description() {
        return trStatic(
          "Fires when GitLab sends a push webhook.",
          "Scatta quando GitLab invia un webhook push."
        );
      },
      inboundWebhook: true,
      samplePayload: { object_kind: "push", ref: "refs/heads/main", total_commits_count: 2 },
    },
    {
      id: "gitlab.merge_request",
      get label() {
        return trStatic("Merge Request opened or merged", "Merge Request aperta o unita");
      },
      get description() {
        return trStatic(
          "Fires on GitLab Merge Request Hooks events.",
          "Scatta sugli eventi Merge Request Hooks di GitLab."
        );
      },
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
      get label() {
        return trStatic("Open Issue on GitLab", "Apri Issue su GitLab");
      },
      get description() {
        return trStatic(
          "Creates a ticket on the configured GitLab project.",
          "Crea un ticket sul progetto GitLab configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("GitLab Project ID", "Project ID GitLab");
          },
          type: "text",
        },
        {
          name: "title",
          get label() {
            return trStatic("Title", "Titolo");
          },
          type: "text",
          required: true,
          placeholder: "{{issue.title}}",
        },
        {
          name: "description",
          get label() {
            return trStatic("Description", "Descrizione");
          },
          type: "textarea",
          placeholder: "{{issue.description}}",
        },
      ],
    },
    {
      id: "trigger_pipeline",
      get label() {
        return trStatic("Trigger GitLab CI Pipeline", "Avvia Pipeline CI GitLab");
      },
      get description() {
        return trStatic(
          "Starts a new pipeline on a GitLab branch or tag.",
          "Lancia una nuova pipeline su branch o tag GitLab."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("GitLab Project ID", "Project ID GitLab");
          },
          type: "text",
        },
        {
          name: "ref",
          get label() {
            return trStatic("Branch or Tag", "Branch o Tag");
          },
          type: "text",
          defaultValue: "main",
        },
      ],
    },
  ],
  async testConnection({ credentials, config }) {
    const token = (credentials.privateToken || "").trim();
    const base = String(config.baseUrl || "https://gitlab.com").replace(/\/+$/, "");
    if (!token) {
      return {
        ok: false,
        message: trStatic("GitLab Access Token missing", "Access Token GitLab mancante"),
      };
    }
    assertSafeOutboundUrl(base);
    const res = await fetchJsonWithTimeout(`${base}/api/v4/user`, {
      method: "GET",
      headers: buildGitLabAuthHeaders(token),
    });
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "GitLab authentication failed (HTTP {{status}})",
          "Autenticazione GitLab fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "GitLab connected as @{{username}}",
        "GitLab connesso come @{{username}}",
        { username: res.data?.username || "" }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.privateToken || "").trim();
    const base = String(ctx.connection?.config?.baseUrl || "https://gitlab.com").replace(/\/+$/, "");
    const projectId =
      readTemplateParam(params, "projectId", ctx) ||
      String(ctx.connection?.config?.defaultProjectId || "").trim();
    if (!token || !projectId) {
      return {
        ok: false,
        error: trStatic(
          "GitLab token or Project ID missing",
          "Token o Project ID GitLab mancanti"
        ),
      };
    }
    assertSafeOutboundUrl(base);

    if (actionId === "create_issue") {
      const title =
        readTemplateParam(params, "title", ctx) ||
        trStatic("Issue from Chrono", "Issue da Chrono");
      const description = readTemplateParam(params, "description", ctx) || "";
      const res = await fetchJsonWithTimeout(
        `${base}/api/v4/projects/${encodeURIComponent(projectId)}/issues`,
        {
          method: "POST",
          headers: { ...buildGitLabAuthHeaders(token), "Content-Type": "application/json" },
          body: JSON.stringify({ title, description }),
        }
      );
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "GitLab Issue error (HTTP {{status}})",
            "Errore GitLab Issue (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { iid: res.data?.iid, webUrl: res.data?.web_url } };
    }

    if (actionId === "trigger_pipeline") {
      const ref = readTemplateParam(params, "ref", ctx, "main") || "main";
      const res = await fetchJsonWithTimeout(
        `${base}/api/v4/projects/${encodeURIComponent(projectId)}/pipeline?ref=${encodeURIComponent(ref)}`,
        { method: "POST", headers: buildGitLabAuthHeaders(token) }
      );
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "GitLab Pipeline error (HTTP {{status}})",
            "Errore Pipeline GitLab (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { pipelineId: res.data?.id, status: res.data?.status, webUrl: res.data?.web_url } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported GitLab action: {{action}}",
        "Azione GitLab non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};

export const vercelPlugin: NodePluginDefinition = {
  id: "vercel",
  name: "Vercel",
  category: "dev",
  get description() {
    return trStatic(
      "Monitor production deployments, react to failed builds, and run Deploy Hooks on Vercel.",
      "Monitora deployment in produzione, reagisci a build fallite ed esegui Deploy Hooks su Vercel."
    );
  },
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
    {
      name: "projectId",
      get label() {
        return trStatic("Vercel Project ID (optional)", "Vercel Project ID (opzionale)");
      },
      type: "text",
    },
  ],
  triggers: [
    {
      id: "vercel.deployment_ready",
      get label() {
        return trStatic("Deployment ready on Vercel", "Deployment completato su Vercel");
      },
      get description() {
        return trStatic(
          "Fires when a Vercel build reaches READY state.",
          "Scatta quando una build Vercel raggiunge lo stato READY."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        type: "deployment.succeeded",
        payload: { deployment: { url: "chrono-app.vercel.app", meta: { githubCommitRef: "main" } } },
      },
    },
    {
      id: "vercel.deployment_error",
      get label() {
        return trStatic("Vercel deployment build error", "Errore build deployment Vercel");
      },
      get description() {
        return trStatic(
          "Fires when a Vercel deployment fails during compilation.",
          "Scatta quando un deploy Vercel fallisce in fase di compilazione."
        );
      },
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
      get label() {
        return trStatic("Trigger Vercel Deploy Hook", "Attiva Deploy Hook Vercel");
      },
      get description() {
        return trStatic(
          "Triggers an immediate redeploy by calling the project's Deploy Hook.",
          "Lancia un redeploy immediato chiamando il Deploy Hook del progetto."
        );
      },
      requiresConnection: true,
      paramFields: [
        { name: "deployHookUrl", label: "Override Deploy Hook URL", type: "url" },
      ],
    },
    {
      id: "inspect_deployment",
      get label() {
        return trStatic("Read latest deployment status", "Leggi ultimo stato deployment");
      },
      get description() {
        return trStatic(
          "Queries the Vercel API to fetch status and URL of the latest deployment.",
          "Interroga l'API Vercel per recuperare stato e URL dell'ultimo deploy."
        );
      },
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
        return {
          ok: true,
          message: trStatic("Vercel connected ({{user}})", "Vercel connesso ({{user}})", {
            user: res.data?.user?.username || "account",
          }),
        };
      }
      const oidcRes = await fetchJsonWithTimeout("https://api.vercel.com/login/oauth/userinfo", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (oidcRes.ok) {
        return {
          ok: true,
          message: trStatic(
            "Vercel OAuth connected ({{user}})",
            "Vercel OAuth connesso ({{user}})",
            { user: oidcRes.data?.email || oidcRes.data?.preferred_username || "account" }
          ),
        };
      }
      return {
        ok: false,
        message: trStatic(
          "Invalid Vercel token (HTTP {{status}})",
          "Token Vercel non valido (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    if (hook) {
      assertSafeOutboundUrl(hook);
      return {
        ok: true,
        message: trStatic(
          "Vercel Deploy Hook configured.",
          "Deploy Hook Vercel configurato."
        ),
      };
    }
    return {
      ok: false,
      message: trStatic(
        "Enter an API Token or a Vercel Deploy Hook URL.",
        "Inserisci un Token API oppure un Deploy Hook URL Vercel."
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "trigger_deploy_hook") {
      const hook =
        readTemplateParam(params, "deployHookUrl", ctx) ||
        (ctx.connection?.credentials?.deployHookUrl || "").trim();
      if (!hook) {
        return {
          ok: false,
          error: trStatic("Deploy Hook URL missing", "Deploy Hook URL mancante"),
        };
      }
      const safe = assertSafeOutboundUrl(hook);
      const res = await fetchJsonWithTimeout(safe.toString(), { method: "POST" });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Deploy Hook error (HTTP {{status}})",
            "Errore Deploy Hook (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { job: res.data?.job || { state: "PENDING" } } };
    }

    if (actionId === "inspect_deployment") {
      const token = (ctx.connection?.credentials?.accessToken || "").trim();
      if (!token) {
        return {
          ok: false,
          error: trStatic("Vercel API Token missing", "Vercel API Token mancante"),
        };
      }
      const pid =
        readTemplateParam(params, "projectId", ctx) ||
        String(ctx.connection?.config?.projectId || "").trim();
      const qs = pid ? `?projectId=${encodeURIComponent(pid)}&limit=1` : "?limit=1";
      const res = await fetchJsonWithTimeout(`https://api.vercel.com/v6/deployments${qs}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Vercel API error (HTTP {{status}})",
            "Errore Vercel API (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      const latest = res.data?.deployments?.[0];
      return { ok: true, output: { deployment: latest || null } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Vercel action: {{action}}",
        "Azione Vercel non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};

export const supabasePlugin: NodePluginDefinition = {
  id: "supabase",
  name: "Supabase",
  category: "dev",
  get description() {
    return trStatic(
      "Runs inserts on PostgreSQL tables via PostgREST, invokes Edge Functions, and reacts to Database Webhooks.",
      "Esegue insert su tabelle PostgreSQL via PostgREST, invoca Edge Functions e reagisce ai Database Webhooks."
    );
  },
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
      get description() {
        return trStatic(
          "Fires on PostgreSQL events sent by Supabase Database Webhooks.",
          "Scatta su eventi PostgreSQL inviati dai Supabase Database Webhooks."
        );
      },
      inboundWebhook: true,
      samplePayload: { type: "INSERT", table: "orders", record: { id: "ord_10", total: 240 } },
    },
    {
      id: "supabase.storage_upload",
      get label() {
        return trStatic("New file on Storage Bucket", "Nuovo file su Storage Bucket");
      },
      get description() {
        return trStatic(
          "Fires when a file is uploaded to a configured Supabase bucket.",
          "Scatta al caricamento di un file su un bucket Supabase configurato."
        );
      },
      inboundWebhook: true,
      samplePayload: { bucketId: "chrono-media", path: "contracts/doc.pdf" },
    },
  ],
  actions: [
    {
      id: "insert_table_row",
      get label() {
        return trStatic("Insert row in Supabase table", "Inserisci record in tabella Supabase");
      },
      get description() {
        return trStatic(
          "Sends a POST to /rest/v1/<table> with a rendered JSON payload.",
          "Esegue POST su /rest/v1/<table> con payload JSON renderizzato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "table",
          get label() {
            return trStatic("Table name", "Nome tabella");
          },
          type: "text",
          required: true,
          placeholder: "audit_events",
        },
        {
          name: "rowJson",
          get label() {
            return trStatic("JSON payload", "Payload JSON");
          },
          type: "textarea",
          required: true,
          placeholder: "{\"event\":\"{{trigger.event}}\",\"source\":\"chrono\"}",
        },
      ],
    },
    {
      id: "invoke_edge_function",
      get label() {
        return trStatic("Invoke Supabase Edge Function", "Invoca Edge Function Supabase");
      },
      get description() {
        return trStatic(
          "Calls a Deno/Edge function at /functions/v1/<fnName>.",
          "Chiama una funzione Deno/Edge su /functions/v1/<fnName>."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "functionName",
          get label() {
            return trStatic("Edge Function name", "Nome Edge Function");
          },
          type: "text",
          required: true,
        },
        {
          name: "payloadJson",
          get label() {
            return trStatic("JSON Body", "Body JSON");
          },
          type: "textarea",
          placeholder: "{\"payload\":{{payload}}}",
        },
      ],
    },
  ],
  async testConnection({ credentials, config }) {
    const url = String(config.projectUrl || "").replace(/\/+$/, "");
    const key = (credentials.serviceKey || "").trim();
    if (!url || !key) {
      return {
        ok: false,
        message: trStatic(
          "Supabase Project URL and API Key required",
          "Project URL e API Key Supabase richiesti"
        ),
      };
    }
    assertSafeOutboundUrl(url);
    const res = await fetchJsonWithTimeout(`${url}/rest/v1/`, {
      method: "GET",
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "Supabase connection failed (HTTP {{status}})",
          "Connessione Supabase fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "Supabase PostgREST endpoint reachable and authenticated.",
        "Endpoint Supabase PostgREST raggiungibile e autenticato."
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    const url = String(ctx.connection?.config?.projectUrl || "").replace(/\/+$/, "");
    const key = (ctx.connection?.credentials?.serviceKey || "").trim();
    if (!url || !key) {
      return {
        ok: false,
        error: trStatic("Incomplete Supabase configuration", "Configurazione Supabase incompleta"),
      };
    }
    assertSafeOutboundUrl(url);

    if (actionId === "insert_table_row") {
      const table = readTemplateParam(params, "table", ctx);
      const raw = readTemplateParam(params, "rowJson", ctx) || "{}";
      if (!table) {
        return {
          ok: false,
          error: trStatic("Table name missing", "Nome tabella mancante"),
        };
      }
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
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Supabase insert error (HTTP {{status}})",
            "Errore insert Supabase (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { inserted: res.data } };
    }

    if (actionId === "invoke_edge_function") {
      const fn = readTemplateParam(params, "functionName", ctx);
      const body = readTemplateParam(params, "payloadJson", ctx) || "{}";
      if (!fn) {
        return {
          ok: false,
          error: trStatic("Edge Function name missing", "Nome Edge Function mancante"),
        };
      }
      const res = await fetchJsonWithTimeout(`${url}/functions/v1/${encodeURIComponent(fn)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Edge Function error (HTTP {{status}})",
            "Errore Edge Function (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { result: res.data ?? res.text } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Supabase action: {{action}}",
        "Azione Supabase non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};

export const cloudflarePlugin: NodePluginDefinition = {
  id: "cloudflare",
  name: "Cloudflare",
  category: "dev",
  get description() {
    return trStatic(
      "Purge CDN cache after project releases, write to Workers KV, or call custom Workers.",
      "Svuota la cache CDN dopo rilasci di progetto, scrivi su Workers KV o chiama Workers custom."
    );
  },
  authType: "api_key",
  credentialFields: [
    { name: "apiToken", label: "Cloudflare API Token (Zone Cache Purge / KV)", type: "password", required: true },
  ],
  configFields: [
    {
      name: "zoneId",
      get label() {
        return trStatic("Cloudflare Zone ID", "Zone ID Cloudflare");
      },
      type: "text",
      placeholder: "023e105f4ecef8ad9ca31a8372d0c353",
    },
  ],
  triggers: [
    {
      id: "cloudflare.worker_alert",
      get label() {
        return trStatic("Logpush / Cloudflare Worker alert", "Allarme Logpush / Cloudflare Worker");
      },
      get description() {
        return trStatic(
          "Fires when a Cloudflare Worker sends an error or latency event to the Node.",
          "Scatta quando un Worker Cloudflare invia un evento errore o latenza al Node."
        );
      },
      inboundWebhook: true,
      samplePayload: { worker: "chrono-cdn-proxy", status: 502, region: "MXP" },
    },
  ],
  actions: [
    {
      id: "purge_cache",
      get label() {
        return trStatic("Purge Cloudflare CDN cache", "Svuota cache CDN Cloudflare");
      },
      get description() {
        return trStatic(
          "Invalidates cache for the entire Zone or specific URLs (e.g. img/cdn.cristianobleve.com).",
          "Invalida la cache di tutta la Zone o di URL specifici (es. img/cdn.cristianobleve.com)."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "zoneId",
          get label() {
            return trStatic("Zone ID (empty = default)", "Zone ID (vuoto = predefinito)");
          },
          type: "text",
        },
        {
          name: "filesCsv",
          get label() {
            return trStatic(
              "Comma-separated URLs to purge (empty = Purge Everything)",
              "URL da svuotare separati da virgola (vuoto = Purge Everything)"
            );
          },
          type: "text",
        },
      ],
    },
    {
      id: "dispatch_worker_webhook",
      get label() {
        return trStatic("Send command to Cloudflare Worker", "Invia comando a Cloudflare Worker");
      },
      get description() {
        return trStatic(
          "Forwards the JSON payload to a Workers endpoint (*.workers.dev or custom domain).",
          "Inoltra il payload JSON a un endpoint Workers (*.workers.dev o dominio custom)."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "workerUrl",
          get label() {
            return trStatic("Worker URL", "URL Worker");
          },
          type: "url",
          required: true,
        },
        {
          name: "payloadJson",
          get label() {
            return trStatic("JSON Body", "Body JSON");
          },
          type: "textarea",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.apiToken || "").trim();
    if (!token) {
      return {
        ok: false,
        message: trStatic("Cloudflare API Token missing", "Cloudflare API Token mancante"),
      };
    }
    const res = await fetchJsonWithTimeout("https://api.cloudflare.com/client/v4/user/tokens/verify", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok || !res.data?.success) {
      return {
        ok: false,
        message: trStatic(
          "Invalid Cloudflare token (HTTP {{status}})",
          "Token Cloudflare non valido (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "Cloudflare token active: {{status}}",
        "Token Cloudflare attivo: {{status}}",
        { status: res.data?.result?.status || "" }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "purge_cache") {
      const token = (ctx.connection?.credentials?.apiToken || "").trim();
      const zoneId =
        readTemplateParam(params, "zoneId", ctx) ||
        String(ctx.connection?.config?.zoneId || "").trim();
      if (!token || !zoneId) {
        return {
          ok: false,
          error: trStatic(
            "Cloudflare token or Zone ID missing",
            "Token o Zone ID Cloudflare mancanti"
          ),
        };
      }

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
        return {
          ok: false,
          error: trStatic(
            "Cloudflare Purge error (HTTP {{status}})",
            "Errore Cloudflare Purge (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { purged: true, zoneId } };
    }

    if (actionId === "dispatch_worker_webhook") {
      const url = readTemplateParam(params, "workerUrl", ctx);
      if (!url) {
        return {
          ok: false,
          error: trStatic("Worker URL missing", "URL Worker mancante"),
        };
      }
      const safe = assertSafeOutboundUrl(url);
      const body = readTemplateParam(params, "payloadJson", ctx) || JSON.stringify(ctx.payload);
      const res = await fetchJsonWithTimeout(safe.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "Cloudflare Worker error (HTTP {{status}})",
            "Errore Cloudflare Worker (HTTP {{status}})",
            { status: res.status }
          ),
        };
      }
      return { ok: true, output: { status: res.status, response: res.data ?? res.text.slice(0, 300) } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported Cloudflare action: {{action}}",
        "Azione Cloudflare non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
