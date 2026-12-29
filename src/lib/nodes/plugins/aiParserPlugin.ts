import { z } from "zod";
import { trStatic } from "@/i18n/translator";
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
  get name() {
    return trStatic("Structured AI Parser", "AI Parser Strutturato");
  },
  category: "automation",
  get description() {
    return trStatic(
      "Transforms free-form text (Gmail emails, Discord or Telegram messages) into structured data for issues and costs.",
      "Trasforma testo libero (email Gmail, messaggi Discord o Telegram) in dati strutturati per issue e costi."
    );
  },
  authType: "api_key",
  credentialFields: [
    {
      name: "geminiApiKey",
      get label() {
        return trStatic(
          "Google Gemini API Key (empty = uses GEMINI_API_KEY env)",
          "Google Gemini API Key (vuoto = usa env GEMINI_API_KEY)"
        );
      },
      type: "password",
      placeholder: "AIzaSy...",
    },
  ],
  configFields: [
    {
      name: "model",
      get label() {
        return trStatic("Gemini model", "Modello Gemini");
      },
      type: "text",
      defaultValue: "gemini-2.5-flash",
    },
  ],
  triggers: [],
  actions: [
    {
      id: "extract_structured_work",
      get label() {
        return trStatic(
          "Extract work status and costs from text",
          "Estrai stato lavoro e costi da testo"
        );
      },
      get description() {
        return trStatic(
          "Analyzes incoming text and produces ready fields like {{steps.step1.issueTitle}} and {{steps.step1.unitPrice}}.",
          "Analizza un testo in ingresso e produce campi pronti come {{steps.step1.issueTitle}} e {{steps.step1.unitPrice}}."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "sourceText",
          get label() {
            return trStatic("Text to analyze", "Testo da analizzare");
          },
          type: "textarea",
          required: true,
          placeholder: "{{text}}",
        },
        {
          name: "outputKey",
          get label() {
            return trStatic("Step output key (e.g. ai)", "Chiave output step (es. ai)");
          },
          type: "text",
          defaultValue: "ai",
        },
      ],
    },
    {
      id: "summarize_thread_or_issue",
      get label() {
        return trStatic(
          "Generate executive summary for report or Discord",
          "Genera riassunto esecutivo per report o Discord"
        );
      },
      get description() {
        return trStatic(
          "Condenses a long update into 3 clear points ready for notifications.",
          "Sintetizza un aggiornamento lungo in 3 punti chiari pronti per notifiche."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "sourceText",
          get label() {
            return trStatic("Source content", "Contenuto sorgente");
          },
          type: "textarea",
          required: true,
          placeholder: "{{text}}",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const key =
      (credentials.geminiApiKey || "").trim() || (process.env.GEMINI_API_KEY || "").trim();
    if (!key) {
      return {
        ok: false,
        message: trStatic(
          "No Gemini API Key provided (neither in connection nor in GEMINI_API_KEY).",
          "Nessuna Gemini API Key fornita (né nella connessione né in GEMINI_API_KEY)."
        ),
      };
    }
    const res = await fetchJsonWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
      { method: "GET" }
    );
    if (!res.ok) {
      return {
        ok: false,
        message: trStatic(
          "Invalid Gemini key (HTTP {{status}})",
          "Chiave Gemini non valida (HTTP {{status}})",
          { status: res.status }
        ),
      };
    }
    return {
      ok: true,
      message: trStatic(
        "Gemini AI Parser connection verified.",
        "Connessione Gemini AI Parser verificata."
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "extract_structured_work" && actionId !== "summarize_thread_or_issue") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported AI Parser action: {{action}}",
          "Azione AI Parser non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const sourceText = readTemplateParam(params, "sourceText", ctx);
    if (!sourceText) {
      return {
        ok: false,
        error: trStatic("Source text missing", "Testo sorgente mancante"),
      };
    }

    const key =
      (ctx.connection?.credentials?.geminiApiKey || "").trim() ||
      (process.env.GEMINI_API_KEY || "").trim();

    if (!key) {
      return {
        ok: false,
        error: trStatic(
          "GEMINI_API_KEY is not configured on the server or in the AI Parser connection",
          "GEMINI_API_KEY non configurata né sul server né nella connessione AI Parser"
        ),
      };
    }

    const model = String(ctx.connection?.config?.model || "gemini-2.5-flash").trim();

    if (actionId === "summarize_thread_or_issue") {
      const prompt = `${trStatic(
        "Summarize this update in at most 3 direct, actionable lines:",
        "Riassumi in massimo 3 righe dirette e operative questo aggiornamento:"
      )}\n\n${sourceText}`;
      const summaryRes = await fetchJsonWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
        }
      );
      if (!summaryRes.ok) {
        return {
          ok: false,
          error: trStatic(
            "Gemini Summarize error (HTTP {{status}})",
            "Errore Gemini Summarize (HTTP {{status}})",
            { status: summaryRes.status }
          ),
        };
      }
      const summaryText = summaryRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return { ok: true, output: { summary: summaryText.trim() } };
    }
    const instruction = `${trStatic(
      `Extract a strict JSON object from the text below with these optional keys:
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
Return ONLY valid JSON with no extra text.

Text:`,
      `Estrai dal testo seguente un oggetto JSON rigoroso con queste chiavi opzionali:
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

Testo:`
    )}\n${sourceText}`;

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
        error: trStatic(
          "Gemini API error (HTTP {{status}}): {{detail}}",
          "Errore Gemini API (HTTP {{status}}): {{detail}}",
          { status: res.status, detail: res.text.slice(0, 200) }
        ),
      };
    }

    const rawText = res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    try {
      const parsedJson = JSON.parse(rawText);
      const validated = ExtractedWorkSchema.safeParse(parsedJson);
      if (!validated.success) {
        return {
          ok: false,
          error: trStatic(
            "AI response does not match expected schema",
            "Risposta AI non conforme allo schema atteso"
          ),
        };
      }
      return { ok: true, output: validated.data };
    } catch {
      return {
        ok: false,
        error: trStatic(
          "Unable to parse JSON returned by AI model",
          "Impossibile interpretare il JSON restituito dal modello AI"
        ),
      };
    }
  },
};
