"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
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
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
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
  const { tr, tf } = useTranslation();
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

  const importModeOptions: SelectOption[] = useMemo(
    () => [
      {
        value: "new_workspace",
        label: tr("Create as new workspace (no overwrite)", "Crea come nuovo workspace (nessuna sovrascrittura)"),
      },
      {
        value: "merge",
        label: tr("Merge with existing data", "Unisci ai dati esistenti"),
      },
      {
        value: "replace",
        label: tr("Replace local state completely", "Sostituisci completamente lo stato locale"),
      },
    ],
    [tr]
  );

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
      setLatencyMs(health.connected ? health.latencyMs ?? null : null);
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
      saveCloudConfig({ serverUrl: "", supabaseUrl: "", supabaseAnonKey: "" });
      refreshSupabaseClient();
      addToast({
        title: tr("Server address removed", "Indirizzo server rimosso"),
        description: tr("Remote server configuration cleared.", "Configurazione server remoto azzerata."),
        type: "info",
      });
      await refreshConnectionInfo();
      return;
    }

    setIsCheckingServer(true);
    const res = await probeChronoServer(trimmed);
    setIsCheckingServer(false);

    if (!res.ok || !res.supabaseUrl || !res.supabaseAnonKey) {
      const message = res.error || tr("Unable to reach the specified Chrono instance.", "Impossibile contattare l'istanza Chrono indicata.");
      setProbeError(message);
      addToast({ title: tr("Server unreachable", "Server non raggiungibile"), description: message, type: "error" });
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
      title: tr("Chrono instance connected", "Istanza Chrono collegata"),
      description: tf("Server verified with {ms}ms latency.", "Server verificato con latenza {ms}ms.", { ms: res.latencyMs ?? 0 }),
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
          throw new Error(res.error || tr("Verify the Chrono server address before signing in.", "Verifica l'indirizzo del server Chrono prima di accedere."));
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
        throw error || new Error(tr("Invalid session. Try again in a few seconds.", "Sessione non valida. Riprova tra qualche secondo."));
      }

      saveCloudConfig({
        mode: "cloud",
        linkedEmail: data.session.user?.email || authEmail.trim(),
      });

      setAuthPassword("");
      await pullFromSupabase();
      await refreshConnectionInfo();

      addToast({
        title: tr("Chrono account connected", "Account Chrono collegato"),
        description: tr("Sign-in complete. Local data remains protected on your device.", "Accesso completato. I dati locali restano protetti sul computer."),
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : tr("Invalid credentials or no network connection.", "Credenziali non valide o rete assente.");
      addToast({ title: tr("Sign-in failed", "Accesso non riuscito"), description: message, type: "error" });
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
            title: tr("Workspace uploaded to cloud", "Workspace caricato sul cloud"),
            description: tr("Your local workspace and its entities are now synced.", "Il workspace locale e le sue entità sono ora sincronizzati."),
            type: "success",
          });
        } else {
          addToast({
            title: tr("Sync incomplete", "Sincronizzazione non completata"),
            description: res.error || tr("Check your connection to the Chrono server.", "Verifica la connessione al server Chrono."),
            type: "error",
          });
        }
      } else {
        const pushRes = await pushToSupabase();
        if (pushRes.success) {
          await pullFromSupabase();
          addToast({
            title: tr("Sync complete", "Sincronizzazione completata"),
            description: tr("Data updated with Chrono Cloud.", "Dati aggiornati con Chrono Cloud."),
            type: "success",
          });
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
      const state = useLinearStore.getState();
      const archive = await buildChronoArchive({
        scope: exportScope,
        workspaceId: currentWorkspaceId,
        includeSecrets,
        state,
      });
      const dateStamp = new Date().toISOString().slice(0, 10);
      const slug = exportScope === "workspace" ? workspace.slug || "workspace" : "all-workspaces";
      triggerDownload(
        JSON.stringify(archive, null, 2),
        `chrono-archive-${slug}-${dateStamp}.chrono.json`,
        "application/json"
      );
      addToast({
        title: tr("Archive exported", "Archivio esportato"),
        description: tf("{projects} projects and {issues} issues included.", "{projects} progetti e {issues} issue inclusi.", {
          projects: archive.data.projects.length,
          issues: archive.data.issues.length,
        }),
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : tr("Error during export.", "Errore durante l'esportazione.");
      addToast({ title: tr("Export failed", "Esportazione fallita"), description: message, type: "error" });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMarkdown = () => {
    const state = useLinearStore.getState();
    const targetProjects =
      exportScope === "workspace"
        ? state.projects.filter((p) => p.workspaceId === currentWorkspaceId)
        : state.projects;
    const markdown = exportBulkProjectsToMarkdown(targetProjects, state.issues);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(markdown, `chrono-projects-${dateStamp}.md`, "text/markdown");
    addToast({
      title: tr("Markdown exported", "Markdown esportato"),
      description: tf("{count} projects saved to the .md file.", "{count} progetti salvati nel file .md.", {
        count: targetProjects.length,
      }),
      type: "success",
    });
  };

  const handleSelectArchiveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(null);
    try {
      const rawText = await file.text();
      const state = useLinearStore.getState();
      const preview = parseAndPreviewChronoArchive(rawText, state);
      setImportPreview(preview);
    } catch (err: unknown) {
      setImportPreview(null);
      setImportError(err instanceof Error ? err.message : tr("Invalid archive file.", "File archivio non valido."));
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
        pomodoro: { ...current.pomodoro, sessions: nextState.pomodoroSessions },
        preferences: nextState.preferences,
      });

      const importedCount = importPreview.counts;
      setImportPreview(null);

      addToast({
        title: tr("Archive imported", "Archivio importato"),
        description: tf("Loaded {projects} projects and {issues} issues.", "Caricati {projects} progetti e {issues} issue.", {
          projects: importedCount.projects,
          issues: importedCount.issues,
        }),
        type: "success",
      });
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : tr("Error during import.", "Errore durante l'importazione."));
    } finally {
      setIsImportingArchive(false);
    }
  };

  const activeCreds = getEffectiveSupabaseCredentials();
  const isLocalWorkspaceActive = currentWorkspaceId.startsWith("ws-local-");
  const isCloudConnected = cloudConfig.mode === "cloud" && Boolean(sessionEmail);

  let activeHostLabel = tr("Local device storage", "Archivio locale sul dispositivo");
  if (isCloudConnected) {
    if (cloudConfig.serverUrl) {
      activeHostLabel = cloudConfig.serverUrl;
    } else {
      activeHostLabel = "Chrono Cloud (PostgreSQL)";
    }
  } else if (isDesktop) {
    activeHostLabel = "sqlite:chrono.db";
  }

  return (
    <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-10 text-ink select-none pb-24">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
            {tr("Data and Backup", "Dati e Backup")}
          </h1>
          <p className="text-xs text-zinc-400">
            {tr("Cloud sync, connection status, and archive import/export.", "Sincronizzazione cloud, stato connessione e importazione/esportazione archivi.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshConnectionInfo()}
          className="h-9 px-3.5 rounded-[8px] border border-white/10 bg-[#18191d] hover:bg-[#202227] text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{tr("Refresh status", "Aggiorna stato")}</span>
        </button>
      </header>

      {/* Active Storage Summary */}
      <section className="flex flex-col gap-5 pb-8 border-b border-white/10">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/10 bg-[#18191d] text-zinc-200 shrink-0">
            {isCloudConnected ? <Cloud className="w-4 h-4" /> : <HardDrive className="w-4 h-4" />}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium text-white">
                {isCloudConnected ? tr("Chrono Cloud active", "Chrono Cloud attivo") : tr("Local mode", "Modalità locale")}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/10 bg-[#18191d] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    supabaseStatus === "error"
                      ? "bg-red-400"
                      : isCloudConnected
                      ? "bg-emerald-400"
                      : "bg-zinc-400"
                  }`}
                />
                <span>{isCloudConnected ? tr("Connected", "Connesso") : tr("Local", "Locale")}</span>
              </span>
            </div>
            <p className="text-xs text-zinc-400 max-w-[65ch]">
              {isCloudConnected
                ? tf("Synced with {email}.", "Sincronizzato con {email}.", { email: sessionEmail })
                : tr("Data stays stored locally on the current device.", "I dati restano salvati in locale sul dispositivo corrente.")}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="flex flex-col gap-1 border-t border-white/10 pt-3">
            <dt className="text-zinc-500">{tr("Destination", "Destinazione")}</dt>
            <dd className="text-zinc-200 font-medium truncate">{activeHostLabel}</dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-white/10 pt-3">
            <dt className="text-zinc-500">{tr("Device cache", "Cache dispositivo")}</dt>
            <dd className="text-zinc-200">
              {isDesktop
                ? sqliteReady
                  ? "SQLite (chrono.db)"
                  : "WebView Storage"
                : "Browser Storage"}
            </dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-white/10 pt-3">
            <dt className="text-zinc-500">{isCloudConnected ? tr("Latency", "Latenza") : tr("Local items", "Elementi locali")}</dt>
            <dd className="text-zinc-200 tabular-nums">
              {isCloudConnected
                ? latencyMs !== null
                  ? `${latencyMs} ms`
                  : tr("Checking", "Verifica in corso")
                : tf("{ws} workspaces, {prj} projects, {iss} issues", "{ws} workspace, {prj} progetti, {iss} issue", {
                    ws: workspaces.length,
                    prj: projects.length,
                    iss: issues.length,
                  })}
            </dd>
          </div>
        </dl>

        {isCloudConnected && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void handleSyncNow()}
              className="h-9 px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isLocalWorkspaceActive ? (
                <Upload className="w-3.5 h-3.5" />
              ) : (
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              )}
              <span>
                {isSyncing
                  ? tr("Syncing...", "Sincronizzazione...")
                  : isLocalWorkspaceActive
                  ? tr("Upload workspace to Cloud", "Carica workspace su Cloud")
                  : tr("Sync now", "Sincronizza adesso")}
              </span>
            </button>

            {isDesktop && (
              <button
                type="button"
                onClick={() => void disconnectCloudAccount()}
                className="h-9 px-3.5 rounded-[8px] border border-white/10 bg-[#18191d] hover:bg-[#202227] text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{tr("Switch to local mode", "Passa in modalità locale")}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Portable Export & Import */}
      <section className="flex flex-col gap-4 pb-8 border-b border-white/10">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium text-white">{tr("Export and Backup", "Esportazione e Backup")}</h2>
          <p className="text-xs text-zinc-400 max-w-[65ch]">
            {tr("Export or restore a full archive (.chrono.json) or project documents in Markdown (.md).", "Esporta o ripristina un archivio completo (.chrono.json) o i documenti progetto in Markdown (.md).")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400">{tr("Scope:", "Ambito:")}</span>
            <button
              type="button"
              onClick={() => setExportScope("workspace")}
              className={`h-8 rounded-[7px] px-3 border text-xs transition-colors cursor-pointer ${
                exportScope === "workspace"
                  ? "border-white bg-white text-black font-medium"
                  : "border-white/10 bg-[#18191d] text-zinc-300 hover:bg-[#202227]"
              }`}
            >
              {tr("Active workspace", "Workspace attivo")}
            </button>
            <button
              type="button"
              onClick={() => setExportScope("all")}
              className={`h-8 rounded-[7px] px-3 border text-xs transition-colors cursor-pointer ${
                exportScope === "all"
                  ? "border-white bg-white text-black font-medium"
                  : "border-white/10 bg-[#18191d] text-zinc-300 hover:bg-[#202227]"
              }`}
            >
              {tr("All workspaces", "Tutti i workspace")}
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-zinc-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSecrets}
              onChange={(e) => setIncludeSecrets(e.target.checked)}
              className="rounded border-white/20 bg-zinc-950"
            />
            <span>{tr("Include personal API keys", "Includi chiavi API personali")}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportJsonArchive()}
            className="h-9 px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? tr("Exporting...", "Esportazione...") : tr("Export .chrono.json", "Esporta .chrono.json")}</span>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="h-9 px-3.5 rounded-[8px] border border-white/10 bg-[#18191d] hover:bg-[#202227] text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{tr("Export .md projects", "Esporta progetti .md")}</span>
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
            className="h-9 px-3.5 rounded-[8px] border border-white/15 bg-[#18191d] hover:bg-[#202227] text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>{tr("Import archive", "Importa archivio")}</span>
          </button>
        </div>

        {importError && <p className="text-xs text-red-400">{importError}</p>}

        {importPreview && (
          <div className="flex flex-col gap-4 rounded-[12px] border border-white/15 bg-[#101014] p-4 text-xs">
            <div className="flex flex-col gap-1">
              <span className="font-medium text-white">
                {tf("Archive preview ({platform})", "Anteprima archivio ({platform})", {
                  platform: importPreview.archive.sourcePlatform === "desktop" ? "Desktop" : "Web",
                })}
              </span>
              <span className="text-zinc-400">
                {tf("{ws} workspaces, {prj} projects, {iss} issues, {hab} habits, {tag} tags.", "{ws} workspace, {prj} progetti, {iss} issue, {hab} habit, {tag} tag.", {
                  ws: importPreview.counts.workspaces,
                  prj: importPreview.counts.projects,
                  iss: importPreview.counts.issues,
                  hab: importPreview.counts.habits,
                  tag: importPreview.counts.tags,
                })}
              </span>
            </div>

            <div className="flex flex-col gap-2 max-w-md">
              <span className="text-zinc-400">{tr("Import mode", "Modalità importazione")}</span>
              <LinearSelect
                options={importModeOptions}
                value={importMode}
                onChange={(val) => setImportMode(val as ArchiveImportMode)}
                fullWidth
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isImportingArchive}
                onClick={() => void handleConfirmArchiveImport()}
                className="h-9 px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isImportingArchive ? tr("Importing...", "Importazione...") : tr("Confirm import", "Conferma importazione")}
              </button>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="h-9 px-3.5 rounded-[8px] border border-white/10 bg-[#18191d] hover:bg-[#202227] text-zinc-300 text-xs transition-colors cursor-pointer"
              >
                {tr("Cancel", "Annulla")}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Desktop-only Server Probe & Cloud Sign-in */}
      {(isDesktop || !isCloudConnected) && (
        <section className="flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-[8px] border border-white/10 bg-[#18191d] text-zinc-300 shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-medium text-white">{tr("Connect remote instance", "Collegamento istanza remota")}</h2>
              <p className="text-xs text-zinc-400">
                {tr("Enter your Chrono server address if you are syncing an offline desktop installation.", "Inserisci l'indirizzo del tuo server Chrono se sincronizzi un'installazione desktop offline.")}
              </p>
            </div>
          </div>

          <form onSubmit={handleProbeAndSaveServer} className="flex flex-col sm:flex-row gap-2.5 max-w-2xl">
            <label htmlFor="chrono-server-url" className="sr-only">
              {tr("Chrono server address", "Indirizzo server Chrono")}
            </label>
            <input
              id="chrono-server-url"
              type="text"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
              placeholder="https://chrono.cristianobleve.com"
              className="h-9 flex-1 rounded-[8px] border border-white/10 bg-[#121316] px-3 text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isCheckingServer}
              className="h-9 inline-flex items-center justify-center gap-2 rounded-[8px] border border-white/15 bg-[#18191d] hover:bg-[#202227] px-4 text-xs font-medium text-white disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{isCheckingServer ? tr("Checking...", "Verifica...") : tr("Verify and save", "Verifica e salva")}</span>
            </button>
          </form>

          {probeError && <p className="text-xs text-red-400">{probeError}</p>}

          {!isCloudConnected && (
            <form onSubmit={handleCloudSignIn} className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl pt-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cloud-email" className="text-xs text-zinc-400">
                  {tr("Chrono account email", "Email account Chrono")}
                </label>
                <input
                  id="cloud-email"
                  type="email"
                  required
                  disabled={!activeCreds && !serverUrlInput.trim()}
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder={tr("name@domain.com", "nome@dominio.com")}
                  className="h-9 rounded-[8px] border border-white/10 bg-[#121316] px-3 text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none disabled:opacity-50"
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
                  className="h-9 rounded-[8px] border border-white/10 bg-[#121316] px-3 text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none disabled:opacity-50"
                />
              </div>

              <div className="sm:col-span-2 pt-1">
                <button
                  type="submit"
                  disabled={isSigningIn || (!activeCreds && !serverUrlInput.trim())}
                  className="h-9 inline-flex items-center justify-center rounded-[8px] bg-white hover:bg-zinc-200 px-4 text-xs font-semibold text-black disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSigningIn ? tr("Signing in...", "Accesso...") : tr("Connect account and sync", "Collega account e sincronizza")}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
