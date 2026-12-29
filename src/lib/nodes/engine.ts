import { randomBytes } from "crypto";
import { trStatic } from "@/i18n/translator";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import { isMissingRelationError } from "@/lib/costService";
import { decryptSecrets } from "@/lib/nodes/crypto";
import {
  getProviderOAuthSpec,
  getValidProviderAccessToken,
  isProviderOAuthSupported,
  resolveSupabaseServiceKeyFromOAuth,
} from "@/lib/nodes/providerOAuth";
import { getNodePlugin } from "@/lib/nodes/registry";
import {
  computeRetryDelayMs,
  evaluateWorkflowCondition,
  isPermanentStepError,
  normalizeInboundWebhookPayload,
  sanitizeStepSafetyConfig,
  sanitizeTriggerFilter,
} from "@/lib/nodes/safety";
import type {
  NodeActionResult,
  NodeConnectionMaterial,
  NodeExecutionContext,
} from "@/lib/nodes/types";
import type {
  GoogleOAuthIdentitySummary,
  NodeConnection,
  NodeProviderId,
  NodeRun,
  NodeStepConfig,
  NodeWorkflow,
} from "@/types";

export function mapNodeConnectionRow(
  row: Record<string, any>,
  identitiesById?: Map<string, GoogleOAuthIdentitySummary>
): NodeConnection {
  const oauthIdentityId =
    typeof row.oauth_identity_id === "string" && row.oauth_identity_id.trim()
      ? row.oauth_identity_id.trim()
      : null;
  const linkedIdentity = oauthIdentityId ? identitiesById?.get(oauthIdentityId) : undefined;
  const provider = row.provider as NodeProviderId;
  const isGoogleOAuthProvider =
    provider === "google_drive" || provider === "google_sheets" || provider === "gmail";
  const hasCredentials = Boolean(row.has_credentials) || Boolean(oauthIdentityId);
  const legacyStaticToken =
    isGoogleOAuthProvider &&
    row.auth_type === "oauth2" &&
    !oauthIdentityId &&
    Boolean(row.has_credentials);

  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    provider,
    name: String(row.name || ""),
    status: row.status === "paused" || row.status === "error" ? row.status : "active",
    authType: row.auth_type || "api_key",
    config: row.config && typeof row.config === "object" ? row.config : {},
    hasCredentials,
    credentialHint:
      linkedIdentity?.email ||
      (row.credential_hint ? String(row.credential_hint) : null),
    oauthIdentityId,
    oauthEmail: linkedIdentity?.email || null,
    oauthStatus: linkedIdentity?.status || null,
    oauthScopes: linkedIdentity?.grantedScopes || null,
    legacyStaticToken,
    lastTestedAt: row.last_tested_at ? String(row.last_tested_at) : null,
    lastError:
      linkedIdentity?.status === "needs_reconnect"
        ? linkedIdentity.lastError || (row.last_error ? String(row.last_error) : null)
        : row.last_error
          ? String(row.last_error)
          : null,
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

  const provider = conn.provider as NodeProviderId;
  const config: Record<string, string | number | boolean | null> =
    conn.config && typeof conn.config === "object" ? conn.config : {};
  const oauthIdentityId =
    typeof conn.oauth_identity_id === "string" && conn.oauth_identity_id.trim()
      ? conn.oauth_identity_id.trim()
      : null;

  if (oauthIdentityId && isProviderOAuthSupported(provider)) {
    const spec = getProviderOAuthSpec(provider);
    if (spec.credentialFieldKey) {
      const tok = await getValidProviderAccessToken({
        workspaceId,
        identityId: oauthIdentityId,
        provider,
      });
      credentials[spec.credentialFieldKey] = tok.accessToken;
    } else if (provider === "supabase" && !credentials.serviceKey) {
      const serviceKey = await resolveSupabaseServiceKeyFromOAuth({
        workspaceId,
        identityId: oauthIdentityId,
        projectUrl: typeof config.projectUrl === "string" ? config.projectUrl : null,
        projectRef: typeof config.supabaseProjectRef === "string" ? config.supabaseProjectRef : null,
      });
      if (serviceKey) {
        credentials.serviceKey = serviceKey;
      }
    }
  }

  return {
    id: conn.id,
    workspaceId: conn.workspace_id,
    provider,
    name: conn.name,
    config,
    credentials,
    oauthIdentityId,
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

async function runWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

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

  const { payload: normalizedPayload, derivedIdempotencyKey } = normalizeInboundWebhookPayload(
    params.inputPayload || {}
  );
  const effectiveIdempotencyKey = params.idempotencyKey || derivedIdempotencyKey || null;

  if (effectiveIdempotencyKey) {
    const { data: existingRun } = await supabase
      .from("node_runs")
      .select("*")
      .eq("node_id", params.node.id)
      .eq("idempotency_key", effectiveIdempotencyKey)
      .maybeSingle();

    if (existingRun) {
      return mapNodeRunRow(existingRun);
    }
  }

  const steps: NodeStepConfig[] = Array.isArray(params.node.steps) ? params.node.steps : [];
  const stepOutputs: Record<string, unknown> = {};
  const triggerFilter = sanitizeTriggerFilter(params.node.triggerConfig);
  const executionSpans: ExecutionSpanRecord[] = [
    {
      id: `${runId}-trigger`,
      provider: params.node.triggerProvider,
      operation: `${params.node.triggerProvider}.${params.node.triggerEvent}`,
      startMs: 0,
      durationMs: 4,
      status: "success",
      detail: trStatic("Trigger received: {{event}}", "Trigger ricevuto: {{event}}", {
        event: params.node.triggerEvent,
      }),
      logs: [
        trStatic(
          "[+0ms] Trigger {{provider}}.{{event}} received",
          "[+0ms] Trigger {{provider}}.{{event}} ricevuto",
          {
            provider: params.node.triggerProvider,
            event: params.node.triggerEvent,
          }
        ),
      ],
      output: normalizedPayload,
    },
    ...steps.map((st, idx) => ({
      id: `${runId}-s${idx + 1}`,
      provider: st.provider,
      operation: `${st.provider}.${st.action}`,
      startMs: 0,
      durationMs: 0,
      status: "pending" as const,
      detail: trStatic("Waiting in sequence", "In attesa nella sequenza"),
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
    idempotency_key: effectiveIdempotencyKey,
    input_payload: normalizedPayload,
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
      idempotencyKey: effectiveIdempotencyKey,
      inputPayload: normalizedPayload,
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

  let finalStatus: "success" | "failed" | "skipped" = "success";
  let errorMessage: string | null = null;
  const nonFatalWarnings: string[] = [];

  const buildEvalContext = () => ({
    ...normalizedPayload,
    payload: normalizedPayload,
    steps: stepOutputs,
    trigger: {
      ...normalizedPayload,
      provider: params.node.triggerProvider,
      event: params.node.triggerEvent,
    },
    workspaceId: params.node.workspaceId,
  });

  try {
    if (triggerFilter) {
      const filterCheck = evaluateWorkflowCondition(triggerFilter, buildEvalContext());
      if (!filterCheck.pass) {
        finalStatus = "skipped";
        errorMessage = trStatic("Trigger filtered: {{reason}}", "Trigger filtrato: {{reason}}", {
          reason: filterCheck.reason,
        });
        executionSpans[0] = {
          ...executionSpans[0],
          status: "skipped",
          detail: errorMessage,
          logs: [...(executionSpans[0].logs || []), `[+4ms] ${errorMessage}`],
        };
        for (let rem = 1; rem < executionSpans.length; rem++) {
          executionSpans[rem] = {
            ...executionSpans[rem],
            status: "skipped",
            detail: trStatic(
              "Skipped: trigger filter not matched",
              "Saltato: filtro trigger non soddisfatto"
            ),
            logs: [trStatic("Step skipped by trigger filter", "Step saltato dal filtro sul trigger")],
          };
        }
      }
    }

    if (finalStatus !== "skipped") {
      for (let idx = 0; idx < steps.length; idx++) {
        const step = steps[idx];
        const spanIndex = idx + 1;
        const stepStartMs = Math.max(0, Date.now() - startedAt);
        const plugin = getNodePlugin(step.provider);
        const actionDef = plugin?.actions.find((a) => a.id === step.action);
        const safety = sanitizeStepSafetyConfig(step);

        const registerStepOutput = (value: Record<string, unknown>) => {
          const outputAlias =
            (typeof step.params?.outputKey === "string" && step.params.outputKey.trim()) ||
            step.id ||
            `step${idx + 1}`;
          stepOutputs[outputAlias] = value;
          stepOutputs[`step${idx + 1}`] = value;
          stepOutputs[`step_${idx + 1}`] = value;
          stepOutputs[String(idx)] = value;
          return outputAlias;
        };

        if (safety.condition) {
          const condRes = evaluateWorkflowCondition(safety.condition, buildEvalContext());
          if (!condRes.pass) {
            const skipReason = trStatic(
              "Condition not matched: {{reason}}",
              "Condizione non soddisfatta: {{reason}}",
              { reason: condRes.reason }
            );
            const skippedOut = { ok: false, skipped: true, reason: condRes.reason };
            const alias = registerStepOutput(skippedOut);
            executionSpans[spanIndex] = {
              ...executionSpans[spanIndex],
              startMs: stepStartMs,
              durationMs: Math.max(1, Date.now() - startedAt - stepStartMs),
              status: "skipped",
              detail: skipReason,
              logs: [
                trStatic(
                  "[+{{ms}}ms] Step {{step}} ({{alias}}) skipped: {{reason}}",
                  "[+{{ms}}ms] Step {{step}} ({{alias}}) saltato: {{reason}}",
                  {
                    ms: stepStartMs,
                    step: idx + 1,
                    alias,
                    reason: condRes.reason,
                  }
                ),
              ],
              output: skippedOut,
            };
            params.onProgress?.({
              type: "step:finished",
              runId,
              stepIndex: idx,
              spans: structuredClone(executionSpans),
            });
            void persistProgressSnapshot();
            continue;
          }
        }

        executionSpans[spanIndex] = {
          ...executionSpans[spanIndex],
          startMs: stepStartMs,
          durationMs: 0,
          status: "running",
          detail: trStatic("Running {{action}}...", "Esecuzione {{action}}...", {
            action: actionDef?.label || step.action,
          }),
          logs: [
            trStatic(
              "[+{{ms}}ms] Starting step {{step}}/{{total}}: {{provider}}.{{action}} (timeout {{timeout}}ms, max retry {{retry}})",
              "[+{{ms}}ms] Avvio step {{step}}/{{total}}: {{provider}}.{{action}} (timeout {{timeout}}ms, retry max {{retry}})",
              {
                ms: stepStartMs,
                step: idx + 1,
                total: steps.length,
                provider: step.provider,
                action: step.action,
                timeout: safety.timeoutMs,
                retry: safety.retryCount,
              }
            ),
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
              detail: trStatic(
                "Skipped due to error in previous step",
                "Saltato a causa dell'errore nello step precedente"
              ),
              logs: [trStatic("Step skipped due to previous failure", "Step saltato per blocco precedente")],
            };
          }
        };

        const handleStepFailure = (msg: string): boolean => {
          const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
          if (safety.continueOnError) {
            const softOut = { ok: false, failed: true, error: msg };
            registerStepOutput(softOut);
            nonFatalWarnings.push(
              trStatic(
                "Step {{step}} ({{provider}}): {{msg}}",
                "Step {{step}} ({{provider}}): {{msg}}",
                { step: idx + 1, provider: step.provider, msg }
              )
            );
            executionSpans[spanIndex] = {
              ...executionSpans[spanIndex],
              durationMs: stepDurationMs,
              status: "failed",
              detail: trStatic(
                "{{msg}} (continued via continueOnError)",
                "{{msg}} (proseguito per sicurezza continueOnError)",
                { msg }
              ),
              error: msg,
              logs: [
                ...(executionSpans[spanIndex].logs || []),
                trStatic(
                  "[+{{ms}}ms] NON-BLOCKING WARNING: {{msg}}",
                  "[+{{ms}}ms] AVVISO NON BLOCCANTE: {{msg}}",
                  { ms: stepStartMs + stepDurationMs, msg }
                ),
              ],
              output: softOut,
            };
            params.onProgress?.({
              type: "step:finished",
              runId,
              stepIndex: idx,
              spans: structuredClone(executionSpans),
            });
            void persistProgressSnapshot();
            return true;
          }

          executionSpans[spanIndex] = {
            ...executionSpans[spanIndex],
            durationMs: stepDurationMs,
            status: "failed",
            detail: msg,
            error: msg,
            logs: [
              ...(executionSpans[spanIndex].logs || []),
              trStatic("[+{{ms}}ms] ERROR: {{msg}}", "[+{{ms}}ms] ERRORE: {{msg}}", {
                ms: stepStartMs + stepDurationMs,
                msg,
              }),
            ],
          };
          markRemainingSkipped();
          params.onProgress?.({
            type: "step:finished",
            runId,
            stepIndex: idx,
            spans: structuredClone(executionSpans),
          });
          return false;
        };

        if (!plugin) {
          const msg = trStatic(
            "Plugin '{{provider}}' is not registered",
            "Plugin '{{provider}}' non registrato",
            { provider: step.provider }
          );
          if (handleStepFailure(msg)) continue;
          throw new Error(msg);
        }

        if (!actionDef) {
          const msg = trStatic(
            "Action '{{action}}' not found on plugin '{{provider}}'",
            "Azione '{{action}}' non trovata su plugin '{{provider}}'",
            { action: step.action, provider: step.provider }
          );
          if (handleStepFailure(msg)) continue;
          throw new Error(msg);
        }

        let connection: NodeConnectionMaterial | null = null;
        if (step.connectionId) {
          connection = await loadConnectionMaterial(params.node.workspaceId, step.connectionId);
          if (!connection) {
            const msg = trStatic(
              "Connection '{{connectionId}}' not found",
              "Connessione '{{connectionId}}' non trovata",
              { connectionId: step.connectionId }
            );
            if (handleStepFailure(msg)) continue;
            throw new Error(msg);
          }
        } else if (actionDef.requiresConnection) {
          const msg = trStatic(
            "Action '{{action}}' requires a '{{plugin}}' connection",
            "Azione '{{action}}' richiede una connessione '{{plugin}}'",
            { action: actionDef.label, plugin: plugin.name }
          );
          if (handleStepFailure(msg)) continue;
          throw new Error(msg);
        }

        const ctx: NodeExecutionContext = {
          workspaceId: params.node.workspaceId,
          accountId: params.accountId,
          nodeId: params.node.id,
          triggerProvider: params.node.triggerProvider,
          triggerEvent: params.node.triggerEvent,
          payload: normalizedPayload,
          stepOutputs,
          connection,
        };

        const stepLogs = [...(executionSpans[spanIndex].logs || [])];
        stepLogs.push(
          connection
            ? trStatic("[+{{ms}}ms] Setup: {{name}}", "[+{{ms}}ms] Setup: {{name}}", {
                ms: stepStartMs + 2,
                name: connection.name,
              })
            : trStatic(
                "[+{{ms}}ms] Direct execution without external setup",
                "[+{{ms}}ms] Esecuzione diretta senza setup esterno",
                { ms: stepStartMs + 2 }
              )
        );

        const maxAttempts = 1 + safety.retryCount;
        let res: NodeActionResult = {
          ok: false,
          error: trStatic("Unknown step error", "Errore step sconosciuto"),
        };

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          const attemptNum = attempt + 1;
          try {
            res = await runWithTimeout(
              plugin.executeAction(step.action, step.params || {}, ctx),
              safety.timeoutMs,
              trStatic(
                "Step {{step}} ({{plugin}}) timed out after {{timeout}}ms",
                "Timeout step {{step}} ({{plugin}}) dopo {{timeout}}ms",
                { step: idx + 1, plugin: plugin.name, timeout: safety.timeoutMs }
              )
            );
          } catch (attemptErr: unknown) {
            const errMsg =
              attemptErr instanceof Error && attemptErr.message
                ? attemptErr.message
                : trStatic(
                    "Unexpected error during step execution",
                    "Errore imprevisto durante esecuzione step"
                  );
            res = { ok: false, error: errMsg };
          }

          if (res.ok) break;

          const errText =
            res.error || trStatic("Step {{step}} error", "Errore step {{step}}", { step: idx + 1 });
          if (attempt + 1 < maxAttempts && !isPermanentStepError(errText)) {
            const waitMs = computeRetryDelayMs(safety.retryDelayMs, attempt);
            stepLogs.push(
              trStatic(
                "[+{{ms}}ms] Attempt {{attempt}}/{{max}} failed ({{err}}). Retrying in {{wait}}ms...",
                "[+{{ms}}ms] Tentativo {{attempt}}/{{max}} fallito ({{err}}). Riprovo tra {{wait}}ms...",
                {
                  ms: Date.now() - startedAt,
                  attempt: attemptNum,
                  max: maxAttempts,
                  err: errText,
                  wait: waitMs,
                }
              )
            );
            await new Promise((resolve) => setTimeout(resolve, waitMs));
            continue;
          }
          break;
        }

        const stepDurationMs = Math.max(1, Date.now() - startedAt - stepStartMs);
        if (!res.ok) {
          executionSpans[spanIndex].logs = stepLogs;
          const errMsg =
            res.error ||
            trStatic(
              "Error in step {{step}} ({{plugin}})",
              "Errore nello step {{step}} ({{plugin}})",
              { step: idx + 1, plugin: plugin.name }
            );
          if (handleStepFailure(errMsg)) continue;
          throw new Error(errMsg);
        }

        const stepOutput = res.output || { ok: true };
        const outputAlias = registerStepOutput(stepOutput);

        const detailSummary =
          typeof res.output?.summary === "string"
            ? res.output.summary
            : typeof res.output?.documentNumber === "string"
              ? trStatic("Document {{num}}", "Documento {{num}}", {
                  num: res.output.documentNumber,
                })
              : trStatic("Step {{action}} completed", "Step {{action}} completato", {
                  action: actionDef.label,
                });

        stepLogs.push(
          `[+${stepStartMs + stepDurationMs}ms] OK (${stepDurationMs}ms): ${detailSummary}`
        );

        executionSpans[spanIndex] = {
          ...executionSpans[spanIndex],
          durationMs: stepDurationMs,
          status: "success",
          detail: detailSummary,
          logs: stepLogs,
          error: null,
          output: stepOutputs[outputAlias],
        };

        params.onProgress?.({
          type: "step:finished",
          runId,
          stepIndex: idx,
          spans: structuredClone(executionSpans),
        });
        void persistProgressSnapshot();
      }

      if (nonFatalWarnings.length > 0) {
        errorMessage = trStatic(
          "Completed with {{count}} non-blocking warnings: {{details}}",
          "Completato con {{count}} avvisi non bloccanti: {{details}}",
          {
            count: nonFatalWarnings.length,
            details: nonFatalWarnings.join(" | "),
          }
        );
      }
    }
  } catch (err: any) {
    finalStatus = "failed";
    errorMessage =
      err?.message ||
      trStatic("Error during Node execution", "Errore durante esecuzione Node");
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
        idempotencyKey: effectiveIdempotencyKey,
        inputPayload: normalizedPayload,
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
