"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FolderOpen,
  FolderPlus,
  Link2,
  RefreshCw,
  Table2,
  Unlink,
} from "lucide-react";
import type {
  GoogleOAuthIdentitySummary,
  GoogleOAuthServiceId,
  NodeConnection,
} from "@/types";
import {
  buildAppsScriptHmacSnippet,
  createGoogleResource,
  disconnectGoogleOAuthFlow,
  fetchGoogleSheetsMetadata,
  openGoogleResourcePicker,
  startGoogleOAuthFlow,
  type GoogleSheetTabInfo,
} from "@/lib/nodes/googlePickerClient";
import { CompactDropdown, type CompactOption } from "@/components/rework/SaaSPrimitives";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

const REQUIRED_SERVICE_SCOPE: Record<GoogleOAuthServiceId, string> = {
  google_drive: "https://www.googleapis.com/auth/drive.file",
  google_sheets: "https://www.googleapis.com/auth/spreadsheets",
  gmail: "https://www.googleapis.com/auth/gmail.send",
};

const SCOPE_BADGE_MAP: Array<{ id: GoogleOAuthServiceId; label: string; scope: string }> = [
  { id: "google_drive", label: "Drive", scope: "https://www.googleapis.com/auth/drive.file" },
  { id: "google_sheets", label: "Sheets", scope: "https://www.googleapis.com/auth/spreadsheets" },
  { id: "gmail", label: "Gmail", scope: "https://www.googleapis.com/auth/gmail.send" },
];

export interface GoogleOAuthAccountPanelProps {
  workspaceId: string;
  service: GoogleOAuthServiceId;
  existingConnection: NodeConnection | null;
  linkedConnectionId?: string | null;
  googleIdentities: GoogleOAuthIdentitySummary[];
  googleOAuthConfigured: boolean;
  selectedIdentityId: string | null;
  onSelectIdentityId: (identityId: string | null) => void;
  onOAuthCompleted: (result: {
    connectionId?: string;
    identityId?: string;
    email?: string;
  }) => Promise<void> | void;
}

export const GoogleOAuthAccountPanel: React.FC<GoogleOAuthAccountPanelProps> = ({
  workspaceId,
  service,
  existingConnection,
  linkedConnectionId = null,
  googleIdentities,
  googleOAuthConfigured,
  selectedIdentityId,
  onSelectIdentityId,
  onOAuthCompleted,
}) => {
  const { tr, tf } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const activeIdentity = selectedIdentityId
    ? googleIdentities.find((g) => g.id === selectedIdentityId) || null
    : null;

  const requiredScope = REQUIRED_SERVICE_SCOPE[service];
  const hasRequiredScope = activeIdentity
    ? activeIdentity.grantedScopes.includes(requiredScope) &&
      (service !== "google_sheets" ||
        activeIdentity.grantedScopes.includes("https://www.googleapis.com/auth/drive.file"))
    : false;
  const needsReconnect = activeIdentity?.status === "needs_reconnect";

  const identityOptions: CompactOption[] = [
    { value: "__new__", label: tr("New Google account via OAuth", "Nuovo account Google via OAuth") },
    ...googleIdentities.map((idItem) => ({
      value: idItem.id,
      label: idItem.email,
      hint:
        idItem.status === "needs_reconnect"
          ? tr("Needs reconnect", "Da ricollegare")
          : tf("{{count}} permissions", "{{count}} permessi", {
              count: idItem.grantedScopes.length,
            }),
    })),
  ];

  const handleStartOAuth = async (forceConsent = false) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await startGoogleOAuthFlow({
        workspaceId,
        service,
        connectionId: existingConnection?.id || linkedConnectionId || null,
        identityId: activeIdentity?.id || null,
        redirectAfter: "/settings/nodes",
        forceConsent,
      });
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: res.error || tr("Google connection failed.", "Collegamento Google non riuscito."),
        });
        return;
      }
      if (res.redirected) return;
      if (res.identityId) {
        onSelectIdentityId(res.identityId);
      }
      setFeedback({
        ok: true,
        text: res.email
          ? tf(
              "Account {{email}} connected and encrypted on server.",
              "Account {{email}} collegato e cifrato sul server.",
              { email: res.email }
            )
          : tr("Google authorization completed.", "Autorizzazione Google completata."),
      });
      await onOAuthCompleted({
        connectionId: res.connectionId,
        identityId: res.identityId,
        email: res.email,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    const targetConnId = existingConnection?.id || linkedConnectionId || null;
    if (!targetConnId && !activeIdentity?.id) return;
    setRevoking(true);
    setFeedback(null);
    try {
      const res = await disconnectGoogleOAuthFlow({
        workspaceId,
        connectionId: targetConnId,
        identityId: targetConnId ? null : activeIdentity?.id || null,
        revokeRemote: true,
      });
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: res.error || tr("Revocation failed.", "Revoca non riuscita."),
        });
        return;
      }
      onSelectIdentityId(null);
      setFeedback({
        ok: true,
        text: tr("OAuth connection disconnected and revoked.", "Collegamento OAuth scollegato e revocato."),
      });
      await onOAuthCompleted({});
    } finally {
      setRevoking(false);
    }
  };

  const originHint =
    typeof window !== "undefined" ? window.location.origin : "https://chrono.cristianobleve.com";

  return (
    <div className="p-3.5 rw-squircle-control bg-[#121317] border border-[#262932] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span className="text-[12.5px] font-medium text-[#f1f3f5]">
            {tr("Google OAuth 2.0 Account", "Account Google OAuth 2.0")}
          </span>
          <span className="text-[11px] text-[#7c8290]">
            {tr(
              "Automatic server-side refresh encrypted with AES-256-GCM (no token exposed to browser).",
              "Refresh automatico lato server cifrato AES-256-GCM (nessun token esposto al browser)."
            )}
          </span>
        </div>

        {activeIdentity ? (
          <span
            className={cn(
              "px-2 py-0.5 rw-squircle-badge-sm text-[11px] font-medium border",
              needsReconnect
                ? "bg-rose-500/10 border-rose-500/35 text-rose-300"
                : hasRequiredScope
                  ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
                  : "bg-amber-500/10 border-amber-500/35 text-amber-300"
            )}
          >
            {needsReconnect
              ? tr("Needs reconnect", "Da ricollegare")
              : hasRequiredScope
                ? tr("Authorized", "Autorizzato")
                : tr("Missing permission", "Permesso mancante")}
          </span>
        ) : (
          <span className="px-2 py-0.5 rw-squircle-badge-sm text-[11px] border border-[#2c303b] text-[#9ea4b0]">
            {tr("Not connected", "Non collegato")}
          </span>
        )}
      </div>

      {existingConnection?.legacyStaticToken && (
        <div className="p-2.5 rw-squircle-control bg-amber-500/10 border border-amber-500/30 text-[11.5px] text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {tr(
              "This setup uses a deprecated static token (expires in 60 minutes). Connect your Google OAuth account below to replace it securely.",
              "Questo setup usa un vecchio token statico deprecato (scade in 60 minuti). Collega il tuo account Google OAuth qui sotto per sostituirlo in sicurezza."
            )}
          </span>
        </div>
      )}

      {!googleOAuthConfigured && (
        <div className="p-2.5 rw-squircle-control bg-[#17191f] border border-[#2c303b] text-[11.5px] text-[#aeb5c2] flex flex-col gap-1">
          <span className="font-medium text-[#f1f3f5]">
            {tr("Google Cloud configuration required in .env", "Configurazione Google Cloud richiesta nel file .env")}
          </span>
          <span>
            {tr("Set", "Imposta")} <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>,{" "}
            <code>OAUTH_ENCRYPTION_KEY</code> {tr("and", "e")}{" "}
            <code>NEXT_PUBLIC_GOOGLE_PICKER_API_KEY</code>,{" "}
            {tr(
              "then authorize this redirect URI in Google Cloud:",
              "quindi autorizza su Google Cloud questo URI di reindirizzamento:"
            )}
          </span>
          <code className="text-[11px] font-mono text-[#d4d8e0] break-all">
            {originHint}/api/nodes/oauth/google/callback
          </code>
        </div>
      )}

      {googleIdentities.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-[#9ea4b0]">
            {tr("Shared Google identity in workspace", "Identità Google condivisa nel workspace")}
          </span>
          <CompactDropdown
            fullWidth
            size="md"
            ariaLabel={tr("Select Google identity", "Seleziona identità Google")}
            options={identityOptions}
            value={activeIdentity?.id || "__new__"}
            triggerClassName="bg-[#17191f]"
            onChange={(val) => onSelectIdentityId(val === "__new__" ? null : val)}
          />
        </div>
      )}

      {activeIdentity && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rw-squircle-control bg-[#17191f] border border-[#242731]">
          <div className="flex flex-col min-w-0">
            <span className="text-[12px] font-medium text-[#f1f3f5] truncate">
              {activeIdentity.email}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              {SCOPE_BADGE_MAP.map((item) => {
                const granted = activeIdentity.grantedScopes.includes(item.scope);
                return (
                  <span
                    key={item.id}
                    className={cn(
                      "px-1.5 py-0.5 rw-squircle-badge-sm text-[10.5px] font-mono border",
                      granted
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                        : "border-[#2c303b] text-[#6c727f]"
                    )}
                  >
                    {item.label} {granted ? "OK" : "NO"}
                  </span>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={revoking}
            onClick={() => void handleDisconnect()}
            className="h-[28px] px-2.5 rw-squircle-control border border-rose-500/35 text-[11px] text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Unlink className="w-3 h-3" />
            <span>{revoking ? tr("Revoking...", "Revoca...") : tr("Disconnect", "Scollega")}</span>
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleStartOAuth(needsReconnect)}
          className="min-h-[34px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-50 text-[#090a0d] text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>
            {busy
              ? tr("Authorizing...", "Autorizzazione in corso...")
              : needsReconnect
                ? tr("Reconnect Google account", "Ricollega account Google")
                : activeIdentity && !hasRequiredScope
                  ? tr("Authorize missing permission", "Autorizza permesso mancante")
                  : activeIdentity
                    ? tr("Switch or refresh Google account", "Cambia o aggiorna account Google")
                    : tr("Connect Google account", "Collega account Google")}
          </span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={cn(
            "px-3 py-2 rw-squircle-control text-[11.5px] border flex items-center gap-2",
            feedback.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          )}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};

export interface GoogleResourceConfigPanelProps {
  workspaceId: string;
  provider: "google_drive" | "google_sheets";
  connectionId?: string | null;
  identityId?: string | null;
  config: Record<string, string>;
  onChangeConfig: (patch: Record<string, string>) => void;
  inboundWebhookUrl?: string;
}

function splitSheetRange(rawRange: string): { tab: string; cols: string } {
  const cleaned = (rawRange || "Foglio1!A:F").trim();
  const bangIdx = cleaned.indexOf("!");
  if (bangIdx === -1) {
    return { tab: cleaned || "Foglio1", cols: "A:F" };
  }
  const tab = cleaned.slice(0, bangIdx).replace(/^'|'$/g, "").trim() || "Foglio1";
  const cols = cleaned.slice(bangIdx + 1).trim() || "A:F";
  return { tab, cols };
}

function formatSheetRange(tab: string, cols: string): string {
  const needsQuotes = /[\s'!]/.test(tab);
  const safeTab = needsQuotes ? `'${tab.replace(/'/g, "''")}'` : tab;
  return `${safeTab}!${cols || "A:F"}`;
}

export const GoogleResourceConfigPanel: React.FC<GoogleResourceConfigPanelProps> = ({
  workspaceId,
  provider,
  connectionId,
  identityId,
  config,
  onChangeConfig,
  inboundWebhookUrl,
}) => {
  const { tr, tf } = useTranslation();
  const [picking, setPicking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [loadingTabs, setLoadingTabs] = useState(false);
  const [tabs, setTabs] = useState<GoogleSheetTabInfo[]>([]);
  const [resourceMsg, setResourceMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const hasOAuthLink = Boolean(identityId || connectionId);
  const spreadsheetId = (config.spreadsheetId || "").trim();
  const { tab: currentTab, cols: currentCols } = splitSheetRange(config.range || "Foglio1!A:F");

  useEffect(() => {
    if (provider !== "google_sheets" || !spreadsheetId || !hasOAuthLink) {
      setTabs([]);
      return;
    }
    let cancelled = false;
    setLoadingTabs(true);
    void fetchGoogleSheetsMetadata({
      workspaceId,
      connectionId: connectionId || null,
      identityId: identityId || null,
      spreadsheetId,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok && Array.isArray(res.sheets)) {
          setTabs(res.sheets);
          if (res.title && !config.spreadsheetTitle) {
            onChangeConfig({ spreadsheetTitle: res.title });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTabs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [provider, spreadsheetId, hasOAuthLink, workspaceId, connectionId, identityId]);

  const handleOpenPicker = async () => {
    setPicking(true);
    setResourceMsg(null);
    try {
      const res = await openGoogleResourcePicker({
        workspaceId,
        connectionId: connectionId || null,
        identityId: identityId || null,
        mode: provider === "google_drive" ? "folder" : "spreadsheet",
      });
      if (res.error) {
        setResourceMsg({ ok: false, text: res.error });
        return;
      }
      if (!res.picked || !res.id) return;

      if (provider === "google_drive") {
        onChangeConfig({
          parentFolderId: res.id,
          parentFolderName: res.name || res.id,
        });
        setResourceMsg({
          ok: true,
          text: tf("Selected folder: {{name}}", "Cartella selezionata: {{name}}", {
            name: res.name || res.id,
          }),
        });
      } else {
        onChangeConfig({
          spreadsheetId: res.id,
          spreadsheetTitle: res.name || res.id,
        });
        setResourceMsg({
          ok: true,
          text: tf("Selected sheet: {{name}}", "Foglio selezionato: {{name}}", {
            name: res.name || res.id,
          }),
        });
      }
    } finally {
      setPicking(false);
    }
  };

  const handleCreateNew = async () => {
    const cleanName = newName.trim();
    if (!cleanName) return;
    setCreating(true);
    setResourceMsg(null);
    try {
      const res = await createGoogleResource({
        workspaceId,
        connectionId: connectionId || null,
        identityId: identityId || null,
        kind: provider === "google_drive" ? "folder" : "spreadsheet",
        name: cleanName,
        parentFolderId: provider === "google_drive" ? config.parentFolderId || "" : undefined,
      });
      if (!res.ok || !res.id) {
        setResourceMsg({
          ok: false,
          text: res.error || tr("Failed to create resource.", "Creazione risorsa non riuscita."),
        });
        return;
      }
      if (provider === "google_drive") {
        onChangeConfig({
          parentFolderId: res.id,
          parentFolderName: res.name || cleanName,
        });
      } else {
        const firstTab = res.sheets?.[0]?.title || "Foglio1";
        onChangeConfig({
          spreadsheetId: res.id,
          spreadsheetTitle: res.name || cleanName,
          range: formatSheetRange(firstTab, currentCols),
        });
        if (res.sheets) setTabs(res.sheets);
      }
      setNewName("");
      setCreateOpen(false);
      setResourceMsg({
        ok: true,
        text: tf("Created on Google: {{name}}", "Creato su Google: {{name}}", {
          name: res.name || cleanName,
        }),
      });
    } finally {
      setCreating(false);
    }
  };

  const tabOptions: CompactOption[] =
    tabs.length > 0
      ? tabs.map((t) => ({ value: t.title, label: t.title }))
      : [{ value: currentTab, label: currentTab }];

  return (
    <div className="p-3.5 rw-squircle-control bg-[#121317] border border-[#262932] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[#f1f3f5]">
          {provider === "google_drive"
            ? tr("Google Drive destination folder", "Cartella di destinazione Google Drive")
            : tr("Google Sheets file & tab", "Foglio e scheda Google Sheets")}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!hasOAuthLink || picking}
            onClick={() => void handleOpenPicker()}
            className="h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] disabled:opacity-45 border border-[#323642] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {provider === "google_drive" ? (
              <FolderOpen className="w-3.5 h-3.5" />
            ) : (
              <Table2 className="w-3.5 h-3.5" />
            )}
            <span>
              {picking
                ? tr("Opening...", "Apertura...")
                : provider === "google_drive"
                  ? tr("Choose folder", "Scegli cartella")
                  : tr("Choose sheet", "Scegli foglio")}
            </span>
          </button>

          <button
            type="button"
            disabled={!hasOAuthLink}
            onClick={() => setCreateOpen((prev) => !prev)}
            className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] hover:bg-[#1e212a] disabled:opacity-45 border border-[#262932] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{tr("Create new", "Crea nuovo")}</span>
          </button>
        </div>
      </div>

      {createOpen && (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={
              provider === "google_drive"
                ? tr("New Drive folder name", "Nome nuova cartella Drive")
                : tr("New Spreadsheet name", "Nome nuovo Spreadsheet")
            }
            className="flex-1 h-[32px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
          />
          <button
            type="button"
            disabled={creating || !newName.trim()}
            onClick={() => void handleCreateNew()}
            className="h-[32px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#090a0d] text-[12px] font-semibold cursor-pointer shrink-0"
          >
            {creating ? tr("Creating...", "Creazione...") : tr("Create on Google", "Crea su Google")}
          </button>
        </div>
      )}

      {provider === "google_drive" ? (
        <div className="flex flex-col gap-1.5">
          {config.parentFolderId && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rw-squircle-control bg-[#17191f] border border-[#242731] text-[11.5px]">
              <span className="text-[#d4d8e0] truncate">
                {config.parentFolderName || tr("Selected folder", "Cartella selezionata")} (
                <code className="font-mono text-[#9ea4b0]">{config.parentFolderId}</code>)
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ parentFolderId: "", parentFolderName: "" })
                }
                className="text-[11px] text-[#7c8290] hover:text-rose-300 cursor-pointer shrink-0"
              >
                {tr("Use Drive root", "Usa root Drive")}
              </button>
            </div>
          )}
            <input
              type="text"
              value={config.parentFolderId || ""}
              onChange={(e) => onChangeConfig({ parentFolderId: e.target.value })}
              placeholder={tr(
                "Folder ID selected via Picker (optional, empty = root)",
                "ID cartella selezionata via Picker (opzionale, vuoto = root)"
              )}
              className="h-[38px] px-3 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
            />
          <p className="text-[11px] text-[#7c8290]">
            {tr("With scope", "Con scope")} <code>drive.file</code>{" "}
            {tr(
              "select existing folders using Choose folder or create a new one here.",
              "seleziona eventuali cartelle esistenti tramite Scegli cartella oppure creane una nuova da qui."
            )}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-[#9ea4b0]">
              Spreadsheet ID {config.spreadsheetTitle ? `(${config.spreadsheetTitle})` : ""}
            </span>
            <input
              type="text"
              value={config.spreadsheetId || ""}
              onChange={(e) => onChangeConfig({ spreadsheetId: e.target.value })}
              placeholder={tr(
                "Select with Choose sheet or create new",
                "Seleziona con Scegli foglio oppure crea nuovo"
              )}
              className="h-[38px] px-3 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] text-[#9ea4b0]">{tr("Sheet / Tab", "Scheda / Tab")}</span>
                {loadingTabs && (
                  <RefreshCw className="w-3 h-3 animate-spin text-[#7c8290]" />
                )}
              </div>
              <CompactDropdown
                fullWidth
                size="md"
                ariaLabel={tr("Google Sheets tab", "Scheda Google Sheets")}
                options={tabOptions}
                value={currentTab}
                triggerClassName="bg-[#17191f]"
                onChange={(nextTab) =>
                  onChangeConfig({ range: formatSheetRange(nextTab, currentCols) })
                }
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[#9ea4b0]">
                {tr("Column range", "Intervallo colonne")}
              </label>
              <input
                type="text"
                value={currentCols}
                onChange={(e) =>
                  onChangeConfig({
                    range: formatSheetRange(currentTab, e.target.value || "A:F"),
                  })
                }
                placeholder="A:F"
                className="h-[38px] px-3 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
              />
            </div>
          </div>

          <div className="pt-1 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setSnippetOpen((prev) => !prev)}
              className="self-start h-[26px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11px] text-[#aeb5c2] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3 h-3" />
              <span>
                {snippetOpen
                  ? tr("Hide Apps Script for sheets.row_added", "Nascondi Apps Script per sheets.row_added")
                  : tr("Trigger sheets.row_added: HMAC Apps Script", "Trigger sheets.row_added: Apps Script HMAC")}
              </span>
            </button>

            {snippetOpen && (
              <div className="p-2.5 rw-squircle-control bg-[#0c0d10] border border-[#242731] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9ea4b0]">
                  <span>
                    {tr(
                      "Paste into Extensions > Apps Script on the sheet with an on-edit trigger",
                      "Incolla in Estensioni > Apps Script sul foglio con trigger su modifica"
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(
                        buildAppsScriptHmacSnippet(inboundWebhookUrl)
                      );
                      setCopiedSnippet(true);
                      setTimeout(() => setCopiedSnippet(false), 1500);
                    }}
                    className="h-[24px] px-2 rw-squircle-control bg-[#17191f] border border-[#2d303c] text-[11px] text-[#f1f3f5] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSnippet ? tr("Copied", "Copiato") : tr("Copy", "Copia")}</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-[#d4d8e0] overflow-x-auto leading-relaxed">
                  {buildAppsScriptHmacSnippet(inboundWebhookUrl)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {resourceMsg && (
        <div
          role="status"
          className={cn(
            "px-3 py-1.5 rw-squircle-control text-[11.5px] border",
            resourceMsg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          )}
        >
          {resourceMsg.text}
        </div>
      )}
    </div>
  );
};
