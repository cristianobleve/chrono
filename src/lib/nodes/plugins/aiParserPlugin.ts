import { z } from "zod";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

const ExtractedWorkSchema = z.object({
  intent: z.enum(["issue_update", "project_update", "cost_entry", "mixed"]).default("mixed"),
  projectRef: z.string().optional().nullable(),
  issueTitle: z.string().optional().nullable(),
  issueStatus: z.enum(["backlog", "todo", "in_progress", "done", "canceled"]).optional().nullable(),
  updateBody: z.string().optional().nullable(),
  costDescription: z.string().optional().nullable(),
  quantity: z.number().optional().nullable(),
  unitPrice: z.number().optional().nullable(),
  vatRate: z.number().optional().nullable(),
  counterpartyName: z.string().optional().nullable(),
});

export const aiParserPlugin: NodePluginDefinition = {
  id: "ai_parser",
  name: "AI Parser Strutturato",
  category: "automation",
  description:
    "Trasforma testo libero (email Gmail, messaggi Discord o Telegram) in dati strutturati per issue e costi.",
  authType: "api_key",
  credentialFields: [
    {
      name: "geminiApiKey",
      label: "Google Gemini API Key (vuoto = usa env GEMINI_API_KEY)",
      type: "password",
      placeholder: "AIzaSy...",
    },
  ],
  configFields: [
    {
      name: "model",
      label: "Modello Gemini",
      type: "text",
      defaultValue: "gemini-2.5-flash",
    },
  ],
  triggers: [],
  actions: [
    {
      id: "extract_structured_work",
      label: "Estrai stato lavoro e costi da testo",
      description:
        "Analizza un testo in ingresso e produce campi pronti come {{steps.step1.issueTitle}} e {{steps.step1.unitPrice}}.",
      requiresConnection: false,
      paramFields: [
        {
          name: "sourceText",
          label: "Testo da analizzare",
          type: "textarea",
          required: true,
          placeholder: "{{text}}",
        },
        {
          name: "outputKey",
          label: "Chiave output step (es. ai)",
          type: "text",
          defaultValue: "ai",
        },
      ],
    },
    {
      id: "summarize_thread_or_issue",
      label: "Genera riassunto esecutivo per report o Discord",
      description: "Sintetizza un aggiornamento lungo in 3 punti chiari pronti per notifiche.",
      requiresConnection: false,
      paramFields: [
        { name: "sourceText", label: "Contenuto sorgente", type: "textarea", required: true, placeholder: "{{text}}" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const key =
      (credentials.geminiApiKey || "").trim() || (process.env.GEMINI_API_KEY || "").trim();
    if (!key) {
      return {
        ok: false,
        message: "Nessuna Gemini API Key fornita (né nella connessione né in GEMINI_API_KEY).",
      };
    }
    const res = await fetchJsonWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
      { method: "GET" }
    );
    if (!res.ok) {
      return { ok: false, message: `Chiave Gemini non valida (HTTP ${res.status})` };
    }
    return { ok: true, message: "Connessione Gemini AI Parser verificata." };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "extract_structured_work" && actionId !== "summarize_thread_or_issue") {
      return { ok: false, error: `Azione AI Parser non supportata: ${actionId}` };
    }

    const sourceText = readTemplateParam(params, "sourceText", ctx);
    if (!sourceText) {
      return { ok: false, error: "Testo sorgente mancante" };
    }

    const key =
      (ctx.connection?.credentials?.geminiApiKey || "").trim() ||
      (process.env.GEMINI_API_KEY || "").trim();

    if (!key) {
      return {
        ok: false,
        error: "GEMINI_API_KEY non configurata né sul server né nella connessione AI Parser",
      };
    }

    const model = String(ctx.connection?.config?.model || "gemini-2.5-flash").trim();

    if (actionId === "summarize_thread_or_issue") {
      const prompt = `Riassumi in massimo 3 righe dirette e operative questo aggiornamento:\n\n${sourceText}`;
      const summaryRes = await fetchJsonWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
        }
      );
      if (!summaryRes.ok) {
        return { ok: false, error: `Errore Gemini Summarize (HTTP ${summaryRes.status})` };
      }
      const summaryText = summaryRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return { ok: true, output: { summary: summaryText.trim() } };
    }
    const instruction = `Estrai dal testo seguente un oggetto JSON rigoroso con queste chiavi opzionali:
{
  "intent": "issue_update" | "project_update" | "cost_entry" | "mixed",
  "projectRef": string | null,
  "issueTitle": string | null,
  "issueStatus": "backlog" | "todo" | "in_progress" | "done" | "canceled" | null,
  "updateBody": string | null,
  "costDescription": string | null,
  "quantity": number | null,
  "unitPrice": number | null,
  "vatRate": number | null,
  "counterpartyName": string | null
}
Restituisci SOLO JSON valido senza testo aggiuntivo.

Testo:
${sourceText}`;

    const res = await fetchJsonWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: instruction }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        error: `Errore Gemini API (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
      };
    }

    const rawText = res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    try {
      const parsedJson = JSON.parse(rawText);
      const validated = ExtractedWorkSchema.safeParse(parsedJson);
      if (!validated.success) {
        return { ok: false, error: "Risposta AI non conforme allo schema atteso" };
      }
      return { ok: true, output: validated.data };
    } catch {
      return { ok: false, error: "Impossibile interpretare il JSON restituito dal modello AI" };
    }
  },
};
