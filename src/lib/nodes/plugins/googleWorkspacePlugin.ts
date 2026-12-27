import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const googleDrivePlugin: NodePluginDefinition = {
  id: "google_drive",
  name: "Google Drive",
  category: "storage",
  description: "Crea cartelle progetto ordinate su Google Drive per raccogliere documenti, DDT e ricevute.",
  authType: "oauth2",
  credentialFields: [
    {
      name: "accessToken",
      label: "Google OAuth Access Token",
      type: "password",
      required: true,
      placeholder: "ya29.a0...",
    },
  ],
  configFields: [
    {
      name: "parentFolderId",
      label: "Folder ID radice (opzionale)",
      type: "text",
      placeholder: "1AbCdEf...",
    },
  ],
  triggers: [
    {
      id: "drive.file_uploaded",
      label: "File caricato o condiviso su Drive",
      description: "Scatta quando Google Drive Watch o Apps Script segnala un nuovo file.",
      inboundWebhook: true,
      samplePayload: { fileId: "1XyZ", name: "Preventivo.pdf", webViewLink: "https://drive.google.com/file/d/1XyZ" },
    },
  ],
  actions: [
    {
      id: "create_project_folder",
      label: "Crea cartella su Google Drive",
      description: "Crea una nuova cartella per commessa o progetto dentro Drive.",
      requiresConnection: true,
      paramFields: [
        {
          name: "folderName",
          label: "Nome cartella",
          type: "text",
          required: true,
          placeholder: "{{project.identifier}} - {{project.name}}",
        },
        {
          name: "parentFolderId",
          label: "Parent Folder ID (opzionale)",
          type: "text",
        },
      ],
    },
    {
      id: "create_markdown_report",
      label: "Salva report testuale / README su Drive",
      description: "Crea un file di riepilogo Markdown o TXT dentro la cartella progetto Drive.",
      requiresConnection: true,
      paramFields: [
        { name: "filename", label: "Nome file", type: "text", required: true, placeholder: "report-{{project.identifier}}.md" },
        { name: "content", label: "Contenuto testuale", type: "textarea", required: true, placeholder: "{{update.body}}" },
        { name: "parentFolderId", label: "Parent Folder ID (opzionale)", type: "text" },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const token = (credentials.accessToken || "").trim();
    if (!token) return { ok: false, message: "Access Token Google mancante" };

    const res = await fetchJsonWithTimeout(
      "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)",
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) {
      return { ok: false, message: `Token Google Drive non valido (HTTP ${res.status})` };
    }
    return {
      ok: true,
      message: `Drive connesso (${res.data?.user?.emailAddress || "account Google"})`,
    };
  },
  async executeAction(actionId, params, ctx) {
    const token = (ctx.connection?.credentials?.accessToken || "").trim();
    if (!token) return { ok: false, error: "Access Token mancante nella connessione Google Drive" };

    if (actionId === "create_markdown_report") {
      const filename = readTemplateParam(params, "filename", ctx) || "chrono-report.md";
      const content = readTemplateParam(params, "content", ctx) || "";
      const parentId =
        readTemplateParam(params, "parentFolderId", ctx) ||
        String(ctx.connection?.config?.parentFolderId || "").trim();
      const boundary = "chrono_drive_multipart_789";
      const meta = JSON.stringify({
        name: filename,
        mimeType: "text/markdown",
        ...(parentId ? { parents: [parentId] } : {}),
      });
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n${content}\r\n--${boundary}--`;
      const res = await fetchJsonWithTimeout(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": `multipart/related; boundary=${boundary}`,
          },
          body,
        }
      );
      if (!res.ok) return { ok: false, error: `Errore Drive Upload (HTTP ${res.status})` };
      return { ok: true, output: { fileId: res.data?.id, name: res.data?.name, webViewLink: res.data?.webViewLink } };
    }

    if (actionId !== "create_project_folder") {
      return { ok: false, error: `Azione Google Drive non supportata: ${actionId}` };
    }

    const folderName = readTemplateParam(params, "folderName", ctx) || "Progetto Chrono";
    const parentId =
      readTemplateParam(params, "parentFolderId", ctx) ||
      String(ctx.connection?.config?.parentFolderId || "").trim();

    const res = await fetchJsonWithTimeout(
      "https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: folderName,
          mimeType: "application/vnd.google-apps.folder",
          ...(parentId ? { parents: [parentId] } : {}),
        }),
      }
    );

    if (!res.ok) {
      return { ok: false, error: `Errore Drive API (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
    }

    return {
      ok: true,
      output: {
        folderId: res.data?.id,
        name: res.data?.name,
        webViewLink: res.data?.webViewLink,
      },
    };
  },
};

export const googleSheetsPlugin: NodePluginDefinition = {
  id: "google_sheets",
  name: "Google Sheets",
  category: "storage",
  description:
    "Aggiunge automaticamente righe di avanzamento o costi su un foglio Google Sheets condiviso.",
  authType: "oauth2",
  credentialFields: [
    {
      name: "accessToken",
      label: "Google OAuth Access Token",
      type: "password",
      required: true,
      placeholder: "ya29.a0...",
    },
  ],
  configFields: [
    {
      name: "spreadsheetId",
      label: "Spreadsheet ID predefinito",
      type: "text",
      placeholder: "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms",
    },
    {
      name: "range",
      label: "Foglio e intervallo (es. Costi!A:F)",
      type: "text",
      defaultValue: "Foglio1!A:F",
    },
  ],
  triggers: [
    {
      id: "sheets.row_added",
      label: "Nuova riga su Google Sheets",
      description: "Scatta quando Google Apps Script invia una nuova riga verso il webhook Chrono.",
      inboundWebhook: true,
      samplePayload: { sheet: "Costi", rowNumber: 42, values: ["Cavi cat.6", 20, 4.5] },
    },
  ],
  actions: [
    {
      id: "append_row",
      label: "Aggiungi riga su Google Sheets",
      description: "Appende i valori separati da | o JSON array al foglio configurato.",
      requiresConnection: true,
      paramFields: [
        {
          name: "spreadsheetId",
          label: "Spreadsheet ID (vuoto = predefinito)",
          type: "text",
        },
        {
          name: "range",
          label: "Intervallo (es. Costi!A:E)",
          type: "text",
          defaultValue: "Foglio1!A:E",
        },
        {
          name: "rowValues",
          label: "Valori riga (separati da | )",
          type: "text",
          required: true,
          placeholder: "{{cost.entryDate}} | {{cost.description}} | {{cost.quantity}} | {{cost.unitPrice}} | {{cost.currency}}",
        },
      ],
    },
  ],
  async testConnection({ credentials, config }) {
    const token = (credentials.accessToken || "").trim();
    const spreadsheetId = String(config.spreadsheetId || "").trim();
    if (!token) return { ok: false, message: "Access Token Google mancante" };
    if (!spreadsheetId) {
      return { ok: false, message: "Inserisci uno Spreadsheet ID per testare l'accesso al foglio." };
    }

    const res = await fetchJsonWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) {
      return { ok: false, message: `Foglio Google Sheets non accessibile (HTTP ${res.status})` };
    }
    return {
      ok: true,
      message: `Foglio connesso: ${res.data?.properties?.title || spreadsheetId}`,
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "append_row") {
      return { ok: false, error: `Azione Google Sheets non supportata: ${actionId}` };
    }

    const token = (ctx.connection?.credentials?.accessToken || "").trim();
    const spreadsheetId =
      readTemplateParam(params, "spreadsheetId", ctx) ||
      String(ctx.connection?.config?.spreadsheetId || "").trim();
    const range =
      readTemplateParam(params, "range", ctx) ||
      String(ctx.connection?.config?.range || "Foglio1!A:F").trim();
    const rawValues = readTemplateParam(params, "rowValues", ctx);

    if (!token || !spreadsheetId || !rawValues) {
      return { ok: false, error: "Token, Spreadsheet ID o valori riga mancanti" };
    }

    const values = rawValues.split("|").map((cell) => cell.trim());

    const res = await fetchJsonWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ values: [values] }),
      }
    );

    if (!res.ok) {
      return { ok: false, error: `Errore Sheets API (HTTP ${res.status}): ${res.text.slice(0, 200)}` };
    }

    return {
      ok: true,
      output: {
        updatedRange: res.data?.updates?.updatedRange,
        updatedRows: res.data?.updates?.updatedRows,
      },
    };
  },
};
