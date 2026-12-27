import { randomBytes } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { isMissingRelationError } from "@/lib/costService";
import { decryptSecrets } from "@/lib/nodes/crypto";
import { getNodePlugin } from "@/lib/nodes/registry";
import type {
  NodeConnectionMaterial,
  NodeExecutionContext,
} from "@/lib/nodes/types";
import type {
  NodeConnection,
  NodeProviderId,
  NodeRun,
  NodeStepConfig,
  NodeWorkflow,
} from "@/types";

export function mapNodeConnectionRow(row: Record<string, any>): NodeConnection {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    provider: row.provider as NodeProviderId,
    name: String(row.name || ""),
    status: row.status === "paused" || row.status === "error" ? row.status : "active",
    authType: row.auth_type || "api_key",
    config: row.config && typeof row.config === "object" ? row.config : {},
    hasCredentials: Boolean(row.has_credentials),
    credentialHint: row.credential_hint ? String(row.credential_hint) : null,
    lastTestedAt: row.last_tested_at ? String(row.last_tested_at) : null,
    lastError: row.last_error ? String(row.last_error) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function mapNodeWorkflowRow(row: Record<string, any>): NodeWorkflow {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    projectId: row.project_id ? String(row.project_id) : null,
    name: String(row.name || ""),
    description: row.description ? String(row.description) : null,
    enabled: row.enabled !== false,
    triggerProvider: row.trigger_provider as NodeProviderId,
    triggerEvent: String(row.trigger_event || ""),
    triggerConnectionId: row.trigger_connection_id ? String(row.trigger_connection_id) : null,
    triggerConfig:
      row.trigger_config && typeof row.trigger_config === "object" ? row.trigger_config : {},
    hasInboundWebhook: Boolean(row.inbound_token_hash),
    steps: Array.isArray(row.steps) ? row.steps : [],
    lastRunAt: row.last_run_at ? String(row.last_run_at) : null,
    runCount: Number(row.run_count || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function mapNodeRunRow(row: Record<string, any>): NodeRun {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    nodeId: String(row.node_id || ""),
    status: row.status || "failed",
    triggerEvent: String(row.trigger_event || ""),
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
    inputPayload:
      row.input_payload && typeof row.input_payload === "object" ? row.input_payload : {},
    outputPayload:
      row.output_payload && typeof row.output_payload === "object" ? row.output_payload : {},
    errorMessage: row.error_message ? String(row.error_message) : null,
    durationMs: typeof row.duration_ms === "number" ? row.duration_ms : null,
    executedAt: String(row.executed_at || new Date().toISOString()),
  };
}

export async function loadConnectionMaterial(
  workspaceId: string,
  connectionId: string
): Promise<NodeConnectionMaterial | null> {
  const supabase = getSupabaseAdmin();
  const [{ data: conn }, { data: secretRow }] = await Promise.all([
    supabase
      .from("node_connections")
      .select("*")
      .eq("id", connectionId)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    supabase
      .from("node_connection_secrets")
      .select("credentials_encrypted")
      .eq("connection_id", connectionId)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);

  if (!conn) return null;

  let credentials: Record<string, string> = {};
  if (secretRow?.credentials_encrypted) {
    credentials = decryptSecrets(secretRow.credentials_encrypted);
  }

  return {
    id: conn.id,
    workspaceId: conn.workspace_id,
    provider: conn.provider as NodeProviderId,
    name: conn.name,
    config: conn.config && typeof conn.config === "object" ? conn.config : {},
    credentials,
  };
}

export interface ExecutionSpanRecord {
  id: string;
  provider: NodeProviderId;
  operation: string;
  startMs: number;
  durationMs: number;
  status: "pending" | "running" | "success" | "failed" | "skipped";
  detail: string;
  logs?: string[];
  error?: string | null;
  output?: unknown;
}

export type NodeRunProgressEvent =
  | { type: "run:started"; run: NodeRun }
  | { type: "step:running"; runId: string; stepIndex: number; spans: ExecutionSpanRecord[] }
  | { type: "step:finished"; runId: string; stepIndex: number; spans: ExecutionSpanRecord[] }
  | { type: "run:finished"; run: NodeRun };

export async function executeNodeWorkflow(params: {
  node: NodeWorkflow;
  accountId: string;
  inputPayload: Record<string, unknown>;
  idempotencyKey?: string | null;
  onProgress?: (event: NodeRunProgressEvent) => void;
}): Promise<NodeRun> {
  const startedAt = Date.now();
  const supabase = getSupabaseAdmin();
  const runId = `nrun-${Date.now()}-${randomBytes(2).toString("hex")}`;

  if (params.idempotencyKey) {
    const { data: existingRun } = await supabase
      .from("node_runs")
      .select("*")
      .eq("node_id", params.node.id)
      .eq("idempotency_key", params.idempotencyKey)
      .maybeSingle();

    if (existingRun) {
      return mapNodeRunRow(existingRun);
    }
  }

  const steps: NodeStepConfig[] = Array.isArray(params.node.steps) ? params.node.steps : [];
  const stepOutputs: Record<string, unknown> = {};
  const executionSpans: ExecutionSpanRecord[] = [
    {
      id: `${runId}-trigger`,
      provider: params.node.triggerProvider,
      operation: `${params.node.triggerProvider}.${params.node.triggerEvent}`,
      startMs: 0,
      durationMs: 4,
      status: "success",
      detail: `Trigger ricevuto: ${params.node.triggerEvent}`,
      logs: [`[+0ms] Trigger ${params.node.triggerProvider}.${params.node.triggerEvent} ricevuto`],
      output: params.inputPayload,
    },
    ...steps.map((st, idx) => ({
      id: `${runId}-s${idx + 1}`,
      provider: st.provider,
      operation: `${st.provider}.${st.action}`,
      startMs: 0,
      durationMs: 0,
      status: "pending" as const,
      detail: "In attesa nella sequenza",
      logs: [] as string[],
      error: null,
    })),
  ];

  const executedAt = new Date().toISOString();
  const initialRunPayload = { _spans: executionSpans };
  await supabase.from("node_runs").insert({
    id: runId,
    workspace_id: params.node.workspaceId,
    node_id: params.node.id,
    status: "running",
    trigger_event: params.node.triggerEvent,
    idempotency_key: params.idempotencyKey || null,
    input_payload: params.inputPayload,
    output_payload: initialRunPayload,
    executed_at: executedAt,
  });

  params.onProgress?.({
    type: "run:started",
    run: {
      id: runId,
      workspaceId: params.node.workspaceId,
      nodeId: params.node.id,
      status: "running",
      triggerEvent: params.node.triggerEvent,
      idempotencyKey: params.idempotencyKey || null,
      inputPayload: params.inputPayload,
      outputPayload: structuredClone(initialRunPayload),
      errorMessage: null,
      durationMs: 4,
      executedAt,
    },
  });

  const persistProgressSnapshot = async () => {
    await supabase
      .from("node_runs")
      .update({
        output_payload: {
          ...stepOutputs,
          _spans: executionSpans,
        },
        duration_ms: Date.now() - startedAt,
      })
      .eq("id", runId);
  };

  let finalStatus: "success" | "failed" = "success";
  let errorMessage: string | null = null;

  try {
    for (let idx = 0; idx < steps.length; idx++) {
      const step = steps[idx];
      const spanIndex = idx + 1;
      const stepStartMs = Math.max(0, Date.now() - startedAt);
      const plugin = getNodePlugin(step.provider);
      const actionDef = plugin?.actions.find((a) => a.id === step.action);

      executionSpans[spanIndex] = {
        ...executionSpans[spanIndex],
        startMs: stepStartMs,
        durationMs: 0,
        status: "running",
        detail: `Esecuzione ${actionDef?.label || step.action}...`,
        logs: [
          `[+${stepStartMs}ms] Avvio step ${idx + 1}/${steps.length}: ${step.provider}.${step.action}`,
        ],
      };

      params.onProgress?.({
        type: "step:running",
        runId,
        stepIndex: idx,
        spans: structuredClone(executionSpans),
      });
      void persistProgressSnapshot();

      const markRemainingSkipped = () => {
        for (let rem = spanIndex + 1; rem < executionSpans.length; rem++) {
          executionSpans[rem] = {
            ...executionSpans[rem],
            status: "skipped",
            detail: "Saltato a causa dell'errore nello step precedente",
            logs: ["Step saltato per blocco precedente"],
          };
        }
      };

      if (!plugin) {
        const msg = `Plugin '${step.provider}' non registrato`;
        const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
        executionSpans[spanIndex] = {
          ...executionSpans[spanIndex],
          durationMs: stepDurationMs,
          status: "failed",
          detail: msg,
          error: msg,
          logs: [...(executionSpans[spanIndex].logs || []), `[+${stepStartMs + stepDurationMs}ms] ERRORE: ${msg}`],
        };
        markRemainingSkipped();
        params.onProgress?.({
          type: "step:finished",
          runId,
          stepIndex: idx,
          spans: structuredClone(executionSpans),
        });
        throw new Error(msg);
      }

      if (!actionDef) {
        const msg = `Azione '${step.action}' non trovata su plugin '${step.provider}'`;
        const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
        executionSpans[spanIndex] = {
          ...executionSpans[spanIndex],
          durationMs: stepDurationMs,
          status: "failed",
          detail: msg,
          error: msg,
          logs: [...(executionSpans[spanIndex].logs || []), `[+${stepStartMs + stepDurationMs}ms] ERRORE: ${msg}`],
        };
        markRemainingSkipped();
        params.onProgress?.({
          type: "step:finished",
          runId,
          stepIndex: idx,
          spans: structuredClone(executionSpans),
        });
        throw new Error(msg);
      }

      let connection: NodeConnectionMaterial | null = null;
      if (step.connectionId) {
        connection = await loadConnectionMaterial(params.node.workspaceId, step.connectionId);
        if (!connection) {
          const msg = `Connessione '${step.connectionId}' non trovata`;
          const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
          executionSpans[spanIndex] = {
            ...executionSpans[spanIndex],
            durationMs: stepDurationMs,
            status: "failed",
            detail: msg,
            error: msg,
            logs: [...(executionSpans[spanIndex].logs || []), `[+${stepStartMs + stepDurationMs}ms] ERRORE: ${msg}`],
          };
          markRemainingSkipped();
          params.onProgress?.({
            type: "step:finished",
            runId,
            stepIndex: idx,
            spans: structuredClone(executionSpans),
          });
          throw new Error(msg);
        }
      } else if (actionDef.requiresConnection) {
        const msg = `Azione '${actionDef.label}' richiede una connessione '${plugin.name}'`;
        const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
        executionSpans[spanIndex] = {
          ...executionSpans[spanIndex],
          durationMs: stepDurationMs,
          status: "failed",
          detail: msg,
          error: msg,
          logs: [...(executionSpans[spanIndex].logs || []), `[+${stepStartMs + stepDurationMs}ms] ERRORE: ${msg}`],
        };
        markRemainingSkipped();
        params.onProgress?.({
          type: "step:finished",
          runId,
          stepIndex: idx,
          spans: structuredClone(executionSpans),
        });
        throw new Error(msg);
      }

      const ctx: NodeExecutionContext = {
        workspaceId: params.node.workspaceId,
        accountId: params.accountId,
        nodeId: params.node.id,
        triggerProvider: params.node.triggerProvider,
        triggerEvent: params.node.triggerEvent,
        payload: params.inputPayload,
        stepOutputs,
        connection,
      };

      const res = await plugin.executeAction(step.action, step.params || {}, ctx);
      const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
      const outputAlias =
        (typeof step.params?.outputKey === "string" && step.params.outputKey.trim()) ||
        step.id ||
        `step${idx + 1}`;

      const stepOutput = res.output || { ok: res.ok };
      stepOutputs[outputAlias] = stepOutput;
      stepOutputs[`step${idx + 1}`] = stepOutput;
      stepOutputs[`step_${idx + 1}`] = stepOutput;
      stepOutputs[String(idx)] = stepOutput;

      const detailSummary = !res.ok
        ? res.error || `Errore nello step ${idx + 1} (${plugin.name})`
        : typeof res.output?.summary === "string"
          ? res.output.summary
          : typeof res.output?.documentNumber === "string"
            ? `Documento ${res.output.documentNumber}`
            : `Step ${actionDef.label} completato`;

      const stepLogs = [
        ...(executionSpans[spanIndex].logs || []),
        connection ? `[+${stepStartMs + 2}ms] Setup: ${connection.name}` : `[+${stepStartMs + 2}ms] Esecuzione diretta senza setup esterno`,
        res.ok
          ? `[+${stepStartMs + stepDurationMs}ms] OK (${stepDurationMs}ms): ${detailSummary}`
          : `[+${stepStartMs + stepDurationMs}ms] ERRORE (${stepDurationMs}ms): ${res.error || detailSummary}`,
      ];

      executionSpans[spanIndex] = {
        ...executionSpans[spanIndex],
        durationMs: stepDurationMs,
        status: res.ok ? "success" : "failed",
        detail: detailSummary,
        logs: stepLogs,
        error: res.ok ? null : res.error || detailSummary,
        output: stepOutputs[outputAlias],
      };

      if (!res.ok) {
        markRemainingSkipped();
      }

      params.onProgress?.({
        type: "step:finished",
        runId,
        stepIndex: idx,
        spans: structuredClone(executionSpans),
      });

      if (!res.ok) {
        throw new Error(res.error || `Errore nello step ${idx + 1} (${plugin.name})`);
      }
    }
  } catch (err: any) {
    finalStatus = "failed";
    errorMessage = err?.message || "Errore durante esecuzione Node";
  }

  const persistedOutputPayload: Record<string, unknown> = {
    ...stepOutputs,
    _spans: executionSpans,
  };

  const durationMs = Date.now() - startedAt;
  const finishedAt = new Date().toISOString();

  const [{ data: updatedRun }] = await Promise.all([
    supabase
      .from("node_runs")
      .update({
        status: finalStatus,
        output_payload: persistedOutputPayload,
        error_message: errorMessage,
        duration_ms: durationMs,
      })
      .eq("id", runId)
      .select()
      .single(),
    supabase
      .from("nodes")
      .update({
        last_run_at: finishedAt,
        run_count: (params.node.runCount || 0) + 1,
        updated_at: finishedAt,
      })
      .eq("id", params.node.id),
  ]);

  const finalRun = updatedRun
    ? mapNodeRunRow(updatedRun)
    : {
        id: runId,
        workspaceId: params.node.workspaceId,
        nodeId: params.node.id,
        status: finalStatus,
        triggerEvent: params.node.triggerEvent,
        idempotencyKey: params.idempotencyKey || null,
        inputPayload: params.inputPayload,
        outputPayload: persistedOutputPayload,
        errorMessage,
        durationMs,
        executedAt: finishedAt,
      };

  params.onProgress?.({
    type: "run:finished",
    run: finalRun,
  });

  return finalRun;
}

/**
 * Dispatches an internal Chrono workspace event to all enabled matching Nodes.
 * Safe no-op when the nodes table is not migrated yet.
 */
export async function dispatchChronoNodeEvent(params: {
  workspaceId: string;
  accountId: string;
  event: string;
  projectId?: string | null;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("nodes")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("trigger_provider", "chrono")
      .eq("trigger_event", params.event)
      .eq("enabled", true);

    if (error) {
      if (!isMissingRelationError(error)) {
        console.warn("[Nodes Dispatch] Query warning:", error.message);
      }
      return;
    }

    const candidates = (data || [])
      .map(mapNodeWorkflowRow)
      .filter((n) => !n.projectId || (params.projectId && n.projectId === params.projectId));

    for (const node of candidates) {
      await executeNodeWorkflow({
        node,
        accountId: params.accountId,
        inputPayload: params.payload,
        idempotencyKey: params.idempotencyKey ? `${params.idempotencyKey}:${node.id}` : null,
      });
    }
  } catch (err) {
    console.warn("[Nodes Dispatch] Non-fatal dispatch error:", err);
  }
}
