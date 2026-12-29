import { trStatic } from "@/i18n/translator";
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
  get description() {
    return trStatic(
      "Create project folders and Markdown reports on Google Drive via secure OAuth 2.0 and Google Picker (drive.file scope).",
      "Crea cartelle progetto e report Markdown su Google Drive tramite OAuth 2.0 sicuro e Google Picker (scope drive.file)."
    );
  },
  authType: "oauth2",
  credentialFields: [],
  configFields: [
    {
      name: "parentFolderId",
      get label() {
        return trStatic(
          "Root folder (selected via Picker or created)",
          "Cartella radice (selezionata via Picker o creata)"
        );
      },
      type: "text",
      get placeholder() {
        return trStatic(
          "Select via Picker or leave empty for root",
          "Seleziona tramite Picker oppure lascia vuoto per root"
        );
      },
    },
    {
      name: "parentFolderName",
      get label() {
        return trStatic("Selected folder name", "Nome cartella selezionata");
      },
      type: "text",
      get placeholder() {
        return trStatic("Drive Folder", "Cartella Drive");
      },
    },
  ],
  triggers: [
    {
      id: "drive.file_uploaded",
      get label() {
        return trStatic("File uploaded or shared on Drive", "File caricato o condiviso su Drive");
      },
      get description() {
        return trStatic(
          "Fires when Google Drive Watch or Apps Script reports a new file.",
          "Scatta quando Google Drive Watch o Apps Script segnala un nuovo file."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        fileId: "1XyZ",
        get name() {
          return trStatic("Quote.pdf", "Preventivo.pdf");
        },
        webViewLink: "https://drive.google.com/file/d/1XyZ",
      },
    },
  ],
  actions: [
    {
      id: "create_project_folder",
      get label() {
        return trStatic("Create folder on Google Drive", "Crea cartella su Google Drive");
      },
      get description() {
        return trStatic(
          "Creates a new folder for a job or project inside Drive.",
          "Crea una nuova cartella per commessa o progetto dentro Drive."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "folderName",
          get label() {
            return trStatic("Folder name", "Nome cartella");
          },
          type: "text",
          required: true,
          placeholder: "{{project.identifier}} - {{project.name}}",
        },
        {
          name: "parentFolderId",
          get label() {
            return trStatic("Parent Folder ID (optional)", "Parent Folder ID (opzionale)");
          },
          type: "text",
        },
      ],
    },
    {
      id: "create_markdown_report",
      get label() {
        return trStatic(
          "Save text report / README on Drive",
          "Salva report testuale / README su Drive"
        );
      },
      get description() {
        return trStatic(
          "Creates a Markdown or TXT summary file inside the Drive project folder.",
          "Crea un file di riepilogo Markdown o TXT dentro la cartella progetto Drive."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "filename",
          get label() {
            return trStatic("File name", "Nome file");
          },
          type: "text",
          required: true,
          placeholder: "report-{{project.identifier}}.md",
        },
        {
          name: "content",
          get label() {
            return trStatic("Text content", "Contenuto testuale");
          },
          type: "textarea",
          required: true,
          placeholder: "{{update.body}}",
        },
        {
          name: "parentFolderId",
          get label() {
            return trStatic("Parent Folder ID (optional)", "Parent Folder ID (opzionale)");
          },
          type: "text",
        },
      ],
    },
  ],
  async testConnection({ credentials }) {
    const legacyToken = (credentials.accessToken || "").trim();
    if (!legacyToken) {
      return {
        ok: false,
        message: trStatic(
          "Google account not connected. Use the Connect Google account button.",
          "Account Google non collegato. Usa il pulsante Collega account Google."
        ),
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
        message: trStatic(
          "Invalid or expired legacy token (HTTP {{status}}). Migrate to OAuth connection.",
          "Token legacy non valido o scaduto (HTTP {{status}}). Migra al collegamento OAuth.",
          { status: res.status }
        ),
      };
    }
    const about = (res.data || {}) as DriveAboutJson;
    return {
      ok: true,
      message: trStatic(
        "Drive connected in legacy token mode ({{email}}). Reconnect with OAuth to avoid 60-minute expirations.",
        "Drive connesso in modalita token legacy ({{email}}). Ricollega con OAuth per evitare scadenze a 60 minuti.",
        { email: about.user?.emailAddress || trStatic("Google account", "account Google") }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    const identityId = ctx.connection?.oauthIdentityId?.trim() || "";
    const legacyToken = (ctx.connection?.credentials?.accessToken || "").trim();
    if (!identityId && !legacyToken) {
      return {
        ok: false,
        error: trStatic(
          "Google Drive connection unauthorized. Connect your Google OAuth account.",
          "Connessione Google Drive non autorizzata. Collega il tuo account Google OAuth."
        ),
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
            error: trStatic(
              "Drive Upload error (HTTP {{status}}): {{detail}}",
              "Errore Drive Upload (HTTP {{status}}): {{detail}}",
              { status: res.status, detail: res.text.slice(0, 180) }
            ),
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
        return {
          ok: false,
          error: trStatic(
            "Unsupported Google Drive action: {{action}}",
            "Azione Google Drive non supportata: {{action}}",
            { action: actionId }
          ),
        };
      }

      const folderName =
        readTemplateParam(params, "folderName", ctx) ||
        trStatic("Chrono Project", "Progetto Chrono");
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
          error: trStatic(
            "Drive API error (HTTP {{status}}): {{detail}}",
            "Errore Drive API (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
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
        error:
          err instanceof Error
            ? err.message
            : trStatic("Google Drive execution error", "Errore esecuzione Google Drive"),
      };
    }
  },
};

export const googleSheetsPlugin: NodePluginDefinition = {
  id: "google_sheets",
  name: "Google Sheets",
  category: "storage",
  get description() {
    return trStatic(
      "Appends progress or cost rows to Google Sheets with managed OAuth 2.0, Google Picker, and dynamic sheet lookup.",
      "Aggiunge righe di avanzamento o costi su Google Sheets con OAuth 2.0 gestito, Google Picker e lettura dinamica dei fogli."
    );
  },
  authType: "oauth2",
  credentialFields: [],
  configFields: [
    {
      name: "spreadsheetId",
      get label() {
        return trStatic(
          "Spreadsheet (select via Google Picker)",
          "Foglio di calcolo (seleziona via Google Picker)"
        );
      },
      type: "text",
      get placeholder() {
        return trStatic("Select with Google Picker", "Seleziona con Google Picker");
      },
    },
    {
      name: "spreadsheetTitle",
      get label() {
        return trStatic("Selected spreadsheet title", "Titolo foglio selezionato");
      },
      type: "text",
      get placeholder() {
        return trStatic("Chrono costs sheet", "Foglio costi Chrono");
      },
    },
    {
      name: "range",
      get label() {
        return trStatic("Tab and range (e.g. Costs!A:F)", "Scheda e intervallo (es. Costi!A:F)");
      },
      type: "text",
      get defaultValue() {
        return trStatic("Sheet1!A:F", "Foglio1!A:F");
      },
    },
  ],
  triggers: [
    {
      id: "sheets.row_added",
      get label() {
        return trStatic("New row on Google Sheets", "Nuova riga su Google Sheets");
      },
      get description() {
        return trStatic(
          "Fires when Google Apps Script sends a new row to the Chrono webhook.",
          "Scatta quando Google Apps Script invia una nuova riga verso il webhook Chrono."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        get sheet() {
          return trStatic("Costs", "Costi");
        },
        rowNumber: 42,
        get values() {
          return [trStatic("Cat.6 cables", "Cavi cat.6"), 20, 4.5];
        },
      },
    },
  ],
  actions: [
    {
      id: "append_row",
      get label() {
        return trStatic("Append row on Google Sheets", "Aggiungi riga su Google Sheets");
      },
      get description() {
        return trStatic(
          "Appends pipe-separated values or a JSON array to the configured sheet.",
          "Appende i valori separati da | o JSON array al foglio configurato."
        );
      },
      requiresConnection: true,
      paramFields: [
        {
          name: "spreadsheetId",
          get label() {
            return trStatic(
              "Spreadsheet ID (empty = default)",
              "Spreadsheet ID (vuoto = predefinito)"
            );
          },
          type: "text",
        },
        {
          name: "range",
          get label() {
            return trStatic("Range (e.g. Costs!A:E)", "Intervallo (es. Costi!A:E)");
          },
          type: "text",
          get defaultValue() {
            return trStatic("Sheet1!A:E", "Foglio1!A:E");
          },
        },
        {
          name: "rowValues",
          get label() {
            return trStatic("Row values (separated by | )", "Valori riga (separati da | )");
          },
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
        message: trStatic(
          "Google account not connected. Use the Connect Google account button.",
          "Account Google non collegato. Usa il pulsante Collega account Google."
        ),
      };
    }
    if (!spreadsheetId) {
      return {
        ok: false,
        message: trStatic(
          "Select a Spreadsheet via Google Picker to verify access.",
          "Seleziona uno Spreadsheet tramite Google Picker per verificare l'accesso al foglio."
        ),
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
        message: trStatic(
          "Invalid legacy token or inaccessible sheet (HTTP {{status}}). Migrate to OAuth connection.",
          "Token legacy non valido o foglio non accessibile (HTTP {{status}}). Migra al collegamento OAuth.",
          { status: res.status }
        ),
      };
    }
    const meta = (res.data || {}) as SheetsMetaJson;
    return {
      ok: true,
      message: trStatic(
        "Sheet connected in legacy mode: {{title}}",
        "Foglio connesso in modalita legacy: {{title}}",
        { title: meta.properties?.title || spreadsheetId }
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId !== "append_row") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported Google Sheets action: {{action}}",
          "Azione Google Sheets non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const identityId = ctx.connection?.oauthIdentityId?.trim() || "";
    const legacyToken = (ctx.connection?.credentials?.accessToken || "").trim();
    const spreadsheetId =
      readTemplateParam(params, "spreadsheetId", ctx) ||
      String(ctx.connection?.config?.spreadsheetId || "").trim();
    const range =
      readTemplateParam(params, "range", ctx) ||
      String(ctx.connection?.config?.range || trStatic("Sheet1!A:F", "Foglio1!A:F")).trim();
    const rawValues = readTemplateParam(params, "rowValues", ctx);

    if (!identityId && !legacyToken) {
      return {
        ok: false,
        error: trStatic(
          "Google Sheets connection unauthorized. Connect your Google OAuth account.",
          "Connessione Google Sheets non autorizzata. Collega il tuo account Google OAuth."
        ),
      };
    }
    if (!spreadsheetId || !rawValues) {
      return {
        ok: false,
        error: trStatic(
          "Spreadsheet ID or row values missing",
          "Spreadsheet ID o valori riga mancanti"
        ),
      };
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
          error: trStatic(
            "Sheets API error (HTTP {{status}}): {{detail}}",
            "Errore Sheets API (HTTP {{status}}): {{detail}}",
            { status: res.status, detail: res.text.slice(0, 200) }
          ),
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
        error:
          err instanceof Error
            ? err.message
            : trStatic("Google Sheets execution error", "Errore esecuzione Google Sheets"),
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
            message: trStatic(
              "Drive root folder inaccessible with drive.file (HTTP {{status}}). Select it via Google Picker.",
              "Cartella radice Drive non accessibile con drive.file (HTTP {{status}}). Selezionala tramite Google Picker.",
              { status: res.status }
            ),
          };
        }
        const folderMeta = (res.data || {}) as DriveCreatedFileJson;
        return {
          ok: true,
          message: trStatic(
            "Google Drive active ({{email}}) - Folder: {{folder}}",
            "Google Drive attivo ({{email}}) - Cartella: {{folder}}",
            { email: tokenInfo.email, folder: folderMeta.name || folderId }
          ),
        };
      }
      return {
        ok: true,
        message: trStatic(
          "Google Drive active on OAuth account {{email}}.",
          "Google Drive attivo su account OAuth {{email}}.",
          { email: tokenInfo.email }
        ),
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
        message: trStatic(
          "Google Sheets authorized ({{email}}). Choose a sheet via Picker to test tab schema.",
          "Google Sheets autorizzato ({{email}}). Scegli un foglio tramite Picker per testare lo schema tab.",
          { email: tokenInfo.email }
        ),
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
        message: trStatic(
          "Google Sheets spreadsheet inaccessible (HTTP {{status}}). Select it again with Google Picker.",
          "Foglio Google Sheets non accessibile (HTTP {{status}}). Selezionalo di nuovo con Google Picker.",
          { status: res.status }
        ),
      };
    }
    const meta = (res.data || {}) as SheetsMetaJson;
    return {
      ok: true,
      message: trStatic(
        "Google Sheets active ({{email}}) - Sheet: {{title}}",
        "Google Sheets attivo ({{email}}) - Foglio: {{title}}",
        { email: tokenInfo.email, title: meta.properties?.title || spreadsheetId }
      ),
    };
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return { ok: false, message: err.message };
    }
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : trStatic("Google OAuth verification failed.", "Verifica Google OAuth fallita."),
    };
  }
}
