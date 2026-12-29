import { ChatMessage, Issue, Project } from "@/types";
import { trStatic } from "@/i18n/translator";
import { apiFetch, hasRemoteApiBackend } from "./cloudConfig";

export interface AgentChatRequest {
  prompt: string;
  history?: Array<{ sender: string; text: string }>;
  apiKey?: string;
  baseUrl?: string;
  systemPrompt?: string;
  temperature?: number;
  model?: string;
  workspaceContext?: {
    team?: { name?: string; key?: string };
    projects?: Project[];
    issues?: Issue[];
    currentUser?: { name?: string; username?: string };
  };
}

export interface AgentChatResponse {
  text: string;
  actionResult?: ChatMessage["actionResult"];
  error?: string;
}

function buildSystemInstruction(
  workspaceContext: AgentChatRequest["workspaceContext"],
  customSystemPrompt?: string
): string {
  const base = `You are Chrono Agent, the AI technical assistant built into Chrono.
You have capabilities to execute workspace actions by appending an action tag at the end of your response when requested.

Workspace Live State:
- Team: ${workspaceContext?.team?.name || "Core"} (Key: ${workspaceContext?.team?.key || "COR"})
- User: ${workspaceContext?.currentUser?.name || "Member"} (@${workspaceContext?.currentUser?.username || "member"})
- Active Projects (${workspaceContext?.projects?.length || 0} total): ${JSON.stringify(
    (workspaceContext?.projects || []).slice(0, 20).map((p) => ({
      id: p.id,
      identifier: p.identifier,
      name: p.name,
      slug: p.slug,
      status: p.status,
      priority: p.priority,
    }))
  )}
- Open Issues (${workspaceContext?.issues?.length || 0} total): ${JSON.stringify(
    (workspaceContext?.issues || []).slice(0, 15).map((i) => ({
      id: i.id,
      identifier: i.identifier,
      title: i.title,
      status: i.status,
      priority: i.priority,
    }))
  )}

Action Tags (append on its own line at the end when executing an action):
1. ACTION_UPDATE_PROJECTS:{"filter":"all"|"targetId","targetId"?:string,"status":"Planned"|"In Progress"|"Completed"|"Backlog"|"Paused"|"Canceled","priority"?:string}
2. ACTION_UPDATE_ISSUES:{"filter":"all"|"targetId","targetId"?:string,"status":"done"|"in_progress"|"todo"|"backlog"|"canceled","priority"?:string}
3. ACTION_ISSUE:{"title":"Clear task title","description":"Technical description","priority":"urgent|high|medium|low|none","status":"backlog|todo|in_progress|done"}
4. ACTION_PROJECT:{"name":"Project Name","summary":"One-line summary","description":"Project brief","status":"Planned|In Progress|Completed|Backlog","priority":"urgent|high|medium|low|none"}
5. ACTION_DELETE_PROJECT:{"targetId":"proj-id"}

Respond in the same language as the user.`;

  return customSystemPrompt ? `${customSystemPrompt}\n\n${base}` : base;
}

function parseActionFromText(rawText: string): AgentChatResponse {
  const patterns: Array<{ prefix: string; type: string }> = [
    { prefix: "ACTION_UPDATE_PROJECTS:", type: "projects_updated" },
    { prefix: "ACTION_UPDATE_ISSUES:", type: "issues_updated" },
    { prefix: "ACTION_ISSUE:", type: "issue_created" },
    { prefix: "ACTION_PROJECT:", type: "project_created" },
    { prefix: "ACTION_DELETE_PROJECT:", type: "project_deleted" },
  ];

  for (const { prefix, type } of patterns) {
    const idx = rawText.indexOf(prefix);
    if (idx !== -1) {
      const cleanText = rawText.slice(0, idx).trim();
      const jsonPart = rawText.slice(idx + prefix.length).trim();
      const match = jsonPart.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          const parsedData = JSON.parse(match[0]) as Record<string, unknown>;
          return {
            text: cleanText || trStatic("Action completed.", "Azione completata."),
            actionResult: { type, data: parsedData },
          };
        } catch {
          // Fall through to plain text if JSON is malformed
        }
      }
    }
  }

  return { text: rawText.trim() };
}

async function runDirectStandaloneChat(req: AgentChatRequest): Promise<AgentChatResponse> {
  const model = req.model || "gemini-2.5-flash";
  const baseUrl = (req.baseUrl || "").trim();
  const apiKey = (req.apiKey || "").trim();
  const temperature = typeof req.temperature === "number" ? req.temperature : 0.7;
  const systemInstruction = buildSystemInstruction(req.workspaceContext, req.systemPrompt);

  // 1. Local Ollama
  if (model.includes("ollama") || baseUrl.includes("11434")) {
    const endpoint = `${(baseUrl || "http://localhost:11434").replace(/\/$/, "")}/api/generate`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model === "ollama-local" ? "llama3" : model,
        prompt: `${systemInstruction}\n\nUser: ${req.prompt}`,
        stream: false,
        options: { temperature },
      }),
    });
    if (!res.ok) {
      throw new Error(
        trStatic(
          "Ollama responded with status {{status}}. Verify that Ollama is running at {{endpoint}}.",
          "Ollama ha risposto con stato {{status}}. Verifica che Ollama sia avviato su {{endpoint}}.",
          { status: res.status, endpoint }
        )
      );
    }
    const data = (await res.json()) as { response?: string };
    return parseActionFromText(data.response || "");
  }

  // 2. Direct Gemini API with user API key
  if (model.includes("gemini") && apiKey) {
    const targetModel = model.startsWith("gemini-") ? model : "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: req.prompt }] }],
        generationConfig: { temperature },
      }),
    });
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(data.error?.message || `Gemini API error (${res.status})`);
    }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return parseActionFromText(text);
  }

  // 3. OpenAI-compatible endpoint (OpenAI, OpenRouter, DeepSeek, Groq, vLLM, custom baseUrl)
  if (apiKey || baseUrl) {
    let endpointBase = baseUrl;
    if (!endpointBase) {
      if (model.includes("deepseek")) endpointBase = "https://api.deepseek.com";
      else if (model.includes("openrouter")) endpointBase = "https://openrouter.ai/api";
      else if (model.includes("grok")) endpointBase = "https://api.x.ai";
      else if (model.includes("mistral")) endpointBase = "https://api.mistral.ai";
      else endpointBase = "https://api.openai.com";
    }
    const endpoint = `${endpointBase.replace(/\/$/, "")}/v1/chat/completions`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        temperature,
        messages: [
          { role: "system", content: systemInstruction },
          ...(req.history || []).slice(-8).map((m) => ({
            role: m.sender === "user" ? "user" : "assistant",
            content: m.text,
          })),
          { role: "user", content: req.prompt },
        ],
      }),
    });
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(data.error?.message || `AI endpoint error (${res.status})`);
    }
    const text = data.choices?.[0]?.message?.content || "";
    return parseActionFromText(text);
  }

  throw new Error(
    trStatic(
      "Local mode active: enter an API key in Settings > AI or configure a local Ollama endpoint (e.g. http://localhost:11434).",
      "Modalità locale attiva: inserisci una API key in Impostazioni > AI oppure configura un endpoint Ollama locale (es. http://localhost:11434)."
    )
  );
}

export async function sendAgentChatRequest(
  req: AgentChatRequest
): Promise<AgentChatResponse> {
  if (hasRemoteApiBackend()) {
    const res = await apiFetch("/api/agent/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    const data = (await res.json()) as AgentChatResponse;
    if (!res.ok) {
      throw new Error(
        data.error ||
          trStatic("AI server error ({{status}})", "Errore server AI ({{status}})", {
            status: res.status,
          })
      );
    }
    return data;
  }

  return runDirectStandaloneChat(req);
}
