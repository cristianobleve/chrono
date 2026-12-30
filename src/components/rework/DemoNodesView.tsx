"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  Code2,
  Copy,
  FileJson,
  Image as ImageIcon,
  Layers,
  MinusCircle,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Webhook,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import type { NodeConnection, NodeProviderId } from "@/types";
import type { NodePluginCatalogEntry, NodePluginCategory } from "@/lib/nodes/types";
import { useTranslation } from "@/i18n";
import {
  sanitizeStepSafetyConfig,
  sanitizeTriggerFilter,
} from "@/lib/nodes/safety";
import type {
  DemoNodeItem,
  DemoNodeRunItem,
  DemoPluginConnection,
  DemoProject,
} from "./demoData";
import { DemoNodeDetailModal, OFFLINE_FALLBACK_CATALOG } from "./DemoModals";
import { NodeProviderBadge, getProviderDisplayName } from "./NodeProviderIcon";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import {
  ConfirmDestructiveDialog,
  PlaneSectionHeadingTabs,
  RunProgressIndicator,
  TabPanelTransition,
} from "./SaaSPrimitives";
import { cn } from "@/lib/utils";

function formatStepOutputJson(val: unknown): string {
  try {
    const raw = JSON.stringify(val, null, 2);
    if (!raw) return "";
    return raw.length > 2200 ? `${raw.slice(0, 2200)}\n...` : raw;
  } catch {
    return String(val);
  }
}

interface DemoNodesViewProps {
  nodes: DemoNodeItem[];
  plugins: DemoPluginConnection[];
  connections?: NodeConnection[];
  runs: DemoNodeRunItem[];
  projects: DemoProject[];
  catalog?: NodePluginCatalogEntry[];
  dedicatedKeyConfigured?: boolean | null;
  busyRunNodeId?: string | null;
  runningNodeIds?: string[];
  createdInboundInfo?: {
    nodeId: string;
    nodeName: string;
    webhookUrl: string;
    token: string;
  } | null;
  onDismissInboundInfo?: () => void;
  onOpenNewNode: () => void;
  onEditNode?: (node: DemoNodeItem) => void;
  onToggleNode: (nodeId: string) => void;
  onDeleteNode?: (nodeId: string) => Promise<void> | void;
  onTestRunNode?: (nodeId: string) => void;
  onConnectPlugin: (pluginId: string) => void;
  onImportWorkflows: (workflows: DemoNodeItem[]) => Promise<void>;
  onAddPluginConnection?: (provider: NodeProviderId) => void;
  onConfigureConnection?: (conn: NodeConnection) => void;
  onDuplicateConnection?: (conn: NodeConnection) => void;
  onDeleteConnection?: (connectionId: string) => Promise<void> | void;
}

type PluginCategoryFilterId = "all" | NodePluginCategory;

const GUIDE_CATEGORIES: readonly PluginCategoryFilterId[] = [
  "all",
  "automation",
  "communication",
  "email",
  "finance",
  "dev",
  "storage",
];

function normalizePluginCategory(raw: string): NodePluginCategory {
  const clean = raw.trim().toLowerCase();
  if (clean === "communication" || clean === "comunicazione") return "communication";
  if (clean === "email") return "email";
  if (clean === "finance" || clean === "costi e fisco" || clean === "finance & tax") {
    return "finance";
  }
  if (clean === "dev" || clean === "sviluppo" || clean === "development") return "dev";
  if (clean === "storage") return "storage";
  return "automation";
}

type TrFn = (enText: string, itText: string) => string;
type TfFn = (
  enTemplate: string,
  itTemplate: string,
  vars?: Record<string, string | number | boolean | null | undefined>
) => string;

interface ParsedWorkflowImport {
  workflow: DemoNodeItem;
  unresolvedReferences: number;
  missingRequiredFields: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readWorkflowParams(value: unknown): Record<string, string | number | boolean | null> {
  if (!isRecord(value)) return {};
  const params: Record<string, string | number | boolean | null> = {};
  for (const [key, item] of Object.entries(value)) {
    if (
      item === null ||
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "boolean"
    ) {
      params[key] = item;
    }
  }
  return params;
}

function getWorkflowEntries(value: unknown, tr: TrFn): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value.workflows)) {
    if (value.format && value.format !== "chrono.workflows") {
      throw new Error(
        tr(
          "The file does not use the chrono.workflows format.",
          "Il file non usa il formato chrono.workflows."
        )
      );
    }
    if (value.version !== undefined && value.version !== 1) {
      throw new Error(
        tr(
          "Unsupported workflow format version.",
          "Versione del formato workflow non supportata."
        )
      );
    }
    return value.workflows;
  }
  return [value];
}

function parseWorkflowImport(
  value: unknown,
  catalog: NodePluginCatalogEntry[],
  connections: NodeConnection[],
  projects: DemoProject[],
  index: number,
  tr: TrFn,
  tf: TfFn
): ParsedWorkflowImport {
  if (!isRecord(value)) {
    throw new Error(
      tf("Workflow {index} must be a JSON object.", "Il workflow {index} deve essere un oggetto JSON.", {
        index,
      })
    );
  }
  if (value.format && value.format !== "chrono.workflow") {
    throw new Error(
      tf("Workflow {index} uses an unsupported format.", "Il workflow {index} usa un formato non supportato.", {
        index,
      })
    );
  }
  if (value.version !== undefined && value.version !== 1) {
    throw new Error(
      tf("Workflow {index} uses an unsupported version.", "Il workflow {index} usa una versione non supportata.", {
        index,
      })
    );
  }

  const source = isRecord(value.workflow) ? value.workflow : value;
  const name = readString(source.name);
  if (!name) {
    throw new Error(
      tf("Workflow {index} does not have a name.", "Il workflow {index} non ha un nome.", {
        index,
      })
    );
  }
  const rawTrigger = isRecord(source.trigger) ? source.trigger : source;
  const triggerProviderId =
    readString(rawTrigger.provider) || readString(source.triggerProvider);
  const triggerProvider = catalog.find((plugin) => plugin.id === triggerProviderId);
  const triggerEvent =
    readString(rawTrigger.event) || readString(source.triggerEvent);
  const triggerMeta = triggerProvider?.triggers.find((trigger) => trigger.id === triggerEvent);
  if (!triggerProvider || !triggerMeta || !triggerEvent) {
    throw new Error(
      tf(
        'Workflow "{name}" contains an unknown or unsupported trigger.',
        'Il workflow "{name}" contiene un trigger sconosciuto o non supportato.',
        { name }
      )
    );
  }

  const rawSteps = Array.isArray(source.steps) ? source.steps : [];
  if (rawSteps.length === 0) {
    throw new Error(
      tf(
        'Workflow "{name}" must contain at least one step.',
        'Il workflow "{name}" deve contenere almeno uno step.',
        { name }
      )
    );
  }

  let unresolvedReferences = 0;
  const projectIdInput = readString(source.projectId);
  const project = projectIdInput
    ? projects.find((candidate) => candidate.id === projectIdInput)
    : null;
  if (projectIdInput && !project) unresolvedReferences += 1;

  const resolveConnection = (
    provider: NodeProviderId,
    connectionIdValue: unknown,
    connectionNameValue: unknown
  ) => {
    const connectionId = readString(connectionIdValue);
    const connectionName = readString(connectionNameValue);
    const connection =
      connections.find(
        (candidate) => candidate.provider === provider && candidate.id === connectionId
      ) ||
      connections.find(
        (candidate) => candidate.provider === provider && candidate.name === connectionName
      ) ||
      null;
    if ((connectionId || connectionName) && !connection) unresolvedReferences += 1;
    return connection;
  };

  const triggerConnection = resolveConnection(
    triggerProvider.id,
    rawTrigger.connectionId ?? source.triggerConnectionId,
    rawTrigger.connectionName ?? source.triggerConnectionName
  );

  let missingRequiredFields = 0;
  const steps = rawSteps.map((rawStep, stepIndex) => {
    if (!isRecord(rawStep)) {
      throw new Error(
        tf(
          'Step {stepIndex} of "{name}" is not an object.',
          'Lo step {stepIndex} di "{name}" non è un oggetto.',
          { stepIndex: stepIndex + 1, name }
        )
      );
    }
    const providerId = readString(rawStep.provider);
    const provider = catalog.find((plugin) => plugin.id === providerId);
    const actionId = readString(rawStep.action) || readString(rawStep.actionId);
    const action = provider?.actions.find((candidate) => candidate.id === actionId);
    if (!provider || !action || !actionId) {
      throw new Error(
        tf(
          'Step {stepIndex} of "{name}" contains an unknown action.',
          'Lo step {stepIndex} di "{name}" contiene un\'azione sconosciuta.',
          { stepIndex: stepIndex + 1, name }
        )
      );
    }
    const params = readWorkflowParams(rawStep.params);
    missingRequiredFields += action.paramFields.filter((field) => {
      const value = params[field.name];
      return (
        field.required &&
        (value === undefined || value === null || String(value).trim() === "")
      );
    }).length;
    const connection = resolveConnection(
      provider.id,
      rawStep.connectionId,
      rawStep.connectionName
    );
    const safety = sanitizeStepSafetyConfig(rawStep);
    return {
      id:
        typeof rawStep.id === "string" && rawStep.id.trim()
          ? rawStep.id.trim()
          : `step-import-${Date.now()}-${stepIndex}-${Math.random().toString(36).slice(2, 7)}`,
      provider: provider.id,
      action: action.id,
      label: action.label,
      connectionId: connection?.id || null,
      connectionName: connection?.name || null,
      customLogoUrl:
        typeof connection?.config?.customLogoUrl === "string"
          ? connection.config.customLogoUrl
          : null,
      params,
      continueOnError: safety.continueOnError,
      retryCount: safety.retryCount,
      retryDelayMs: safety.retryDelayMs,
      timeoutMs: safety.timeoutMs,
      condition: safety.condition,
    };
  });

  const triggerFilter = sanitizeTriggerFilter(
    isRecord(rawTrigger.filter) ? { filter: rawTrigger.filter } : rawTrigger.triggerConfig ?? source.triggerConfig
  );
  const triggerConfig: Record<string, unknown> = triggerFilter
    ? {
        filterField: triggerFilter.field,
        filterOperator: triggerFilter.operator,
        filterValue: triggerFilter.value ?? "",
      }
    : {};

  const enabled = typeof source.enabled === "boolean" ? source.enabled : true;
  return {
    workflow: {
      id: `node-import-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      description: readString(source.description),
      enabled,
      projectId: project?.id || null,
      triggerProvider: triggerProvider.id,
      triggerEvent,
      triggerLabel: triggerMeta.label,
      triggerConnectionId: triggerConnection?.id || null,
      triggerConnectionName: triggerConnection?.name || null,
      triggerCustomLogoUrl:
        typeof triggerConnection?.config?.customLogoUrl === "string"
          ? triggerConnection.config.customLogoUrl
          : null,
      triggerConfig,
      steps,
      runCount: 0,
      avgDurationMs: 0,
      lastRun: tr("Never run", "Mai eseguito"),
    },
    unresolvedReferences,
    missingRequiredFields,
  };
}

export const DemoNodesView: React.FC<DemoNodesViewProps> = ({
  nodes,
  plugins,
  connections = [],
  runs,
  projects,
  catalog = [],
  dedicatedKeyConfigured,
  busyRunNodeId,
  runningNodeIds = [],
  createdInboundInfo,
  onDismissInboundInfo,
  onOpenNewNode,
  onEditNode,
  onToggleNode,
  onDeleteNode,
  onTestRunNode,
  onConnectPlugin,
  onAddPluginConnection,
  onConfigureConnection,
  onDuplicateConnection,
  onDeleteConnection,
  onImportWorkflows,
}) => {
  const { tr, tf } = useTranslation();
  const getCategoryLabel = (cat: PluginCategoryFilterId): string => {
    switch (cat) {
      case "all":
        return tr("All", "Tutti");
      case "automation":
        return tr("Automation", "Automazione");
      case "communication":
        return tr("Communication", "Comunicazione");
      case "email":
        return "Email";
      case "finance":
        return tr("Finance & Tax", "Costi e Fisco");
      case "dev":
        return tr("Development", "Sviluppo");
      case "storage":
        return "Storage";
    }
  };
  const workflowCatalog = catalog.length > 0 ? catalog : OFFLINE_FALLBACK_CATALOG;
  const [tab, setTab] = useState<"workflows" | "plugins" | "runs" | "guide">("workflows");
  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id || "");
  const [runQuery, setRunQuery] = useState("");
  const [detailNodeId, setDetailNodeId] = useState<string | null>(null);
  const [pluginQuery, setPluginQuery] = useState("");
  const [pluginCatFilter, setPluginCatFilter] = useState<PluginCategoryFilterId>("all");
  const [setupProviderFilter, setSetupProviderFilter] = useState<string>("all");
  const [guideQuery, setGuideQuery] = useState("");
  const [guideCat, setGuideCat] = useState<PluginCategoryFilterId>("all");
  const [expandedSampleId, setExpandedSampleId] = useState<string | null>(null);
  const [expandedSpanIds, setExpandedSpanIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const importInputId = useId();
  const [isDraggingImport, setIsDraggingImport] = useState(false);
  const [importingWorkflows, setImportingWorkflows] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [deletingConnectionIds, setDeletingConnectionIds] = useState<Set<string>>(() => new Set());
  const deletingConnectionIdsRef = useRef<Set<string>>(new Set());
  const [confirmDeleteConn, setConfirmDeleteConn] = useState<NodeConnection | null>(null);

  const handleDeleteConnectionClick = async (connId: string) => {
    if (!onDeleteConnection || deletingConnectionIdsRef.current.has(connId)) return;
    deletingConnectionIdsRef.current.add(connId);
    setDeletingConnectionIds(new Set(deletingConnectionIdsRef.current));
    try {
      await onDeleteConnection(connId);
    } finally {
      deletingConnectionIdsRef.current.delete(connId);
      setDeletingConnectionIds(new Set(deletingConnectionIdsRef.current));
    }
  };

  const filteredRuns = useMemo(() => {
    const q = runQuery.trim().toLowerCase();
    if (!q) return runs;
    return runs.filter((run) => {
      if (
        run.id.toLowerCase().includes(q) ||
        run.nodeName.toLowerCase().includes(q) ||
        run.summary.toLowerCase().includes(q) ||
        run.status.toLowerCase().includes(q) ||
        run.executedAt.toLowerCase().includes(q)
      ) {
        return true;
      }
      if (
        run.providers.some(
          (p) =>
            p.toLowerCase().includes(q) ||
            getProviderDisplayName(p).toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return run.spans.some(
        (sp) =>
          sp.operation.toLowerCase().includes(q) ||
          sp.detail.toLowerCase().includes(q) ||
          (sp.error || "").toLowerCase().includes(q)
      );
    });
  }, [runs, runQuery]);

  const selectedRun =
    filteredRuns.find((r) => r.id === selectedRunId) || filteredRuns[0] || null;
  const detailNode = detailNodeId ? nodes.find((n) => n.id === detailNodeId) || null : null;
  const activeRunByNodeId = useMemo(() => {
    const map = new Map<string, DemoNodeRunItem>();
    for (const run of runs) {
      if (run.nodeId && !map.has(run.nodeId)) {
        map.set(run.nodeId, run);
      }
    }
    return map;
  }, [runs]);
  const liveRunningCount = useMemo(
    () =>
      runs.filter((r) => r.status === "running" || r.status === "pending").length ||
      runningNodeIds.length,
    [runs, runningNodeIds.length]
  );

  const customLogoByProvider = useMemo(() => {
    const map = new Map<string, string>();
    for (const pl of plugins) {
      if (pl.customLogoUrl) map.set(pl.provider, pl.customLogoUrl);
    }
    return map;
  }, [plugins]);

  const pluginCategories = useMemo<PluginCategoryFilterId[]>(() => {
    const cats = Array.from(
      new Set(plugins.map((p) => normalizePluginCategory(p.category)))
    );
    return ["all", ...cats];
  }, [plugins]);

  const categoryByProvider = useMemo(() => {
    const map = new Map<string, NodePluginCategory>();
    for (const pl of plugins) {
      map.set(pl.provider, normalizePluginCategory(pl.category));
    }
    return map;
  }, [plugins]);

  const providerSetupGroups = useMemo(() => {
    const counts = new Map<NodeProviderId, number>();
    for (const conn of connections) {
      counts.set(conn.provider, (counts.get(conn.provider) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([provider, count]) => ({
        provider,
        label: getProviderDisplayName(provider),
        count,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [connections]);

  const filteredConnections = useMemo(() => {
    const q = pluginQuery.trim().toLowerCase();
    return connections.filter((conn) => {
      const cat = categoryByProvider.get(conn.provider) || "automation";
      if (pluginCatFilter !== "all" && cat !== pluginCatFilter) return false;
      if (setupProviderFilter !== "all" && conn.provider !== setupProviderFilter) return false;
      if (!q) return true;
      const ident =
        typeof conn.config?.identifier === "string" ? conn.config.identifier.toLowerCase() : "";
      const baseUrl =
        typeof conn.config?.baseUrl === "string" ? conn.config.baseUrl.toLowerCase() : "";
      const projId =
        typeof conn.config?.projectId === "string" ? conn.config.projectId.toLowerCase() : "";
      const providerLabel = getProviderDisplayName(conn.provider).toLowerCase();
      return (
        conn.name.toLowerCase().includes(q) ||
        conn.provider.toLowerCase().includes(q) ||
        providerLabel.includes(q) ||
        ident.includes(q) ||
        baseUrl.includes(q) ||
        projId.includes(q) ||
        (conn.credentialHint || "").toLowerCase().includes(q)
      );
    });
  }, [connections, categoryByProvider, pluginCatFilter, setupProviderFilter, pluginQuery]);

  const filteredPlugins = useMemo(() => {
    const q = pluginQuery.trim().toLowerCase();
    return plugins
      .filter((p) => {
        if (pluginCatFilter !== "all" && normalizePluginCategory(p.category) !== pluginCatFilter) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.provider.toLowerCase().includes(q) ||
          p.detail.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.provider === "custom_tool" && b.provider !== "custom_tool") return -1;
        if (b.provider === "custom_tool" && a.provider !== "custom_tool") return 1;
        return 0;
      });
  }, [plugins, pluginCatFilter, pluginQuery]);

  const filteredCatalog = useMemo(() => {
    const q = guideQuery.trim().toLowerCase();
    return catalog.filter((entry) => {
      if (guideCat !== "all" && entry.category !== guideCat) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.triggers.some((t) => t.id.toLowerCase().includes(q) || t.label.toLowerCase().includes(q)) ||
        entry.actions.some((a) => a.id.toLowerCase().includes(q) || a.label.toLowerCase().includes(q))
      );
    });
  }, [catalog, guideCat, guideQuery]);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1500);
  };

  const processWorkflowFiles = async (files: File[], input?: HTMLInputElement) => {
    if (files.length === 0) return;

    setImportingWorkflows(true);
    setImportFeedback(null);
    try {
      const parsedWorkflows: ParsedWorkflowImport[] = [];
      for (const file of files) {
        let contents: unknown;
        try {
          contents = JSON.parse(await file.text()) as unknown;
        } catch {
          throw new Error(
            tf("{name}: Invalid JSON.", "{name}: JSON non valido.", { name: file.name })
          );
        }
        const entries = getWorkflowEntries(contents, tr);
        if (entries.length === 0) {
          throw new Error(
            tf(
              "{name}: contains no workflows to import.",
              "{name}: non contiene workflow da importare.",
              { name: file.name }
            )
          );
        }
        for (const entry of entries) {
          try {
            parsedWorkflows.push(
              parseWorkflowImport(
                entry,
                workflowCatalog,
                connections,
                projects,
                parsedWorkflows.length + 1,
                tr,
                tf
              )
            );
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : tr("Invalid workflow format.", "Formato workflow non valido.");
            throw new Error(`${file.name}: ${message}`);
          }
        }
      }

      await onImportWorkflows(parsedWorkflows.map(({ workflow }) => workflow));
      const unresolvedCount = parsedWorkflows.reduce(
        (total, item) => total + item.unresolvedReferences,
        0
      );
      const missingRequiredCount = parsedWorkflows.reduce(
        (total, item) => total + item.missingRequiredFields,
        0
      );
      setImportFeedback({
        type: "success",
        message: [
          parsedWorkflows.length === 1
            ? tr("Imported 1 workflow.", "Importato 1 workflow.")
            : tf("Imported {count} workflows.", "Importati {count} workflow.", {
                count: parsedWorkflows.length,
              }),
          unresolvedCount > 0
            ? tf(
                "Unresolved project or connection references: {count}.",
                "Riferimenti a progetti o connessioni non risolti: {count}.",
                { count: unresolvedCount }
              )
            : "",
          missingRequiredCount > 0
            ? tf(
                "Required fields to complete: {count}.",
                "Campi obbligatori da completare: {count}.",
                { count: missingRequiredCount }
              )
            : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
      setTab("workflows");
    } catch (error) {
      setImportFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : tr("Workflow import failed.", "Importazione workflow non riuscita."),
      });
    } finally {
      setImportingWorkflows(false);
      if (input) input.value = "";
    }
  };

  const handleWorkflowImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    void processWorkflowFiles(Array.from(input.files || []), input);
  };

  const sampleCurlCommand = `curl -X POST https://chrono.cristianobleve.com/api/nodes/webhooks/<NODE_ID> \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <INBOUND_TOKEN>" \\
  -d '{"projectRef":"PRJ-321","title":"${tr("Custom Tool Event", "Evento da Custom Tool")}","unitPrice":120}'`;

  return (
    <div className="flex flex-col h-full min-h-0">
      <PlaneSectionHeadingTabs
        className="px-5 md:px-7 pt-2 pb-4 shrink-0"
        icon={<Workflow className="w-4 h-4" />}
        title={tr("Nodes & Plugins", "Nodes e Plugin")}
        tabs={[
          { id: "workflows", label: tr("Workflows", "Flussi"), count: nodes.length },
          { id: "plugins", label: tr("Plugins", "Plugin"), count: plugins.length },
          {
            id: "runs",
            label: tr("Traces", "Tracce"),
            count: runs.length,
            indicator:
              liveRunningCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border-[1.75px] border-amber-400/30 border-t-amber-400 animate-spin motion-reduce:animate-none"
                />
              ) : undefined,
          },
          { id: "guide", label: tr("Custom Nodes Guide", "Guida Custom Nodes") },
        ]}
        activeTab={tab}
        onChangeTab={(nextTab) =>
          setTab(nextTab as "workflows" | "plugins" | "runs" | "guide")
        }
        rightActions={
          <button
            type="button"
            onClick={onOpenNewNode}
            className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>{tr("New Node", "Nuovo Node")}</span>
          </button>
        }
      />

      {/* Main Content */}
      <div
        className={cn(
          "flex-1 min-h-0 px-5 md:px-7",
          tab === "runs"
            ? "flex flex-col pb-5 overflow-y-auto lg:overflow-hidden chrono-rework-scroll"
            : "overflow-y-auto chrono-rework-scroll pb-10"
        )}
      >
        {dedicatedKeyConfigured === false && (
          <div className="w-full max-w-[1260px] mb-4 rw-squircle-tray px-3.5 py-2 flex items-center gap-2 text-[12px] text-amber-300 border-amber-500/30 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr(
                "Set NODES_ENCRYPTION_KEY in your env file to isolate plugin credential encryption.",
                "Imposta NODES_ENCRYPTION_KEY nel file env per separare la cifratura credenziali dei plugin."
              )}
            </span>
          </div>
        )}

        {createdInboundInfo && (
          <div className="w-full max-w-[1260px] mb-4 rw-squircle-card p-4 border-emerald-500/35 bg-emerald-500/[0.06] flex flex-col gap-2 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-semibold text-emerald-300">
                {tf('Inbound webhook ready for "{name}"', 'Webhook in ingresso pronto per "{name}"', {
                  name: createdInboundInfo.nodeName,
                })}
              </span>
              {onDismissInboundInfo && (
                <button
                  type="button"
                  onClick={onDismissInboundInfo}
                  className="text-[11px] text-[#9ea4b0] hover:text-white cursor-pointer"
                >
                  {tr("Dismiss", "Nascondi")}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11.5px] font-mono">
              <div className="px-2.5 py-1.5 rw-squircle-control bg-[#111216] text-[#d4d8e0] truncate">
                URL: {createdInboundInfo.webhookUrl}
              </div>
              <div className="px-2.5 py-1.5 rw-squircle-control bg-[#111216] text-emerald-200 truncate">
                Bearer Token: {createdInboundInfo.token}
              </div>
            </div>
          </div>
        )}

        {importFeedback && (
          <div
            role={importFeedback.type === "error" ? "alert" : "status"}
            className={cn(
              "w-full max-w-[1260px] mb-4 rw-squircle-control border px-3 py-2 text-[12px] shrink-0",
              importFeedback.type === "error"
                ? "border-rose-500/30 bg-rose-500/[0.06] text-rose-200"
                : "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-200"
            )}
          >
            {importFeedback.message}
          </div>
        )}

        <TabPanelTransition
          tabKey={tab}
          className={tab === "runs" ? "flex-1 min-h-0 flex flex-col" : undefined}
        >
          {/* TAB 1: WORKFLOWS WITH CLEAN LOGO-ONLY PIPELINE & FAST DETAIL POPUP */}
          {tab === "workflows" && (
          <div className="flex flex-col gap-3 w-full max-w-[1260px]">
            {nodes.length === 0 ? (
              <div className="rw-squircle-tray p-8 text-[13px] text-[#9ea4b0]">
                {tr(
                  "No workflows configured. Create your first Node to connect triggers and actions across tools.",
                  "Nessun workflow configurato. Crea il primo Node per collegare trigger e azioni tra gli strumenti."
                )}
              </div>
            ) : (
              nodes.map((node) => {
                const proj = node.projectId ? projects.find((p) => p.id === node.projectId) : null;
                const triggerLogo =
                  node.triggerCustomLogoUrl || customLogoByProvider.get(node.triggerProvider) || null;
                const isNodeRunning =
                  runningNodeIds.includes(node.id) || busyRunNodeId === node.id;
                const latestNodeRun = activeRunByNodeId.get(node.id);
                const latestRunIsActive =
                  latestNodeRun &&
                  (latestNodeRun.status === "running" || latestNodeRun.status === "pending");

                return (
                  <div
                    key={node.id}
                    onClick={() => setDetailNodeId(node.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDetailNodeId(node.id);
                      }
                    }}
                    className="rw-squircle-card px-5 py-4 flex flex-col gap-3.5 cursor-pointer hover:border-[#3c4152] text-left transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {isNodeRunning || latestRunIsActive ? (
                            <span
                              title={tr("Running", "In esecuzione")}
                              aria-hidden="true"
                              className="w-2.5 h-2.5 mt-1.5 rounded-full border-[1.75px] border-amber-400/30 border-t-amber-400 animate-spin motion-reduce:animate-none shrink-0"
                            />
                          ) : (
                            <span
                              className={cn(
                                "w-2 h-2 mt-2 rounded-full shrink-0",
                                node.enabled ? "bg-emerald-400" : "bg-[#525663]"
                              )}
                            />
                          )}
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                            <h2 className="rw-font-display text-[15.5px] font-semibold text-[#f1f3f5] min-w-0 break-words">
                              {node.name}
                            </h2>
                            {proj && (
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#9ea4b0] shrink-0">
                                <ProjectSquircleBadge
                                  iconKey={proj.iconKey}
                                  icon={proj.icon}
                                  iconBg={proj.iconBg}
                                  iconColor={proj.iconColor}
                                  size="xs"
                                />
                                <span>{proj.name}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        {node.description && (
                          <p className="text-[12.5px] text-[#9ea4b0] line-clamp-2 sm:line-clamp-1 pl-4.5">
                            {node.description}
                          </p>
                        )}
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {latestRunIsActive && latestNodeRun && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRunId(latestNodeRun.id);
                              setTab("runs");
                            }}
                            title={tr("Open execution trace", "Apri traccia esecuzione")}
                            className="min-h-[34px] px-2.5 rw-squircle-control bg-[#14151a] border border-[#262932] hover:border-[#3c4150] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RunProgressIndicator
                              status="running"
                              passedCount={
                                latestNodeRun.spans.filter((s) => s.status === "success").length
                              }
                              totalCount={latestNodeRun.spans.length}
                            />
                          </button>
                        )}

                        {onTestRunNode && (
                          <button
                            type="button"
                            disabled={isNodeRunning}
                            onClick={() => onTestRunNode(node.id)}
                            className="min-h-[34px] px-3.5 rw-squircle-control bg-[#17191f] border border-[#2b2e3a] hover:border-[#3c4150] text-[12px] font-medium text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-wait"
                          >
                            {isNodeRunning ? (
                              <span
                                aria-hidden="true"
                                className="w-3.5 h-3.5 rounded-full border-[1.75px] border-amber-400/30 border-t-amber-400 animate-spin motion-reduce:animate-none"
                              />
                            ) : (
                              <Play className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                            <span className={isNodeRunning ? "text-amber-300" : ""}>
                              {isNodeRunning ? tr("Running", "In corso") : tr("Test", "Testa")}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          aria-label={node.enabled ? tr("Pause", "Metti in pausa") : tr("Enable", "Attiva")}
                          title={node.enabled ? tr("Pause", "Metti in pausa") : tr("Enable", "Attiva")}
                          onClick={() => onToggleNode(node.id)}
                          className="w-[34px] h-[34px] rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          {node.enabled ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          title={`Trigger: ${node.triggerConnectionName || getProviderDisplayName(node.triggerProvider)} - ${node.triggerLabel}`}
                          className="w-10 h-10 rw-squircle-badge bg-[#14151a] border border-[#252833] inline-flex items-center justify-center"
                        >
                          <NodeProviderBadge
                            provider={node.triggerProvider}
                            customLogoUrl={triggerLogo}
                            size="md"
                          />
                        </span>

                        {node.steps.map((st, idx) => {
                          const liveStepSpan = latestRunIsActive
                            ? latestNodeRun?.spans[idx + 1]
                            : undefined;
                          const chipRunning = liveStepSpan?.status === "running";
                          const chipDone = liveStepSpan?.status === "success";
                          const chipFailed = liveStepSpan?.status === "failed";

                          return (
                            <React.Fragment key={st.id}>
                              <ChevronRight className="w-3.5 h-3.5 text-[#5c6270] shrink-0" />
                              <span
                                title={`Step ${idx + 1}: ${st.connectionName || getProviderDisplayName(st.provider)} - ${st.label}`}
                                className={cn(
                                  "w-10 h-10 rw-squircle-badge border inline-flex items-center justify-center transition-colors",
                                  chipRunning
                                    ? "bg-amber-500/[0.08] border-amber-400/60"
                                    : chipFailed
                                      ? "bg-rose-500/[0.07] border-rose-500/45"
                                      : chipDone
                                        ? "bg-[#15171d] border-emerald-500/35"
                                        : "bg-[#15171d] border-[#262932]"
                                )}
                              >
                                <NodeProviderBadge
                                  provider={st.provider}
                                  customLogoUrl={
                                    st.customLogoUrl ||
                                    customLogoByProvider.get(st.provider) ||
                                    null
                                  }
                                  size="md"
                                />
                              </span>
                            </React.Fragment>
                          );
                        })}
                      </div>

                      <div className="inline-flex items-center gap-2 text-[11.5px] font-mono text-[#6c727f] shrink-0">
                        <span>
                          {tf("{count} nodes", "{count} nodi", { count: node.steps.length + 1 })}
                        </span>
                        {node.runCount > 0 && (
                          <span>
                            {node.runCount === 1
                              ? tr("1 run", "1 run")
                              : tf("{count} runs", "{count} run", { count: node.runCount })}
                          </span>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-[#5c6270]" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: MULTI-INSTANCE SETUPS + FULL 25-PROVIDER CATALOG */}
        {tab === "plugins" && (
          <div className="flex flex-col gap-6 w-full max-w-[1260px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {pluginCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setPluginCatFilter(cat);
                      setSetupProviderFilter("all");
                    }}
                    className={cn(
                      "h-[26px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer border transition-colors",
                      pluginCatFilter === cat
                        ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10] font-semibold"
                        : "bg-[#17191f] border-[#262932] text-[#9ea4b0] hover:text-[#f1f3f5]"
                    )}
                  >
                    {cat === "all"
                      ? tf("All ({count})", "Tutti ({count})", { count: plugins.length })
                      : getCategoryLabel(cat)}
                  </button>
                ))}
              </div>

              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={pluginQuery}
                  onChange={(e) => setPluginQuery(e.target.value)}
                  placeholder={tr("Search setups, IDs, or providers...", "Cerca setup, ID o provider...")}
                  className="h-[28px] w-52 pl-7 pr-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                />
              </div>
            </div>

            {/* Active / Configured Tool Setups (N per provider + unlimited Custom Tools) */}
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5]">
                    {tf("Saved setups ({count})", "Configurazioni salvate ({count})", {
                      count: filteredConnections.length,
                    })}
                  </h2>
                  {providerSetupGroups.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSetupProviderFilter("all")}
                        className={cn(
                          "h-[22px] px-2 rw-squircle-control text-[11px] cursor-pointer transition-colors",
                          setupProviderFilter === "all"
                            ? "bg-[#262934] text-[#f1f3f5]"
                            : "text-[#7a8191] hover:text-[#d4d8e0]"
                        )}
                      >
                        {tf("All ({count})", "Tutte ({count})", { count: connections.length })}
                      </button>
                      {providerSetupGroups.map((grp) => (
                        <button
                          key={grp.provider}
                          type="button"
                          onClick={() =>
                            setSetupProviderFilter((prev) =>
                              prev === grp.provider ? "all" : grp.provider
                            )
                          }
                          className={cn(
                            "h-[22px] px-2 rw-squircle-control text-[11px] cursor-pointer transition-colors",
                            setupProviderFilter === grp.provider
                              ? "bg-[#262934] text-[#f1f3f5]"
                              : "text-[#7a8191] hover:text-[#d4d8e0]"
                          )}
                        >
                          {grp.label} ({grp.count})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                <div
                  onDragEnter={(event) => {
                    event.preventDefault();
                    setIsDraggingImport(true);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDraggingImport(true);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setIsDraggingImport(false);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDraggingImport(false);
                    void processWorkflowFiles(Array.from(event.dataTransfer.files));
                  }}
                  className={cn(
                    "rw-squircle-card p-4 flex flex-col justify-between gap-3 border !border-dashed !shadow-none transition-colors",
                    isDraggingImport
                      ? "!border-[#6c727f] !bg-white/[0.045]"
                      : "!border-[#343846] hover:!border-[#555c72] !bg-transparent hover:!bg-white/[0.025]"
                  )}
                >
                  <input
                    id={importInputId}
                    ref={importInputRef}
                    type="file"
                    accept=".json,application/json"
                    multiple
                    disabled={importingWorkflows}
                    className="sr-only"
                    onChange={handleWorkflowImport}
                    aria-label={tr("Select workflow JSON files to import", "Seleziona workflow JSON da importare")}
                  />

                  <label
                    htmlFor={importInputId}
                    className={cn(
                      "flex items-start gap-3 min-w-0",
                      importingWorkflows ? "cursor-wait opacity-60" : "cursor-pointer"
                    )}
                  >
                    <span className="w-9 h-9 rw-squircle-badge border border-dashed border-[#343846] bg-white/[0.02] flex items-center justify-center text-[#9ea4b0] shrink-0">
                      {importingWorkflows ? (
                        <FileJson className="w-4 h-4 text-[#f1f3f5]" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                    </span>
                    <div className="flex flex-col min-w-0 gap-0.5">
                      <span className="text-[13.5px] font-semibold text-[#f1f3f5] truncate">
                        {importingWorkflows
                          ? tr("Uploading...", "Caricamento in corso...")
                          : tr("Import or upload", "Importa o carica")}
                      </span>
                      <span className="text-[11.5px] text-[#8a909e] leading-snug">
                        {tr(
                          "Drag JSON files or click to import blocks and workflows.",
                          "Trascina file JSON o clicca per importare blocchi e workflow."
                        )}
                      </span>
                    </div>
                  </label>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={importingWorkflows}
                      onClick={() => importInputRef.current?.click()}
                      className="h-[27px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#2d303c] hover:border-[#43485a] disabled:opacity-50 text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-wait"
                    >
                      <FileJson className="w-3 h-3 text-[#9ea4b0]" />
                      <span>{tr("Load JSON", "Carica JSON")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onAddPluginConnection
                          ? onAddPluginConnection("custom_tool")
                          : onConnectPlugin("custom_tool")
                      }
                      className="h-[27px] px-2.5 rw-squircle-control bg-transparent border border-[#2d303c] hover:border-[#43485a] text-[11.5px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{tr("Create Custom Tool", "Crea Custom Tool")}</span>
                    </button>
                  </div>
                </div>

                {filteredConnections.map((conn) => {
                    const customLogo =
                      typeof conn.config?.customLogoUrl === "string" &&
                      conn.config.customLogoUrl.trim()
                        ? conn.config.customLogoUrl.trim()
                        : null;
                    const ident =
                      typeof conn.config?.identifier === "string" && conn.config.identifier.trim()
                        ? conn.config.identifier.trim()
                        : conn.id;
                    const metaSummary = conn.oauthEmail
                      ? typeof conn.config?.projectId === "string" && conn.config.projectId.trim()
                        ? `${conn.oauthEmail} (${conn.config.projectId.trim()})`
                        : conn.oauthEmail
                      : typeof conn.config?.baseUrl === "string" && conn.config.baseUrl.trim()
                        ? conn.config.baseUrl.trim()
                        : typeof conn.config?.projectId === "string" && conn.config.projectId.trim()
                          ? tf("Project {id}", "Progetto {id}", { id: conn.config.projectId.trim() })
                          : typeof conn.config?.smtpHost === "string" && conn.config.smtpHost.trim()
                            ? conn.config.smtpHost.trim()
                            : conn.credentialHint || "";

                    return (
                      <div
                        key={conn.id}
                        className="rw-squircle-card p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <NodeProviderBadge
                              provider={conn.provider}
                              customLogoUrl={customLogo}
                              size="md"
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="text-[13.5px] font-semibold text-[#f1f3f5] truncate">
                                {conn.name}
                              </span>
                              <div className="flex items-center gap-1.5 text-[11px] text-[#8a909e] min-w-0">
                                <span className="shrink-0">
                                  {getProviderDisplayName(conn.provider)}
                                </span>
                                <span className="text-[#4a4f5c]">/</span>
                                <code className="font-mono text-[#a6adbc] truncate">{ident}</code>
                              </div>
                            </div>
                          </div>

                          <span
                            title={
                              conn.status === "active"
                                ? tr("Active", "Attiva")
                                : conn.status === "error"
                                  ? tr("Error", "Errore")
                                  : tr("Paused", "In pausa")
                            }
                            className={cn(
                              "w-2 h-2 rounded-full shrink-0 mt-1.5",
                              conn.status === "active"
                                ? "bg-emerald-400"
                                : conn.status === "error"
                                  ? "bg-rose-400"
                                  : "bg-amber-400"
                            )}
                          />
                        </div>

                        {metaSummary && (
                          <div className="text-[11.5px] font-mono text-[#7c8290] truncate">
                            {metaSummary}
                          </div>
                        )}

                        {conn.oauthStatus === "needs_reconnect" && (
                          <div className="text-[11px] text-rose-300">
                            {tr(
                              "OAuth authorization revoked or expired. Open Configure to reconnect.",
                              "Autorizzazione OAuth revocata o scaduta. Apri Configura per ricollegare."
                            )}
                          </div>
                        )}

                        {conn.legacyStaticToken && (
                          <div className="text-[11px] text-amber-300">
                            {tr(
                              "Deprecated static token (expires in 60 min). Switch to managed Google OAuth.",
                              "Token statico deprecato (scade in 60 min). Passa a Google OAuth gestito."
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onConfigureConnection
                                  ? onConfigureConnection(conn)
                                  : onConnectPlugin(conn.provider)
                              }
                              className="min-h-[34px] px-3 rw-squircle-control bg-[#17191f] border border-[#2d303c] hover:border-[#43485a] text-[12px] font-medium text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{tr("Configure", "Configura")}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onDuplicateConnection
                                  ? onDuplicateConnection(conn)
                                  : onAddPluginConnection?.(conn.provider)
                              }
                              className="min-h-[34px] px-3 rw-squircle-control bg-[#17191f] border border-[#2d303c] hover:border-[#43485a] text-[12px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>{tr("Duplicate", "Duplica")}</span>
                            </button>
                          </div>

                          {onDeleteConnection && (
                            <button
                              type="button"
                              disabled={deletingConnectionIds.has(conn.id)}
                              aria-label={tf("Delete {name}", "Elimina {name}", { name: conn.name })}
                              onClick={() => setConfirmDeleteConn(conn)}
                              className="w-[34px] h-[34px] rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-rose-500/40 disabled:opacity-40 text-[#6c727f] hover:text-rose-400 flex items-center justify-center cursor-pointer disabled:cursor-wait"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>

            {/* Full 25-Provider Catalog (add unlimited setups per tool) */}
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="rw-font-display text-[14.5px] font-semibold text-[#f1f3f5]">
                  {tf("Connector catalog ({count})", "Catalogo connettori ({count})", {
                    count: filteredPlugins.length,
                  })}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredPlugins.map((pl) => {
                  const instanceCount =
                    pl.connectionsCount ??
                    connections.filter((c) => c.provider === pl.provider).length;

                  return (
                    <div
                      key={pl.id}
                      className="rw-squircle-card p-4 sm:p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <NodeProviderBadge
                            provider={pl.provider}
                            customLogoUrl={pl.customLogoUrl}
                            size="lg"
                          />
                          <div className="flex flex-col min-w-0 gap-0.5">
                            <span className="text-[14.5px] font-semibold text-[#f1f3f5] truncate">
                              {pl.name}
                            </span>
                            {instanceCount > 0 && (
                              <span className="text-[11px] font-mono text-[#7c8290]">
                                {instanceCount}{" "}
                                {instanceCount === 1
                                  ? tr("active setup", "setup attivo")
                                  : tr("active setups", "setup attivi")}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          title={
                            pl.connected
                              ? tr("Active", "Attivo")
                              : tr("Not connected", "Non collegato")
                          }
                          className={cn(
                            "w-2 h-2 rounded-full shrink-0 mt-1.5",
                            pl.connected ? "bg-emerald-400" : "bg-[#3c404d]"
                          )}
                        />
                      </div>

                      <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">{pl.detail}</p>

                      <div className="flex items-center justify-end pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onAddPluginConnection
                              ? onAddPluginConnection(pl.provider)
                              : onConnectPlugin(pl.provider)
                          }
                          className="min-h-[38px] px-4 rw-squircle-control bg-[#1c1e25] border border-[#323642] hover:border-[#4b5164] hover:bg-[#242730] text-[13px] font-medium text-[#f1f3f5] inline-flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{tr("Add setup", "Aggiungi setup")}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: INDEPENDENT 2-PANE LIVE TRACES & SEARCHABLE LOG VIEWER */}
        {tab === "runs" && (
          <div className="w-full max-w-[1260px] flex-1 min-h-0 flex flex-col">
            {runs.length === 0 ? (
              <div className="rw-squircle-tray p-8 text-[12.5px] text-[#9ea4b0]">
                {tr(
                  "No executions recorded for active Nodes.",
                  "Nessuna esecuzione registrata per i Nodes attivi."
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-5 w-full flex-1 min-h-0">
                {/* Left Sidebar: Fixed Search + Independent Scroll */}
                <div className="flex flex-col min-h-0 lg:h-full gap-2.5">
                  <div className="shrink-0 flex flex-col gap-1.5">
                    <div className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 pointer-events-none" />
                      <input
                        type="text"
                        value={runQuery}
                        onChange={(e) => setRunQuery(e.target.value)}
                        placeholder={tr("Search by Run ID, workflow, or error...", "Cerca per Run ID, flusso o errore...")}
                        aria-label={tr("Search executions", "Cerca tra le esecuzioni")}
                        className="h-[38px] w-full pl-9 pr-8 rw-squircle-control border border-[#2a2e39] bg-[#17191f] text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                      />
                      {runQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => setRunQuery("")}
                          aria-label={tr("Clear search", "Pulisci ricerca")}
                          className="absolute right-2 w-6 h-6 rw-squircle-control text-[#7c8290] hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between px-0.5 text-[11px] font-mono text-[#6c727f]">
                      <span>
                        {filteredRuns.length === runs.length
                          ? tf("{count} executions", "{count} esecuzioni", { count: runs.length })
                          : tf("{shown} of {total} found", "{shown} su {total} trovate", {
                              shown: filteredRuns.length,
                              total: runs.length,
                            })}
                      </span>
                    </div>
                  </div>

                  <div className="max-h-[280px] lg:max-h-none lg:flex-1 min-h-0 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col gap-2">
                    {filteredRuns.length === 0 ? (
                      <div className="rw-squircle-tray p-4 text-[12px] text-[#9ea4b0] flex flex-col gap-2">
                        <span>
                          {tf('No runs found for "{query}".', 'Nessuna run trovata per "{query}".', {
                            query: runQuery,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRunQuery("")}
                          className="self-start h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[11.5px] text-[#f1f3f5] cursor-pointer"
                        >
                          {tr("Show all", "Mostra tutte")}
                        </button>
                      </div>
                    ) : (
                      filteredRuns.map((run) => {
                        const active = selectedRun?.id === run.id;
                        const passedCount = run.spans.filter((s) => s.status === "success").length;
                        const isRunning = run.status === "running" || run.status === "pending";

                        return (
                          <button
                            key={run.id}
                            type="button"
                            onClick={() => setSelectedRunId(run.id)}
                            className={cn(
                              "w-full p-3.5 rw-squircle-control border text-left flex flex-col gap-2 cursor-pointer transition-colors shrink-0",
                              active
                                ? "bg-[#21242d] border-[#43495c]"
                                : isRunning
                                  ? "bg-[#1a1917] border-amber-500/35 hover:border-amber-400/55"
                                  : "bg-[#17191f] border-[#242731] hover:border-[#323642]"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2 text-[12.5px]">
                              <span className="inline-flex items-center gap-2 font-medium text-[#f1f3f5] min-w-0">
                                <RunProgressIndicator
                                  status={run.status}
                                  passedCount={passedCount}
                                  totalCount={run.spans.length}
                                />
                                <span className="truncate">{run.nodeName}</span>
                              </span>
                              <span
                                className={cn(
                                  "text-[11px] font-mono shrink-0",
                                  isRunning ? "text-amber-300" : "text-[#6c727f]"
                                )}
                              >
                                {isRunning ? tr("Running", "In corso") : `${run.durationMs}ms`}
                              </span>
                            </div>
                            <code className="text-[10.5px] font-mono text-[#7c8290] truncate">
                              {run.id}
                            </code>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {run.providers.map((p) => (
                                  <NodeProviderBadge
                                    key={p}
                                    provider={p}
                                    customLogoUrl={customLogoByProvider.get(p) || null}
                                    size="xs"
                                  />
                                ))}
                              </div>
                              <span className="text-[11px] text-[#6c727f]">{run.executedAt}</span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Pane: Independently Scrollable Run Detail + Copyable Run ID */}
                <div className="min-h-0 lg:h-full lg:overflow-y-auto chrono-rework-scroll pr-1">
                  {selectedRun ? (
                    <div className="rw-squircle-card p-5 flex flex-col gap-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="rw-font-display text-[15.5px] font-semibold text-[#f1f3f5]">
                              {selectedRun.nodeName}
                            </h3>
                            <RunProgressIndicator
                              status={selectedRun.status}
                              passedCount={
                                selectedRun.spans.filter((s) => s.status === "success").length
                              }
                              totalCount={selectedRun.spans.length}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(`run-id-${selectedRun.id}`, selectedRun.id)}
                              title={tr("Copy execution ID", "Copia ID esecuzione")}
                              className="h-[26px] px-2.5 rw-squircle-badge-sm bg-[#121317] border border-[#2a2e39] hover:border-[#42485a] text-[11px] font-mono text-[#c7cdd9] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>ID: {selectedRun.id}</span>
                              {copiedId === `run-id-${selectedRun.id}` ? (
                                <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                              ) : (
                                <Copy className="w-3 h-3 text-[#7c8290] shrink-0" />
                              )}
                            </button>
                            <span className="text-[11px] text-[#7c8290]">
                              {selectedRun.executedAt}
                            </span>
                          </div>

                          <span
                            className={cn(
                              "text-[12.5px]",
                              selectedRun.status === "failed"
                                ? "text-rose-300"
                                : selectedRun.status === "running" || selectedRun.status === "pending"
                                  ? "text-amber-300"
                                  : "text-[#9ea4b0]"
                            )}
                          >
                            {selectedRun.summary}
                          </span>
                        </div>
                        <span className="text-[12px] font-mono text-[#d4d8e0] shrink-0">
                          {selectedRun.status === "running" || selectedRun.status === "pending"
                            ? tr("Active sequence", "Sequenza attiva")
                            : tf("Total {ms}ms", "Totale {ms}ms", { ms: selectedRun.durationMs })}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        {selectedRun.spans.map((sp) => {
                          const totalDur = Math.max(1, selectedRun.durationMs);
                          const leftPct = Math.min(90, Math.round((sp.startMs / totalDur) * 100));
                          const widthPct =
                            sp.status === "pending" || sp.status === "skipped"
                              ? 0
                              : sp.status === "running"
                                ? Math.max(18, 100 - leftPct)
                                : Math.max(
                                    6,
                                    Math.min(100 - leftPct, Math.round((sp.durationMs / totalDur) * 100))
                                  );

                          const isExpanded =
                            expandedSpanIds[sp.id] !== undefined
                              ? expandedSpanIds[sp.id]
                              : sp.status === "failed";
                          const hasOutput = sp.output !== undefined && sp.output !== null;
                          const logLines =
                            sp.logs && sp.logs.length > 0
                              ? sp.logs
                              : [`[+${sp.startMs}ms] ${sp.operation} - ${sp.detail}`];
                          const fullLogDump = [
                            `RUN ID: ${selectedRun.id}`,
                            sp.error ? tf("ERROR: {err}", "ERRORE: {err}", { err: sp.error }) : null,
                            ...logLines,
                            hasOutput ? `OUTPUT:\n${formatStepOutputJson(sp.output)}` : null,
                          ]
                            .filter(Boolean)
                            .join("\n");

                          return (
                            <div
                              key={sp.id}
                              className={cn(
                                "rw-squircle-control border flex flex-col gap-2 p-3.5 transition-colors",
                                sp.status === "running"
                                  ? "bg-[#1a1814] border-amber-500/45"
                                  : sp.status === "failed"
                                    ? "bg-[#191416] border-rose-500/40"
                                    : "bg-[#14151a] border-[#23262f]"
                              )}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSpanIds((prev) => ({
                                    ...prev,
                                    [sp.id]: !isExpanded,
                                  }))
                                }
                                className="w-full flex items-center justify-between gap-2 text-[12.5px] text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {sp.status === "running" ? (
                                    <span
                                      aria-hidden="true"
                                      className="w-3.5 h-3.5 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin motion-reduce:animate-none shrink-0"
                                    />
                                  ) : sp.status === "failed" ? (
                                    <X className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                  ) : sp.status === "skipped" ? (
                                    <MinusCircle className="w-3.5 h-3.5 text-[#6c727f] shrink-0" />
                                  ) : sp.status === "pending" ? (
                                    <Circle className="w-3.5 h-3.5 text-[#525663] shrink-0" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  )}

                                  <NodeProviderBadge
                                    provider={sp.provider}
                                    customLogoUrl={customLogoByProvider.get(sp.provider) || null}
                                    size="sm"
                                  />
                                  <code className="font-mono text-[#f1f3f5] truncate">
                                    {sp.operation}
                                  </code>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={cn(
                                      "text-[11px] font-mono",
                                      sp.status === "running"
                                        ? "text-amber-300"
                                        : sp.status === "failed"
                                          ? "text-rose-300"
                                          : "text-[#9ea4b0]"
                                    )}
                                  >
                                    {sp.status === "running"
                                      ? tr("Running...", "In esecuzione...")
                                      : sp.status === "pending"
                                        ? tr("Queued", "In coda")
                                        : sp.status === "skipped"
                                          ? tr("Skipped", "Saltato")
                                          : `${sp.durationMs}ms`}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-[#7c8290]" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-[#7c8290]" />
                                  )}
                                </div>
                              </button>

                              <div className="h-1.5 w-full rounded-full bg-[#1e212a] relative overflow-hidden">
                                {widthPct > 0 && (
                                  <div
                                    className={cn(
                                      "h-full rounded-full absolute top-0 transition-[width,left] duration-200",
                                      sp.status === "failed"
                                        ? "bg-rose-500"
                                        : sp.status === "running"
                                          ? "bg-amber-400"
                                          : "bg-[#f1f3f5]"
                                    )}
                                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                  />
                                )}
                              </div>

                              <span
                                className={cn(
                                  "text-[12px]",
                                  sp.status === "failed"
                                    ? "text-rose-300"
                                    : sp.status === "running"
                                      ? "text-amber-200"
                                      : "text-[#9ea4b0]"
                                )}
                              >
                                {sp.detail}
                              </span>

                              {isExpanded && (
                                <div className="mt-1 p-3.5 rw-squircle-control bg-[#0d0e12] border border-[#22252f] flex flex-col gap-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-mono text-[#7c8290]">
                                      {tf("Step logs ({count})", "Log step ({count})", {
                                        count: logLines.length,
                                      })}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => copyText(`span-${sp.id}`, fullLogDump)}
                                      className="h-[26px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#2b2e3a] hover:border-[#3c4150] text-[11px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      {copiedId === `span-${sp.id}` ? (
                                        <Check className="w-3 h-3 text-emerald-400" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                      <span>
                                        {copiedId === `span-${sp.id}`
                                          ? tr("Copied", "Copiato")
                                          : tr("Copy log", "Copia log")}
                                      </span>
                                    </button>
                                  </div>

                                  {sp.error && (
                                    <div className="px-2.5 py-2 rw-squircle-control bg-rose-500/10 border border-rose-500/25 font-mono text-[11.5px] text-rose-200 break-words">
                                      {sp.error}
                                    </div>
                                  )}

                                  <div className="flex flex-col gap-1 font-mono text-[11.5px] text-[#c7cdd9]">
                                    {logLines.map((line, lineIdx) => (
                                      <div key={lineIdx} className="leading-relaxed break-words">
                                        {line}
                                      </div>
                                    ))}
                                  </div>

                                  {hasOutput && (
                                    <pre className="p-2.5 rw-squircle-control bg-[#121318] border border-[#1f222c] font-mono text-[11px] text-[#9aa2b1] max-h-60 overflow-auto chrono-rework-scroll">
                                      {formatStepOutputJson(sp.output)}
                                    </pre>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rw-squircle-tray p-6 text-[12.5px] text-[#9ea4b0]">
                      {tr(
                        "Select a run in the list on the left to inspect its details.",
                        "Seleziona una run nella lista a sinistra per ispezionarne i dettagli."
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: FULL CUSTOM NODES, CUSTOM TOOLS & LOGOS GUIDE */}
        {tab === "guide" && (
          <div className="flex flex-col gap-6 w-full max-w-[1260px]">
            {/* Custom Node / Custom Tool Architecture Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rw-squircle-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#f1f3f5]">
                  <Layers className="w-4 h-4 text-[#d4d8e0]" />
                  <span>{tr("1. Custom Tools & Custom Logos", "1. Custom Tool e Loghi Custom")}</span>
                </div>
                <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
                  {tr(
                    "Open Configure on Custom Tool Builder (or any plugin), set Base URL, Auth header name, and upload a custom PNG/WebP/SVG logo to chrono-media. The logo appears on every workflow card and trace.",
                    "Apri Configura su Custom Tool Builder (o su qualsiasi plugin), imposta Base URL, nome header Auth e carica un logo personalizzato PNG/WebP/SVG verso chrono-media. Il logo appare su ogni card workflow e traccia."
                  )}
                </p>
              </div>

              <div className="rw-squircle-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#f1f3f5]">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>{tr("2. Webhook Security & HMAC", "2. Sicurezza Webhook e HMAC")}</span>
                </div>
                <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
                  {tr(
                    "Each Node with a webhook trigger exposes a dedicated endpoint with a unique Bearer Token and X-Chrono-Signature HMAC SHA-256 signing on outbound calls, protecting internal endpoints from SSRF access.",
                    "Ogni Node con trigger webhook espone un endpoint dedicato con Bearer Token univoco e firma X-Chrono-Signature in HMAC SHA-256 sulle chiamate in uscita, proteggendo gli endpoint interni da accessi SSRF."
                  )}
                </p>
              </div>

              <div className="rw-squircle-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#f1f3f5]">
                  <Code2 className="w-4 h-4 text-amber-300" />
                  <span>{tr("3. Dynamic Variables in Steps", "3. Variabili dinamiche negli step")}</span>
                </div>
                <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
                  {tr(
                    "In any parameter use {{field}} syntax to interpolate trigger data or previous step outputs: {{issue.identifier}}, {{project.name}}, {{steps.ai.unitPrice}}, {{payload.text}}.",
                    "In qualsiasi parametro usa sintassi {{campo}} per interpolare il trigger o gli output precedenti: {{issue.identifier}}, {{project.name}}, {{steps.ai.unitPrice}}, {{payload.text}}."
                  )}
                </p>
              </div>

              <div className="rw-squircle-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#f1f3f5]">
                  <FileJson className="w-4 h-4 text-sky-300" />
                  <span>{tr("4. Export & Import Workflows", "4. Esporta e importa workflow")}</span>
                </div>
                <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
                  {tr(
                    "Open Code from the builder and download the versioned JSON. You can import multiple files together, an array, or a chrono.workflows bundle. Project and connection references are verified in the current workspace.",
                    "Dal builder apri Code e scarica il JSON versionato. Puoi importare più file insieme oppure un array o un bundle chrono.workflows, i riferimenti a progetti e connessioni vengono verificati nel workspace corrente."
                  )}
                </p>
              </div>
            </div>

            {/* Sample cURL Block */}
            <div className="rw-squircle-tray p-4 bg-[#14151a] border border-[#262932] flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#f1f3f5]">
                  <Webhook className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {tr(
                      "External invocation example for Custom Node Webhook",
                      "Esempio invocazione esterna verso Custom Node Webhook"
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText("curl", sampleCurlCommand)}
                  className="h-[26px] px-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#262933] border border-[#323642] text-[11px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === "curl" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>
                    {copiedId === "curl" ? tr("Copied", "Copiato") : tr("Copy command", "Copia comando")}
                  </span>
                </button>
              </div>
              <pre className="p-3 rw-squircle-control bg-[#0d0e12] text-[11.5px] font-mono text-[#d4d8e0] overflow-x-auto chrono-rework-scroll leading-relaxed">
                {sampleCurlCommand}
              </pre>
            </div>

            {/* Complete Searchable Tool, Trigger & Action Catalog */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#9ea4b0]" />
                  <h2 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
                    {tf("Full list of tools, triggers, and actions ({count})", "Lista completa strumenti, trigger e azioni ({count})", {
                      count: filteredCatalog.length,
                    })}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {GUIDE_CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setGuideCat(c)}
                        className={cn(
                          "h-[25px] px-2.5 rw-squircle-control text-[11px] cursor-pointer border transition-colors",
                          guideCat === c
                            ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10] font-semibold"
                            : "bg-[#17191f] border-[#262932] text-[#9ea4b0] hover:text-[#f1f3f5]"
                        )}
                      >
                        {getCategoryLabel(c)}
                      </button>
                    ))}
                  </div>

                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={guideQuery}
                      onChange={(e) => setGuideQuery(e.target.value)}
                      placeholder={tr("Filter tool, trigger, or action...", "Filtra tool, trigger o azione...")}
                      className="h-[28px] w-56 pl-7 pr-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                    />
                  </div>
                </div>
              </div>

              {filteredCatalog.length === 0 ? (
                <div className="rw-squircle-tray p-6 text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "No matching tools in the active catalog.",
                    "Nessuno strumento corrispondente nel catalogo attivo."
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredCatalog.map((tool) => (
                    <div
                      key={tool.id}
                      className="rw-squircle-card p-4 sm:p-5 flex flex-col gap-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <NodeProviderBadge
                            provider={tool.id}
                            customLogoUrl={customLogoByProvider.get(tool.id) || null}
                            size="md"
                          />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-semibold text-[#f1f3f5]">
                                {tool.name}
                              </span>
                              <code className="text-[11px] font-mono text-[#6c727f]">
                                {tool.id}
                              </code>
                            </div>
                            <span className="text-[12px] text-[#9ea4b0]">{tool.description}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onConnectPlugin(tool.id)}
                          className="h-[28px] px-3 rw-squircle-control bg-[#17191f] border border-[#2d303c] hover:border-[#43485a] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <ImageIcon className="w-3 h-3" />
                          <span>{tr("Connect / Custom logo", "Connetti / Logo custom")}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {/* Triggers list */}
                        <div className="rw-squircle-tray p-3 bg-[#14151a] border border-[#22252f] flex flex-col gap-2">
                          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#d4d8e0]">
                            <Zap className="w-3.5 h-3.5 text-amber-300" />
                            <span>{tf("Triggers ({count})", "Trigger ({count})", { count: tool.triggers.length })}</span>
                          </div>
                          {tool.triggers.length === 0 ? (
                            <span className="text-[11.5px] text-[#6c727f]">
                              {tr(
                                "Tool primarily used as an outbound action.",
                                "Strumento usato principalmente come azione in uscita."
                              )}
                            </span>
                          ) : (
                            <div className="flex flex-col gap-2">
                              {tool.triggers.map((trig) => {
                                const sampleKey = `${tool.id}:${trig.id}`;
                                const openSample = expandedSampleId === sampleKey;
                                return (
                                  <div
                                    key={trig.id}
                                    className="px-2.5 py-2 rw-squircle-control bg-[#181a21] border border-[#262932] flex flex-col gap-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[12px] font-medium text-[#f1f3f5]">
                                        {trig.label}
                                      </span>
                                      <code className="text-[10.5px] font-mono text-[#9ea4b0]">
                                        {trig.id}
                                      </code>
                                    </div>
                                    <span className="text-[11.5px] text-[#9ea4b0]">
                                      {trig.description}
                                    </span>
                                    <div className="flex items-center gap-2 pt-0.5">
                                      {trig.inboundWebhook && (
                                        <span className="text-[10.5px] font-mono text-amber-300">
                                          Inbound Webhook
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedSampleId(openSample ? null : sampleKey)
                                        }
                                        className="text-[11px] text-[#d4d8e0] hover:text-white underline underline-offset-2 cursor-pointer"
                                      >
                                        {openSample
                                          ? tr("Hide JSON payload", "Nascondi payload JSON")
                                          : tr("View sample payload", "Vedi payload esempio")}
                                      </button>
                                    </div>
                                    {openSample && (
                                      <pre className="mt-1 p-2 rw-squircle-control bg-[#0d0e12] text-[10.5px] font-mono text-[#d4d8e0] overflow-x-auto">
                                        {JSON.stringify(trig.samplePayload, null, 2)}
                                      </pre>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Actions list */}
                        <div className="rw-squircle-tray p-3 bg-[#14151a] border border-[#22252f] flex flex-col gap-2">
                          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#d4d8e0]">
                            <Workflow className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{tf("Actions ({count})", "Azioni ({count})", { count: tool.actions.length })}</span>
                          </div>
                          <div className="flex flex-col gap-2">
                            {tool.actions.map((act) => (
                              <div
                                key={act.id}
                                className="px-2.5 py-2 rw-squircle-control bg-[#181a21] border border-[#262932] flex flex-col gap-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[12px] font-medium text-[#f1f3f5]">
                                    {act.label}
                                  </span>
                                  <code className="text-[10.5px] font-mono text-[#9ea4b0]">
                                    {act.id}
                                  </code>
                                </div>
                                <span className="text-[11.5px] text-[#9ea4b0]">
                                  {act.description}
                                </span>
                                {act.paramFields.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {act.paramFields.map((pf) => (
                                      <span
                                        key={pf.name}
                                        className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#121317] border border-[#262932] text-[10.5px] font-mono text-[#9ea4b0]"
                                      >
                                        {pf.name}
                                        {pf.required ? "*" : ""}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        </TabPanelTransition>
      </div>

      {/* Click-to-Inspect Workflow Detail Modal */}
      <DemoNodeDetailModal
        open={Boolean(detailNode)}
        node={detailNode}
        projects={projects}
        runs={runs}
        catalog={catalog}
        busyRun={Boolean(
          detailNode &&
            (runningNodeIds.includes(detailNode.id) || busyRunNodeId === detailNode.id)
        )}
        onClose={() => setDetailNodeId(null)}
        onTestRun={onTestRunNode}
        onEdit={onEditNode}
        onToggle={onToggleNode}
        onDelete={onDeleteNode}
      />

      <ConfirmDestructiveDialog
        open={Boolean(confirmDeleteConn)}
        title={tr("Delete this connection?", "Eliminare questa connessione?")}
        itemName={confirmDeleteConn?.name}
        itemMeta={
          confirmDeleteConn
            ? getProviderDisplayName(confirmDeleteConn.provider)
            : undefined
        }
        description={tr(
          "Saved credentials and setup will be deleted. Nodes using this connection will stop running until reconnected.",
          "Le credenziali salvate e la configurazione verranno eliminate. I Node che usano questa connessione si fermeranno finché non verrà ricollegata."
        )}
        confirmLabel={tr("Delete connection", "Elimina connessione")}
        busy={Boolean(confirmDeleteConn && deletingConnectionIds.has(confirmDeleteConn.id))}
        onCancel={() => {
          if (confirmDeleteConn && !deletingConnectionIds.has(confirmDeleteConn.id)) {
            setConfirmDeleteConn(null);
          }
        }}
        onConfirm={async () => {
          if (!confirmDeleteConn) return;
          const targetId = confirmDeleteConn.id;
          await handleDeleteConnectionClick(targetId);
          setConfirmDeleteConn(null);
        }}
      />
    </div>
  );
};
