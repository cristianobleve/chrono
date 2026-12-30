"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  Braces,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Download,
  Eye,
  FileJson,
  FolderOpen,
  Heading2,
  Italic,
  Link2,
  List,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  Webhook,
  Workflow,
} from "lucide-react";
import {
  fetchGoogleSheetsMetadata,
  openGoogleResourcePicker,
  type GoogleSheetTabInfo,
} from "@/lib/nodes/googlePickerClient";
import {
  escapeHtml,
  markdownToEmailHtml,
  markdownToTelegramHtml,
  sanitizeEmailHtml,
} from "@/lib/nodes/plugins/richText";
import type {
  NodeConditionOperator,
  NodeConnection,
  NodeProviderId,
  NodeStepCondition,
} from "@/types";
import type { NodePluginCatalogEntry } from "@/lib/nodes/types";
import { useTranslation } from "@/i18n";
import {
  sanitizeCondition,
  sanitizeStepSafetyConfig,
  sanitizeTriggerFilter,
} from "@/lib/nodes/safety";
import {
  buildAvailableVariablesForStep,
  type WorkflowVariableHint,
} from "@/lib/nodes/workflowVariables";
import type { DemoNodeItem, DemoProject } from "./demoData";
import { OFFLINE_FALLBACK_CATALOG } from "./DemoModals";
import { NodeProviderBadge, getProviderDisplayName } from "./NodeProviderIcon";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import {
  CompactDropdown,
  ConfirmDestructiveDialog,
  PlaneSectionHeadingTabs,
  TabPanelTransition,
  type CompactOption,
} from "./SaaSPrimitives";
import { cn } from "@/lib/utils";

export interface DemoWorkflowBuilderViewProps {
  mode: "create" | "edit";
  initialNode: DemoNodeItem | null;
  projects: DemoProject[];
  connections: NodeConnection[];
  catalog: NodePluginCatalogEntry[];
  workspaceId?: string | null;
  onBack: () => void;
  onSave: (draft: DemoNodeItem, isNew: boolean) => Promise<void> | void;
  onTestRun?: (nodeId: string) => Promise<void> | void;
  onOpenAddConnection?: (provider: NodeProviderId) => void;
  onNotify: (msg: string, tone?: "info" | "error") => void;
}

interface DraftStep {
  id: string;
  provider: NodeProviderId;
  actionId: string;
  connectionId: string | null;
  params: Record<string, string | number | boolean | null>;
  continueOnError?: boolean;
  retryCount?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  condition?: NodeStepCondition | null;
}

type TrFn = (enText: string, itText: string) => string;

function getConditionOperatorOptions(tr: TrFn): CompactOption[] {
  return [
    { value: "equals", label: tr("Equals", "Uguale a") },
    { value: "not_equals", label: tr("Not equals", "Diverso da") },
    { value: "contains", label: tr("Contains", "Contiene") },
    { value: "not_contains", label: tr("Does not contain", "Non contiene") },
    { value: "exists", label: tr("Exists / Not empty", "Esiste / Non vuoto") },
    { value: "not_exists", label: tr("Missing / Empty", "Assente / Vuoto") },
    { value: "gt", label: tr("Greater than (>)", "Maggiore di (>)") },
    { value: "lt", label: tr("Less than (<)", "Minore di (<)") },
  ];
}

function getRetryCountOptions(tr: TrFn): CompactOption[] {
  return [
    { value: "0", label: tr("No retries (0)", "Nessun retry (0)") },
    { value: "1", label: tr("1 automatic retry", "1 retry automatico") },
    { value: "2", label: tr("2 retries (backoff)", "2 retry (backoff)") },
    { value: "3", label: tr("3 retries (max)", "3 retry (max)") },
  ];
}

function getTimeoutOptions(tr: TrFn): CompactOption[] {
  return [
    { value: "5000", label: tr("5 seconds", "5 secondi") },
    { value: "15000", label: tr("15 seconds (default)", "15 secondi (default)") },
    { value: "30000", label: tr("30 seconds", "30 secondi") },
  ];
}

interface FocusedFieldCursor {
  fieldName: string;
  selectionStart: number | null;
  selectionEnd: number | null;
}

interface VariableSourceGroup {
  key: string;
  heading: string;
  detail?: string;
  items: WorkflowVariableHint[];
}

function getConnectionLogoUrl(conn?: NodeConnection | null): string | null {
  const raw = conn?.config?.customLogoUrl;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function getConnectionHintText(conn: NodeConnection): string | undefined {
  const ident =
    typeof conn.config?.identifier === "string" ? conn.config.identifier.trim() : "";
  if (ident && conn.credentialHint && ident !== conn.credentialHint) {
    return `${ident} - ${conn.credentialHint}`;
  }
  return ident || conn.credentialHint || undefined;
}

function buildDefaultParamsForAction(
  pluginList: NodePluginCatalogEntry[],
  provider: NodeProviderId,
  actionId: string
): Record<string, string | number | boolean | null> {
  const plugin = pluginList.find((item) => item.id === provider);
  const action =
    plugin?.actions.find((item) => item.id === actionId) || plugin?.actions[0];
  const out: Record<string, string | number | boolean | null> = {};
  for (const field of action?.paramFields || []) {
    if (field.defaultValue !== undefined) {
      out[field.name] = field.defaultValue;
    } else if (field.type === "boolean") {
      out[field.name] = false;
    } else {
      out[field.name] = "";
    }
  }
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readWorkflowParams(
  value: unknown
): Record<string, string | number | boolean | null> {
  if (!isRecord(value)) return {};
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, item] of Object.entries(value)) {
    if (
      item === null ||
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "boolean"
    ) {
      out[key] = item;
    }
  }
  return out;
}

function groupVariablesBySource(
  variables: WorkflowVariableHint[],
  tr: TrFn
): VariableSourceGroup[] {
  const groups = new Map<string, VariableSourceGroup>();

  for (const item of variables) {
    const rawSource = (item.sourceLabel || "Trigger").trim();
    let heading = "Trigger";
    let detail: string | undefined;

    const stepMatch = rawSource.match(/^(Step\s+\d+)\s*-\s*(.+)$/i);
    if (stepMatch) {
      heading = stepMatch[1];
      detail = stepMatch[2].trim();
    } else if (/^(Contesto Workspace|Workspace Context)$/i.test(rawSource)) {
      heading = "Workspace";
      detail = tr("Active context", "Contesto attivo");
    } else {
      const trigMatch = rawSource.match(/^Trigger\s*-\s*(.+)$/i);
      if (trigMatch) {
        heading = "Trigger";
        detail = trigMatch[1].trim();
      } else {
        const dashParts = rawSource.split(/\s+-\s+/);
        heading = "Trigger";
        detail = dashParts.join(", ");
      }
    }

    const groupKey = `${heading}:${detail || ""}`;
    const existing = groups.get(groupKey);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.set(groupKey, {
        key: groupKey,
        heading,
        detail,
        items: [item],
      });
    }
  }

  return Array.from(groups.values());
}

function isTextInsertableFieldType(type: string): boolean {
  return (
    type === "text" ||
    type === "textarea" ||
    type === "url" ||
    type === "number" ||
    type === "password"
  );
}

interface BlockVariableTrayProps {
  blockId: string;
  variables: WorkflowVariableHint[];
  targetHintLabel?: string | null;
  copiedTokenKey: string | null;
  actionFeedbackText: string | null;
  onSelectToken: (token: string) => void;
}

const BlockVariableTray: React.FC<BlockVariableTrayProps> = ({
  blockId,
  variables,
  targetHintLabel,
  copiedTokenKey,
  actionFeedbackText,
  onSelectToken,
}) => {
  const { tr, tf } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const grouped = useMemo(() => groupVariablesBySource(variables, tr), [variables, tr]);

  if (variables.length === 0) return null;

  return (
    <div
      data-open={expanded ? "true" : "false"}
      className="t-acc rw-squircle-control bg-[#111216] border border-[#22252f] flex flex-col"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Braces className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
          <span className="text-[12px] font-medium text-[#d4d8e0]">
            {tr("Available indices", "Indici disponibili")}
          </span>
          <span className="px-1.5 py-0.5 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[10.5px] font-mono tabular-nums text-[#8a909e]">
            {variables.length}
          </span>
          {expanded && targetHintLabel && (
            <span className="text-[11px] text-[#7c8290] truncate">
              {tf("Active field: {label}", "Campo attivo: {label}", { label: targetHintLabel })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {actionFeedbackText && (
            <span
              role="status"
              aria-live="polite"
              className="text-[11px] font-medium text-emerald-300"
            >
              {actionFeedbackText}
            </span>
          )}
          <span className="t-acc-chevron text-[#8a909e]">
            <ChevronDown className="w-3.5 h-3.5" />
          </span>
        </div>
      </button>

      <div className="t-acc-panel">
        <div className="t-acc-panel-inner">
          <div className="px-3.5 pb-3 pt-1 flex flex-col gap-2 max-h-52 overflow-y-auto chrono-rework-scroll">
            {grouped.map((group) => (
              <div key={group.key} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[11px] font-semibold text-[#f1f3f5]">
                    {group.heading}
                  </span>
                  {group.detail && (
                    <span className="text-[11px] text-[#6c727f] truncate">
                      {group.detail}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const key = `${blockId}:${item.token}`;
                    const isJustPicked = copiedTokenKey === key;
                    const titleText = item.sample
                      ? tf("{label} (e.g. {sample})", "{label} (es. {sample})", {
                          label: item.label,
                          sample: item.sample,
                        })
                      : item.label;

                    return (
                      <button
                        key={item.token}
                        type="button"
                        title={titleText}
                        onMouseDown={(e) => {
                          e.preventDefault();
                        }}
                        onClick={() => onSelectToken(item.token)}
                        className={cn(
                          "h-[26px] px-2.5 rw-squircle-badge-sm border text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none",
                          isJustPicked
                            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                            : "bg-[#17191f] border-[#262932] hover:border-[#3e4352] hover:bg-[#1e2129] text-[#d4d8e0] hover:text-white"
                        )}
                      >
                        {isJustPicked && (
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        )}
                        <span>{item.token}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DemoWorkflowBuilderView: React.FC<DemoWorkflowBuilderViewProps> = ({
  mode,
  initialNode,
  projects,
  connections,
  catalog,
  workspaceId = null,
  onBack,
  onSave,
  onTestRun,
  onOpenAddConnection,
  onNotify,
}) => {
  const { tr, tf } = useTranslation();
  const formIdPrefix = useId();
  const conditionOperatorOptions = useMemo(() => getConditionOperatorOptions(tr), [tr]);
  const retryCountOptions = useMemo(() => getRetryCountOptions(tr), [tr]);
  const timeoutOptions = useMemo(() => getTimeoutOptions(tr), [tr]);
  const effectiveCatalog = useMemo(
    () => (catalog.length > 0 ? catalog : OFFLINE_FALLBACK_CATALOG),
    [catalog]
  );

  const triggerProviders = useMemo(
    () => effectiveCatalog.filter((plugin) => plugin.triggers.length > 0),
    [effectiveCatalog]
  );
  const actionProviders = useMemo(
    () => effectiveCatalog.filter((plugin) => plugin.actions.length > 0),
    [effectiveCatalog]
  );

  const [builderTab, setBuilderTab] = useState<"visual" | "code">("visual");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [projectScope, setProjectScope] = useState<string>("all");
  const [triggerProvider, setTriggerProvider] = useState<NodeProviderId>("chrono");
  const [triggerEvent, setTriggerEvent] = useState("issue.completed");
  const [triggerConnectionId, setTriggerConnectionId] = useState<string | null>(null);
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);

  const [jsonText, setJsonText] = useState("");
  const [jsonDirty, setJsonDirty] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const [copiedTokenKey, setCopiedTokenKey] = useState<string | null>(null);
  const [blockFeedback, setBlockFeedback] = useState<{
    blockId: string;
    message: string;
  } | null>(null);
  const [copiedInboundUrl, setCopiedInboundUrl] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [activeFieldByStep, setActiveFieldByStep] = useState<Record<string, string>>({});
  const [quickAddProvider, setQuickAddProvider] = useState<NodeProviderId>("discord");
  const [previewFieldKeys, setPreviewFieldKeys] = useState<Record<string, boolean>>({});
  const [builderPickerKey, setBuilderPickerKey] = useState<string | null>(null);
  const [sheetTabsByStep, setSheetTabsByStep] = useState<
    Record<string, { title?: string; tabs: GoogleSheetTabInfo[] }>
  >({});
  const [loadingTabsStepKey, setLoadingTabsStepKey] = useState<string | null>(null);
  const [triggerFilterField, setTriggerFilterField] = useState("");
  const [triggerFilterOperator, setTriggerFilterOperator] =
    useState<NodeConditionOperator>("contains");
  const [triggerFilterValue, setTriggerFilterValue] = useState("");
  const [triggerFilterOpen, setTriggerFilterOpen] = useState(false);
  const [openSafetyByStep, setOpenSafetyByStep] = useState<Record<string, boolean>>({});

  const hydratedKeyRef = useRef<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const lastFocusedByStepRef = useRef<Record<string, FocusedFieldCursor>>({});
  const pendingConnBindRef = useRef<{
    target: { kind: "trigger" } | { kind: "step"; stepId: string };
    provider: NodeProviderId;
    knownIds: Set<string>;
  } | null>(null);

  const hydrationKey = `${mode}:${initialNode?.id || "new"}:${initialNode ? "loaded" : "empty"}`;

  useEffect(() => {
    if (hydratedKeyRef.current === hydrationKey) return;
    hydratedKeyRef.current = hydrationKey;

    setBuilderTab("visual");
    setBuilderError(null);
    setJsonDirty(false);
    setJsonError(null);
    setActiveFieldByStep({});
    lastFocusedByStepRef.current = {};

    if (mode === "edit" && initialNode) {
      setName(initialNode.name);
      setDescription(initialNode.description || "");
      setEnabled(initialNode.enabled);
      setProjectScope(initialNode.projectId || "all");
      setTriggerProvider(initialNode.triggerProvider);
      setTriggerEvent(initialNode.triggerEvent);
      setTriggerConnectionId(initialNode.triggerConnectionId || null);
      const parsedTriggerFilter = sanitizeTriggerFilter(initialNode.triggerConfig);
      setTriggerFilterField(parsedTriggerFilter?.field || "");
      setTriggerFilterOperator(parsedTriggerFilter?.operator || "contains");
      setTriggerFilterValue(
        parsedTriggerFilter?.value !== undefined && parsedTriggerFilter?.value !== null
          ? String(parsedTriggerFilter.value)
          : ""
      );
      setTriggerFilterOpen(Boolean(parsedTriggerFilter));
      setSteps(
        initialNode.steps.length > 0
          ? initialNode.steps.map((st, idx) => {
              const safety = sanitizeStepSafetyConfig(st);
              return {
                id: st.id || `step-${idx + 1}`,
                provider: st.provider,
                actionId: st.action,
                connectionId: st.connectionId || null,
                params: {
                  ...buildDefaultParamsForAction(effectiveCatalog, st.provider, st.action),
                  ...(st.params || {}),
                },
                continueOnError: safety.continueOnError,
                retryCount: safety.retryCount,
                retryDelayMs: safety.retryDelayMs,
                timeoutMs: safety.timeoutMs,
                condition: safety.condition,
              };
            })
          : [
              {
                id: `step-${Date.now()}`,
                provider: "discord",
                actionId: "send_webhook_message",
                connectionId:
                  connections.find(
                    (c) => c.provider === "discord" && c.status === "active"
                  )?.id || null,
                params: buildDefaultParamsForAction(
                  effectiveCatalog,
                  "discord",
                  "send_webhook_message"
                ),
              },
            ]
      );
      return;
    }

    if (mode === "create") {
      const defaultTriggerProv = (triggerProviders[0]?.id || "chrono") as NodeProviderId;
      const defaultTriggerEv =
        triggerProviders[0]?.triggers[0]?.id || "issue.completed";
      const defaultActionProv = (
        actionProviders.find((p) => p.id === "discord")?.id ||
        actionProviders[0]?.id ||
        "discord"
      ) as NodeProviderId;
      const defaultActionDef =
        actionProviders.find((p) => p.id === defaultActionProv)?.actions[0] ||
        actionProviders[0]?.actions[0];

      setName("");
      setDescription("");
      setEnabled(true);
      setProjectScope("all");
      setTriggerProvider(defaultTriggerProv);
      setTriggerEvent(defaultTriggerEv);
      setTriggerFilterField("");
      setTriggerFilterOperator("contains");
      setTriggerFilterValue("");
      setTriggerFilterOpen(false);
      setOpenSafetyByStep({});
      setTriggerConnectionId(
        connections.find(
          (c) => c.provider === defaultTriggerProv && c.status === "active"
        )?.id || null
      );
      setSteps([
        {
          id: `step-${Date.now()}`,
          provider: defaultActionProv,
          actionId: defaultActionDef?.id || "send_webhook_message",
          connectionId:
            connections.find(
              (c) => c.provider === defaultActionProv && c.status === "active"
            )?.id || null,
          params: buildDefaultParamsForAction(
            effectiveCatalog,
            defaultActionProv,
            defaultActionDef?.id || ""
          ),
        },
      ]);
    }
  }, [
    hydrationKey,
    mode,
    initialNode,
    effectiveCatalog,
    connections,
    triggerProviders,
    actionProviders,
  ]);

  useEffect(() => {
    const pending = pendingConnBindRef.current;
    if (!pending) return;
    const newlyAdded = connections.find(
      (c) => c.provider === pending.provider && !pending.knownIds.has(c.id)
    );
    if (!newlyAdded) return;

    if (pending.target.kind === "trigger") {
      setTriggerConnectionId(newlyAdded.id);
    } else {
      const stepId = pending.target.stepId;
      setSteps((prev) =>
        prev.map((s) => (s.id === stepId ? { ...s, connectionId: newlyAdded.id } : s))
      );
    }
    pendingConnBindRef.current = null;
  }, [connections]);

  const projectOptions = useMemo<CompactOption[]>(
    () => [
      { value: "all", label: tr("All projects", "Tutti i progetti") },
      ...projects.map((p) => ({
        value: p.id,
        label: `${p.identifier} ${p.name}`,
        icon: (
          <ProjectSquircleBadge
            iconKey={p.iconKey}
            icon={p.icon}
            iconBg={p.iconBg}
            iconColor={p.iconColor}
            name={p.name}
            size="xs"
          />
        ),
      })),
    ],
    [projects, tr]
  );

  const triggerMeta =
    effectiveCatalog.find((p) => p.id === triggerProvider) ||
    triggerProviders[0] ||
    effectiveCatalog[0];
  const triggerEventMeta =
    triggerMeta?.triggers.find((t) => t.id === triggerEvent) || triggerMeta?.triggers[0];

  const triggerProviderOptions = useMemo<CompactOption[]>(() => {
    const base = triggerProviders.map((tp) => ({
      value: tp.id,
      label: tp.name,
      icon: <NodeProviderBadge provider={tp.id} size="xs" />,
    }));
    if (!base.some((o) => o.value === triggerProvider)) {
      base.unshift({
        value: triggerProvider,
        label: getProviderDisplayName(triggerProvider),
        icon: <NodeProviderBadge provider={triggerProvider} size="xs" />,
      });
    }
    return base;
  }, [triggerProviders, triggerProvider]);

  const triggerEventOptions = useMemo<CompactOption[]>(() => {
    const base = (triggerMeta?.triggers || []).map((ev) => ({
      value: ev.id,
      label: ev.label,
      hint: ev.id,
    }));
    if (triggerEvent && !base.some((o) => o.value === triggerEvent)) {
      base.unshift({
        value: triggerEvent,
        label: initialNode?.triggerLabel || triggerEvent,
        hint: triggerEvent,
      });
    }
    return base;
  }, [triggerMeta, triggerEvent, initialNode?.triggerLabel]);

  const triggerMatchingConns = useMemo(
    () => connections.filter((c) => c.provider === triggerProvider),
    [connections, triggerProvider]
  );

  const triggerConnOptions = useMemo<CompactOption[]>(() => {
    const opts: CompactOption[] = [
      { value: "__none__", label: tr("Automatic / Generic Webhook", "Automatica / Webhook generico") },
      ...triggerMatchingConns.map((c) => ({
        value: c.id,
        label: c.name,
        icon: (
          <NodeProviderBadge
            provider={c.provider}
            customLogoUrl={getConnectionLogoUrl(c)}
            size="xs"
          />
        ),
        hint: getConnectionHintText(c),
      })),
    ];
    if (onOpenAddConnection) {
      opts.push({
        value: "__add_setup__",
        label: tr("+ Configure setup", "+ Configura setup"),
        icon: <Plus className="w-3.5 h-3.5" />,
      });
    }
    return opts;
  }, [triggerMatchingConns, onOpenAddConnection, tr]);

  const selectedTriggerConn = useMemo(
    () =>
      triggerConnectionId
        ? connections.find((c) => c.id === triggerConnectionId) || null
        : null,
    [connections, triggerConnectionId]
  );

  const variableStepsInput = useMemo(
    () =>
      steps.map((s) => ({
        provider: s.provider,
        action: s.actionId,
        actionId: s.actionId,
        params: s.params,
      })),
    [steps]
  );

  const triggerVariables = useMemo(
    () =>
      buildAvailableVariablesForStep({
        catalog: effectiveCatalog,
        triggerProvider,
        triggerEvent,
        steps: variableStepsInput,
        targetStepIndex: 0,
      }),
    [effectiveCatalog, triggerProvider, triggerEvent, variableStepsInput]
  );

  const workflowCode = useMemo(
    () => {
      const activeTriggerFilter = sanitizeCondition({
        field: triggerFilterField,
        operator: triggerFilterOperator,
        value: triggerFilterValue,
      });
      return JSON.stringify(
        {
          format: "chrono.workflow",
          version: 1,
          workflow: {
            name: name.trim(),
            description: description.trim(),
            enabled,
            projectId: projectScope === "all" ? null : projectScope,
            trigger: {
              provider: triggerProvider,
              event: triggerEvent,
              label: triggerEventMeta?.label || triggerEvent,
              connectionId: triggerConnectionId,
              connectionName:
                connections.find((c) => c.id === triggerConnectionId)?.name || null,
              ...(activeTriggerFilter ? { filter: activeTriggerFilter } : {}),
            },
            steps: steps.map((step) => {
              const safety = sanitizeStepSafetyConfig(step);
              return {
                id: step.id,
                provider: step.provider,
                action: step.actionId,
                label:
                  effectiveCatalog
                    .find((plugin) => plugin.id === step.provider)
                    ?.actions.find((action) => action.id === step.actionId)?.label ||
                  step.actionId,
                connectionId: step.connectionId,
                connectionName:
                  connections.find((c) => c.id === step.connectionId)?.name || null,
                ...(safety.continueOnError ? { continueOnError: true } : {}),
                ...(safety.retryCount > 0 ? { retryCount: safety.retryCount } : {}),
                ...(safety.retryCount > 0 ? { retryDelayMs: safety.retryDelayMs } : {}),
                ...(safety.timeoutMs !== 15000 ? { timeoutMs: safety.timeoutMs } : {}),
                ...(safety.condition ? { condition: safety.condition } : {}),
                params: step.params,
              };
            }),
          },
        },
        null,
        2
      );
    },
    [
      name,
      description,
      enabled,
      projectScope,
      triggerProvider,
      triggerEvent,
      triggerEventMeta?.label,
      triggerConnectionId,
      triggerFilterField,
      triggerFilterOperator,
      triggerFilterValue,
      connections,
      steps,
      effectiveCatalog,
    ]
  );

  useEffect(() => {
    if (!jsonDirty) {
      setJsonText(workflowCode);
    }
  }, [workflowCode, jsonDirty]);

  const requestAddConnection = (
    target: { kind: "trigger" } | { kind: "step"; stepId: string },
    provider: NodeProviderId
  ) => {
    pendingConnBindRef.current = {
      target,
      provider,
      knownIds: new Set(
        connections.filter((c) => c.provider === provider).map((c) => c.id)
      ),
    };
    onOpenAddConnection?.(provider);
  };

  const applyWorkflowJson = (rawJson: string): boolean => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson) as unknown;
    } catch {
      setJsonError(
        tr(
          "Invalid JSON syntax. Fix the structure before applying.",
          "Sintassi JSON non valida. Correggi la struttura prima di applicare."
        )
      );
      return false;
    }

    if (!isRecord(parsed)) {
      setJsonError(tr("JSON payload must be an object.", "Il payload JSON deve essere un oggetto."));
      return false;
    }
    if (parsed.format && parsed.format !== "chrono.workflow") {
      setJsonError(
        tr(
          "Unsupported format. Expected chrono.workflow.",
          "Formato non supportato. Atteso chrono.workflow."
        )
      );
      return false;
    }
    if (parsed.version !== undefined && parsed.version !== 1) {
      setJsonError(
        tr("Unsupported version. Use version: 1.", "Versione non supportata. Usa version: 1.")
      );
      return false;
    }

    const source = isRecord(parsed.workflow) ? parsed.workflow : parsed;
    const nextName = readOptionalString(source.name) ?? "";
    const nextDescription = readOptionalString(source.description) ?? "";
    const nextEnabled =
      typeof source.enabled === "boolean" ? source.enabled : enabled;

    const rawProjectId = readOptionalString(source.projectId);
    const matchedProject = rawProjectId
      ? projects.find(
          (p) =>
            p.id === rawProjectId ||
            p.identifier.toLowerCase() === rawProjectId.toLowerCase() ||
            p.slug?.toLowerCase() === rawProjectId.toLowerCase()
        )
      : null;

    const rawTrigger = isRecord(source.trigger) ? source.trigger : source;
    const trigProvId =
      (readOptionalString(rawTrigger.provider) ||
        readOptionalString(source.triggerProvider)) as NodeProviderId | null;
    const trigProvMeta = trigProvId
      ? effectiveCatalog.find((p) => p.id === trigProvId)
      : null;
    const trigEvId =
      readOptionalString(rawTrigger.event) ||
      readOptionalString(source.triggerEvent);
    const trigEvMeta = trigProvMeta?.triggers.find((t) => t.id === trigEvId);

    if (!trigProvMeta || !trigEvId || !trigEvMeta) {
      setJsonError(
        tr(
          "Unknown trigger or not found in active catalog.",
          "Trigger sconosciuto o non presente nel catalogo attivo."
        )
      );
      return false;
    }

    const rawSteps = Array.isArray(source.steps) ? source.steps : [];
    if (rawSteps.length === 0) {
      setJsonError(
        tr(
          "The workflow must contain at least one block in steps.",
          "Il workflow deve contenere almeno un blocco in steps."
        )
      );
      return false;
    }

    const resolveConn = (
      prov: NodeProviderId,
      connIdRaw: unknown,
      connNameRaw: unknown
    ): string | null => {
      const connId = readOptionalString(connIdRaw);
      const connName = readOptionalString(connNameRaw);
      const found =
        connections.find((c) => c.provider === prov && c.id === connId) ||
        connections.find((c) => c.provider === prov && c.name === connName) ||
        null;
      return found?.id || null;
    };

    const nextSteps: DraftStep[] = [];
    for (let i = 0; i < rawSteps.length; i += 1) {
      const item = rawSteps[i];
      if (!isRecord(item)) {
        setJsonError(
          tf("Step {index} is not a valid JSON object.", "Lo step {index} non è un oggetto JSON valido.", {
            index: i + 1,
          })
        );
        return false;
      }
      const provId = readOptionalString(item.provider) as NodeProviderId | null;
      const provMeta = provId
        ? effectiveCatalog.find((p) => p.id === provId)
        : null;
      const actId =
        readOptionalString(item.action) || readOptionalString(item.actionId);
      const actMeta = provMeta?.actions.find((a) => a.id === actId);

      if (!provMeta || !actId || !actMeta) {
        setJsonError(
          tf(
            "Step {index} contains an unknown provider or action.",
            "Lo step {index} contiene un provider o una operazione sconosciuta.",
            { index: i + 1 }
          )
        );
        return false;
      }

      const rawId = readOptionalString(item.id);
      const params = {
        ...buildDefaultParamsForAction(effectiveCatalog, provMeta.id, actMeta.id),
        ...readWorkflowParams(item.params),
      };
      const connId = resolveConn(provMeta.id, item.connectionId, item.connectionName);
      const safety = sanitizeStepSafetyConfig(item);

      nextSteps.push({
        id:
          rawId ||
          `step-${Date.now()}-${i}-${Math.random().toString(16).slice(2, 6)}`,
        provider: provMeta.id,
        actionId: actMeta.id,
        connectionId: connId,
        params,
        continueOnError: safety.continueOnError,
        retryCount: safety.retryCount,
        retryDelayMs: safety.retryDelayMs,
        timeoutMs: safety.timeoutMs,
        condition: safety.condition,
      });
    }

    const trigConnId = resolveConn(
      trigProvMeta.id,
      rawTrigger.connectionId ?? source.triggerConnectionId,
      rawTrigger.connectionName ?? source.triggerConnectionName
    );
    const parsedTrigFilter = sanitizeTriggerFilter(
      isRecord(rawTrigger.filter)
        ? { filter: rawTrigger.filter }
        : rawTrigger.triggerConfig ?? source.triggerConfig
    );

    setName(nextName);
    setDescription(nextDescription);
    setEnabled(nextEnabled);
    setProjectScope(matchedProject ? matchedProject.id : "all");
    setTriggerProvider(trigProvMeta.id);
    setTriggerEvent(trigEvMeta.id);
    setTriggerConnectionId(trigConnId);
    setTriggerFilterField(parsedTrigFilter?.field || "");
    setTriggerFilterOperator(parsedTrigFilter?.operator || "contains");
    setTriggerFilterValue(
      parsedTrigFilter?.value !== undefined && parsedTrigFilter?.value !== null
        ? String(parsedTrigFilter.value)
        : ""
    );
    setTriggerFilterOpen(Boolean(parsedTrigFilter));
    setSteps(nextSteps);
    setJsonDirty(false);
    setJsonError(null);
    return true;
  };

  const handleTabChange = (nextTab: string) => {
    const target = nextTab === "code" ? "code" : "visual";
    if (target === builderTab) return;
    if (builderTab === "code" && jsonDirty) {
      const ok = applyWorkflowJson(jsonText);
      if (!ok) return;
    }
    if (target === "code") {
      setJsonText(workflowCode);
      setJsonDirty(false);
      setJsonError(null);
    }
    setBuilderTab(target);
  };

  const addStepWithAction = (provider: NodeProviderId, actionId?: string) => {
    const provDef =
      actionProviders.find((p) => p.id === provider) || actionProviders[0];
    const resolvedProvider = (provDef?.id || provider) as NodeProviderId;
    const resolvedAction =
      provDef?.actions.find((a) => a.id === actionId)?.id ||
      provDef?.actions[0]?.id ||
      actionId ||
      "";
    const autoConn =
      connections.find(
        (c) => c.provider === resolvedProvider && c.status === "active"
      )?.id || null;

    const newId = `step-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setSteps((prev) => [
      ...prev,
      {
        id: newId,
        provider: resolvedProvider,
        actionId: resolvedAction,
        connectionId: autoConn,
        params: buildDefaultParamsForAction(
          effectiveCatalog,
          resolvedProvider,
          resolvedAction
        ),
      },
    ]);
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(nextIdx, 0, moved);
      return next;
    });
  };

  const copyToClipboard = (text: string) => {
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  };

  const showBlockFeedback = (blockId: string, token: string, message: string) => {
    const key = `${blockId}:${token}`;
    setCopiedTokenKey(key);
    setBlockFeedback({ blockId, message });
    setTimeout(() => {
      setCopiedTokenKey((prev) => (prev === key ? null : prev));
      setBlockFeedback((prev) =>
        prev && prev.blockId === blockId && prev.message === message ? null : prev
      );
    }, 1500);
  };

  const handleSelectTriggerVariable = (token: string) => {
    copyToClipboard(token);
    showBlockFeedback("trigger", token, tr("Copied to clipboard", "Copiata negli appunti"));
  };

  const handleSelectStepVariable = (step: DraftStep, token: string) => {
    const stepProv =
      actionProviders.find((p) => p.id === step.provider) ||
      effectiveCatalog.find((p) => p.id === step.provider);
    const stepAct =
      stepProv?.actions.find((a) => a.id === step.actionId) || stepProv?.actions[0];
    const editableFields = (stepAct?.paramFields || []).filter((f) =>
      isTextInsertableFieldType(f.type)
    );

    const lastCursor = lastFocusedByStepRef.current[step.id];
    const validFocusedField = lastCursor
      ? editableFields.find((f) => f.name === lastCursor.fieldName)
      : undefined;
    const targetField =
      validFocusedField ||
      editableFields.find((f) => f.type === "textarea") ||
      editableFields[0];

    copyToClipboard(token);

    if (!targetField) {
      showBlockFeedback(step.id, token, tr("Copied to clipboard", "Copiata negli appunti"));
      return;
    }

    const fieldName = targetField.name;
    const currentValue = String(step.params[fieldName] ?? "");
    const el = fieldRefs.current[`${step.id}:${fieldName}`];

    let start = currentValue.length;
    let end = currentValue.length;

    if (lastCursor && lastCursor.fieldName === fieldName) {
      if (lastCursor.selectionStart !== null) {
        start = Math.max(0, Math.min(lastCursor.selectionStart, currentValue.length));
        end =
          lastCursor.selectionEnd !== null
            ? Math.max(start, Math.min(lastCursor.selectionEnd, currentValue.length))
            : start;
      }
    } else if (el && el.type !== "number") {
      try {
        if (typeof el.selectionStart === "number") {
          start = el.selectionStart;
          end =
            typeof el.selectionEnd === "number" ? el.selectionEnd : el.selectionStart;
        }
      } catch {
        start = currentValue.length;
        end = currentValue.length;
      }
    }

    const nextValue =
      currentValue.slice(0, start) + token + currentValue.slice(end);
    const nextCaret = start + token.length;

    setSteps((prev) =>
      prev.map((s) =>
        s.id === step.id
          ? { ...s, params: { ...s.params, [fieldName]: nextValue } }
          : s
      )
    );

    lastFocusedByStepRef.current[step.id] = {
      fieldName,
      selectionStart: nextCaret,
      selectionEnd: nextCaret,
    };
    setActiveFieldByStep((prev) => ({ ...prev, [step.id]: fieldName }));

    showBlockFeedback(
      step.id,
      token,
      tf("Inserted into {field}", "Inserita in {field}", { field: targetField.label })
    );

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const targetEl = fieldRefs.current[`${step.id}:${fieldName}`];
        if (!targetEl) return;
        targetEl.focus({ preventScroll: true });
        if (targetEl.type !== "number") {
          try {
            targetEl.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // Selection range unsupported on current input type
          }
        }
      });
    }
  };

  const trackFieldCursor = (
    stepId: string,
    fieldName: string,
    el: HTMLInputElement | HTMLTextAreaElement
  ) => {
    let selectionStart: number | null = null;
    let selectionEnd: number | null = null;
    if (el.type !== "number") {
      try {
        selectionStart = el.selectionStart;
        selectionEnd = el.selectionEnd;
      } catch {
        selectionStart = null;
        selectionEnd = null;
      }
    }
    lastFocusedByStepRef.current[stepId] = {
      fieldName,
      selectionStart,
      selectionEnd,
    };
    setActiveFieldByStep((prev) =>
      prev[stepId] === fieldName ? prev : { ...prev, [stepId]: fieldName }
    );
  };

  const getStepMarkupMode = (step: DraftStep): "markdown" | "html" | "slack" | "plain" => {
    if (step.provider === "slack") return "slack";
    const pm = String(step.params.parseMode || "");
    const fmt = String(step.params.format || "");
    if (pm === "HTML" || fmt === "html") return "html";
    if (pm === "markdown" || pm === "MarkdownV2" || fmt === "markdown") return "markdown";
    if (step.provider === "discord" || step.provider === "chrono") return "markdown";
    return "plain";
  };

  const applyTextareaFormat = (
    step: DraftStep,
    fieldName: string,
    kind: "bold" | "italic" | "code" | "heading" | "list" | "link"
  ) => {
    const modeKind = getStepMarkupMode(step);
    const key = `${step.id}:${fieldName}`;
    const el = fieldRefs.current[key];
    const cur = String(step.params[fieldName] ?? "");
    const last = lastFocusedByStepRef.current[step.id];
    let start = cur.length;
    let end = cur.length;

    if (el && el.type !== "number") {
      try {
        if (typeof el.selectionStart === "number") {
          start = el.selectionStart;
          end = typeof el.selectionEnd === "number" ? el.selectionEnd : start;
        }
      } catch {
        start = cur.length;
        end = cur.length;
      }
    } else if (last && last.fieldName === fieldName && last.selectionStart !== null) {
      start = Math.max(0, Math.min(last.selectionStart, cur.length));
      end =
        last.selectionEnd !== null
          ? Math.max(start, Math.min(last.selectionEnd, cur.length))
          : start;
    }

    const selected = cur.slice(start, end);
    let insert = "";
    let caretOffset = 0;

    if (kind === "bold") {
      const inner = selected || tr("text", "testo");
      if (modeKind === "html") {
        insert = `<b>${inner}</b>`;
        caretOffset = selected ? insert.length : 3 + inner.length;
      } else if (modeKind === "slack") {
        insert = `*${inner}*`;
        caretOffset = selected ? insert.length : 1 + inner.length;
      } else {
        insert = `**${inner}**`;
        caretOffset = selected ? insert.length : 2 + inner.length;
      }
    } else if (kind === "italic") {
      const inner = selected || tr("text", "testo");
      if (modeKind === "html") {
        insert = `<i>${inner}</i>`;
        caretOffset = selected ? insert.length : 3 + inner.length;
      } else if (modeKind === "slack") {
        insert = `_${inner}_`;
        caretOffset = selected ? insert.length : 1 + inner.length;
      } else {
        insert = `*${inner}*`;
        caretOffset = selected ? insert.length : 1 + inner.length;
      }
    } else if (kind === "code") {
      const inner = selected || tr("code", "codice");
      if (modeKind === "html") {
        insert = `<code>${inner}</code>`;
        caretOffset = selected ? insert.length : 6 + inner.length;
      } else {
        insert = `\`${inner}\``;
        caretOffset = selected ? insert.length : 1 + inner.length;
      }
    } else if (kind === "heading") {
      const inner = selected || tr("Heading", "Titolo");
      insert = modeKind === "html" ? `<h3>${inner}</h3>` : `## ${inner}`;
      caretOffset = insert.length;
    } else if (kind === "list") {
      const lines = (selected || tr("Item", "Elemento"))
        .split("\n")
        .map((l) => (modeKind === "html" ? `<li>${l}</li>` : `- ${l}`));
      insert = modeKind === "html" ? `<ul>\n${lines.join("\n")}\n</ul>` : lines.join("\n");
      caretOffset = insert.length;
    } else {
      const inner = selected || tr("Open details", "Apri dettaglio");
      insert =
        modeKind === "html"
          ? `<a href="https://chrono.cristianobleve.com">${inner}</a>`
          : modeKind === "slack"
            ? `<https://chrono.cristianobleve.com|${inner}>`
            : `[${inner}](https://chrono.cristianobleve.com)`;
      caretOffset = insert.length;
    }

    const nextValue = cur.slice(0, start) + insert + cur.slice(end);
    const nextCaret = start + caretOffset;

    setSteps((prev) =>
      prev.map((s) =>
        s.id === step.id
          ? { ...s, params: { ...s.params, [fieldName]: nextValue } }
          : s
      )
    );
    lastFocusedByStepRef.current[step.id] = {
      fieldName,
      selectionStart: nextCaret,
      selectionEnd: nextCaret,
    };
    setActiveFieldByStep((prev) => ({ ...prev, [step.id]: fieldName }));

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const targetEl = fieldRefs.current[key];
        if (!targetEl) return;
        targetEl.focus({ preventScroll: true });
        if (targetEl.type !== "number") {
          try {
            targetEl.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // Selection range unsupported
          }
        }
      });
    }
  };

  const downloadWorkflowCode = () => {
    const content = builderTab === "code" ? jsonText : workflowCode;
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const fileName =
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "workflow";
    link.href = url;
    link.download = `${fileName}.chrono.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setJsonText(text);
      setJsonDirty(true);
      const ok = applyWorkflowJson(text);
      if (ok) {
        onNotify(
          tf('File "{name}" imported into blocks.', 'File "{name}" importato nei blocchi.', {
            name: file.name,
          }),
          "info"
        );
      }
    } catch {
      setJsonError(
        tf("Unable to read file {name}.", "Impossibile leggere il file {name}.", {
          name: file.name,
        })
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (builderTab === "code" && jsonDirty) {
      const applied = applyWorkflowJson(jsonText);
      if (!applied) return;
    }

    if (!name.trim()) {
      setBuilderTab("visual");
      setBuilderError(
        tr("Enter a workflow name before saving.", "Inserisci un nome per il flusso prima di salvare.")
      );
      nameInputRef.current?.focus();
      return;
    }

    if (steps.length === 0) {
      setBuilderTab("visual");
      setBuilderError(tr("Add at least one action block.", "Aggiungi almeno un blocco operazione."));
      return;
    }

    for (let idx = 0; idx < steps.length; idx += 1) {
      const step = steps[idx];
      const action = effectiveCatalog
        .find((plugin) => plugin.id === step.provider)
        ?.actions.find((candidate) => candidate.id === step.actionId);
      const missingField = action?.paramFields.find((field) => {
        const value = step.params[field.name];
        return (
          field.required &&
          (value === undefined || value === null || String(value).trim() === "")
        );
      });
      if (missingField) {
        setBuilderTab("visual");
        setBuilderError(
          tf(
            'Complete the required field "{field}" in Step {index}.',
            'Completa il campo obbligatorio "{field}" nello Step {index}.',
            { field: missingField.label, index: idx + 1 }
          )
        );
        return;
      }
    }

    setBuilderError(null);
    setSubmitting(true);

    try {
      const findConnId = (
        prov: NodeProviderId,
        chosen?: string | null,
        requiresConn?: boolean
      ) => {
        if (chosen === "__none__") return null;
        if (chosen) return chosen;
        if (!requiresConn) return null;
        return (
          connections.find((c) => c.provider === prov && c.status === "active")
            ?.id || null
        );
      };

      const trigProvMeta = effectiveCatalog.find((p) => p.id === triggerProvider);
      const resolvedTrigConnId = findConnId(
        triggerProvider,
        triggerConnectionId,
        false
      );
      const resolvedTrigConn = resolvedTrigConnId
        ? connections.find((c) => c.id === resolvedTrigConnId)
        : connections.find(
            (c) => c.provider === triggerProvider && c.status === "active"
          );

      const cleanTriggerFilter = sanitizeCondition({
        field: triggerFilterField,
        operator: triggerFilterOperator,
        value: triggerFilterValue,
      });

      const payload: DemoNodeItem = {
        id:
          mode === "edit" && initialNode
            ? initialNode.id
            : `node-${Date.now()}`,
        name: name.trim(),
        description: description.trim() ? description.trim() : null,
        enabled,
        projectId: projectScope === "all" ? null : projectScope,
        triggerProvider,
        triggerEvent,
        triggerLabel: triggerEventMeta?.label || triggerEvent,
        triggerConnectionId:
          resolvedTrigConnId ||
          (trigProvMeta?.authType !== "none"
            ? resolvedTrigConn?.id || null
            : null),
        triggerConnectionName: resolvedTrigConn?.name || null,
        triggerCustomLogoUrl: getConnectionLogoUrl(resolvedTrigConn),
        triggerConfig: cleanTriggerFilter
          ? {
              filterField: cleanTriggerFilter.field,
              filterOperator: cleanTriggerFilter.operator,
              filterValue: cleanTriggerFilter.value ?? "",
            }
          : {},
        steps: steps.map((s) => {
          const stAct = effectiveCatalog
            .find((p) => p.id === s.provider)
            ?.actions.find((a) => a.id === s.actionId);
          const resolvedStepConnId = findConnId(
            s.provider,
            s.connectionId,
            Boolean(stAct?.requiresConnection)
          );
          const resolvedStepConn = resolvedStepConnId
            ? connections.find((c) => c.id === resolvedStepConnId)
            : undefined;
          const safety = sanitizeStepSafetyConfig(s);
          return {
            id: s.id,
            provider: s.provider,
            action: s.actionId,
            label: stAct?.label || s.actionId,
            connectionId: resolvedStepConnId,
            connectionName: resolvedStepConn?.name || null,
            customLogoUrl: getConnectionLogoUrl(resolvedStepConn),
            params: s.params,
            continueOnError: safety.continueOnError,
            retryCount: safety.retryCount,
            retryDelayMs: safety.retryDelayMs,
            timeoutMs: safety.timeoutMs,
            condition: safety.condition,
          };
        }),
        runCount: initialNode?.runCount || 0,
        avgDurationMs: initialNode?.avgDurationMs || 120,
        lastRun: initialNode?.lastRun || tr("Never run", "Mai eseguito"),
        inboundUrl: initialNode?.inboundUrl,
      };

      await onSave(payload, mode === "create");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : tr("Failed to save workflow.", "Salvataggio flusso non riuscito.");
      setBuilderError(msg);
      onNotify(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const [confirmRemoveStep, setConfirmRemoveStep] = useState<{
    id: string;
    label: string;
  } | null>(null);

  const handleTestRun = async () => {
    if (mode !== "edit" || !initialNode || !onTestRun) return;
    setTesting(true);
    try {
      await onTestRun(initialNode.id);
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : tr("Test execution failed.", "Esecuzione test non riuscita."),
        "error"
      );
    } finally {
      setTesting(false);
    }
  };

  const quickActionPresets = useMemo(() => {
    const candidates: Array<{
      provider: NodeProviderId;
      actionId: string;
      label: string;
    }> = [
      {
        provider: "discord",
        actionId: "send_webhook_message",
        label: "Discord",
      },
      {
        provider: "smtp",
        actionId: "send_email",
        label: "SMTP",
      },
      {
        provider: "chrono",
        actionId: "upsert_issue",
        label: tr("Chrono Issue", "Issue Chrono"),
      },
      {
        provider: "fatture_in_cloud",
        actionId: "create_delivery_note_draft",
        label: "Fatture in Cloud",
      },
      {
        provider: "custom_tool",
        actionId: "execute_custom_endpoint",
        label: "Custom Tool",
      },
    ];
    return candidates.filter((item) =>
      actionProviders.some(
        (p) =>
          p.id === item.provider &&
          p.actions.some((a) => a.id === item.actionId)
      )
    );
  }, [actionProviders, tr]);

  const quickProviderOptions = useMemo<CompactOption[]>(
    () =>
      actionProviders.map((ap) => ({
        value: ap.id,
        label: ap.name,
        icon: <NodeProviderBadge provider={ap.id} size="xs" />,
        hint: tf("{count} actions", "{count} azioni", { count: ap.actions.length }),
      })),
    [actionProviders, tf]
  );

  if (mode === "edit" && !initialNode) {
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="px-5 md:px-7 pt-2 pb-4 shrink-0">
          <div className="w-full max-w-[1160px]">
            <PlaneSectionHeadingTabs
              icon={<Workflow className="w-4 h-4" />}
              title={tr("Workflow", "Flusso")}
              tabs={[]}
              activeTab=""
              onChangeTab={() => {}}
              rightActions={
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[30px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#242730] text-[12px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{tr("Back to workflows", "Torna ai flussi")}</span>
                </button>
              }
            />
          </div>
        </div>
        <div className="px-5 md:px-7 pb-10">
          <div className="w-full max-w-[760px] rw-squircle-card bg-[#14151a] p-6 flex flex-col items-start gap-3">
            <h3 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
              {tr("Workflow not available", "Flusso non disponibile")}
            </h3>
            <p className="text-[12.5px] text-[#9ea4b0]">
              {tr(
                "The requested workflow is not in the active workspace or is still loading.",
                "Il flusso richiesto non risulta nel workspace attivo oppure il caricamento è ancora in corso."
              )}
            </p>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{tr("Back to workflows", "Torna ai flussi")}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top Heading + Tabs + Primary Actions (Zero horizontal border bars) */}
      <div className="px-5 md:px-7 pt-2 pb-3 shrink-0">
        <div className="w-full max-w-[1160px] flex flex-col gap-3">
          <PlaneSectionHeadingTabs
            icon={<Workflow className="w-4 h-4" />}
            title={mode === "edit" ? tr("Edit workflow", "Modifica flusso") : tr("New workflow", "Nuovo flusso")}
            tabs={[
              { id: "visual", label: tr("Blocks", "Blocchi"), count: steps.length + 1 },
              { id: "code", label: tr("JSON Code", "Codice JSON") },
            ]}
            activeTab={builderTab}
            onChangeTab={handleTabChange}
            rightActions={
              <>
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[38px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#242730] text-[12.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{tr("Back to workflows", "Torna ai flussi")}</span>
                </button>

                <CompactDropdown
                  size="md"
                  options={projectOptions}
                  value={projectScope}
                  onChange={setProjectScope}
                  ariaLabel={tr("Target project", "Progetto target")}
                  triggerClassName="max-w-[210px] bg-[#17191f]"
                />

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => setEnabled((v) => !v)}
                  className={cn(
                    "min-h-[38px] px-3 rw-squircle-control border text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none",
                    enabled
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                      : "border-[#262932] bg-[#17191f] text-[#9ea4b0] hover:text-[#f1f3f5]"
                  )}
                >
                  {enabled ? (
                    <Play className="w-3.5 h-3.5" />
                  ) : (
                    <Pause className="w-3.5 h-3.5" />
                  )}
                  <span>{enabled ? tr("Active", "Attivo") : tr("Paused", "In pausa")}</span>
                </button>

                {mode === "edit" && initialNode && onTestRun && (
                  <button
                    type="button"
                    disabled={testing || submitting}
                    onClick={() => void handleTestRun()}
                    className="min-h-[38px] px-3.5 rw-squircle-control border border-[#2d303c] bg-[#17191f] hover:bg-[#242730] disabled:opacity-50 text-[12.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-wait transition-colors motion-reduce:transition-none"
                  >
                    {testing ? (
                      <svg
                        viewBox="0 0 16 16"
                        className="w-3.5 h-3.5 shrink-0 animate-spin motion-reduce:animate-none text-amber-400"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle
                          cx="8"
                          cy="8"
                          r="6"
                          stroke="currentColor"
                          strokeOpacity="0.24"
                          strokeWidth="2"
                        />
                        <path
                          d="M8 2a6 6 0 0 1 6 6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      <Play className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span>{testing ? tr("Running...", "Esecuzione...") : tr("Test", "Testa")}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting || !name.trim() || steps.length === 0}
                  onClick={() => void handleSave()}
                  className="min-h-[38px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-40 text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none"
                >
                  <span>{submitting ? tr("Saving...", "Salvataggio...") : tr("Save workflow", "Salva flusso")}</span>
                </button>
              </>
            }
          />

          {/* Borderless Workflow Name & Description Strip */}
          <div className="flex flex-col gap-1 pt-1">
            <label htmlFor={`${formIdPrefix}-workflow-name`} className="sr-only">
              {tr("Workflow name", "Nome flusso")}
            </label>
            <input
              ref={nameInputRef}
              id={`${formIdPrefix}-workflow-name`}
              type="text"
              required
              autoFocus={mode === "create"}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (builderError) setBuilderError(null);
              }}
              placeholder={tr(
                "Workflow name (e.g. Notify Discord + Email on completed issue)",
                "Nome del flusso (es. Notifica Discord + Email su issue completata)"
              )}
              className="rw-borderless-input rw-validated-input rw-font-display w-full bg-transparent text-[19px] sm:text-[21px] font-semibold tracking-tight text-[#f1f3f5] placeholder:text-[#5e6573] focus:outline-none"
            />
            <label htmlFor={`${formIdPrefix}-workflow-desc`} className="sr-only">
              {tr("Workflow description", "Descrizione flusso")}
            </label>
            <input
              id={`${formIdPrefix}-workflow-desc`}
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr(
                "Brief operational summary (optional)",
                "Descrizione sintetica dello scopo operativo (opzionale)"
              )}
              className="rw-borderless-input w-full bg-transparent text-[12.5px] text-[#9ea4b0] placeholder:text-[#5c6270] focus:outline-none"
            />
          </div>

          {builderError && (
            <div
              role="alert"
              className="rw-squircle-control border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-[12px] text-rose-200"
            >
              {builderError}
            </div>
          )}
        </div>
      </div>

      {/* Main Scrollable Workbench Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto chrono-rework-scroll px-5 md:px-7 pb-12">
        <div className="w-full max-w-[1160px] pt-2">
          <TabPanelTransition tabKey={builderTab}>
            {builderTab === "visual" ? (
              <div className="flex flex-col items-stretch max-w-[960px]">
                {/* TRIGGER BLOCK */}
                <section
                  aria-label={tr("Initial trigger block", "Blocco trigger iniziale")}
                  className="rw-squircle-card bg-[#14151a] p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <NodeProviderBadge
                        provider={triggerProvider}
                        customLogoUrl={getConnectionLogoUrl(selectedTriggerConn)}
                        size="lg"
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-[#7c8290]">
                            Trigger
                          </span>
                          <span className="text-[14.5px] font-semibold text-[#f1f3f5] truncate">
                            {getProviderDisplayName(triggerProvider)}
                          </span>
                        </div>
                        <span className="text-[12.5px] text-[#9ea4b0] truncate">
                          {triggerEventMeta?.label || triggerEvent}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-[#9ea4b0]">{tr("Provider", "Provider")}</span>
                      <CompactDropdown
                        fullWidth
                        size="md"
                        ariaLabel={tr("Trigger provider", "Provider trigger")}
                        options={triggerProviderOptions}
                        value={triggerProvider}
                        triggerClassName="bg-[#17191f]"
                        onChange={(val) => {
                          const prov = val as NodeProviderId;
                          const found = triggerProviders.find((p) => p.id === prov);
                          setTriggerProvider(prov);
                          setTriggerEvent(found?.triggers[0]?.id || "");
                          setTriggerConnectionId(
                            connections.find(
                              (c) => c.provider === prov && c.status === "active"
                            )?.id || null
                          );
                        }}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-[#9ea4b0]">{tr("Event", "Evento")}</span>
                      <CompactDropdown
                        fullWidth
                        size="md"
                        ariaLabel={tr("Trigger event", "Evento trigger")}
                        options={triggerEventOptions}
                        value={triggerEvent}
                        triggerClassName="bg-[#17191f]"
                        onChange={setTriggerEvent}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-[#9ea4b0]">
                        {tr("Connection setup", "Setup connessione")}
                      </span>
                      <CompactDropdown
                        fullWidth
                        size="md"
                        ariaLabel={tr("Trigger connection setup", "Setup connessione trigger")}
                        options={triggerConnOptions}
                        value={triggerConnectionId || "__none__"}
                        triggerClassName="bg-[#17191f]"
                        onChange={(val) => {
                          if (val === "__add_setup__") {
                            requestAddConnection({ kind: "trigger" }, triggerProvider);
                            return;
                          }
                          setTriggerConnectionId(val === "__none__" ? null : val);
                        }}
                      />
                    </div>
                  </div>

                  {mode === "edit" && initialNode?.inboundUrl && (
                    <div className="px-3 py-2 rw-squircle-control bg-[#111216] border border-[#22252f] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Webhook className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
                        <code className="text-[11.5px] font-mono text-[#d4d8e0] truncate">
                          {initialNode.inboundUrl}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          copyToClipboard(initialNode.inboundUrl || "");
                          setCopiedInboundUrl(true);
                          setTimeout(() => setCopiedInboundUrl(false), 1500);
                        }}
                        className="h-[26px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#2b2e3a] hover:border-[#3e4352] text-[11px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedInboundUrl ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedInboundUrl ? tr("Copied", "Copiato") : tr("Copy URL", "Copia URL")}</span>
                      </button>
                    </div>
                  )}

                  {triggerEventMeta?.inboundWebhook &&
                    !(mode === "edit" && initialNode?.inboundUrl) && (
                      <p className="text-[11.5px] text-[#7c8290]">
                        {tr(
                          "Inbound webhook URL and Bearer Token will be generated when saving the workflow.",
                          "URL webhook inbound e Bearer Token verranno generati al salvataggio del flusso."
                        )}
                      </p>
                    )}

                  <div className="pt-1 flex flex-col gap-2">
                    <button
                      type="button"
                      aria-expanded={triggerFilterOpen}
                      onClick={() => setTriggerFilterOpen((prev) => !prev)}
                      className="self-start h-[28px] px-2.5 rw-squircle-control bg-[#17191f] hover:bg-[#1e212a] border border-[#262932] text-[11.5px] text-[#aeb5c2] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {triggerFilterField.trim()
                          ? tf("Active filter: {field}", "Filtro attivo: {field}", {
                              field: triggerFilterField.trim(),
                            })
                          : tr("Trigger payload filter (optional)", "Filtro payload trigger (opzionale)")}
                      </span>
                    </button>

                    {triggerFilterOpen && (
                      <div className="p-3 rw-squircle-control bg-[#111216] border border-[#262932] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-[#9ea4b0]">
                            {tr("Payload field", "Campo payload")}
                          </label>
                          <input
                            type="text"
                            value={triggerFilterField}
                            onChange={(e) => setTriggerFilterField(e.target.value)}
                            placeholder="payload.callback_query.data"
                            className="h-[38px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] text-[#9ea4b0]">
                            {tr("Operator", "Operatore")}
                          </span>
                          <CompactDropdown
                            fullWidth
                            size="md"
                            ariaLabel={tr("Trigger filter operator", "Operatore filtro trigger")}
                            options={conditionOperatorOptions}
                            value={triggerFilterOperator}
                            triggerClassName="bg-[#17191f]"
                            onChange={(v) =>
                              setTriggerFilterOperator(v as NodeConditionOperator)
                            }
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-[#9ea4b0]">
                            {tr("Expected value", "Valore atteso")}
                          </label>
                          <input
                            type="text"
                            value={triggerFilterValue}
                            disabled={
                              triggerFilterOperator === "exists" ||
                              triggerFilterOperator === "not_exists"
                            }
                            onChange={(e) => setTriggerFilterValue(e.target.value)}
                            placeholder="approve_"
                            className="h-[38px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] disabled:opacity-45 outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <BlockVariableTray
                    blockId="trigger"
                    variables={triggerVariables}
                    copiedTokenKey={copiedTokenKey}
                    actionFeedbackText={
                      blockFeedback?.blockId === "trigger"
                        ? blockFeedback.message
                        : null
                    }
                    onSelectToken={handleSelectTriggerVariable}
                  />
                </section>

                {/* ACTION STEPS CHAIN */}
                {steps.map((step, index) => {
                  const stepProv =
                    actionProviders.find((p) => p.id === step.provider) ||
                    effectiveCatalog.find((p) => p.id === step.provider);
                  const stepAct =
                    stepProv?.actions.find((a) => a.id === step.actionId) ||
                    stepProv?.actions[0];
                  const matchingConns = connections.filter(
                    (c) => c.provider === step.provider
                  );
                  const selectedStepConn = step.connectionId
                    ? matchingConns.find((c) => c.id === step.connectionId) || null
                    : stepAct?.requiresConnection
                      ? matchingConns[0] || null
                      : null;

                  const stepProviderOptions: CompactOption[] = actionProviders.map(
                    (ap) => ({
                      value: ap.id,
                      label: ap.name,
                      icon: <NodeProviderBadge provider={ap.id} size="xs" />,
                    })
                  );
                  if (!stepProviderOptions.some((o) => o.value === step.provider)) {
                    stepProviderOptions.unshift({
                      value: step.provider,
                      label: getProviderDisplayName(step.provider),
                      icon: <NodeProviderBadge provider={step.provider} size="xs" />,
                    });
                  }

                  const stepActionOptions: CompactOption[] = (
                    stepProv?.actions || []
                  ).map((act) => ({
                    value: act.id,
                    label: act.label,
                    hint: act.id,
                  }));
                  if (
                    step.actionId &&
                    !stepActionOptions.some((o) => o.value === step.actionId)
                  ) {
                    stepActionOptions.unshift({
                      value: step.actionId,
                      label: step.actionId,
                      hint: step.actionId,
                    });
                  }

                  const stepConnOptions: CompactOption[] = [
                    ...(!stepAct?.requiresConnection
                      ? [
                          {
                            value: "__none__",
                            label: tr("Manual step parameters", "Parametri manuali dello step"),
                          },
                        ]
                      : []),
                    ...matchingConns.map((c) => ({
                      value: c.id,
                      label: c.name,
                      icon: (
                        <NodeProviderBadge
                          provider={c.provider}
                          customLogoUrl={getConnectionLogoUrl(c)}
                          size="xs"
                        />
                      ),
                      hint: getConnectionHintText(c),
                    })),
                    ...(onOpenAddConnection
                      ? [
                          {
                            value: "__add_setup__",
                            label: tr("+ Configure setup", "+ Configura setup"),
                            icon: <Plus className="w-3.5 h-3.5" />,
                          },
                        ]
                      : []),
                  ];

                  const stepVariables = buildAvailableVariablesForStep({
                    catalog: effectiveCatalog,
                    triggerProvider,
                    triggerEvent,
                    steps: variableStepsInput,
                    targetStepIndex: index,
                  });

                  const activeFieldName = activeFieldByStep[step.id];
                  const activeFieldMeta = stepAct?.paramFields.find(
                    (f) => f.name === activeFieldName
                  );
                  const fallbackEditable =
                    (stepAct?.paramFields || []).find((f) => f.type === "textarea") ||
                    (stepAct?.paramFields || []).find((f) =>
                      isTextInsertableFieldType(f.type)
                    );
                  const targetHintLabel =
                    activeFieldMeta?.label || fallbackEditable?.label || null;

                  return (
                    <React.Fragment key={step.id}>
                      <div
                        aria-hidden="true"
                        className="w-px h-5 bg-[#2a2e39] ml-7"
                      />

                      <section
                        aria-label={tf("Step {index} block", "Blocco Step {index}", { index: index + 1 })}
                        className="rw-squircle-card bg-[#14151a] p-4 sm:p-5 flex flex-col gap-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <NodeProviderBadge
                              provider={step.provider}
                              customLogoUrl={getConnectionLogoUrl(selectedStepConn)}
                              size="lg"
                            />
                            <div className="flex flex-col min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-mono text-[#7c8290]">
                                  Step {index + 1}
                                </span>
                                <span className="text-[14.5px] font-semibold text-[#f1f3f5] truncate">
                                  {getProviderDisplayName(step.provider)}
                                </span>
                              </div>
                              <span className="text-[12.5px] text-[#9ea4b0] truncate">
                                {stepAct?.label || step.actionId}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveStep(index, -1)}
                              aria-label={tf("Move Step {index} up", "Sposta Step {index} su", { index: index + 1 })}
                              title={tr("Move up", "Sposta su")}
                              className="w-7 h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] disabled:opacity-30 text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer disabled:cursor-default"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={index === steps.length - 1}
                              onClick={() => moveStep(index, 1)}
                              aria-label={tf("Move Step {index} down", "Sposta Step {index} giu", { index: index + 1 })}
                              title={tr("Move down", "Sposta giu")}
                              className="w-7 h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] disabled:opacity-30 text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer disabled:cursor-default"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>

                            {steps.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmRemoveStep({
                                    id: step.id,
                                    label: tf("Step {index}", "Step {index}", { index: index + 1 }),
                                  })
                                }
                                aria-label={tf("Remove Step {index}", "Rimuovi Step {index}", { index: index + 1 })}
                                title={tr("Remove block", "Rimuovi blocco")}
                                className="w-7 h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-rose-500/40 text-[#9ea4b0] hover:text-rose-300 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[12px] text-[#9ea4b0]">
                              {tr("Provider", "Provider")}
                            </span>
                            <CompactDropdown
                              fullWidth
                              size="md"
                              ariaLabel={tf("Step {index} provider", "Provider Step {index}", { index: index + 1 })}
                              options={stepProviderOptions}
                              value={step.provider}
                              triggerClassName="bg-[#17191f]"
                              onChange={(val) => {
                                const prov = val as NodeProviderId;
                                const nextProvDef = actionProviders.find(
                                  (p) => p.id === prov
                                );
                                const firstAct = nextProvDef?.actions[0];
                                const autoConn =
                                  connections.find(
                                    (c) => c.provider === prov && c.status === "active"
                                  )?.id || null;
                                setSteps((prev) =>
                                  prev.map((s) =>
                                    s.id === step.id
                                      ? {
                                          ...s,
                                          provider: prov,
                                          actionId: firstAct?.id || "",
                                          connectionId: autoConn,
                                          params: buildDefaultParamsForAction(
                                            effectiveCatalog,
                                            prov,
                                            firstAct?.id || ""
                                          ),
                                        }
                                      : s
                                  )
                                );
                              }}
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <span className="text-[12px] text-[#9ea4b0]">
                              {tr("Action", "Operazione")}
                            </span>
                            <CompactDropdown
                              fullWidth
                              size="md"
                              ariaLabel={tf("Step {index} action", "Operazione Step {index}", { index: index + 1 })}
                              options={stepActionOptions}
                              value={step.actionId}
                              triggerClassName="bg-[#17191f]"
                              onChange={(nextActId) => {
                                setSteps((prev) =>
                                  prev.map((s) =>
                                    s.id === step.id
                                      ? {
                                          ...s,
                                          actionId: nextActId,
                                          params: {
                                            ...buildDefaultParamsForAction(
                                              effectiveCatalog,
                                              s.provider,
                                              nextActId
                                            ),
                                            ...s.params,
                                          },
                                        }
                                      : s
                                  )
                                );
                              }}
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <span className="text-[12px] text-[#9ea4b0]">
                              {tr("Connection setup", "Setup connessione")}
                            </span>
                            {stepConnOptions.length > 0 ? (
                              <CompactDropdown
                                fullWidth
                                size="md"
                                ariaLabel={tf("Step {index} connection setup", "Setup connessione Step {index}", { index: index + 1 })}
                                options={stepConnOptions}
                                value={
                                  step.connectionId ||
                                  (stepAct?.requiresConnection && matchingConns[0]
                                    ? matchingConns[0].id
                                    : stepAct?.requiresConnection
                                      ? ""
                                      : "__none__")
                                }
                                placeholder={tr("Select setup", "Seleziona setup")}
                                triggerClassName="bg-[#17191f]"
                                onChange={(connId) => {
                                  if (connId === "__add_setup__") {
                                    requestAddConnection(
                                      { kind: "step", stepId: step.id },
                                      step.provider
                                    );
                                    return;
                                  }
                                  setSteps((prev) =>
                                    prev.map((s) =>
                                      s.id === step.id
                                        ? {
                                            ...s,
                                            connectionId:
                                              connId === "__none__" ? null : connId,
                                          }
                                        : s
                                    )
                                  );
                                }}
                              />
                            ) : (
                              <div className="min-h-[38px] px-3 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] text-[#7c8290] flex items-center">
                                {tr("No setup required", "Nessun setup richiesto")}
                              </div>
                            )}
                          </div>
                        </div>

                        {stepAct?.requiresConnection && matchingConns.length === 0 && (
                          <div className="px-3.5 py-2.5 rw-squircle-control bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-[12px] text-amber-200">
                            <span>
                              {tf(
                                "This block requires an active connection for {provider}.",
                                "Questo blocco richiede una connessione attiva per {provider}.",
                                { provider: getProviderDisplayName(step.provider) }
                              )}
                            </span>
                            {onOpenAddConnection && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestAddConnection(
                                    { kind: "step", stepId: step.id },
                                    step.provider
                                  )
                                }
                                className="min-h-[36px] px-3.5 rw-squircle-control bg-[#17191f] border border-amber-400/35 hover:border-amber-300 text-[12.5px] font-medium text-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{tr("Add setup", "Aggiungi setup")}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {stepAct && stepAct.paramFields.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                            {stepAct.paramFields.map((field) => {
                              const fieldId = `${formIdPrefix}-${step.id}-${field.name}`;
                              const val = step.params[field.name];
                              const isWide = field.type === "textarea";

                              if (field.type === "select" && field.options) {
                                return (
                                  <div
                                    key={field.name}
                                    className="flex flex-col gap-1"
                                  >
                                    <label
                                      htmlFor={fieldId}
                                      className="text-[11.5px] text-[#9ea4b0]"
                                    >
                                      {field.label}
                                      {field.required ? " *" : ""}
                                    </label>
                                    <CompactDropdown
                                      fullWidth
                                      size="md"
                                      ariaLabel={field.label}
                                      options={field.options.map((o) => ({
                                        value: o.value,
                                        label: o.label,
                                      }))}
                                      value={String(
                                        val ??
                                          field.defaultValue ??
                                          field.options[0]?.value ??
                                          ""
                                      )}
                                      triggerClassName="bg-[#17191f]"
                                      onChange={(nextVal) =>
                                        setSteps((prev) =>
                                          prev.map((s) =>
                                            s.id === step.id
                                              ? {
                                                  ...s,
                                                  params: {
                                                    ...s.params,
                                                    [field.name]: nextVal,
                                                  },
                                                }
                                              : s
                                          )
                                        )
                                      }
                                    />
                                    {field.helpText && (
                                      <span className="text-[11px] text-[#6c727f]">
                                        {field.helpText}
                                      </span>
                                    )}
                                  </div>
                                );
                              }

                              if (field.type === "boolean") {
                                const checked = Boolean(val);
                                return (
                                  <div
                                    key={field.name}
                                    className="flex items-center justify-between gap-2 px-3 py-2 rw-squircle-control bg-[#17191f] border border-[#262932]"
                                  >
                                    <label
                                      htmlFor={fieldId}
                                      className="text-[12px] text-[#d4d8e0] cursor-pointer"
                                    >
                                      {field.label}
                                    </label>
                                    <button
                                      id={fieldId}
                                      type="button"
                                      role="switch"
                                      aria-checked={checked}
                                      onClick={() =>
                                        setSteps((prev) =>
                                          prev.map((s) =>
                                            s.id === step.id
                                              ? {
                                                  ...s,
                                                  params: {
                                                    ...s.params,
                                                    [field.name]: !checked,
                                                  },
                                                }
                                              : s
                                          )
                                        )
                                      }
                                      className={cn(
                                        "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors motion-reduce:transition-none shrink-0",
                                        checked ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                                      )}
                                    >
                                      <span
                                        className={cn(
                                          "w-4 h-4 rounded-full transition-transform motion-reduce:transition-none",
                                          checked
                                            ? "translate-x-4 bg-[#0c0d10]"
                                            : "translate-x-0 bg-[#9ea4b0]"
                                        )}
                                      />
                                    </button>
                                  </div>
                                );
                              }

                              const isJsonField =
                                field.name === "bodyTemplate" ||
                                field.name === "templateJson";
                              const showRichToolbar = isWide && !isJsonField;
                              const fieldPreviewKey = `${step.id}:${field.name}`;
                              const isPreviewOpen = Boolean(
                                previewFieldKeys[fieldPreviewKey]
                              );
                              const markupMode = getStepMarkupMode(step);
                              const isEmailPreview =
                                step.provider === "gmail" || step.provider === "smtp";
                              const previewHtmlDoc = showRichToolbar && isPreviewOpen
                                ? (() => {
                                    const rawText = String(val ?? "");
                                    const renderedHtml =
                                      markupMode === "plain"
                                        ? escapeHtml(rawText).replace(/\n/g, "<br/>")
                                        : markupMode === "html"
                                          ? step.provider === "telegram"
                                            ? sanitizeEmailHtml(rawText).replace(/\n/g, "<br/>")
                                            : sanitizeEmailHtml(rawText)
                                          : isEmailPreview
                                            ? markdownToEmailHtml(rawText)
                                            : markdownToTelegramHtml(rawText).replace(/\n/g, "<br/>");
                                    const bodyStyle = isEmailPreview
                                      ? "margin:0;padding:14px 16px;background:#ffffff;color:#18181b;font-family:Inter,-apple-system,sans-serif;font-size:13.5px;line-height:1.6;"
                                      : "margin:0;padding:10px 12px;background:#111216;color:#e4e6eb;font-family:Inter,-apple-system,sans-serif;font-size:13px;line-height:1.55;";
                                    return `<!DOCTYPE html><html><body style="${bodyStyle}">${renderedHtml || `<span style='color:#6c727f'>${tr("No content", "Nessun contenuto")}</span>`}</body></html>`;
                                  })()
                                : "";

                              return (
                                <div
                                  key={field.name}
                                  className={cn(
                                    "flex flex-col gap-1",
                                    isWide && "sm:col-span-2"
                                  )}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label
                                      htmlFor={fieldId}
                                      className="text-[11.5px] text-[#9ea4b0]"
                                    >
                                      {field.label}
                                      {field.required ? " *" : ""}
                                    </label>

                                    {showRichToolbar && (
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[10.5px] font-mono text-[#6c727f] mr-1">
                                          {markupMode === "html"
                                            ? "HTML"
                                            : markupMode === "slack"
                                              ? "mrkdwn"
                                              : markupMode === "markdown"
                                                ? "Markdown"
                                                : tr("Text", "Testo")}
                                        </span>
                                        {(
                                          [
                                            { id: "bold", label: tr("Bold", "Grassetto"), Icon: Bold },
                                            { id: "italic", label: tr("Italic", "Corsivo"), Icon: Italic },
                                            { id: "code", label: tr("Code", "Codice"), Icon: Code2 },
                                            { id: "heading", label: tr("Heading", "Titolo"), Icon: Heading2 },
                                            { id: "list", label: tr("List", "Elenco"), Icon: List },
                                            { id: "link", label: tr("Link", "Link"), Icon: Link2 },
                                          ] as const
                                        ).map(({ id, label, Icon }) => (
                                          <button
                                            key={id}
                                            type="button"
                                            aria-label={label}
                                            title={label}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() =>
                                              applyTextareaFormat(step, field.name, id)
                                            }
                                            className="w-6 h-6 rw-squircle-badge-sm bg-[#17191f] hover:bg-[#232632] border border-[#262932] text-[#aeb5c2] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors motion-reduce:transition-none"
                                          >
                                            <Icon className="w-3 h-3" />
                                          </button>
                                        ))}
                                        <button
                                          type="button"
                                          aria-pressed={isPreviewOpen}
                                          onClick={() =>
                                            setPreviewFieldKeys((prev) => ({
                                              ...prev,
                                              [fieldPreviewKey]: !prev[fieldPreviewKey],
                                            }))
                                          }
                                          className={cn(
                                            "h-6 px-2 rw-squircle-badge-sm border text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors motion-reduce:transition-none",
                                            isPreviewOpen
                                              ? "bg-[#262934] border-[#3d4254] text-[#f1f3f5]"
                                              : "bg-[#17191f] border-[#262932] text-[#9ea4b0] hover:text-white"
                                          )}
                                        >
                                          <Eye className="w-3 h-3" />
                                          <span>{tr("Preview", "Anteprima")}</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  {isWide ? (
                                    isPreviewOpen && showRichToolbar ? (
                                      <iframe
                                        sandbox=""
                                        title={tf("Preview {label}", "Anteprima {label}", { label: field.label })}
                                        srcDoc={previewHtmlDoc}
                                        className={cn(
                                          "w-full rw-squircle-control border border-[#262932]",
                                          isEmailPreview
                                            ? "min-h-[150px] bg-white"
                                            : "min-h-[110px] bg-[#111216]"
                                        )}
                                      />
                                    ) : (
                                      <textarea
                                      ref={(el) => {
                                        fieldRefs.current[`${step.id}:${field.name}`] =
                                          el;
                                      }}
                                      id={fieldId}
                                      rows={3}
                                      required={Boolean(field.required)}
                                      value={String(val ?? "")}
                                      placeholder={field.placeholder || ""}
                                      onFocus={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onClick={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onKeyUp={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onSelect={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onChange={(e) => {
                                        const nextVal = e.target.value;
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        );
                                        setSteps((prev) =>
                                          prev.map((s) =>
                                            s.id === step.id
                                              ? {
                                                  ...s,
                                                  params: {
                                                    ...s.params,
                                                    [field.name]: nextVal,
                                                  },
                                                }
                                              : s
                                          )
                                        );
                                      }}
                                      className="rw-validated-input p-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none resize-y"
                                    />
                                    )
                                  ) : (
                                    <input
                                      ref={(el) => {
                                        fieldRefs.current[`${step.id}:${field.name}`] =
                                          el;
                                      }}
                                      id={fieldId}
                                      type="text"
                                      required={Boolean(field.required)}
                                      inputMode={
                                        field.type === "number"
                                          ? "decimal"
                                          : field.type === "url"
                                            ? "url"
                                            : undefined
                                      }
                                      value={String(val ?? "")}
                                      placeholder={field.placeholder || ""}
                                      onFocus={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onClick={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onKeyUp={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onSelect={(e) =>
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        )
                                      }
                                      onChange={(e) => {
                                        const rawVal = e.target.value;
                                        trackFieldCursor(
                                          step.id,
                                          field.name,
                                          e.currentTarget
                                        );
                                        let parsedVal: string | number = rawVal;
                                        if (
                                          field.type === "number" &&
                                          /^-?\d+(\.\d+)?$/.test(rawVal.trim())
                                        ) {
                                          parsedVal = Number(rawVal.trim());
                                        }
                                        setSteps((prev) =>
                                          prev.map((s) =>
                                            s.id === step.id
                                              ? {
                                                  ...s,
                                                  params: {
                                                    ...s.params,
                                                    [field.name]: parsedVal,
                                                  },
                                                }
                                              : s
                                          )
                                        );
                                      }}
                                      className="rw-validated-input h-[38px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[13px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                                    />
                                  )}
                                  {step.provider === "google_drive" &&
                                    field.name === "parentFolderId" && (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        <button
                                          type="button"
                                          disabled={builderPickerKey === `${step.id}:folder`}
                                          onClick={() => {
                                            if (!workspaceId || !selectedStepConn) {
                                              onNotify(
                                                tr(
                                                  "Connect and select a Google Drive connection to use Google Picker.",
                                                  "Collega e seleziona una connessione Google Drive per usare Google Picker."
                                                ),
                                                "error"
                                              );
                                              return;
                                            }
                                            setBuilderPickerKey(`${step.id}:folder`);
                                            void openGoogleResourcePicker({
                                              workspaceId,
                                              connectionId: selectedStepConn.id,
                                              identityId: selectedStepConn.oauthIdentityId || null,
                                              mode: "folder",
                                            })
                                              .then((pickRes) => {
                                                if (pickRes.error) {
                                                  onNotify(pickRes.error, "error");
                                                  return;
                                                }
                                                if (pickRes.picked && pickRes.id) {
                                                  const pickedId = pickRes.id;
                                                  setSteps((prev) =>
                                                    prev.map((s) =>
                                                      s.id === step.id
                                                        ? {
                                                            ...s,
                                                            params: {
                                                              ...s.params,
                                                              parentFolderId: pickedId,
                                                            },
                                                          }
                                                        : s
                                                    )
                                                  );
                                                  onNotify(
                                                    tf("Folder selected: {name}", "Cartella selezionata: {name}", {
                                                      name: pickRes.name || pickedId,
                                                    })
                                                  );
                                                }
                                              })
                                              .finally(() => setBuilderPickerKey(null));
                                          }}
                                          className="h-[26px] px-2 rw-squircle-control bg-[#17191f] hover:bg-[#232632] border border-[#2a2e39] text-[11px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                          <FolderOpen className="w-3 h-3" />
                                          <span>
                                            {builderPickerKey === `${step.id}:folder`
                                              ? tr("Opening Picker...", "Apertura Picker...")
                                              : tr("Choose folder from Drive", "Scegli cartella da Drive")}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  {step.provider === "google_sheets" &&
                                    field.name === "spreadsheetId" && (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        <button
                                          type="button"
                                          disabled={builderPickerKey === `${step.id}:sheet`}
                                          onClick={() => {
                                            if (!workspaceId || !selectedStepConn) {
                                              onNotify(
                                                tr(
                                                  "Connect and select a Google Sheets connection to open the picker.",
                                                  "Collega e seleziona una connessione Google Sheets per aprire il selettore."
                                                ),
                                                "error"
                                              );
                                              return;
                                            }
                                            setBuilderPickerKey(`${step.id}:sheet`);
                                            void openGoogleResourcePicker({
                                              workspaceId,
                                              connectionId: selectedStepConn.id,
                                              identityId: selectedStepConn.oauthIdentityId || null,
                                              mode: "spreadsheet",
                                            })
                                              .then(async (pickRes) => {
                                                if (pickRes.error) {
                                                  onNotify(pickRes.error, "error");
                                                  return;
                                                }
                                                if (pickRes.picked && pickRes.id) {
                                                  const pickedId = pickRes.id;
                                                  setSteps((prev) =>
                                                    prev.map((s) =>
                                                      s.id === step.id
                                                        ? {
                                                            ...s,
                                                            params: {
                                                              ...s.params,
                                                              spreadsheetId: pickedId,
                                                            },
                                                          }
                                                        : s
                                                    )
                                                  );
                                                  onNotify(
                                                    tf("Spreadsheet selected: {name}", "Foglio selezionato: {name}", {
                                                      name: pickRes.name || pickedId,
                                                    })
                                                  );
                                                  const meta = await fetchGoogleSheetsMetadata({
                                                    workspaceId,
                                                    connectionId: selectedStepConn.id,
                                                    identityId:
                                                      selectedStepConn.oauthIdentityId || null,
                                                    spreadsheetId: pickedId,
                                                  });
                                                  if (meta.ok && meta.sheets) {
                                                    const loadedTabs = meta.sheets;
                                                    setSheetTabsByStep((prev) => ({
                                                      ...prev,
                                                      [step.id]: {
                                                        title: meta.title,
                                                        tabs: loadedTabs,
                                                      },
                                                    }));
                                                  }
                                                }
                                              })
                                              .finally(() => setBuilderPickerKey(null));
                                          }}
                                          className="h-[26px] px-2 rw-squircle-control bg-[#17191f] hover:bg-[#232632] border border-[#2a2e39] text-[11px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                          <Table2 className="w-3 h-3" />
                                          <span>
                                            {builderPickerKey === `${step.id}:sheet`
                                              ? tr("Opening Picker...", "Apertura Picker...")
                                              : tr("Choose spreadsheet", "Scegli foglio")}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={loadingTabsStepKey === step.id}
                                          onClick={() => {
                                            const effectiveSheetId = String(
                                              step.params.spreadsheetId ||
                                                selectedStepConn?.config?.spreadsheetId ||
                                                ""
                                            ).trim();
                                            if (!workspaceId || !selectedStepConn || !effectiveSheetId) {
                                              onNotify(
                                                tr(
                                                  "Enter or select a Spreadsheet ID and connect your Google account.",
                                                  "Inserisci o seleziona uno Spreadsheet ID e collega l'account Google."
                                                ),
                                                "error"
                                              );
                                              return;
                                            }
                                            setLoadingTabsStepKey(step.id);
                                            void fetchGoogleSheetsMetadata({
                                              workspaceId,
                                              connectionId: selectedStepConn.id,
                                              identityId: selectedStepConn.oauthIdentityId || null,
                                              spreadsheetId: effectiveSheetId,
                                            })
                                              .then((meta) => {
                                                if (!meta.ok) {
                                                  onNotify(
                                                    meta.error || tr("Unable to load tabs.", "Impossibile caricare i tab."),
                                                    "error"
                                                  );
                                                  return;
                                                }
                                                const loadedTabs = meta.sheets || [];
                                                setSheetTabsByStep((prev) => ({
                                                  ...prev,
                                                  [step.id]: {
                                                    title: meta.title,
                                                    tabs: loadedTabs,
                                                  },
                                                }));
                                                onNotify(
                                                  loadedTabs.length > 0
                                                    ? loadedTabs.length === 1
                                                      ? tr("Loaded 1 sheet tab.", "Caricato 1 tab del foglio.")
                                                      : tf("Loaded {count} sheet tabs.", "Caricati {count} tab del foglio.", {
                                                          count: loadedTabs.length,
                                                        })
                                                    : tr("No tabs found in spreadsheet.", "Nessun tab trovato nel foglio.")
                                                );
                                              })
                                              .finally(() => setLoadingTabsStepKey(null));
                                          }}
                                          className="h-[26px] px-2 rw-squircle-control bg-[#17191f] hover:bg-[#232632] border border-[#2a2e39] text-[11px] text-[#aeb5c2] inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                          <RefreshCw
                                            className={cn(
                                              "w-3 h-3",
                                              loadingTabsStepKey === step.id && "animate-spin"
                                            )}
                                          />
                                          <span>{tr("Load tabs", "Carica tab")}</span>
                                        </button>
                                      </div>
                                    )}
                                  {step.provider === "google_sheets" &&
                                    field.name === "range" && (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        {sheetTabsByStep[step.id]?.tabs?.map((tabInfo) => {
                                          const currentRangeStr = String(
                                            step.params.range ||
                                              selectedStepConn?.config?.range ||
                                              tr("Sheet1!A:F", "Foglio1!A:F")
                                          );
                                          const bangIdx = currentRangeStr.indexOf("!");
                                          const colsSuffix =
                                            bangIdx !== -1
                                              ? currentRangeStr.slice(bangIdx + 1).trim() || "A:F"
                                              : "A:F";
                                          const quotedTab = /[\s'!]/.test(tabInfo.title)
                                            ? `'${tabInfo.title.replace(/'/g, "''")}'`
                                            : tabInfo.title;
                                          const nextRangeVal = `${quotedTab}!${colsSuffix}`;
                                          const isActiveTab =
                                            currentRangeStr.startsWith(`${quotedTab}!`) ||
                                            currentRangeStr.startsWith(`${tabInfo.title}!`);
                                          return (
                                            <button
                                              key={tabInfo.sheetId}
                                              type="button"
                                              onClick={() =>
                                                setSteps((prev) =>
                                                  prev.map((s) =>
                                                    s.id === step.id
                                                      ? {
                                                          ...s,
                                                          params: {
                                                            ...s.params,
                                                            range: nextRangeVal,
                                                          },
                                                        }
                                                      : s
                                                  )
                                                )
                                              }
                                              className={cn(
                                                "h-[24px] px-2 rw-squircle-badge-sm border text-[11px] font-mono cursor-pointer transition-colors motion-reduce:transition-none",
                                                isActiveTab
                                                  ? "bg-[#262934] border-[#42485b] text-[#f1f3f5]"
                                                  : "bg-[#17191f] border-[#262932] text-[#9ea4b0] hover:text-white"
                                              )}
                                            >
                                              {tabInfo.title}
                                            </button>
                                          );
                                        })}
                                        {(!sheetTabsByStep[step.id] ||
                                          sheetTabsByStep[step.id].tabs.length === 0) && (
                                          <button
                                            type="button"
                                            disabled={loadingTabsStepKey === step.id}
                                            onClick={() => {
                                              const effectiveSheetId = String(
                                                step.params.spreadsheetId ||
                                                  selectedStepConn?.config?.spreadsheetId ||
                                                  ""
                                              ).trim();
                                              if (!workspaceId || !selectedStepConn || !effectiveSheetId) {
                                                onNotify(
                                                  tr(
                                                    "Configure the Spreadsheet ID on the step or Google Sheets connection first.",
                                                    "Configura prima lo Spreadsheet ID sullo step o sulla connessione Google Sheets."
                                                  ),
                                                  "error"
                                                );
                                                return;
                                              }
                                              setLoadingTabsStepKey(step.id);
                                              void fetchGoogleSheetsMetadata({
                                                workspaceId,
                                                connectionId: selectedStepConn.id,
                                                identityId:
                                                  selectedStepConn.oauthIdentityId || null,
                                                spreadsheetId: effectiveSheetId,
                                              })
                                                .then((meta) => {
                                                  if (!meta.ok) {
                                                    onNotify(
                                                      meta.error || tr("Unable to read tabs.", "Impossibile leggere i tab."),
                                                      "error"
                                                    );
                                                    return;
                                                  }
                                                  const loadedTabs = meta.sheets || [];
                                                  setSheetTabsByStep((prev) => ({
                                                    ...prev,
                                                    [step.id]: {
                                                      title: meta.title,
                                                      tabs: loadedTabs,
                                                    },
                                                  }));
                                                })
                                                .finally(() => setLoadingTabsStepKey(null));
                                            }}
                                            className="h-[24px] px-2 rw-squircle-control bg-[#17191f] hover:bg-[#232632] border border-[#2a2e39] text-[11px] text-[#9ea4b0] inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <RefreshCw
                                              className={cn(
                                                "w-3 h-3",
                                                loadingTabsStepKey === step.id && "animate-spin"
                                              )}
                                            />
                                            <span>{tr("Suggest sheet tabs", "Suggerisci tab del foglio")}</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  {field.helpText && (
                                    <span className="text-[11px] text-[#6c727f]">
                                      {field.helpText}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {(() => {
                          const safetyOpen = Boolean(openSafetyByStep[step.id]);
                          const stepSafety = sanitizeStepSafetyConfig(step);
                          const hasCustomSafety =
                            stepSafety.continueOnError ||
                            stepSafety.retryCount > 0 ||
                            stepSafety.timeoutMs !== 15000 ||
                            Boolean(stepSafety.condition);
                          const safetyTags: string[] = [];
                          if (stepSafety.continueOnError) safetyTags.push(tr("Continue on error", "Continua su errore"));
                          if (stepSafety.retryCount > 0) {
                            safetyTags.push(tf("Retry x{count}", "Retry x{count}", { count: stepSafety.retryCount }));
                          }
                          if (stepSafety.condition) {
                            safetyTags.push(tf("If {field}", "Se {field}", { field: stepSafety.condition.field }));
                          }
                          return (
                            <div className="pt-1 flex flex-col gap-2">
                              <button
                                type="button"
                                aria-expanded={safetyOpen}
                                onClick={() =>
                                  setOpenSafetyByStep((prev) => ({
                                    ...prev,
                                    [step.id]: !prev[step.id],
                                  }))
                                }
                                className={cn(
                                  "self-start h-[28px] px-2.5 rw-squircle-control border text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                                  hasCustomSafety
                                    ? "bg-[#1c1e25] border-[#3d4254] text-[#f1f3f5]"
                                    : "bg-[#17191f] hover:bg-[#1e212a] border-[#262932] text-[#9ea4b0] hover:text-[#f1f3f5]"
                                )}
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>
                                  {safetyTags.length > 0
                                    ? safetyTags.join(", ")
                                    : tr("Step safety and condition", "Sicurezza e condizione step")}
                                </span>
                              </button>

                              {safetyOpen && (
                                <div className="p-3 rw-squircle-control bg-[#111216] border border-[#262932] flex flex-col gap-3">
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                                    <div className="min-w-0">
                                      <div className="text-[12px] font-medium text-[#f1f3f5]">
                                        {tr("Continue on error", "Continua in caso di errore")}
                                      </div>
                                      <div className="text-[11px] text-[#7c8290]">
                                        {tr(
                                          "When enabled, a failure in this block does not stop subsequent steps.",
                                          "Se attivo, un guasto di questo blocco non ferma gli step successivi."
                                        )}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={stepSafety.continueOnError}
                                      onClick={() =>
                                        setSteps((prev) =>
                                          prev.map((s) =>
                                            s.id === step.id
                                              ? {
                                                  ...s,
                                                  continueOnError: !stepSafety.continueOnError,
                                                }
                                              : s
                                          )
                                        )
                                      }
                                      className={cn(
                                        "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                                        stepSafety.continueOnError ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                                      )}
                                    >
                                      <span
                                        className={cn(
                                          "w-4 h-4 rounded-full transition-transform",
                                          stepSafety.continueOnError
                                            ? "translate-x-4 bg-[#0c0d10]"
                                            : "translate-x-0 bg-[#9ea4b0]"
                                        )}
                                      />
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[11px] text-[#9ea4b0]">
                                        {tr("Automatic retries on transient error", "Retry automatici su errore transiente")}
                                      </span>
                                      <CompactDropdown
                                        fullWidth
                                        size="md"
                                        ariaLabel={tf("Retry Step {index}", "Retry Step {index}", { index: index + 1 })}
                                        options={retryCountOptions}
                                        value={String(stepSafety.retryCount)}
                                        triggerClassName="bg-[#17191f]"
                                        onChange={(val) =>
                                          setSteps((prev) =>
                                            prev.map((s) =>
                                              s.id === step.id
                                                ? { ...s, retryCount: Number(val) }
                                                : s
                                            )
                                          )
                                        }
                                      />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[11px] text-[#9ea4b0]">
                                        {tr("Max block timeout", "Timeout massimo blocco")}
                                      </span>
                                      <CompactDropdown
                                        fullWidth
                                        size="md"
                                        ariaLabel={tf("Timeout Step {index}", "Timeout Step {index}", { index: index + 1 })}
                                        options={timeoutOptions}
                                        value={String(stepSafety.timeoutMs)}
                                        triggerClassName="bg-[#17191f]"
                                        onChange={(val) =>
                                          setSteps((prev) =>
                                            prev.map((s) =>
                                              s.id === step.id
                                                ? { ...s, timeoutMs: Number(val) }
                                                : s
                                            )
                                          )
                                        }
                                      />
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div className="flex flex-col gap-1">
                                      <label className="text-[11px] text-[#9ea4b0]">
                                        {tr("Field condition (optional)", "Condizione campo (opzionale)")}
                                      </label>
                                      <input
                                        type="text"
                                        value={stepSafety.condition?.field || ""}
                                        onChange={(e) => {
                                          const nextField = e.target.value;
                                          setSteps((prev) =>
                                            prev.map((s) =>
                                              s.id === step.id
                                                ? {
                                                    ...s,
                                                    condition: nextField.trim()
                                                      ? {
                                                          field: nextField,
                                                          operator:
                                                            s.condition?.operator || "exists",
                                                          value: s.condition?.value ?? "",
                                                        }
                                                      : null,
                                                  }
                                                : s
                                            )
                                          );
                                        }}
                                        placeholder="steps.entities.vatNumbers"
                                        className="h-[38px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                                      />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[11px] text-[#9ea4b0]">
                                        {tr("Condition operator", "Operatore condizione")}
                                      </span>
                                      <CompactDropdown
                                        fullWidth
                                        size="md"
                                        ariaLabel={tf("Condition operator Step {index}", "Operatore condizione Step {index}", { index: index + 1 })}
                                        options={conditionOperatorOptions}
                                        value={stepSafety.condition?.operator || "exists"}
                                        triggerClassName="bg-[#17191f]"
                                        onChange={(val) =>
                                          setSteps((prev) =>
                                            prev.map((s) =>
                                              s.id === step.id
                                                ? {
                                                    ...s,
                                                    condition: {
                                                      field: s.condition?.field || "",
                                                      operator: val as NodeConditionOperator,
                                                      value: s.condition?.value ?? "",
                                                    },
                                                  }
                                                : s
                                            )
                                          )
                                        }
                                      />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                      <label className="text-[11px] text-[#9ea4b0]">
                                        {tr("Comparison value", "Valore confronto")}
                                      </label>
                                      <input
                                        type="text"
                                        disabled={
                                          (stepSafety.condition?.operator || "exists") === "exists" ||
                                          stepSafety.condition?.operator === "not_exists"
                                        }
                                        value={
                                          stepSafety.condition?.value !== undefined &&
                                          stepSafety.condition?.value !== null
                                            ? String(stepSafety.condition.value)
                                            : ""
                                        }
                                        onChange={(e) => {
                                          const nextVal = e.target.value;
                                          setSteps((prev) =>
                                            prev.map((s) =>
                                              s.id === step.id
                                                ? {
                                                    ...s,
                                                    condition: {
                                                      field: s.condition?.field || "",
                                                      operator: s.condition?.operator || "equals",
                                                      value: nextVal,
                                                    },
                                                  }
                                                : s
                                            )
                                          );
                                        }}
                                        placeholder="approve_"
                                        className="h-[38px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] disabled:opacity-45 outline-none"
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <BlockVariableTray
                          blockId={step.id}
                          variables={stepVariables}
                          targetHintLabel={targetHintLabel}
                          copiedTokenKey={copiedTokenKey}
                          actionFeedbackText={
                            blockFeedback?.blockId === step.id
                              ? blockFeedback.message
                              : null
                          }
                          onSelectToken={(token) =>
                            handleSelectStepVariable(step, token)
                          }
                        />
                      </section>
                    </React.Fragment>
                  );
                })}

                <div aria-hidden="true" className="w-px h-5 bg-[#2a2e39] ml-7" />

                {/* ADD BLOCK TRAY WITH QUICK PROVIDER/ACTION SELECTION */}
                <div className="rw-squircle-tray bg-[#14151a] border border-dashed border-[#323642] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addStepWithAction(quickAddProvider)}
                      className="min-h-[38px] px-4 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[13px] font-medium text-[#f1f3f5] inline-flex items-center gap-2 cursor-pointer transition-colors motion-reduce:transition-none"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{tr("Add block", "Aggiungi blocco")}</span>
                    </button>

                    <CompactDropdown
                      size="md"
                      options={quickProviderOptions}
                      value={quickAddProvider}
                      ariaLabel={tr("Choose service to add", "Scegli servizio da aggiungere")}
                      triggerClassName="bg-[#17191f]"
                      onChange={(val) => {
                        const prov = val as NodeProviderId;
                        setQuickAddProvider(prov);
                        addStepWithAction(prov);
                      }}
                    />
                  </div>

                  {quickActionPresets.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#6c727f] mr-1">
                        {tr("Quick:", "Rapidi:")}
                      </span>
                      {quickActionPresets.map((preset) => (
                        <button
                          key={`${preset.provider}:${preset.actionId}`}
                          type="button"
                          onClick={() =>
                            addStepWithAction(preset.provider, preset.actionId)
                          }
                          className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3c4152] text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none"
                        >
                          <NodeProviderBadge provider={preset.provider} size="xs" />
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* JSON CODE EDITOR & LIVE PREVIEW TAB */
              <div className="rw-squircle-card bg-[#14151a] p-4 sm:p-5 flex flex-col gap-3.5 max-w-[1040px]">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-[12px] text-[#9ea4b0]">
                    <FileJson className="w-4 h-4 text-[#d4d8e0]" />
                    <span className="font-mono">chrono.workflow v1</span>
                    {jsonDirty && (
                      <span className="text-[11px] text-amber-300">
                        {tr(
                          "JSON edits not yet applied to blocks",
                          "Modifiche JSON non ancora applicate ai blocchi"
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={jsonFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportJsonFile}
                      aria-label={tr("Import JSON workflow definition", "Importa definizione workflow JSON")}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => jsonFileInputRef.current?.click()}
                      className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{tr("Import JSON", "Importa JSON")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        copyToClipboard(jsonText);
                        setCopiedJson(true);
                        setTimeout(() => setCopiedJson(false), 1500);
                      }}
                      className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedJson ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedJson ? tr("Copied", "Copiato") : tr("Copy", "Copia")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={downloadWorkflowCode}
                      className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{tr("Download .chrono.json", "Scarica .chrono.json")}</span>
                    </button>

                    {jsonDirty && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setJsonText(workflowCode);
                            setJsonDirty(false);
                            setJsonError(null);
                          }}
                          className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#9ea4b0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{tr("Reset", "Ripristina")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (applyWorkflowJson(jsonText)) {
                              onNotify(
                                tr("JSON definition applied to blocks.", "Definizione JSON applicata ai blocchi."),
                                "info"
                              );
                            }
                          }}
                          className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[11.5px] font-semibold cursor-pointer"
                        >
                          {tr("Apply to blocks", "Applica ai blocchi")}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {jsonError && (
                  <div
                    role="alert"
                    className="rw-squircle-control border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200"
                  >
                    {jsonError}
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`${formIdPrefix}-workflow-json`}
                    className="text-[11.5px] text-[#9ea4b0]"
                  >
                    {tr("Full JSON workflow definition", "Definizione completa workflow JSON")}
                  </label>
                  <textarea
                    id={`${formIdPrefix}-workflow-json`}
                    rows={22}
                    spellCheck={false}
                    value={jsonText}
                    onChange={(e) => {
                      setJsonText(e.target.value);
                      setJsonDirty(true);
                      if (jsonError) setJsonError(null);
                    }}
                    className="w-full min-h-[420px] p-3.5 rw-squircle-control border border-[#262932] bg-[#0d0e12] text-[12px] font-mono leading-relaxed text-[#d4d8e0] outline-none resize-y chrono-rework-scroll"
                  />
                </div>
              </div>
            )}
          </TabPanelTransition>
        </div>
      </div>

      <ConfirmDestructiveDialog
        open={Boolean(confirmRemoveStep)}
        title={tr("Remove this workflow block?", "Rimuovere questo blocco del flusso?")}
        itemName={confirmRemoveStep?.label}
        description={tr(
          "The block and its action configuration will be removed from the builder.",
          "Il blocco e la configurazione dell'azione verranno rimossi dall'editor."
        )}
        confirmLabel={tr("Remove block", "Rimuovi blocco")}
        onCancel={() => setConfirmRemoveStep(null)}
        onConfirm={() => {
          if (!confirmRemoveStep) return;
          setSteps((prev) => prev.filter((s) => s.id !== confirmRemoveStep.id));
          setConfirmRemoveStep(null);
        }}
      />
    </div>
  );
};
