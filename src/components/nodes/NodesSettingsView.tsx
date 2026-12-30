"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Trash2,
  Workflow,
  Terminal,
  Power,
} from "lucide-react";
import { apiFetch, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type { NodePluginCatalogEntry, NodePluginCategory } from "@/lib/nodes/types";
import { CreateNodeModal } from "@/components/nodes/CreateNodeModal";
import { NodeConnectionModal } from "@/components/nodes/NodeConnectionModal";
import { useLinearStore } from "@/store/useLinearStore";
import { cn } from "@/lib/utils";
import { ConfirmDestructiveDialog } from "@/components/rework/SaaSPrimitives";
import { useTranslation } from "@/i18n";
import type {
  GoogleOAuthIdentitySummary,
  NodeConnection,
  NodeRun,
  NodeWorkflow,
} from "@/types";

type ActiveTab = "workflows" | "plugins" | "runs";

export const NodesSettingsView: React.FC = () => {
  const { t, tr, tf, formatDate, formatTime } = useTranslation();
  const { currentWorkspaceId, workspace, projects, addToast } = useLinearStore();

  const categoryLabels: Record<"all" | NodePluginCategory, string> = {
    all: t.common.all,
    communication: tr("Communication", "Comunicazione"),
    email: "Email",
    finance: tr("Costs & Tax", "Costi e Fisco"),
    dev: tr("Development", "Sviluppo"),
    storage: "Storage",
    automation: tr("Automation", "Automazione"),
  };

  const [tab, setTab] = useState<ActiveTab>("workflows");
  const [categoryFilter, setCategoryFilter] = useState<"all" | NodePluginCategory>("all");
  const [catalog, setCatalog] = useState<NodePluginCatalogEntry[]>([]);
  const [connections, setConnections] = useState<NodeConnection[]>([]);
  const [googleIdentities, setGoogleIdentities] = useState<GoogleOAuthIdentitySummary[]>([]);
  const [oauthIdentities, setOAuthIdentities] = useState<GoogleOAuthIdentitySummary[]>([]);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [oauthProvidersConfigured, setOAuthProvidersConfigured] = useState<Record<string, boolean>>({});
  const [nodes, setNodes] = useState<NodeWorkflow[]>([]);
  const [runs, setRuns] = useState<NodeRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [dedicatedKeyConfigured, setDedicatedKeyConfigured] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [connectPlugin, setConnectPlugin] = useState<NodePluginCatalogEntry | null>(null);
  const [showCreateNode, setShowCreateNode] = useState(false);
  const [runningNodeId, setRunningNodeId] = useState<string | null>(null);
  const [testingConnId, setTestingConnId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "node"; node: NodeWorkflow }
    | { kind: "connection"; conn: NodeConnection }
    | null
  >(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const [createdInboundInfo, setCreatedInboundInfo] = useState<{
    nodeId: string;
    nodeName: string;
    token: string;
  } | null>(null);
  const [copiedInbound, setCopiedInbound] = useState(false);

  const remoteEnabled = hasRemoteApiBackend();

  const loadAll = useCallback(async () => {
    if (!remoteEnabled || !currentWorkspaceId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await buildClientAuthHeaders();
      const wsQuery = `workspaceId=${encodeURIComponent(currentWorkspaceId)}`;
      const [catRes, connRes, nodesRes, runsRes] = await Promise.all([
        apiFetch("/api/nodes/catalog", { headers }),
        apiFetch(`/api/nodes/connections?${wsQuery}`, { headers }),
        apiFetch(`/api/nodes?${wsQuery}`, { headers }),
        apiFetch(`/api/nodes/runs?${wsQuery}`, { headers }),
      ]);

      const [catData, connData, nodesData, runsData] = await Promise.all([
        catRes.json().catch(() => ({})),
        connRes.json().catch(() => ({})),
        nodesRes.json().catch(() => ({})),
        runsRes.json().catch(() => ({})),
      ]);

      if (catRes.ok) {
        setCatalog(catData.plugins || []);
        if (typeof catData.dedicatedEncryptionKeyConfigured === "boolean") {
          setDedicatedKeyConfigured(catData.dedicatedEncryptionKeyConfigured);
        }
      }
      if (connRes.ok) {
        setConnections(connData.connections || []);
        setGoogleIdentities(
          Array.isArray(connData.googleIdentities) ? connData.googleIdentities : []
        );
        setOAuthIdentities(
          Array.isArray(connData.oauthIdentities)
            ? connData.oauthIdentities
            : Array.isArray(connData.googleIdentities)
              ? connData.googleIdentities
              : []
        );
        setGoogleOAuthConfigured(Boolean(connData.googleOAuthConfigured));
        setOAuthProvidersConfigured(
          connData.oauthProvidersConfigured && typeof connData.oauthProvidersConfigured === "object"
            ? (connData.oauthProvidersConfigured as Record<string, boolean>)
            : {}
        );
      }
      if (nodesRes.ok) setNodes(nodesData.nodes || []);
      if (runsRes.ok) setRuns(runsData.runs || []);

      if (connData.missingTable || nodesData.missingTable || runsData.missingTable) {
        setMissingTable(true);
      } else {
        setMissingTable(false);
      }
    } catch {
      setErrorMsg(
        tr(
          "Unable to reach the Chrono server to load Nodes.",
          "Impossibile contattare il server Chrono per caricare i Nodes."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [currentWorkspaceId, remoteEnabled, tr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredPlugins = useMemo(() => {
    if (categoryFilter === "all") return catalog;
    return catalog.filter((p) => p.category === categoryFilter);
  }, [catalog, categoryFilter]);

  const handleToggleNode = async (node: NodeWorkflow) => {
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/nodes", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          id: node.id,
          enabled: !node.enabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: tr("Update failed", "Aggiornamento non riuscito"),
          description: data.error,
          type: "error",
        });
        return;
      }
      setNodes((prev) => prev.map((n) => (n.id === node.id ? data.node : n)));
    } catch {
      addToast({ title: tr("Network error", "Errore di rete"), type: "error" });
    }
  };

  const handleDeleteNode = async (nodeId: string) => {
    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/nodes?id=${encodeURIComponent(nodeId)}&workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      if (!res.ok) return;
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      addToast({ title: tr("Node deleted", "Node eliminato"), type: "info" });
    } catch {
      addToast({ title: tr("Unable to delete Node", "Impossibile eliminare il Node"), type: "error" });
    }
  };

  const handleRunNode = async (node: NodeWorkflow) => {
    setRunningNodeId(node.id);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch(`/api/nodes/${encodeURIComponent(node.id)}/run`, {
        method: "POST",
        headers,
        body: JSON.stringify({ workspaceId: currentWorkspaceId }),
      });
      const data = await res.json();
      if (data.run) {
        setRuns((prev) => [data.run, ...prev.slice(0, 39)]);
        setNodes((prev) =>
          prev.map((n) =>
            n.id === node.id
              ? { ...n, runCount: n.runCount + 1, lastRunAt: data.run.executedAt }
              : n
          )
        );
      }
      if (data.success) {
        addToast({
          title: tf("Node executed: {{name}}", "Node eseguito: {{name}}", { name: node.name }),
          description: tf("Completed in {{ms}} ms.", "Completato in {{ms}} ms.", {
            ms: data.run?.durationMs ?? 0,
          }),
          type: "success",
        });
      } else {
        addToast({
          title: tf("Execution failed: {{name}}", "Esecuzione fallita: {{name}}", { name: node.name }),
          description:
            data.run?.errorMessage ||
            data.error ||
            tr("Check the execution log.", "Controlla il log esecuzioni."),
          type: "error",
        });
      }
    } catch {
      addToast({ title: tr("Error testing Node", "Errore durante test del Node"), type: "error" });
    } finally {
      setRunningNodeId(null);
    }
  };

  const handleTestSavedConnection = async (conn: NodeConnection) => {
    setTestingConnId(conn.id);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/nodes/connections/test", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          connectionId: conn.id,
        }),
      });
      const data = await res.json();
      setConnections((prev) =>
        prev.map((c) =>
          c.id === conn.id
            ? {
                ...c,
                status: data.ok ? "active" : "error",
                lastError: data.ok ? null : data.message,
                lastTestedAt: new Date().toISOString(),
              }
            : c
        )
      );
      addToast({
        title: data.ok
          ? tf("{{name}}: connected", "{{name}}: connesso", { name: conn.name })
          : tf("{{name}}: check error", "{{name}}: errore verifica", { name: conn.name }),
        description: data.message,
        type: data.ok ? "success" : "error",
      });
    } catch {
      addToast({ title: tr("Connection test error", "Errore test connessione"), type: "error" });
    } finally {
      setTestingConnId(null);
    }
  };

  const handleDeleteConnection = async (connId: string) => {
    try {
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch(
        `/api/nodes/connections?id=${encodeURIComponent(connId)}&workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      if (!res.ok) return;
      setConnections((prev) => prev.filter((c) => c.id !== connId));
      addToast({ title: tr("Connection removed", "Connessione rimossa"), type: "info" });
    } catch {
      addToast({ title: tr("Error removing connection", "Errore durante la rimozione"), type: "error" });
    }
  };

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://chrono.cristianobleve.com";

  const handleCopyInboundSnippet = async () => {
    if (!createdInboundInfo) return;
    const url = `${originUrl}/api/nodes/webhooks/${createdInboundInfo.nodeId}`;
    const snippet = `POST ${url}\nAuthorization: Bearer ${createdInboundInfo.token}`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedInbound(true);
      setTimeout(() => setCopiedInbound(false), 1800);
    } catch {}
  };

  if (!remoteEnabled) {
    return (
      <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-4">
        <h1 className="text-xl font-semibold text-white tracking-tight">
          {tr("Nodes & Plugins", "Nodes e Plugin")}
        </h1>
        <div className="p-5 rounded-[12px] bg-[#101014] border border-white/10 text-xs text-zinc-400">
          {tr(
            "Nodes and webhooks require the Chrono cloud backend. Connect your workspace to Supabase and the web server in database settings.",
            "I Nodes e i webhook richiedono il backend cloud Chrono attivo. Collega il workspace a Supabase e al server web nelle impostazioni database."
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-10 w-full max-w-5xl flex flex-col gap-8 text-ink pb-24">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
            {tr("Nodes & Plugins", "Nodes e Plugin")} ({workspace?.name || "Workspace"})
          </h1>
          <p className="text-xs text-zinc-400 max-w-[65ch]">
            {tr(
              "Connect external tools like Discord, Gmail, Telegram, GitHub, and Fatture in Cloud to automate project updates, costs, and delivery notes.",
              "Collega programmi esterni come Discord, Gmail, Telegram, GitHub e Fatture in Cloud per automatizzare aggiornamenti lavori, costi e DDT."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="min-h-[40px] sm:min-h-[36px] px-3 rounded-[8px] bg-[#141519] hover:bg-[#1c1d22] border border-white/10 text-xs text-zinc-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span>{t.databaseSettings.refresh}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateNode(true)}
            className="min-h-[40px] sm:min-h-[36px] px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("New Node", "Nuovo Node")}</span>
          </button>
        </div>
      </header>

      {dedicatedKeyConfigured === false && (
        <div className="p-4 rounded-[12px] bg-[#101014] border border-white/10 text-xs text-zinc-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-zinc-400" />
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-white">
              {tr("Dedicated encryption key not set", "Chiave di cifratura dedicata non impostata")}
            </span>
            <span className="text-zinc-400">
              {tr("Credentials are falling back to", "Le credenziali stanno usando il fallback su")}{" "}
              <code className="font-mono text-zinc-300">SUPABASE_SECRET_KEY</code>.{" "}
              {tr("Set", "Imposta")}{" "}
              <code className="font-mono text-zinc-300">NODES_ENCRYPTION_KEY</code>{" "}
              {tr("in Vercel environment variables and in", "nelle variabili ambiente di Vercel e in")}{" "}
              <code className="font-mono text-zinc-300">.env.local</code>{" "}
              {tr("to isolate plugin secrets.", "per isolare i segreti dei plugin.")}
            </span>
          </div>
        </div>
      )}

      {missingTable && (
        <div className="p-4 rounded-[12px] bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <span className="font-semibold">
              {tr("Database migration required", "Migrazione database richiesta")}
            </span>
            <span className="text-amber-200/80">
              {tr("Run migration", "Esegui la migrazione")}{" "}
              <code className="font-mono">supabase/migrations/20261226000000_nodes_and_costs.sql</code>{" "}
              {tr(
                "on Supabase Postgres to enable connections, workflows, and costs.",
                "su Supabase Postgres per attivare salvataggio connessioni, flussi e costi."
              )}
            </span>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-[10px] bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {createdInboundInfo && (
        <div className="p-4 rounded-[12px] bg-emerald-500/[0.06] border border-emerald-500/25 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-300">
              {tf(
                "Inbound webhook ready for {{name}} (copy token now)",
                "Webhook in ingresso pronto per {{name}} (copia ora il token)",
                { name: createdInboundInfo.nodeName }
              )}
            </span>
            <button
              type="button"
              onClick={handleCopyInboundSnippet}
              className="min-h-[32px] px-2.5 rounded-[6px] bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedInbound ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>
                {copiedInbound
                  ? t.common.copied
                  : tr("Copy endpoint and token", "Copia endpoint e token")}
              </span>
            </button>
          </div>
          <code className="p-2.5 rounded-[8px] bg-black/50 border border-white/10 text-[11px] font-mono text-zinc-200 break-all select-all">
            POST {originUrl}/api/nodes/webhooks/{createdInboundInfo.nodeId} | Authorization: Bearer {createdInboundInfo.token}
          </code>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-white/10 rounded-[12px] bg-[#101014] divide-y sm:divide-y-0 sm:divide-x divide-white/10">
        <div className="p-4 flex flex-col gap-1">
          <span className="text-[11px] text-zinc-500">{tr("Available plugins", "Plugin disponibili")}</span>
          <span className="text-lg font-semibold font-mono tabular-nums text-white">{catalog.length}</span>
        </div>
        <div className="p-4 flex flex-col gap-1">
          <span className="text-[11px] text-zinc-500">{tr("Active connections", "Connessioni attive")}</span>
          <span className="text-lg font-semibold font-mono tabular-nums text-white">{connections.length}</span>
        </div>
        <div className="p-4 flex flex-col gap-1">
          <span className="text-[11px] text-zinc-500">{tr("Configured Nodes", "Nodes configurati")}</span>
          <span className="text-lg font-semibold font-mono tabular-nums text-white">{nodes.length}</span>
        </div>
        <div className="p-4 flex flex-col gap-1">
          <span className="text-[11px] text-zinc-500">{tr("Recent runs", "Esecuzioni recenti")}</span>
          <span className="text-lg font-semibold font-mono tabular-nums text-white">{runs.length}</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-white/10 overflow-x-auto">
        {(
          [
            {
              id: "workflows",
              label: tf("Node Workflows ({{count}})", "Flussi Nodes ({{count}})", { count: nodes.length }),
            },
            {
              id: "plugins",
              label: tf("Plugins & Connections ({{count}})", "Plugin e Connessioni ({{count}})", {
                count: connections.length,
              }),
            },
            {
              id: "runs",
              label: tf("Execution Logs ({{count}})", "Log Esecuzioni ({{count}})", { count: runs.length }),
            },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "min-h-[44px] sm:min-h-[38px] px-4 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer",
                active
                  ? "border-white text-white"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: WORKFLOWS */}
      {tab === "workflows" && (
        <section className="flex flex-col gap-4">
          {nodes.length === 0 ? (
            <div className="p-8 rounded-[12px] bg-[#101014] border border-white/10 flex flex-col items-start gap-3">
              <div className="flex items-center gap-2 text-white text-sm font-medium">
                <Workflow className="w-4 h-4 text-zinc-400" />
                <span>{tr("No Nodes configured", "Nessun Node configurato")}</span>
              </div>
              <p className="text-xs text-zinc-400 max-w-[58ch]">
                {tr(
                  "Create your first workflow connecting a Chrono event (e.g. completed issue or new cost) to Discord, Gmail, Webhook, or Fatture in Cloud.",
                  "Crea il tuo primo flusso collegando un evento Chrono (es. issue completata o nuovo costo) a Discord, Gmail, Webhook o Fatture in Cloud."
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowCreateNode(true)}
                className="min-h-[38px] px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr("Create first Node", "Crea primo Node")}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-[12px] border border-white/10 bg-[#101014] divide-y divide-white/10 overflow-hidden">
              {nodes.map((node) => {
                const scopedProject = node.projectId
                  ? projects.find((p) => p.id === node.projectId)
                  : null;
                return (
                  <div
                    key={node.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">{node.name}</span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded-[4px] border text-[10px] font-mono",
                            node.enabled
                              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                              : "bg-zinc-900 border-white/10 text-zinc-500"
                          )}
                        >
                          {node.enabled ? tr("active", "attivo") : tr("paused", "in pausa")}
                        </span>
                        {scopedProject && (
                          <span className="px-1.5 py-0.5 rounded-[4px] bg-white/[0.05] border border-white/10 text-[10px] font-mono text-zinc-300">
                            {scopedProject.identifier || scopedProject.name}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 font-mono">
                        <span className="text-zinc-200">
                          {node.triggerProvider}.{node.triggerEvent}
                        </span>
                        {node.steps.map((s, idx) => (
                          <React.Fragment key={`${s.id}-${idx}`}>
                            <span className="text-zinc-600">{"->"}</span>
                            <span className="text-zinc-300">
                              {s.provider}.{s.action}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                        <span>{tf("Runs: {{count}}", "Esecuzioni: {{count}}", { count: node.runCount })}</span>
                        {node.lastRunAt && (
                          <span>
                            {tr("Last run:", "Ultimo avvio:")} {formatDate(node.lastRunAt)}{" "}
                            {formatTime(node.lastRunAt)}
                          </span>
                        )}
                        {node.hasInboundWebhook && (
                          <span className="inline-flex items-center gap-1 text-zinc-400 font-mono">
                            <Terminal className="w-3 h-3" />
                            <span>/api/nodes/webhooks/{node.id}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRunNode(node)}
                        disabled={runningNodeId === node.id}
                        className="min-h-[36px] px-3 rounded-[8px] bg-[#18191d] hover:bg-[#22242a] border border-white/10 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3 h-3" />
                        <span>
                          {runningNodeId === node.id
                            ? tr("Running...", "Esecuzione...")
                            : tr("Test Run", "Test Run")}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleNode(node)}
                        title={node.enabled ? tr("Pause", "Metti in pausa") : tr("Enable Node", "Attiva Node")}
                        className="min-h-[36px] px-2.5 rounded-[8px] bg-[#18191d] hover:bg-[#22242a] border border-white/10 text-xs text-zinc-300 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPendingDelete({ kind: "node", node })}
                        title={tr("Delete Node", "Elimina Node")}
                        className="min-h-[36px] px-2.5 rounded-[8px] text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PLUGINS & CONNECTIONS */}
      {tab === "plugins" && (
        <section className="flex flex-col gap-6">
          {/* Active Connections */}
          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-white">
              {tr("Saved connections in workspace", "Connessioni salvate nel workspace")}
            </h2>
            {connections.length === 0 ? (
              <div className="p-4 rounded-[10px] bg-[#101014] border border-white/10 text-xs text-zinc-500">
                {tr(
                  "No saved connections yet. Choose a plugin from the catalog below to add tokens or credentials.",
                  "Nessuna connessione salvata. Seleziona un plugin dal catalogo qui sotto per inserire token o credenziali."
                )}
              </div>
            ) : (
              <div className="rounded-[12px] border border-white/10 bg-[#101014] divide-y divide-white/10 overflow-hidden">
                {connections.map((conn) => (
                  <div
                    key={conn.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{conn.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[10px] font-mono text-zinc-400">
                          {conn.provider}
                        </span>
                        {conn.credentialHint && (
                          <code className="text-[10px] font-mono text-zinc-500">
                            {conn.credentialHint}
                          </code>
                        )}
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-mono border",
                            conn.status === "error"
                              ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
                              : "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                          )}
                        >
                          {conn.status}
                        </span>
                      </div>
                      {conn.lastError && (
                        <span className="text-[11px] text-rose-300">{conn.lastError}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTestSavedConnection(conn)}
                        disabled={testingConnId === conn.id}
                        className="min-h-[34px] px-3 rounded-[8px] bg-[#18191d] hover:bg-[#22242a] border border-white/10 text-xs text-zinc-200 cursor-pointer disabled:opacity-50"
                      >
                        {testingConnId === conn.id ? tr("Checking...", "Verifica...") : tr("Test", "Testa")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ kind: "connection", conn })}
                        aria-label={tf("Remove connection {{name}}", "Rimuovi connessione {{name}}", {
                          name: conn.name,
                        })}
                        className="min-h-[34px] px-2.5 rounded-[8px] text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Plugin Catalog */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-white">{tr("Plugin Catalog", "Catalogo Plugin")}</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.keys(categoryLabels) as Array<"all" | NodePluginCategory>).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={cn(
                      "min-h-[32px] px-2.5 rounded-[6px] text-[11px] border cursor-pointer transition-colors",
                      categoryFilter === cat
                        ? "bg-white text-zinc-950 border-white font-semibold"
                        : "bg-[#141519] text-zinc-400 border-white/10 hover:text-white"
                    )}
                  >
                    {categoryLabels[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredPlugins.map((plugin) => {
                const count = connections.filter((c) => c.provider === plugin.id).length;
                return (
                  <div
                    key={plugin.id}
                    className="p-4 rounded-[12px] bg-[#101014] border border-white/10 flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Plug className="w-4 h-4 text-zinc-400 shrink-0" />
                          <span className="text-sm font-semibold text-white">{plugin.name}</span>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 text-zinc-400">
                          {categoryLabels[plugin.category]}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{plugin.description}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/5 text-[11px]">
                      <span className="text-zinc-500">
                        {tf("{{triggers}} triggers, {{actions}} actions", "{{triggers}} trigger, {{actions}} azioni", {
                          triggers: plugin.triggers.length,
                          actions: plugin.actions.length,
                        })}
                        {count > 0 ? ` (${tf("{{count}} connected", "{{count}} collegati", { count })})` : ""}
                      </span>
                      {plugin.authType !== "none" ? (
                        <button
                          type="button"
                          onClick={() => setConnectPlugin(plugin)}
                          className="min-h-[34px] px-3 rounded-[8px] bg-[#18191d] hover:bg-white hover:text-zinc-950 border border-white/10 text-xs font-medium text-white cursor-pointer transition-colors"
                        >
                          {tr("Connect", "Collega")}
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-zinc-400">
                          {tr("Native Chrono", "Nativo Chrono")}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: EXECUTION LOGS */}
      {tab === "runs" && (
        <section className="flex flex-col gap-3">
          {runs.length === 0 ? (
            <div className="p-6 rounded-[12px] bg-[#101014] border border-white/10 text-xs text-zinc-500">
              {tr(
                'No executions recorded yet. Start a "Test Run" from a Node to inspect input, output, and timing.',
                'Nessuna esecuzione registrata finora. Avvia un "Test Run" da un Node per ispezionare input, output e tempi.'
              )}
            </div>
          ) : (
            <div className="rounded-[12px] border border-white/10 bg-[#101014] divide-y divide-white/10 overflow-hidden">
              {runs.map((run) => {
                const matchingNode = nodes.find((n) => n.id === run.nodeId);
                return (
                  <details key={run.id} className="group p-4 text-xs">
                    <summary className="list-none cursor-pointer flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded-[4px] border text-[10px] font-mono uppercase",
                            run.status === "success"
                              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                              : run.status === "failed"
                              ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
                              : "bg-zinc-800 border-white/10 text-zinc-300"
                          )}
                        >
                          {run.status}
                        </span>
                        <span className="font-medium text-white truncate">
                          {matchingNode?.name || run.nodeId}
                        </span>
                        <code className="text-[11px] font-mono text-zinc-400">
                          {run.triggerEvent}
                        </code>
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-mono tabular-nums">
                        {run.durationMs !== null && <span>{run.durationMs} ms</span>}
                        <span>
                          {formatDate(run.executedAt)} {formatTime(run.executedAt)}
                        </span>
                      </div>
                    </summary>

                    <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-2">
                      {run.errorMessage && (
                        <div className="p-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/25 text-rose-300">
                          {run.errorMessage}
                        </div>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <pre className="p-2.5 rounded-[8px] bg-black/50 border border-white/10 text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-48">
                          {JSON.stringify(run.inputPayload, null, 2)}
                        </pre>
                        <pre className="p-2.5 rounded-[8px] bg-black/50 border border-white/10 text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-48">
                          {JSON.stringify(run.outputPayload, null, 2)}
                        </pre>
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>
      )}

      <NodeConnectionModal
        isOpen={Boolean(connectPlugin)}
        plugin={connectPlugin}
        workspaceId={currentWorkspaceId}
        googleIdentities={googleIdentities}
        oauthIdentities={oauthIdentities}
        googleOAuthConfigured={googleOAuthConfigured}
        oauthProvidersConfigured={oauthProvidersConfigured}
        onRefreshConnections={loadAll}
        onClose={() => setConnectPlugin(null)}
        onSaved={(conn) => {
          setConnections((prev) => [conn, ...prev]);
          addToast({
            title: tf("Plugin connected: {{name}}", "Plugin collegato: {{name}}", { name: conn.name }),
            type: "success",
          });
        }}
      />

      <CreateNodeModal
        isOpen={showCreateNode}
        workspaceId={currentWorkspaceId}
        catalog={catalog}
        connections={connections}
        projects={projects}
        onClose={() => setShowCreateNode(false)}
        onCreated={(created, inboundToken) => {
          setNodes((prev) => [created, ...prev]);
          if (inboundToken) {
            setCreatedInboundInfo({
              nodeId: created.id,
              nodeName: created.name,
              token: inboundToken,
            });
          }
          addToast({
            title: tf("Node created: {{name}}", "Node creato: {{name}}", { name: created.name }),
            type: "success",
          });
        }}
      />

      <ConfirmDestructiveDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === "node"
            ? tr("Delete this Node?", "Eliminare questo Node?")
            : tr("Remove this connection?", "Rimuovere questa connessione?")
        }
        itemName={
          pendingDelete?.kind === "node"
            ? pendingDelete.node.name
            : pendingDelete?.conn.name
        }
        itemMeta={
          pendingDelete?.kind === "connection" ? pendingDelete.conn.provider : undefined
        }
        description={
          pendingDelete?.kind === "node"
            ? tr(
                "The Node workflow and its trigger configuration will be deleted.",
                "Il flusso Node e la configurazione trigger verranno eliminati."
              )
            : tr(
                "Saved credentials will be removed and workflows using this connection will stop until reconnected.",
                "Le credenziali salvate verranno rimosse e i flussi collegati si fermeranno finché non verrà ricollegata."
              )
        }
        confirmLabel={
          pendingDelete?.kind === "node"
            ? tr("Delete Node", "Elimina Node")
            : tr("Remove connection", "Rimuovi connessione")
        }
        busy={deletingTarget}
        onCancel={() => {
          if (!deletingTarget) setPendingDelete(null);
        }}
        onConfirm={async () => {
          if (!pendingDelete || deletingTarget) return;
          setDeletingTarget(true);
          try {
            if (pendingDelete.kind === "node") {
              await handleDeleteNode(pendingDelete.node.id);
            } else {
              await handleDeleteConnection(pendingDelete.conn.id);
            }
            setPendingDelete(null);
          } finally {
            setDeletingTarget(false);
          }
        }}
      />
    </div>
  );
};
