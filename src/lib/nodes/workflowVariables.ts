import type {
  NodeOutputFieldDef,
  NodePluginCatalogEntry,
} from "@/lib/nodes/types";
import type { NodeProviderId } from "@/types";

export interface WorkflowVariableHint {
  token: string;
  label: string;
  sourceLabel: string;
  sample?: string;
}

interface ExtractedSampleField {
  path: string;
  sample?: string;
}

const FALLBACK_OUTPUT_FIELDS: NodeOutputFieldDef[] = [
  { key: "ok", label: "Esito esecuzione", sample: "true" },
  { key: "summary", label: "Riepilogo esecuzione" },
];

const RESERVED_TRIGGER_KEYS = new Set(["event", "provider"]);

function formatSampleValue(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    const str = String(value);
    return str.length > 80 ? `${str.slice(0, 77)}...` : str;
  }
  if (Array.isArray(value)) {
    try {
      const json = JSON.stringify(value);
      return json.length > 80 ? `${json.slice(0, 77)}...` : json;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function extractSampleFields(
  source: unknown,
  prefix = "",
  depth = 0
): ExtractedSampleField[] {
  if (!source || typeof source !== "object" || Array.isArray(source) || depth > 4) {
    return [];
  }

  const results: ExtractedSampleField[] = [];
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (!key) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = extractSampleFields(value, path, depth + 1);
      if (nested.length > 0) {
        results.push(...nested);
      } else {
        results.push({ path });
      }
      continue;
    }

    results.push({
      path,
      sample: formatSampleValue(value),
    });
  }

  return results;
}

export function buildAvailableVariablesForStep(params: {
  catalog: NodePluginCatalogEntry[];
  triggerProvider: NodeProviderId;
  triggerEvent: string;
  steps: Array<{
    provider: NodeProviderId;
    action?: string;
    actionId?: string;
    params?: Record<string, unknown>;
  }>;
  targetStepIndex: number;
}): WorkflowVariableHint[] {
  const hints: WorkflowVariableHint[] = [];
  const seenTokens = new Set<string>();

  const pushHint = (hint: WorkflowVariableHint) => {
    if (seenTokens.has(hint.token)) return;
    seenTokens.add(hint.token);
    hints.push(hint);
  };

  const triggerPlugin = params.catalog.find((p) => p.id === params.triggerProvider);
  const triggerDef = triggerPlugin?.triggers.find((t) => t.id === params.triggerEvent);
  const triggerSourceLabel = triggerPlugin
    ? `${triggerPlugin.name} - ${triggerDef?.label || params.triggerEvent}`
    : `Trigger - ${params.triggerEvent || params.triggerProvider}`;

  const sampleFields = extractSampleFields(triggerDef?.samplePayload);
  for (const field of sampleFields) {
    const topKey = field.path.split(".")[0];
    const token = RESERVED_TRIGGER_KEYS.has(topKey)
      ? `{{payload.${field.path}}}`
      : `{{trigger.${field.path}}}`;
    pushHint({
      token,
      label: field.path,
      sourceLabel: triggerSourceLabel,
      ...(field.sample !== undefined ? { sample: field.sample } : {}),
    });
  }

  pushHint({
    token: "{{trigger.event}}",
    label: "Evento trigger",
    sourceLabel: triggerSourceLabel,
    ...(params.triggerEvent ? { sample: params.triggerEvent } : {}),
  });

  pushHint({
    token: "{{trigger.provider}}",
    label: "Provider trigger",
    sourceLabel: triggerSourceLabel,
    sample: params.triggerProvider,
  });

  pushHint({
    token: "{{workspaceId}}",
    label: "ID Workspace",
    sourceLabel: "Contesto Workspace",
  });

  const safeTargetIndex = Number.isFinite(params.targetStepIndex)
    ? Math.max(0, Math.min(params.targetStepIndex, params.steps.length))
    : 0;

  for (let idx = 0; idx < safeTargetIndex; idx++) {
    const step = params.steps[idx];
    if (!step) continue;

    const actionId = (step.action || step.actionId || "").trim();
    const stepPlugin = params.catalog.find((p) => p.id === step.provider);
    const stepAction = stepPlugin?.actions.find((a) => a.id === actionId);
    const outputFields =
      stepAction?.outputFields && stepAction.outputFields.length > 0
        ? stepAction.outputFields
        : FALLBACK_OUTPUT_FIELDS;

    const rawOutputKey =
      typeof step.params?.outputKey === "string" ? step.params.outputKey.trim() : "";
    const stepNamespace = /^[a-zA-Z0-9_-]+$/.test(rawOutputKey)
      ? rawOutputKey
      : String(idx);

    const stepName = stepPlugin?.name || step.provider;
    const actionLabel = stepAction?.label || actionId || "Azione";
    const stepSourceLabel = `Step ${idx + 1} - ${stepName} (${actionLabel})`;

    for (const field of outputFields) {
      pushHint({
        token: `{{steps.${stepNamespace}.${field.key}}}`,
        label: field.label,
        sourceLabel: stepSourceLabel,
        ...(field.sample !== undefined ? { sample: field.sample } : {}),
      });
    }
  }

  return hints;
}
