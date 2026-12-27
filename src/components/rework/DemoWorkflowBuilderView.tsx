"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  Braces,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileJson,
  Heading2,
  Italic,
  Link2,
  List,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Webhook,
  Workflow,
} from "lucide-react";
import {
  escapeHtml,
  markdownToEmailHtml,
  markdownToTelegramHtml,
  sanitizeEmailHtml,
} from "@/lib/nodes/plugins/richText";
import type { NodeConnection, NodeProviderId } from "@/types";
import type { NodePluginCatalogEntry } from "@/lib/nodes/types";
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

function formatTriggerTechnicalSlug(provider: NodeProviderId, event: string): string {
  const cleanEvent = (event || "").trim();
  if (!cleanEvent) return provider;
  if (cleanEvent.startsWith(`${provider}.`)) return cleanEvent;
  return `${provider}.${cleanEvent}`;
}

function formatActionTechnicalSlug(provider: NodeProviderId, actionId: string): string {
  const cleanAction = (actionId || "").trim();
  if (!cleanAction) return provider;
  if (cleanAction.startsWith(`${provider}.`)) return cleanAction;
  return `${provider}.${cleanAction}`;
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
  variables: WorkflowVariableHint[]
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
    } else if (/^Contesto Workspace$/i.test(rawSource)) {
      heading = "Workspace";
      detail = "Contesto attivo";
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
  const [expanded, setExpanded] = useState(true);
  const grouped = useMemo(() => groupVariablesBySource(variables), [variables]);

  if (variables.length === 0) return null;

  return (
    <div className="rw-squircle-control bg-[#111216] border border-[#22252f] p-3 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#d4d8e0]">
            <Braces className="w-3.5 h-3.5 text-[#9ea4b0] shrink-0" />
            <span>Variabili disponibili</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
            {variables.length}
          </span>
          {targetHintLabel && (
            <span className="text-[11px] text-[#7c8290] truncate">
              Campo attivo: {targetHintLabel}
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
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] text-[#9ea4b0] hover:text-[#f1f3f5] cursor-pointer transition-colors motion-reduce:transition-none"
          >
            {expanded ? "Comprimi" : "Mostra"}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="flex flex-col gap-2 max-h-48 overflow-y-auto chrono-rework-scroll pr-1">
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
                    ? `${item.label} (es. ${item.sample})`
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
                        "h-[24px] px-2 rw-squircle-badge-sm border text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none",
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
      )}
    </div>
  );
};

export const DemoWorkflowBuilderView: React.FC<DemoWorkflowBuilderViewProps> = ({
  mode,
  initialNode,
  projects,
  connections,
  catalog,
  onBack,
  onSave,
  onTestRun,
  onOpenAddConnection,
  onNotify,
}) => {
  const formIdPrefix = useId();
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
      setSteps(
        initialNode.steps.length > 0
          ? initialNode.steps.map((st, idx) => ({
              id: st.id || `step-${idx + 1}`,
              provider: st.provider,
              actionId: st.action,
              connectionId: st.connectionId || null,
              params: {
                ...buildDefaultParamsForAction(effectiveCatalog, st.provider, st.action),
                ...(st.params || {}),
              },
            }))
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
      { value: "all", label: "Tutti i progetti" },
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
    [projects]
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
      { value: "__none__", label: "Automatica / Webhook generico" },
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
        label: "+ Configura setup",
        icon: <Plus className="w-3.5 h-3.5" />,
      });
    }
    return opts;
  }, [triggerMatchingConns, onOpenAddConnection]);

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
    () =>
      JSON.stringify(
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
            },
            steps: steps.map((step) => ({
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
              params: step.params,
            })),
          },
        },
        null,
        2
      ),
    [
      name,
      description,
      enabled,
      projectScope,
      triggerProvider,
      triggerEvent,
      triggerEventMeta?.label,
      triggerConnectionId,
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
      setJsonError("Sintassi JSON non valida. Correggi la struttura prima di applicare.");
      return false;
    }

    if (!isRecord(parsed)) {
      setJsonError("Il payload JSON deve essere un oggetto.");
      return false;
    }
    if (parsed.format && parsed.format !== "chrono.workflow") {
      setJsonError("Formato non supportato. Atteso chrono.workflow.");
      return false;
    }
    if (parsed.version !== undefined && parsed.version !== 1) {
      setJsonError("Versione non supportata. Usa version: 1.");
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
        "Trigger sconosciuto o non presente nel catalogo attivo."
      );
      return false;
    }

    const rawSteps = Array.isArray(source.steps) ? source.steps : [];
    if (rawSteps.length === 0) {
      setJsonError("Il workflow deve contenere almeno un blocco in steps.");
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
        setJsonError(`Lo step ${i + 1} non è un oggetto JSON valido.`);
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
          `Lo step ${i + 1} contiene un provider o una operazione sconosciuta.`
        );
        return false;
      }

      const rawId = readOptionalString(item.id);
      const params = {
        ...buildDefaultParamsForAction(effectiveCatalog, provMeta.id, actMeta.id),
        ...readWorkflowParams(item.params),
      };
      const connId = resolveConn(provMeta.id, item.connectionId, item.connectionName);

      nextSteps.push({
        id:
          rawId ||
          `step-${Date.now()}-${i}-${Math.random().toString(16).slice(2, 6)}`,
        provider: provMeta.id,
        actionId: actMeta.id,
        connectionId: connId,
        params,
      });
    }

    const trigConnId = resolveConn(
      trigProvMeta.id,
      rawTrigger.connectionId ?? source.triggerConnectionId,
      rawTrigger.connectionName ?? source.triggerConnectionName
    );

    setName(nextName);
    setDescription(nextDescription);
    setEnabled(nextEnabled);
    setProjectScope(matchedProject ? matchedProject.id : "all");
    setTriggerProvider(trigProvMeta.id);
    setTriggerEvent(trigEvMeta.id);
    setTriggerConnectionId(trigConnId);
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
    showBlockFeedback("trigger", token, "Copiata negli appunti");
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
      showBlockFeedback(step.id, token, "Copiata negli appunti");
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

    showBlockFeedback(step.id, token, `Inserita in ${targetField.label}`);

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
      const inner = selected || "testo";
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
      const inner = selected || "testo";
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
      const inner = selected || "codice";
      if (modeKind === "html") {
        insert = `<code>${inner}</code>`;
        caretOffset = selected ? insert.length : 6 + inner.length;
      } else {
        insert = `\`${inner}\``;
        caretOffset = selected ? insert.length : 1 + inner.length;
      }
    } else if (kind === "heading") {
      const inner = selected || "Titolo";
      insert = modeKind === "html" ? `<h3>${inner}</h3>` : `## ${inner}`;
      caretOffset = insert.length;
    } else if (kind === "list") {
      const lines = (selected || "Elemento")
        .split("\n")
        .map((l) => (modeKind === "html" ? `<li>${l}</li>` : `- ${l}`));
      insert = modeKind === "html" ? `<ul>\n${lines.join("\n")}\n</ul>` : lines.join("\n");
      caretOffset = insert.length;
    } else {
      const inner = selected || "Apri dettaglio";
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
        onNotify(`File "${file.name}" importato nei blocchi.`, "info");
      }
    } catch {
      setJsonError(`Impossibile leggere il file ${file.name}.`);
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
      setBuilderError("Inserisci un nome per il flusso prima di salvare.");
      nameInputRef.current?.focus();
      return;
    }

    if (steps.length === 0) {
      setBuilderTab("visual");
      setBuilderError("Aggiungi almeno un blocco operazione.");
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
          `Completa il campo obbligatorio "${missingField.label}" nello Step ${idx + 1}.`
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
          return {
            id: s.id,
            provider: s.provider,
            action: s.actionId,
            label: stAct?.label || s.actionId,
            connectionId: resolvedStepConnId,
            connectionName: resolvedStepConn?.name || null,
            customLogoUrl: getConnectionLogoUrl(resolvedStepConn),
            params: s.params,
          };
        }),
        runCount: initialNode?.runCount || 0,
        avgDurationMs: initialNode?.avgDurationMs || 120,
        lastRun: initialNode?.lastRun || "Mai eseguito",
        inboundUrl: initialNode?.inboundUrl,
      };

      await onSave(payload, mode === "create");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Salvataggio flusso non riuscito.";
      setBuilderError(msg);
      onNotify(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestRun = async () => {
    if (mode !== "edit" || !initialNode || !onTestRun) return;
    setTesting(true);
    try {
      await onTestRun(initialNode.id);
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : "Esecuzione test non riuscita.",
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
        label: "Issue Chrono",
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
  }, [actionProviders]);

  const quickProviderOptions = useMemo<CompactOption[]>(
    () =>
      actionProviders.map((ap) => ({
        value: ap.id,
        label: ap.name,
        icon: <NodeProviderBadge provider={ap.id} size="xs" />,
        hint: `${ap.actions.length} azioni`,
      })),
    [actionProviders]
  );

  if (mode === "edit" && !initialNode) {
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="px-5 md:px-7 pt-2 pb-4 shrink-0">
          <div className="w-full max-w-[1160px]">
            <PlaneSectionHeadingTabs
              icon={<Workflow className="w-4 h-4" />}
              title="Flusso"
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
                  <span>Torna ai flussi</span>
                </button>
              }
            />
          </div>
        </div>
        <div className="px-5 md:px-7 pb-10">
          <div className="w-full max-w-[760px] rw-squircle-card bg-[#14151a] p-6 flex flex-col items-start gap-3">
            <h3 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
              Flusso non disponibile
            </h3>
            <p className="text-[12.5px] text-[#9ea4b0]">
              Il flusso richiesto non risulta nel workspace attivo oppure il caricamento è ancora in corso.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Torna ai flussi</span>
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
            title={mode === "edit" ? "Modifica flusso" : "Nuovo flusso"}
            tabs={[
              { id: "visual", label: "Blocchi", count: steps.length + 1 },
              { id: "code", label: "Codice JSON" },
            ]}
            activeTab={builderTab}
            onChangeTab={handleTabChange}
            rightActions={
              <>
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[30px] px-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] hover:bg-[#242730] text-[12px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Torna ai flussi</span>
                </button>

                <CompactDropdown
                  options={projectOptions}
                  value={projectScope}
                  onChange={setProjectScope}
                  ariaLabel="Progetto target"
                  triggerClassName="min-h-[30px] max-w-[190px] bg-[#17191f]"
                />

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => setEnabled((v) => !v)}
                  className={cn(
                    "min-h-[30px] px-2.5 rw-squircle-control border text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none",
                    enabled
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                      : "border-[#262932] bg-[#17191f] text-[#9ea4b0] hover:text-[#f1f3f5]"
                  )}
                >
                  {enabled ? (
                    <Play className="w-3 h-3" />
                  ) : (
                    <Pause className="w-3 h-3" />
                  )}
                  <span>{enabled ? "Attivo" : "In pausa"}</span>
                </button>

                {mode === "edit" && initialNode && onTestRun && (
                  <button
                    type="button"
                    disabled={testing || submitting}
                    onClick={() => void handleTestRun()}
                    className="min-h-[30px] px-3 rw-squircle-control border border-[#2d303c] bg-[#17191f] hover:bg-[#242730] disabled:opacity-50 text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-wait transition-colors motion-reduce:transition-none"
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
                      <Play className="w-3 h-3 text-emerald-400" />
                    )}
                    <span>{testing ? "Esecuzione..." : "Testa"}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting || !name.trim() || steps.length === 0}
                  onClick={() => void handleSave()}
                  className="min-h-[30px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-40 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none"
                >
                  <span>{submitting ? "Salvataggio..." : "Salva flusso"}</span>
                </button>
              </>
            }
          />

          {/* Borderless Workflow Name & Description Strip */}
          <div className="flex flex-col gap-1 pt-1">
            <label htmlFor={`${formIdPrefix}-workflow-name`} className="sr-only">
              Nome flusso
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
              placeholder="Nome del flusso (es. Notifica Discord + Email su issue completata)"
              className="rw-borderless-input rw-validated-input rw-font-display w-full bg-transparent text-[19px] sm:text-[21px] font-semibold tracking-tight text-[#f1f3f5] placeholder:text-[#5e6573] focus:outline-none"
            />
            <label htmlFor={`${formIdPrefix}-workflow-desc`} className="sr-only">
              Descrizione flusso
            </label>
            <input
              id={`${formIdPrefix}-workflow-desc`}
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrizione sintetica dello scopo operativo (opzionale)"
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
                  aria-label="Blocco trigger iniziale"
                  className="rw-squircle-card bg-[#14151a] p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <NodeProviderBadge
                        provider={triggerProvider}
                        customLogoUrl={getConnectionLogoUrl(selectedTriggerConn)}
                        size="md"
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-[#7c8290]">
                            Trigger
                          </span>
                          <span className="text-[14px] font-semibold text-[#f1f3f5] truncate">
                            {getProviderDisplayName(triggerProvider)}
                          </span>
                          <span className="text-[12.5px] text-[#9ea4b0] truncate">
                            {triggerEventMeta?.label || triggerEvent}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#7c8290] truncate">
                          {triggerEventMeta?.description ||
                            "Seleziona sorgente ed evento iniziale."}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {triggerEventMeta?.inboundWebhook && (
                        <span className="text-[11px] font-mono text-[#9ea4b0]">
                          Webhook inbound
                        </span>
                      )}
                      <code className="px-2.5 py-1 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[11px] font-mono text-[#f1f3f5]">
                        {formatTriggerTechnicalSlug(triggerProvider, triggerEvent)}
                      </code>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11.5px] text-[#9ea4b0]">Provider</span>
                      <CompactDropdown
                        fullWidth
                        ariaLabel="Provider trigger"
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

                    <div className="flex flex-col gap-1">
                      <span className="text-[11.5px] text-[#9ea4b0]">Evento</span>
                      <CompactDropdown
                        fullWidth
                        ariaLabel="Evento trigger"
                        options={triggerEventOptions}
                        value={triggerEvent}
                        triggerClassName="bg-[#17191f]"
                        onChange={setTriggerEvent}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[11.5px] text-[#9ea4b0]">
                        Setup connessione
                      </span>
                      <CompactDropdown
                        fullWidth
                        ariaLabel="Setup connessione trigger"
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
                        <span>{copiedInboundUrl ? "Copiato" : "Copia URL"}</span>
                      </button>
                    </div>
                  )}

                  {triggerEventMeta?.inboundWebhook &&
                    !(mode === "edit" && initialNode?.inboundUrl) && (
                      <p className="text-[11.5px] text-[#7c8290]">
                        URL webhook inbound e Bearer Token verranno generati al salvataggio del flusso.
                      </p>
                    )}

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
                            label: "Parametri manuali dello step",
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
                            label: "+ Configura setup",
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
                        aria-label={`Blocco Step ${index + 1}`}
                        className="rw-squircle-card bg-[#14151a] p-4 sm:p-5 flex flex-col gap-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <NodeProviderBadge
                              provider={step.provider}
                              customLogoUrl={getConnectionLogoUrl(selectedStepConn)}
                              size="md"
                            />
                            <div className="flex flex-col min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-mono text-[#7c8290]">
                                  Step {index + 1}
                                </span>
                                <span className="text-[14px] font-semibold text-[#f1f3f5] truncate">
                                  {getProviderDisplayName(step.provider)}
                                </span>
                                <span className="text-[12.5px] text-[#9ea4b0] truncate">
                                  {stepAct?.label || step.actionId}
                                </span>
                              </div>
                              <p className="text-[12px] text-[#7c8290] truncate">
                                {stepAct?.description ||
                                  "Operazione eseguita in sequenza."}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <code className="px-2.5 py-1 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[11px] font-mono text-[#f1f3f5]">
                              {formatActionTechnicalSlug(step.provider, step.actionId)}
                            </code>

                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveStep(index, -1)}
                              aria-label={`Sposta Step ${index + 1} su`}
                              title="Sposta su"
                              className="w-7 h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] disabled:opacity-30 text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer disabled:cursor-default"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={index === steps.length - 1}
                              onClick={() => moveStep(index, 1)}
                              aria-label={`Sposta Step ${index + 1} giu`}
                              title="Sposta giu"
                              className="w-7 h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] disabled:opacity-30 text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer disabled:cursor-default"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>

                            {steps.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSteps((prev) =>
                                    prev.filter((s) => s.id !== step.id)
                                  )
                                }
                                aria-label={`Rimuovi Step ${index + 1}`}
                                title="Rimuovi blocco"
                                className="w-7 h-7 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-rose-500/40 text-[#9ea4b0] hover:text-rose-300 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          <div className="flex flex-col gap-1">
                            <span className="text-[11.5px] text-[#9ea4b0]">
                              Provider
                            </span>
                            <CompactDropdown
                              fullWidth
                              ariaLabel={`Provider Step ${index + 1}`}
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

                          <div className="flex flex-col gap-1">
                            <span className="text-[11.5px] text-[#9ea4b0]">
                              Operazione
                            </span>
                            <CompactDropdown
                              fullWidth
                              ariaLabel={`Operazione Step ${index + 1}`}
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

                          <div className="flex flex-col gap-1">
                            <span className="text-[11.5px] text-[#9ea4b0]">
                              Setup connessione
                            </span>
                            {stepConnOptions.length > 0 ? (
                              <CompactDropdown
                                fullWidth
                                ariaLabel={`Setup connessione Step ${index + 1}`}
                                options={stepConnOptions}
                                value={
                                  step.connectionId ||
                                  (stepAct?.requiresConnection && matchingConns[0]
                                    ? matchingConns[0].id
                                    : stepAct?.requiresConnection
                                      ? ""
                                      : "__none__")
                                }
                                placeholder="Seleziona setup"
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
                              <div className="h-[30px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12px] text-[#7c8290] flex items-center">
                                Nessun setup richiesto
                              </div>
                            )}
                          </div>
                        </div>

                        {stepAct?.requiresConnection && matchingConns.length === 0 && (
                          <div className="px-3 py-2 rw-squircle-control bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-amber-200">
                            <span>
                              Questo blocco richiede una connessione attiva per {getProviderDisplayName(step.provider)}.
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
                                className="h-[24px] px-2.5 rw-squircle-control bg-[#17191f] border border-amber-400/35 hover:border-amber-300 text-[11px] text-amber-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Configura setup</span>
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
                                    return `<!DOCTYPE html><html><body style="${bodyStyle}">${renderedHtml || "<span style='color:#6c727f'>Nessun contenuto</span>"}</body></html>`;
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
                                                : "Testo"}
                                        </span>
                                        {(
                                          [
                                            { id: "bold", label: "Grassetto", Icon: Bold },
                                            { id: "italic", label: "Corsivo", Icon: Italic },
                                            { id: "code", label: "Codice", Icon: Code2 },
                                            { id: "heading", label: "Titolo", Icon: Heading2 },
                                            { id: "list", label: "Elenco", Icon: List },
                                            { id: "link", label: "Link", Icon: Link2 },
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
                                          <span>Anteprima</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  {isWide ? (
                                    isPreviewOpen && showRichToolbar ? (
                                      <iframe
                                        sandbox=""
                                        title={`Anteprima ${field.label}`}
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
                                      className="rw-validated-input h-[34px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                                    />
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
                      className="min-h-[32px] px-3.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[12px] font-medium text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer transition-colors motion-reduce:transition-none"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Aggiungi blocco</span>
                    </button>

                    <CompactDropdown
                      options={quickProviderOptions}
                      value={quickAddProvider}
                      ariaLabel="Scegli servizio da aggiungere"
                      triggerClassName="min-h-[32px] bg-[#17191f]"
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
                        Rapidi:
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
                        Modifiche JSON non ancora applicate ai blocchi
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={jsonFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportJsonFile}
                      aria-label="Importa definizione workflow JSON"
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => jsonFileInputRef.current?.click()}
                      className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Importa JSON</span>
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
                      <span>{copiedJson ? "Copiato" : "Copia"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={downloadWorkflowCode}
                      className="h-[28px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Scarica .chrono.json</span>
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
                          <span>Ripristina</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (applyWorkflowJson(jsonText)) {
                              onNotify(
                                "Definizione JSON applicata ai blocchi.",
                                "info"
                              );
                            }
                          }}
                          className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[11.5px] font-semibold cursor-pointer"
                        >
                          Applica ai blocchi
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
                    Definizione completa workflow JSON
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
    </div>
  );
};
