import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const githubPlugin: NodePluginDefinition = {
  id: "github",
  name: "GitHub",
  category: "dev",
  description:
    "Collega repository GitHub per aprire o commentare issue dai progetti Chrono e reagire a push o pull request.",
  authType: "api_key",
  credentialFields: [
    {
      name: "personalAccessToken",
      label: "GitHub Personal Access Token",
      type: "password",
      required: true,
      placeholder: "ghp_... oppure github_pat_...",
    },
    {
      name: "webhookSecret",
      label: "Webhook Secret (opzionale)",
      type: "password",
      placeholder: "whsec_...",
    },
  ],
  configFields: [
    {
      name: "defaultRepo",
      label: "Repository predefinito (owner/repo)",
      type: "text",
      placeholder: "cristianobleve/chrono",
    },
  ],
  triggers: [
    {
      id: "github.push",
      label: "Push su repository GitHub",
      description: "Scatta quando GitHub invia un webhook push.",
      inboundWebhook: true,
      samplePayload: {
        repository: { full_name: "cristianobleve/chrono" },
        ref: "refs/heads/main",
        head_commit: { id: "abc123", message: "feat: nodes engine" },
      },
    },
    {
      id: "github.pull_request",
      label: "Pull Request aperta o chiusa",
      description: "Scatta su eventi pull_request di GitHub.",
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
      label: "Nuova Release pubblicata su GitHub",
      description: "Scatta alla pubblicazione di un tag release su GitHub.",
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
      label: "Crea Issue su GitHub",
      description: "Apre una nuova issue sul repository configurato.",
      requiresConnection: true,
      paramFields: [
        {
          name: "repo",
          label: "Repository (owner/repo, vuoto = predefinito)",
          type: "text",
          placeholder: "cristianobleve/chrono",
        },
        {
          name: "title",
          label: "Titolo issue",
          type: "text",
          required: true,
          placeholder: "[{{issue.identifier}}] {{issue.title}}",
        },
        {
          name: "body",
          label: "Corpo issue",
          type: "textarea",
          placeholder: "{{issue.description}}",
        },
      ],
    },
    {
      id: "comment_issue",
      label: "Commenta Issue o PR su GitHub",
      description: "Aggiunge un commento su un numero issue/PR esistente.",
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
          label: "Numero Issue o PR",
          type: "number",
          required: true,
        },
        {
          name: "body",
          label: "Commento",
          type: "textarea",
          required: true,
          placeholder: "Aggiornamento Chrono: {{issue.status}}",
        },
      ],
    },
    {
      id: "dispatch_repository_event",
      label: "Attiva GitHub Actions (repository_dispatch)",
      description: "Scatena un workflow CI/CD su GitHub Actions inviando event_type custom.",
      requiresConnection: true,
      paramFields: [
        { name: "repo", label: "Repository (owner/repo)", type: "text" },
        { name: "eventType", label: "event_type workflow", type: "text", required: true, defaultValue: "chrono-deploy" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.personalAccessToken || "").trim();
    if (!token) return { ok: false, message: "Token GitHub mancante" };

    const res = await fetchJsonWithTimeout("https://api.github.com/user", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Chrono-Nodes",
      },
    });
    if (!res.ok) {
      return { ok: false, message: `Autenticazione GitHub fallita (HTTP ${res.status})` };
    }
    return {
      ok: true,
      message: `Connesso come @${res.data?.login}`,
      details: { login: res.data?.login },
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.personalAccessToken || "").trim();
    if (!token) return { ok: false, error: "Token GitHub mancante nella connessione" };

    const repo =
      readTemplateParam(params, "repo", ctx) ||
      String(ctx.connection?.config?.defaultRepo || "").trim();
    if (!repo || !repo.includes("/")) {
      return { ok: false, error: "Repository non valido (usa formato owner/repo)" };
    }

    if (actionId === "create_issue") {
      const title = readTemplateParam(params, "title", ctx) || "Issue da Chrono";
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
        return { ok: false, error: `Errore GitHub (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
      }
      return { ok: true, output: { number: res.data?.number, url: res.data?.html_url } };
    }

    if (actionId === "comment_issue") {
      const issueNumber = readTemplateParam(params, "issueNumber", ctx);
      const body = readTemplateParam(params, "body", ctx);
      if (!issueNumber || !body) {
        return { ok: false, error: "Numero issue e commento richiesti" };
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
        return { ok: false, error: `Errore GitHub (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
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
        return { ok: false, error: `Errore GitHub Dispatch (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
      }
      return { ok: true, output: { dispatched: true, repo, eventType } };
    }

    return { ok: false, error: `Azione GitHub non supportata: ${actionId}` };
  },
};
