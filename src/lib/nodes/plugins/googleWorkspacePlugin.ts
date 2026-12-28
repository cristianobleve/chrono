import type { NodePluginDefinition } from "@/lib/nodes/types";
import {
  getValidGoogleAccessToken,
  googleAuthorizedFetch,
  GoogleOAuthError,
} from "@/lib/nodes/googleOAuth";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";

interface DriveAboutJson {
  user?: { emailAddress?: string; displayName?: string };
}

interface DriveCreatedFileJson {
  id?: string;
  name?: string;
  webViewLink?: string;
}

interface SheetsMetaJson {
  properties?: { title?: string };
}

interface SheetsAppendJson {
  updates?: { updatedRange?: string; updatedRows?: number };
}

export const googleDrivePlugin: NodePluginDefinition = {
  id: "google_drive",
  name: "Google Drive",
  category: "storage",
  description:
    "Crea cartelle progetto e report Markdown su Google Drive tramite OAuth 2.0 sicuro e Google Picker (scope drive.file).",
  authType: "oauth2",
  credentialFields: [],
  configFields: [
    {
      name: "parentFolderId",
      label: "Cartella radice (selezionata via Picker o creata)",
      type: "text",
      placeholder: "Seleziona tramite Picker oppure lascia vuoto per root",
    },
    {
      name: "parentFolderName",
      label: "Nome cartella selezionata",
      type: "text",
      placeholder: "Cartella Drive",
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
    const legacyToken = (credentials.accessToken || "").trim();
    if (!legacyToken) {
      return {
        ok: false,
        message: "Account Google non collegato. Usa il pulsante Collega account Google.",
      };
    }

    const res = await fetchJsonWithTimeout(
      "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)",
      {
        method: "GET",
        headers: { Authorization: `Bearer ${legacyToken}` },
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        message: `Token legacy non valido o scaduto (HTTP ${res.status}). Migra al collegamento OAuth.`,
      };
    }
    const about = (res.data || {}) as DriveAboutJson;
    return {
      ok: true,
      message: `Drive connesso in modalita token legacy (${about.user?.emailAddress || "account Google"}). Ricollega con OAuth per evitare scadenze a 60 minuti.`,
    };
  },
  async executeAction(actionId, params, ctx) {
    const identityId = ctx.connection?.oauthIdentityId?.trim() || "";
    const legacyToken = (ctx.connection?.credentials?.accessToken || "").trim();
    if (!identityId && !legacyToken) {
      return {
        ok: false,
        error: "Connessione Google Drive non autorizzata. Collega il tuo account Google OAuth.",
      };
    }

    const callDrive = async (url: string, init: RequestInit) => {
      if (identityId) {
        return googleAuthorizedFetch({
          workspaceId: ctx.workspaceId,
          identityId,
          requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
          url,
          init,
        });
      }
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${legacyToken}`);
      return fetchJsonWithTimeout(url, { ...init, headers });
    };

    try {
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
        const res = await callDrive(
          "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
          {
            method: "POST",
            headers: {
              "Content-Type": `multipart/related; boundary=${boundary}`,
            },
            body,
          }
        );
        if (!res.ok) {
          return {
            ok: false,
            error: `Errore Drive Upload (HTTP ${res.status}): ${res.text.slice(0, 180)}`,
          };
        }
        const fileData = (res.data || {}) as DriveCreatedFileJson;
        return {
          ok: true,
          output: {
            fileId: fileData.id,
            name: fileData.name,
            webViewLink: fileData.webViewLink,
          },
        };
      }

      if (actionId !== "create_project_folder") {
        return { ok: false, error: `Azione Google Drive non supportata: ${actionId}` };
      }

      const folderName = readTemplateParam(params, "folderName", ctx) || "Progetto Chrono";
      const parentId =
        readTemplateParam(params, "parentFolderId", ctx) ||
        String(ctx.connection?.config?.parentFolderId || "").trim();

      const res = await callDrive(
        "https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink",
        {
          method: "POST",
          headers: {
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
        return {
          ok: false,
          error: `Errore Drive API (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
        };
      }

      const created = (res.data || {}) as DriveCreatedFileJson;
      return {
        ok: true,
        output: {
          folderId: created.id,
          name: created.name,
          webViewLink: created.webViewLink,
        },
      };
    } catch (err: unknown) {
      if (err instanceof GoogleOAuthError) {
        return { ok: false, error: err.message };
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Errore esecuzione Google Drive",
      };
    }
  },
};

export const googleSheetsPlugin: NodePluginDefinition = {
  id: "google_sheets",
  name: "Google Sheets",
  category: "storage",
  description:
    "Aggiunge righe di avanzamento o costi su Google Sheets con OAuth 2.0 gestito, Google Picker e lettura dinamica dei fogli.",
  authType: "oauth2",
  credentialFields: [],
  configFields: [
    {
      name: "spreadsheetId",
      label: "Foglio di calcolo (seleziona via Google Picker)",
      type: "text",
      placeholder: "Seleziona con Google Picker",
    },
    {
      name: "spreadsheetTitle",
      label: "Titolo foglio selezionato",
      type: "text",
      placeholder: "Foglio costi Chrono",
    },
    {
      name: "range",
      label: "Scheda e intervallo (es. Costi!A:F)",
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
    const legacyToken = (credentials.accessToken || "").trim();
    const spreadsheetId = String(config.spreadsheetId || "").trim();
    if (!legacyToken) {
      return {
        ok: false,
        message: "Account Google non collegato. Usa il pulsante Collega account Google.",
      };
    }
    if (!spreadsheetId) {
      return {
        ok: false,
        message: "Seleziona uno Spreadsheet tramite Google Picker per verificare l'accesso al foglio.",
      };
    }

    const res = await fetchJsonWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${legacyToken}` },
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        message: `Token legacy non valido o foglio non accessibile (HTTP ${res.status}). Migra al collegamento OAuth.`,
      };
    }
    const meta = (res.data || {}) as SheetsMetaJson;
    return {
      ok: true,
      message: `Foglio connesso in modalita legacy: ${meta.properties?.title || spreadsheetId}`,
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "append_row") {
      return { ok: false, error: `Azione Google Sheets non supportata: ${actionId}` };
    }

    const identityId = ctx.connection?.oauthIdentityId?.trim() || "";
    const legacyToken = (ctx.connection?.credentials?.accessToken || "").trim();
    const spreadsheetId =
      readTemplateParam(params, "spreadsheetId", ctx) ||
      String(ctx.connection?.config?.spreadsheetId || "").trim();
    const range =
      readTemplateParam(params, "range", ctx) ||
      String(ctx.connection?.config?.range || "Foglio1!A:F").trim();
    const rawValues = readTemplateParam(params, "rowValues", ctx);

    if (!identityId && !legacyToken) {
      return {
        ok: false,
        error: "Connessione Google Sheets non autorizzata. Collega il tuo account Google OAuth.",
      };
    }
    if (!spreadsheetId || !rawValues) {
      return { ok: false, error: "Spreadsheet ID o valori riga mancanti" };
    }

    const values = rawValues.split("|").map((cell) => cell.trim());
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`;

    try {
      const res = identityId
        ? await googleAuthorizedFetch({
            workspaceId: ctx.workspaceId,
            identityId,
            requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
            url,
            init: {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ values: [values] }),
            },
          })
        : await fetchJsonWithTimeout(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${legacyToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ values: [values] }),
          });

      if (!res.ok) {
        return {
          ok: false,
          error: `Errore Sheets API (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
        };
      }

      const appendData = (res.data || {}) as SheetsAppendJson;
      return {
        ok: true,
        output: {
          updatedRange: appendData.updates?.updatedRange,
          updatedRows: appendData.updates?.updatedRows,
        },
      };
    } catch (err: unknown) {
      if (err instanceof GoogleOAuthError) {
        return { ok: false, error: err.message };
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Errore esecuzione Google Sheets",
      };
    }
  },
};

export async function verifyGoogleOAuthConnection(params: {
  workspaceId: string;
  identityId: string;
  provider: "google_drive" | "google_sheets";
  config: Record<string, string | number | boolean | null>;
}): Promise<{ ok: boolean; message: string }> {
  try {
    if (params.provider === "google_drive") {
      const tokenInfo = await getValidGoogleAccessToken({
        workspaceId: params.workspaceId,
        identityId: params.identityId,
        requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
      });
      const folderId = String(params.config.parentFolderId || "").trim();
      if (folderId) {
        const res = await googleAuthorizedFetch({
          workspaceId: params.workspaceId,
          identityId: params.identityId,
          requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
          url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            folderId
          )}?fields=id,name`,
          init: { method: "GET" },
        });
        if (!res.ok) {
          return {
            ok: false,
            message: `Cartella radice Drive non accessibile con drive.file (HTTP ${res.status}). Selezionala tramite Google Picker.`,
          };
        }
        const folderMeta = (res.data || {}) as DriveCreatedFileJson;
        return {
          ok: true,
          message: `Google Drive attivo (${tokenInfo.email}) - Cartella: ${folderMeta.name || folderId}`,
        };
      }
      return {
        ok: true,
        message: `Google Drive attivo su account OAuth ${tokenInfo.email}.`,
      };
    }

    const spreadsheetId = String(params.config.spreadsheetId || "").trim();
    const tokenInfo = await getValidGoogleAccessToken({
      workspaceId: params.workspaceId,
      identityId: params.identityId,
      requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    if (!spreadsheetId) {
      return {
        ok: true,
        message: `Google Sheets autorizzato (${tokenInfo.email}). Scegli un foglio tramite Picker per testare lo schema tab.`,
      };
    }
    const res = await googleAuthorizedFetch({
      workspaceId: params.workspaceId,
      identityId: params.identityId,
      requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
      url: `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}?fields=properties.title`,
      init: { method: "GET" },
    });
    if (!res.ok) {
      return {
        ok: false,
        message: `Foglio Google Sheets non accessibile (HTTP ${res.status}). Selezionalo di nuovo con Google Picker.`,
      };
    }
    const meta = (res.data || {}) as SheetsMetaJson;
    return {
      ok: true,
      message: `Google Sheets attivo (${tokenInfo.email}) - Foglio: ${meta.properties?.title || spreadsheetId}`,
    };
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return { ok: false, message: err.message };
    }
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Verifica Google OAuth fallita.",
    };
  }
}
