import { trStatic } from "@/i18n/translator";
import { apiFetch } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type { GoogleOAuthServiceId } from "@/types";

export interface GoogleOAuthFlowResult {
  ok: boolean;
  redirected?: boolean;
  workspaceId?: string;
  service?: GoogleOAuthServiceId;
  connectionId?: string;
  identityId?: string;
  email?: string;
  grantedScopes?: string[];
  error?: string;
}

export interface GooglePickerPickResult {
  picked: boolean;
  id?: string;
  name?: string;
  url?: string;
  error?: string;
}

export interface GoogleSheetTabInfo {
  sheetId: number;
  title: string;
  index: number;
}

export interface GoogleSpreadsheetMetadata {
  ok: boolean;
  spreadsheetId?: string;
  title?: string;
  sheets?: GoogleSheetTabInfo[];
  error?: string;
}

export interface GoogleCreatedResourceResult {
  ok: boolean;
  kind?: "folder" | "spreadsheet";
  id?: string;
  name?: string;
  sheets?: GoogleSheetTabInfo[];
  error?: string;
}

interface PickerDocItem {
  id?: string;
  name?: string;
  url?: string;
}

interface PickerCallbackResponse {
  action?: string;
  docs?: PickerDocItem[];
}

interface GoogleDocsViewInstance {
  setIncludeFolders: (include: boolean) => GoogleDocsViewInstance;
  setSelectFolderEnabled: (enable: boolean) => GoogleDocsViewInstance;
  setMimeTypes: (mimeTypes: string) => GoogleDocsViewInstance;
}

interface GooglePickerBuilderInstance {
  setOAuthToken: (token: string) => GooglePickerBuilderInstance;
  setDeveloperKey: (key: string) => GooglePickerBuilderInstance;
  setAppId: (appId: string) => GooglePickerBuilderInstance;
  addView: (view: GoogleDocsViewInstance) => GooglePickerBuilderInstance;
  setTitle: (title: string) => GooglePickerBuilderInstance;
  setCallback: (cb: (data: PickerCallbackResponse) => void) => GooglePickerBuilderInstance;
  build: () => { setVisible: (visible: boolean) => void };
}

interface GoogleNamespace {
  picker?: {
    Action: { PICKED: string; CANCEL: string };
    ViewId: { FOLDERS: string; SPREADSHEETS: string };
    DocsView: new (viewId: string) => GoogleDocsViewInstance;
    PickerBuilder: new () => GooglePickerBuilderInstance;
  };
}

interface GapiNamespace {
  load: (apiName: string, opts: { callback: () => void; onerror?: () => void }) => void;
}

declare global {
  interface Window {
    gapi?: GapiNamespace;
    google?: GoogleNamespace;
  }
}

let pickerScriptPromise: Promise<void> | null = null;

function loadGooglePickerApiScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error(
        trStatic("Picker is only available in the browser.", "Picker disponibile solo nel browser.")
      )
    );
  }
  if (window.google?.picker) {
    return Promise.resolve();
  }
  if (pickerScriptPromise) {
    return pickerScriptPromise;
  }

  pickerScriptPromise = new Promise<void>((resolve, reject) => {
    const onGapiReady = () => {
      if (!window.gapi) {
        reject(
          new Error(
            trStatic(
              "Google Picker gapi library not initialized.",
              "Libreria Google Picker gapi non inizializzata."
            )
          )
        );
        return;
      }
      window.gapi.load("picker", {
        callback: () => {
          if (window.google?.picker) {
            resolve();
          } else {
            reject(
              new Error(
                trStatic(
                  "google.picker module unavailable after loading.",
                  "Modulo google.picker non disponibile dopo il caricamento."
                )
              )
            );
          }
        },
        onerror: () => {
          pickerScriptPromise = null;
          reject(
            new Error(
              trStatic(
                "Failed to load google.picker module.",
                "Caricamento del modulo google.picker non riuscito."
              )
            )
          );
        },
      });
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://apis.google.com/js/api.js"]'
    );
    if (existing) {
      if (window.gapi) {
        onGapiReady();
      } else {
        existing.addEventListener("load", onGapiReady, { once: true });
        existing.addEventListener(
          "error",
          () => {
            pickerScriptPromise = null;
            reject(
              new Error(
                trStatic(
                  "Unable to download https://apis.google.com/js/api.js.",
                  "Impossibile scaricare https://apis.google.com/js/api.js."
                )
              )
            );
          },
          { once: true }
        );
      }
      return;
    }

    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.async = true;
    script.defer = true;
    script.onload = onGapiReady;
    script.onerror = () => {
      pickerScriptPromise = null;
      reject(
        new Error(
          trStatic(
            "Unable to load Google Picker (https://apis.google.com/js/api.js).",
            "Impossibile caricare Google Picker (https://apis.google.com/js/api.js)."
          )
        )
      );
    };
    document.head.appendChild(script);
  });

  return pickerScriptPromise;
}

export async function startGoogleOAuthFlow(params: {
  workspaceId: string;
  service: GoogleOAuthServiceId;
  connectionId?: string | null;
  identityId?: string | null;
  redirectAfter?: string;
  forceConsent?: boolean;
}): Promise<GoogleOAuthFlowResult> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch("/api/nodes/oauth/google/start", {
    method: "POST",
    headers,
    body: JSON.stringify({
      workspaceId: params.workspaceId,
      service: params.service,
      connectionId: params.connectionId || null,
      identityId: params.identityId || null,
      redirectAfter: params.redirectAfter || "/settings/nodes",
      forceConsent: Boolean(params.forceConsent),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    authorizeUrl?: string;
    error?: string;
  };
  if (!res.ok || !data.authorizeUrl) {
    return {
      ok: false,
      error:
        data.error ||
        trStatic(
          "Unable to start Google OAuth connection.",
          "Impossibile avviare il collegamento Google OAuth."
        ),
    };
  }

  const width = 540;
  const height = 680;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    data.authorizeUrl,
    "chrono_google_oauth",
    `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    window.location.assign(data.authorizeUrl);
    return { ok: true, redirected: true };
  }

  return new Promise<GoogleOAuthFlowResult>((resolve) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(pollTimer);
    };

    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin) return;
      if (!event.data || typeof event.data !== "object") return;
      const msg = event.data as Record<string, unknown>;
      if (msg.type !== "chrono:google-oauth-result") return;
      settled = true;
      cleanup();
      resolve({
        ok: msg.ok === true,
        workspaceId: typeof msg.workspaceId === "string" ? msg.workspaceId : undefined,
        service:
          msg.service === "google_drive" ||
          msg.service === "google_sheets" ||
          msg.service === "gmail"
            ? msg.service
            : undefined,
        connectionId: typeof msg.connectionId === "string" ? msg.connectionId : undefined,
        identityId: typeof msg.identityId === "string" ? msg.identityId : undefined,
        email: typeof msg.email === "string" ? msg.email : undefined,
        grantedScopes: Array.isArray(msg.grantedScopes)
          ? msg.grantedScopes.filter((s): s is string => typeof s === "string")
          : undefined,
        error: typeof msg.error === "string" ? msg.error : undefined,
      });
    };

    window.addEventListener("message", onMessage);
    const pollTimer = window.setInterval(() => {
      if (settled) return;
      try {
        if (popup.closed) {
          settled = true;
          cleanup();
          resolve({
            ok: false,
            error: trStatic(
              "Google authorization window closed before completion.",
              "Finestra di autorizzazione Google chiusa prima del completamento."
            ),
          });
        }
      } catch {
        // Ignore cross-origin window state checks
      }
    }, 400);
  });
}

export async function disconnectGoogleOAuthFlow(params: {
  workspaceId: string;
  connectionId?: string | null;
  identityId?: string | null;
  revokeRemote?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch("/api/nodes/oauth/google/disconnect", {
    method: "POST",
    headers,
    body: JSON.stringify({
      workspaceId: params.workspaceId,
      connectionId: params.connectionId || null,
      identityId: params.identityId || null,
      revokeRemote: params.revokeRemote !== false,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    return {
      ok: false,
      error: data.error || trStatic("Disconnection failed.", "Disconnessione non riuscita."),
    };
  }
  return { ok: true };
}

export async function openGoogleResourcePicker(params: {
  workspaceId: string;
  connectionId?: string | null;
  identityId?: string | null;
  mode: "folder" | "spreadsheet";
}): Promise<GooglePickerPickResult> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const tokenRes = await apiFetch("/api/nodes/oauth/google/picker-token", {
    method: "POST",
    headers,
    body: JSON.stringify({
      workspaceId: params.workspaceId,
      connectionId: params.connectionId || null,
      identityId: params.identityId || null,
    }),
  });

  const tokenData = (await tokenRes.json().catch(() => ({}))) as {
    accessToken?: string;
    apiKey?: string | null;
    appId?: string | null;
    error?: string;
  };

  if (!tokenRes.ok || !tokenData.accessToken) {
    return {
      picked: false,
      error:
        tokenData.error ||
        trStatic(
          "Unable to obtain temporary token for Google Picker.",
          "Impossibile ottenere il token temporaneo per Google Picker."
        ),
    };
  }

  const developerKey =
    (tokenData.apiKey || "").trim() ||
    (process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY || "").trim();

  if (!developerKey) {
    return {
      picked: false,
      error: trStatic(
        "NEXT_PUBLIC_GOOGLE_PICKER_API_KEY is not configured. Add the public Picker key (restricted by HTTP Referrer) or use Create new.",
        "NEXT_PUBLIC_GOOGLE_PICKER_API_KEY non configurata. Aggiungi la chiave pubblica Picker (ristretta per Referrer HTTP) oppure usa Crea nuova."
      ),
    };
  }

  try {
    await loadGooglePickerApiScript();
  } catch (err: unknown) {
    return {
      picked: false,
      error:
        err instanceof Error
          ? err.message
          : trStatic("Failed to load Google Picker.", "Errore caricamento Google Picker."),
    };
  }

  const pickerNs = window.google?.picker;
  if (!pickerNs) {
    return {
      picked: false,
      error: trStatic("google.picker API not available.", "API google.picker non disponibile."),
    };
  }

  return new Promise<GooglePickerPickResult>((resolve) => {
    const view =
      params.mode === "folder"
        ? new pickerNs.DocsView(pickerNs.ViewId.FOLDERS)
            .setIncludeFolders(true)
            .setSelectFolderEnabled(true)
            .setMimeTypes("application/vnd.google-apps.folder")
        : new pickerNs.DocsView(pickerNs.ViewId.SPREADSHEETS);

    const builder = new pickerNs.PickerBuilder()
      .setOAuthToken(tokenData.accessToken as string)
      .setDeveloperKey(developerKey)
      .addView(view)
      .setTitle(
        params.mode === "folder"
          ? trStatic("Select Google Drive folder", "Seleziona cartella Google Drive")
          : trStatic("Select Google Sheets spreadsheet", "Seleziona foglio Google Sheets")
      )
      .setCallback((cbData: PickerCallbackResponse) => {
        if (cbData.action === pickerNs.Action.PICKED && cbData.docs?.[0]?.id) {
          const pickedDoc = cbData.docs[0];
          resolve({
            picked: true,
            id: pickedDoc.id,
            name: pickedDoc.name || pickedDoc.id,
            url: pickedDoc.url,
          });
        } else if (cbData.action === pickerNs.Action.CANCEL) {
          resolve({ picked: false });
        }
      });

    if (tokenData.appId) {
      builder.setAppId(tokenData.appId);
    }

    const picker = builder.build();
    picker.setVisible(true);
  });
}

export async function fetchGoogleSheetsMetadata(params: {
  workspaceId: string;
  connectionId?: string | null;
  identityId?: string | null;
  spreadsheetId: string;
}): Promise<GoogleSpreadsheetMetadata> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch("/api/nodes/oauth/google/sheets-metadata", {
    method: "POST",
    headers,
    body: JSON.stringify({
      workspaceId: params.workspaceId,
      connectionId: params.connectionId || null,
      identityId: params.identityId || null,
      spreadsheetId: params.spreadsheetId,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    title?: string;
    sheets?: GoogleSheetTabInfo[];
    error?: string;
  };
  if (!res.ok) {
    return {
      ok: false,
      error:
        data.error ||
        trStatic(
          "Unable to read tabs from Google Sheets spreadsheet.",
          "Impossibile leggere i tab del foglio Google Sheets."
        ),
    };
  }
  return {
    ok: true,
    spreadsheetId: params.spreadsheetId,
    title: data.title,
    sheets: Array.isArray(data.sheets) ? data.sheets : [],
  };
}

export async function createGoogleResource(params: {
  workspaceId: string;
  connectionId?: string | null;
  identityId?: string | null;
  kind: "folder" | "spreadsheet";
  name: string;
  parentFolderId?: string;
}): Promise<GoogleCreatedResourceResult> {
  const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
  const res = await apiFetch("/api/nodes/oauth/google/create-resource", {
    method: "POST",
    headers,
    body: JSON.stringify({
      workspaceId: params.workspaceId,
      connectionId: params.connectionId || null,
      identityId: params.identityId || null,
      kind: params.kind,
      name: params.name,
      parentFolderId: params.parentFolderId || "",
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    sheets?: GoogleSheetTabInfo[];
    error?: string;
  };
  if (!res.ok || !data.id) {
    return {
      ok: false,
      error:
        data.error ||
        trStatic("Unable to create Google resource.", "Impossibile creare la risorsa Google."),
    };
  }
  return {
    ok: true,
    kind: params.kind,
    id: data.id,
    name: data.name || params.name,
    sheets: Array.isArray(data.sheets) ? data.sheets : undefined,
  };
}

export function buildAppsScriptHmacSnippet(webhookUrl?: string): string {
  const targetUrl =
    webhookUrl ||
    trStatic(
      "https://your-domain/api/nodes/webhooks/<nodeId>",
      "https://tuo-dominio/api/nodes/webhooks/<nodeId>"
    );
  const secretPlaceholder = trStatic("whsec_enter_your_secret", "whsec_inserisci_il_tuo_secret");
  return [
    "const CHRONO_WEBHOOK_URL = '" + targetUrl + "';",
    "const CHRONO_HMAC_SECRET = '" + secretPlaceholder + "';",
    "",
    "function onChronoSheetRowAdded(e) {",
    "  if (!e || !e.range) return;",
    "  const sheet = e.range.getSheet();",
    "  const row = e.range.getRow();",
    "  if (row <= 1) return;",
    "  const values = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];",
    "  const body = JSON.stringify({",
    "    externalId: 'gsheet:' + sheet.getParent().getId() + ':' + sheet.getName() + ':' + row,",
    "    sheet: sheet.getName(),",
    "    rowNumber: row,",
    "    values: values",
    "  });",
    "  const sigBytes = Utilities.computeHmacSha256Signature(body, CHRONO_HMAC_SECRET);",
    "  const sigHex = sigBytes.map(function (b) {",
    "    return ('0' + (b & 0xff).toString(16)).slice(-2);",
    "  }).join('');",
    "  UrlFetchApp.fetch(CHRONO_WEBHOOK_URL, {",
    "    method: 'post',",
    "    contentType: 'application/json',",
    "    headers: { 'x-chrono-signature': 'sha256=' + sigHex },",
    "    payload: body",
    "  });",
    "}",
  ].join("\n");
}
