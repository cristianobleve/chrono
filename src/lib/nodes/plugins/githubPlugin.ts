import { trStatic } from "@/i18n/translator";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const githubPlugin: NodePluginDefinition = {
  id: "github",
  name: "GitHub",
  category: "dev",
  get description() {
    return trStatic(
      "Connect GitHub repositories to open or comment on issues from Chrono projects and react to push or pull request events.",
      "Collega repository GitHub per aprire o commentare issue dai progetti Chrono e reagire a push o pull request."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "personalAccessToken",
      label: "GitHub Personal Access Token",
      type: "password",
      required: true,
      get placeholder() {
        return trStatic("ghp_... or github_pat_...", "ghp_... oppure github_pat_...");
      },
    },
    {
      name: "webhookSecret",
      get label() {
        return trStatic("Webhook Secret (optional)", "Webhook Secret (opzionale)");
      },
      type: "password",
      placeholder: "whsec_...",
    },
  ],
  configFields: [
    {
      name: "defaultRepo",
      get label() {
        return trStatic(
          "Default repository (owner/repo)",
          "Repository predefinito (owner/repo)"
        );
      },
      type: "text",
      placeholder: "cristianobleve/chrono",
    },
  ],
  triggers: [
    {
      id: "github.push",
      get label() {
        return trStatic("Push on GitHub repository", "Push su repository GitHub");
      },
      get description() {
        return trStatic(
          "Fires when GitHub sends a push webhook.",
          "Scatta quando GitHub invia un webhook push."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        repository: { full_name: "cristianobleve/chrono" },
        ref: "refs/heads/main",
        head_commit: { id: "abc123", message: "feat: nodes engine" },
      },
    },
    {
      id: "github.pull_request",
      get label() {
        return trStatic("Pull Request opened or closed", "Pull Request aperta o chiusa");
      },
      get description() {
        return trStatic(
          "Fires on GitHub pull_request events.",
          "Scatta su eventi pull_request di GitHub."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        action: "closed",
        pull_request: {
          number: 48,
          title: "Add Nodes integration",
          merged: true,
          html_url: "https://github.com/cristianobleve/chrono/pull/48",
        },
      },
    },
    {
      id: "github.release_published",
      get label() {
        return trStatic(
          "New Release published on GitHub",
          "Nuova Release pubblicata su GitHub"
        );
      },
      get description() {
        return trStatic(
          "Fires when a release tag is published on GitHub.",
          "Scatta alla pubblicazione di un tag release su GitHub."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        action: "published",
        release: { tag_name: "v2.4.0", name: "Chrono Nodes Suite" },
      },
    },
  ],
  actions: [
    {
      id: "create_issue",
      get label() {
        return trStatic("Create Issue on GitHub", "Crea Issue su GitHub");
      },
      get description() {
        return trStatic(
          "Opens a new issue on the configured repository.",
          "Apre una nuova issue sul repository configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "repo",
          get label() {
            return trStatic(
              "Repository (owner/repo, empty = default)",
              "Repository (owner/repo, vuoto = predefinito)"
            );
          },
          type: "text",
          placeholder: "cristianobleve/chrono",
        },
        {
          name: "title",
          get label() {
            return trStatic("Issue title", "Titolo issue");
          },
          type: "text",
          required: true,
          placeholder: "[{{issue.identifier}}] {{issue.title}}",
        },
        {
          name: "body",
          get label() {
            return trStatic("Issue body", "Corpo issue");
          },
          type: "textarea",
          placeholder: "{{issue.description}}",
        },
      ],
    },
    {
      id: "comment_issue",
      get label() {
        return trStatic("Comment on GitHub Issue or PR", "Commenta Issue o PR su GitHub");
      },
      get description() {
        return trStatic(
          "Adds a comment on an existing issue/PR number.",
          "Aggiunge un commento su un numero issue/PR esistente."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "repo",
          label: "Repository (owner/repo)",
          type: "text",
          placeholder: "cristianobleve/chrono",
        },
        {
          name: "issueNumber",
          get label() {
            return trStatic("Issue or PR number", "Numero Issue o PR");
          },
          type: "number",
          required: true,
        },
        {
          name: "body",
          get label() {
            return trStatic("Comment", "Commento");
          },
          type: "textarea",
          required: true,
          get placeholder() {
            return trStatic("Chrono update: {{issue.status}}", "Aggiornamento Chrono: {{issue.status}}");
          },
        },
      ],
    },
    {
      id: "dispatch_repository_event",
      get label() {
        return trStatic(
          "Trigger GitHub Actions (repository_dispatch)",
          "Attiva GitHub Actions (repository_dispatch)"
        );
      },
      get description() {
        return trStatic(
          "Triggers a GitHub Actions workflow by sending a custom event_type.",
          "Scatena un workflow CI/CD su GitHub Actions inviando event_type custom."
        );
      },
      requiresConnection: true,
      paramFields: [
        { name: "repo", label: "Repository (owner/repo)", type: "text" },
        {
          name: "eventType",
          get label() {
            return trStatic("Workflow event_type", "event_type workflow");
          },
          type: "text",
          required: true,
          defaultValue: "chrono-deploy",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.personalAccessToken || "").trim();
    if (!token) {
      return { ok: false, message: trStatic("GitHub token missing", "Token GitHub mancante") };
    }

    const res = await fetchJsonWithTimeout("https://api.github.com/user", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Chrono-Nodes",
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "GitHub authentication failed (HTTP {{status}})",
          "Autenticazione GitHub fallita (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic("Connected as @{{login}}", "Connesso come @{{login}}", {
        login: res.data?.login || "",
      }),
      details: { login: res.data?.login },
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.personalAccessToken || "").trim();
    if (!token) {
      return {
        ok: false,
        error: trStatic(
          "GitHub token missing in connection",
          "Token GitHub mancante nella connessione"
        ),
      };
    }

    const repo =
      readTemplateParam(params, "repo", ctx) ||
      String(ctx.connection?.config?.defaultRepo || "").trim();
    if (!repo || !repo.includes("/")) {
      return {
        ok: false,
        error: trStatic(
          "Invalid repository (use owner/repo format)",
          "Repository non valido (usa formato owner/repo)"
        ),
      };
    }

    if (actionId === "create_issue") {
      const title =
        readTemplateParam(params, "title", ctx) || trStatic("Issue from Chrono", "Issue da Chrono");
      const body = readTemplateParam(params, "body", ctx) || "";
      const res = await fetchJsonWithTimeout(`https://api.github.com/repos/${repo}/issues`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Chrono-Nodes",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title, body }),
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "GitHub error (HTTP {{status}}): {{detail}}",
            "Errore GitHub (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }
      return { ok: true, output: { number: res.data?.number, url: res.data?.html_url } };
    }

    if (actionId === "comment_issue") {
      const issueNumber = readTemplateParam(params, "issueNumber", ctx);
      const body = readTemplateParam(params, "body", ctx);
      if (!issueNumber || !body) {
        return {
          ok: false,
          error: trStatic(
            "Issue number and comment required",
            "Numero issue e commento richiesti"
          ),
        };
      }
      const res = await fetchJsonWithTimeout(
        `https://api.github.com/repos/${repo}/issues/${encodeURIComponent(issueNumber)}/comments`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "Chrono-Nodes",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ body }),
        }
      );
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "GitHub error (HTTP {{status}}): {{detail}}",
            "Errore GitHub (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }
      return { ok: true, output: { commentId: res.data?.id, url: res.data?.html_url } };
    }

    if (actionId === "dispatch_repository_event") {
      const eventType = readTemplateParam(params, "eventType", ctx, "chrono-deploy") || "chrono-deploy";
      const res = await fetchJsonWithTimeout(`https://api.github.com/repos/${repo}/dispatches`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Chrono-Nodes",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ event_type: eventType, client_payload: ctx.payload }),
      });
      if (!res.ok) {
        return {
          ok: false,
          error: trStatic(
            "GitHub Dispatch error (HTTP {{status}}): {{detail}}",
            "Errore GitHub Dispatch (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
        };
      }
      return { ok: true, output: { dispatched: true, repo, eventType } };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported GitHub action: {{action}}",
        "Azione GitHub non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
