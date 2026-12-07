"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";
import { isDesktopApp } from "@/lib/desktop";
import { isDesktopSqliteReady } from "@/lib/desktopStorage";
import {
  ArchiveImportMode,
  ChronoArchivePreview,
  buildChronoArchive,
  computeImportedState,
  parseAndPreviewChronoArchive,
  restoreArchiveMedia,
} from "@/lib/chronoArchive";
import { exportBulkProjectsToMarkdown } from "@/lib/markdownProjectParser";
import {
  ChronoCloudConfig,
  getCloudConfig,
  getEffectiveSupabaseCredentials,
  hasRemoteApiBackend,
  probeChronoServer,
  saveCloudConfig,
  subscribeCloudConfig,
} from "@/lib/cloudConfig";
import { refreshSupabaseClient, supabase } from "@/lib/supabase";
import { supabaseSync } from "@/lib/supabaseSync";
import {
  Cloud,
  Database,
  Download,
  FileText,
  FileUp,
  HardDrive,
  Link2,
  LogOut,
  RefreshCw,
  Server,
  Upload,
} from "lucide-react";

export default function DatabaseSettingsPage() {
  const { t } = useTranslation();
  const {
    workspaces,
    workspace,
    currentWorkspaceId,
    projects,
    issues,
    habits,
    supabaseStatus,
    pullFromSupabase,
    pushToSupabase,
    syncLocalWorkspaceToCloud,
    disconnectCloudAccount,
    addToast,
  } = useLinearStore();

  const [isDesktop, setIsDesktop] = useState(false);
  const [sqliteReady, setSqliteReady] = useState(false);
  const [cloudConfig, setCloudConfig] = useState<ChronoCloudConfig>(() => getCloudConfig());
  const [serverUrlInput, setServerUrlInput] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [isCheckingServer, setIsCheckingServer] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [exportScope, setExportScope] = useState<"workspace" | "all">("workspace");
  const [includeSecrets, setIncludeSecrets] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [importPreview, setImportPreview] = useState<ChronoArchivePreview | null>(null);
  const [importMode, setImportMode] = useState<ArchiveImportMode>("new_workspace");
  const [importError, setImportError] = useState<string | null>(null);
  const [isImportingArchive, setIsImportingArchive] = useState(false);
  const archiveInputRef = useRef<HTMLInputElement>(null);

  const refreshConnectionInfo = useCallback(async () => {
    const cfg = getCloudConfig();
    setCloudConfig(cfg);
    setServerUrlInput(cfg.serverUrl || "");
    setIsDesktop(isDesktopApp());
    setSqliteReady(isDesktopSqliteReady());

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const email = session?.user?.email || null;
    setSessionEmail(email);

    if (cfg.mode === "cloud") {
      const health = await supabaseSync.checkConnection();
      if (health.connected) {
        setLatencyMs(health.latencyMs ?? null);
      } else {
        setLatencyMs(null);
      }
    } else {
      setLatencyMs(null);
    }
  }, []);

  useEffect(() => {
    void refreshConnectionInfo();
    const unsub = subscribeCloudConfig((nextCfg) => {
      setCloudConfig(nextCfg);
    });
    return () => unsub();
  }, [refreshConnectionInfo]);

  const handleProbeAndSaveServer = async (e: React.FormEvent) => {
    e.preventDefault();
    setProbeError(null);
    const trimmed = serverUrlInput.trim();

    if (!trimmed) {
      saveCloudConfig({
        serverUrl: "",
        supabaseUrl: "",
        supabaseAnonKey: "",
      });
      refreshSupabaseClient();
      addToast({
        title: "Indirizzo server rimosso",
        description: "Configurazione server remoto azzerata.",
        type: "info",
      });
      await refreshConnectionInfo();
      return;
    }

    setIsCheckingServer(true);
    const res = await probeChronoServer(trimmed);
    setIsCheckingServer(false);

    if (!res.ok || !res.supabaseUrl || !res.supabaseAnonKey) {
      const message = res.error || "Impossibile contattare l'istanza Chrono indicata.";
      setProbeError(message);
      addToast({
        title: "Server non raggiungibile",
        description: message,
        type: "error",
      });
      return;
    }

    saveCloudConfig({
      serverUrl: res.serverUrl,
      supabaseUrl: res.supabaseUrl,
      supabaseAnonKey: res.supabaseAnonKey,
    });
    refreshSupabaseClient();
    setLatencyMs(res.latencyMs ?? null);
    addToast({
      title: "Istanza Chrono collegata",
      description: `Server verificato con latenza ${res.latencyMs ?? 0}ms.`,
      type: "success",
    });
    await refreshConnectionInfo();
  };

  const handleCloudSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword || isSigningIn) return;

    setIsSigningIn(true);
    try {
      if (serverUrlInput.trim() && serverUrlInput.trim() !== cloudConfig.serverUrl) {
        const res = await probeChronoServer(serverUrlInput.trim());
        if (!res.ok || !res.supabaseUrl || !res.supabaseAnonKey) {
          throw new Error(res.error || "Verifica l'indirizzo del server Chrono prima di accedere.");
        }
        saveCloudConfig({
          serverUrl: res.serverUrl,
          supabaseUrl: res.supabaseUrl,
          supabaseAnonKey: res.supabaseAnonKey,
        });
        refreshSupabaseClient();
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });

      if (error || !data.session) {
        throw error || new Error("Sessione non valida. Riprova tra qualche secondo.");
      }

      saveCloudConfig({
        mode: "cloud",
        linkedEmail: data.session.user?.email || authEmail.trim(),
      });

      setAuthPassword("");
      await pullFromSupabase();
      await refreshConnectionInfo();

      addToast({
        title: "Account Chrono collegato",
        description: "Accesso completato. I dati locali restano protetti sul PC.",
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Credenziali non valide o rete assente.";
      addToast({
        title: "Accesso non riuscito",
        description: message,
        type: "error",
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      if (currentWorkspaceId.startsWith("ws-local-")) {
        const res = await syncLocalWorkspaceToCloud(currentWorkspaceId);
        if (res.success) {
          addToast({
            title: "Workspace caricato sul cloud",
            description: "Il workspace locale e le sue entita sono ora sincronizzati.",
            type: "success",
          });
        } else {
          addToast({
            title: "Sincronizzazione non completata",
            description: res.error || "Verifica la connessione al server Chrono.",
            type: "error",
          });
        }
      } else {
        const pushRes = await pushToSupabase();
        if (pushRes.success) {
          await pullFromSupabase();
        }
      }
      await refreshConnectionInfo();
    } finally {
      setIsSyncing(false);
    }
  };

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportJsonArchive = async () => {
    setIsExporting(true);
    try {
      const fullState = useLinearStore.getState();
      const archive = await buildChronoArchive({
        scope: exportScope,
        workspaceId: fullState.currentWorkspaceId,
        includeSecrets,
        state: fullState,
      });
      const dateTag = new Date().toISOString().slice(0, 10);
      const slugPart =
        exportScope === "workspace"
          ? (fullState.workspace.slug || "workspace")
          : "all-workspaces";
      triggerDownload(
        JSON.stringify(archive, null, 2),
        `chrono-${slugPart}-${dateTag}.chrono.json`,
        "application/json"
      );
      addToast({
        title: "Archivio esportato",
        description: `Esportati ${archive.data.projects.length} progetti e ${archive.data.issues.length} issue.`,
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Errore durante l'esportazione.";
      addToast({
        title: "Esportazione non riuscita",
        description: message,
        type: "error",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMarkdown = () => {
    const fullState = useLinearStore.getState();
    const targetProjects =
      exportScope === "workspace"
        ? fullState.projects.filter((p) => p.workspaceId === fullState.currentWorkspaceId)
        : fullState.projects;
    const targetIssues =
      exportScope === "workspace"
        ? fullState.issues.filter((i) => i.workspaceId === fullState.currentWorkspaceId)
        : fullState.issues;

    if (targetProjects.length === 0) {
      addToast({
        title: "Nessun progetto da esportare",
        description: "Crea almeno un progetto prima di esportare in Markdown.",
        type: "info",
      });
      return;
    }

    const md = exportBulkProjectsToMarkdown(targetProjects, targetIssues);
    const dateTag = new Date().toISOString().slice(0, 10);
    triggerDownload(md, `chrono-projects-${dateTag}.md`, "text/markdown;charset=utf-8");
    addToast({
      title: "Markdown esportato",
      description: `${targetProjects.length} progetti salvati in formato compatibile con /projects/import.`,
      type: "success",
    });
  };

  const handleSelectArchiveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImportError(null);
    try {
      const text = await file.text();
      const fullState = useLinearStore.getState();
      const preview = parseAndPreviewChronoArchive(text, fullState);
      setImportPreview(preview);
      setImportMode(
        preview.conflicts.workspaces > 0 || preview.conflicts.projects > 0
          ? "new_workspace"
          : "merge"
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Impossibile leggere il file selezionato.";
      setImportPreview(null);
      setImportError(message);
    }
  };

  const handleConfirmArchiveImport = async () => {
    if (!importPreview) return;
    setIsImportingArchive(true);
    try {
      await restoreArchiveMedia(importPreview.archive.media);
      const current = useLinearStore.getState();
      const nextState = computeImportedState(importPreview.archive, importMode, current);

      useLinearStore.setState({
        workspaces: nextState.workspaces,
        workspace: nextState.workspace,
        currentWorkspaceId: nextState.currentWorkspaceId,
        projects: nextState.projects,
        issues: nextState.issues,
        habits: nextState.habits,
        tags: nextState.tags,
        projectFolders: nextState.projectFolders,
        issueLists: nextState.issueLists,
        pomodoro: {
          ...current.pomodoro,
          sessions: nextState.pomodoroSessions,
        },
        preferences: nextState.preferences,
      });

      const importedCount = importPreview.counts;
      setImportPreview(null);

      addToast({
        title: "Archivio importato",
        description: `Caricati ${importedCount.projects} progetti e ${importedCount.issues} issue.`,
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Errore durante l'importazione.";
      setImportError(message);
    } finally {
      setIsImportingArchive(false);
    }
  };

  const activeCreds = getEffectiveSupabaseCredentials();
  const isLocalWorkspaceActive = currentWorkspaceId.startsWith("ws-local-");
  const isCloudConnected = cloudConfig.mode === "cloud" && Boolean(sessionEmail);

  let activeHostLabel = "Archivio locale sul dispositivo";
  if (isCloudConnected) {
    if (cloudConfig.serverUrl) {
      activeHostLabel = cloudConfig.serverUrl;
    } else if (activeCreds?.url) {
      try {
        activeHostLabel = new URL(activeCreds.url).host;
      } catch {
        activeHostLabel = activeCreds.url;
      }
    }
  } else if (isDesktop) {
    activeHostLabel = "sqlite:chrono.db";
  }

  return (
    <div className="flex flex-col gap-8 max-w-3xl pb-12 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-white tracking-tight">
            {t.databaseSettings.title}
          </h1>
          <p className="text-xs text-zinc-400">
            Archiviazione locale plug-and-play e collegamento facoltativo a un account Chrono online.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshConnectionInfo()}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer shrink-0 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t.databaseSettings.refresh}</span>
        </button>
      </div>

      {/* Active Storage Mode Summary */}
      <section className="flex flex-col gap-4 border-b border-white/10 pb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-200 shrink-0">
              {isCloudConnected ? <Cloud className="w-4 h-4" /> : <HardDrive className="w-4 h-4" />}
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium text-white">
                  {isCloudConnected ? "Account Chrono Online" : "Modalita Locale (Standalone)"}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      supabaseStatus === "error"
                        ? "bg-red-400"
                        : isCloudConnected
                          ? "bg-emerald-400"
                          : "bg-zinc-200"
                    }`}
                  />
                  <span>
                    {isCloudConnected
                      ? t.databaseSettings.statusConnected
                      : isDesktop
                        ? "Locale attivo"
                        : t.databaseSettings.statusOffline}
                  </span>
                </span>
              </div>
              <p className="text-xs text-zinc-400 max-w-xl">
                {isCloudConnected
                  ? `Sincronizzato con ${sessionEmail}. Puoi tornare in locale in qualsiasi momento senza perdere i dati sul computer.`
                  : "Chrono funziona in locale senza account obbligatori. Tutti i workspace, i progetti e i task restano salvati in modo persistente."}
              </p>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="flex flex-col gap-1 border-t border-white/5 pt-3">
            <dt className="text-zinc-500">Destinazione attiva</dt>
            <dd className="font-mono text-zinc-200 truncate">{activeHostLabel}</dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-white/5 pt-3">
            <dt className="text-zinc-500">Motore locale PC</dt>
            <dd className="text-zinc-200">
              {isDesktop
                ? sqliteReady
                  ? "SQLite (chrono.db) + Storage"
                  : "WebView Storage locale"
                : "Browser Storage"}
            </dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-white/5 pt-3">
            <dt className="text-zinc-500">
              {isCloudConnected ? t.databaseSettings.latency : "Dati locali"}
            </dt>
            <dd className="text-zinc-200">
              {isCloudConnected
                ? latencyMs !== null
                  ? `${latencyMs} ms`
                  : "Verifica in corso"
                : `${workspaces.length} workspace, ${projects.length} progetti, ${issues.length} issue, ${habits.length} abitudini`}
            </dd>
          </div>
        </dl>
      </section>

      {/* Sync actions when online account is signed in */}
      {isCloudConnected && (
        <section className="flex flex-col gap-4 border-b border-white/10 pb-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium text-white">Sincronizzazione Workspace</h2>
            <p className="text-xs text-zinc-400">
              {workspace.name ? `Workspace attivo: ${workspace.name}. ` : ""}
              {cloudConfig.lastSyncedAt
                ? `Ultimo aggiornamento: ${new Date(cloudConfig.lastSyncedAt).toLocaleString()}.`
                : "Pronto per la sincronizzazione."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void handleSyncNow()}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isLocalWorkspaceActive ? (
                <Upload className="w-3.5 h-3.5" />
              ) : (
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              )}
              <span>
                {isSyncing
                  ? "Sincronizzazione in corso..."
                  : isLocalWorkspaceActive
                    ? "Carica workspace locale su Chrono Cloud"
                    : "Sincronizza adesso"}
              </span>
            </button>

            {isDesktop && (
              <button
                type="button"
                onClick={() => void disconnectCloudAccount()}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Passa in modalita locale</span>
              </button>
            )}
          </div>

          {!hasRemoteApiBackend() && (
            <p className="text-xs text-zinc-400">
              Nota: per creare o caricare nuovi workspace sul cloud da questa app desktop, inserisci sotto l'URL del tuo server Chrono hostato.
            </p>
          )}
        </section>
      )}

      {/* Portable Import & Export (Web <-> Standalone) */}
      <section className="flex flex-col gap-4 border-b border-white/10 pb-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium text-white">Trasferimento Dati Web e Standalone</h2>
          <p className="text-xs text-zinc-400">
            Esporta o importa un archivio portabile completo (.chrono.json) oppure file Markdown per spostare workspace, progetti, issue, milestone, habit e media tra browser e app desktop senza passare dal cloud.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400">Ambito:</span>
            <button
              type="button"
              onClick={() => setExportScope("workspace")}
              className={`rounded-md px-2.5 py-1 border text-xs transition-colors cursor-pointer ${
                exportScope === "workspace"
                  ? "border-white/30 bg-white text-black font-medium"
                  : "border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              Workspace attivo
            </button>
            <button
              type="button"
              onClick={() => setExportScope("all")}
              className={`rounded-md px-2.5 py-1 border text-xs transition-colors cursor-pointer ${
                exportScope === "all"
                  ? "border-white/30 bg-white text-black font-medium"
                  : "border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              Tutti i workspace
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-zinc-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSecrets}
              onChange={(e) => setIncludeSecrets(e.target.checked)}
              className="rounded border-white/20 bg-zinc-950"
            />
            <span>Includi chiavi API AI</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportJsonArchive()}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? "Esportazione..." : "Esporta archivio .chrono.json"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Esporta progetti .md</span>
          </button>

          <input
            ref={archiveInputRef}
            type="file"
            accept=".json,.chrono.json,application/json"
            onChange={(e) => void handleSelectArchiveFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => archiveInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Importa archivio .chrono.json</span>
          </button>
        </div>

        {importError && <p className="text-xs text-red-400">{importError}</p>}

        {importPreview && (
          <div className="flex flex-col gap-4 rounded-lg border border-white/15 bg-zinc-950 p-4 text-xs">
            <div className="flex flex-col gap-1">
              <span className="font-medium text-white">
                Anteprima archivio ({importPreview.archive.sourcePlatform === "desktop" ? "Desktop" : "Web"})
              </span>
              <span className="text-zinc-400">
                {importPreview.counts.workspaces} workspace, {importPreview.counts.projects} progetti, {importPreview.counts.issues} issue, {importPreview.counts.habits} abitudini, {importPreview.counts.tags} tag, {importPreview.counts.folders} cartelle, {importPreview.counts.media} file media locali.
              </span>
              {(importPreview.conflicts.workspaces > 0 || importPreview.conflicts.projects > 0 || importPreview.conflicts.issues > 0) && (
                <span className="text-amber-300">
                  Rilevati elementi con ID o slug già presenti: {importPreview.conflicts.workspaces} workspace, {importPreview.conflicts.projects} progetti, {importPreview.conflicts.issues} issue.
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="archive-import-mode" className="text-zinc-400">
                Modalità di importazione
              </label>
              <select
                id="archive-import-mode"
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as ArchiveImportMode)}
                className="max-w-md rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-white/30 focus:outline-none"
              >
                <option value="new_workspace">Crea come nuovo workspace (rigenera ID, nessuna sovrascrittura)</option>
                <option value="merge">Unisci ai dati esistenti (mantieni versione più recente)</option>
                <option value="replace">Sostituisci completamente lo stato locale</option>
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isImportingArchive}
                onClick={() => void handleConfirmArchiveImport()}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span>{isImportingArchive ? "Importazione..." : "Conferma importazione"}</span>
              </button>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <span>Annulla</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Hosted Instance Configuration */}
      <section className="flex flex-col gap-4 border-b border-white/10 pb-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-300 shrink-0">
            <Server className="w-4 h-4" />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium text-white">Istanza Chrono Online (Opzionale)</h2>
            <p className="text-xs text-zinc-400">
              Se ospiti Chrono e il relativo database online, inserisci qui l'indirizzo del server per sincronizzare questo computer con la versione web.
            </p>
          </div>
        </div>

        <form onSubmit={handleProbeAndSaveServer} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="chrono-server-url" className="sr-only">
            Indirizzo server Chrono
          </label>
          <input
            id="chrono-server-url"
            type="text"
            value={serverUrlInput}
            onChange={(e) => setServerUrlInput(e.target.value)}
            placeholder="https://chrono.tuo-dominio.com"
            className="flex-1 rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isCheckingServer}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{isCheckingServer ? "Verifica..." : "Verifica e salva"}</span>
          </button>
        </form>

        {probeError && <p className="text-xs text-red-400">{probeError}</p>}
      </section>

      {/* Sign in to Chrono Online Account when currently local / signed out */}
      {!isCloudConnected && (
        <section className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-300 shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-medium text-white">Accedi con account Chrono online</h2>
              <p className="text-xs text-zinc-400">
                {activeCreds
                  ? "Inserisci email e password del tuo account Chrono per abilitare la sincronizzazione mantenendo intatti i dati locali."
                  : "Configura prima l'indirizzo della tua istanza Chrono qui sopra per collegare un account online."}
              </p>
            </div>
          </div>

          <form onSubmit={handleCloudSignIn} className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cloud-email" className="text-xs text-zinc-400">
                Email
              </label>
              <input
                id="cloud-email"
                type="email"
                required
                disabled={!activeCreds && !serverUrlInput.trim()}
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="nome@dominio.com"
                className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cloud-password" className="text-xs text-zinc-400">
                Password
              </label>
              <input
                id="cloud-password"
                type="password"
                required
                disabled={!activeCreds && !serverUrlInput.trim()}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Password"
                className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <button
                type="submit"
                disabled={isSigningIn || (!activeCreds && !serverUrlInput.trim())}
                className="inline-flex items-center justify-center rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSigningIn ? "Accesso in corso..." : "Collega account e sincronizza"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
