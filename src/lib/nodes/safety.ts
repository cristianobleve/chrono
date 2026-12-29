import { trStatic } from "@/i18n/translator";
import { interpolateTemplate } from "@/lib/nodes/crypto";
import type {
  NodeConditionOperator,
  NodeStepCondition,
  NodeStepConfig,
} from "@/types";

export const VALID_CONDITION_OPERATORS: readonly NodeConditionOperator[] = [
  "equals",
  "not_equals",
  "contains",
  "not_contains",
  "exists",
  "not_exists",
  "gt",
  "lt",
] as const;

export interface SanitizedStepSafety {
  continueOnError: boolean;
  retryCount: number;
  retryDelayMs: number;
  timeoutMs: number;
  condition: NodeStepCondition | null;
}

export interface ConditionEvaluationResult {
  pass: boolean;
  reason: string;
  actualPreview: string;
}

function getByDotPath(source: unknown, dotPath: string): unknown {
  const segments = dotPath
    .split(".")
    .map((s) => s.trim())
    .filter(Boolean);
  let current: unknown = source;
  for (const segment of segments) {
    if (current && typeof current === "object" && segment in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

function isValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value).length === 0;
  return false;
}

function formatPreview(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    const str = String(value);
    return str.length > 64 ? `${str.slice(0, 61)}...` : str;
  }
  try {
    const json = JSON.stringify(value);
    return json.length > 64 ? `${json.slice(0, 61)}...` : json;
  } catch {
    return "[object]";
  }
}

export function resolveConditionFieldValue(
  rawExpr: string,
  evalContext: Record<string, unknown>
): unknown {
  const trimmed = (rawExpr || "").trim();
  if (!trimmed) return undefined;

  const singlePlaceholder = trimmed.match(/^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/);
  if (singlePlaceholder) {
    return getByDotPath(evalContext, singlePlaceholder[1]);
  }

  if (trimmed.includes("{{")) {
    return interpolateTemplate(trimmed, evalContext).trim();
  }

  const direct = getByDotPath(evalContext, trimmed);
  if (direct !== undefined) return direct;

  if (evalContext.payload && typeof evalContext.payload === "object") {
    return getByDotPath(evalContext.payload, trimmed);
  }
  return undefined;
}

export function evaluateWorkflowCondition(
  condition: NodeStepCondition | null | undefined,
  evalContext: Record<string, unknown>
): ConditionEvaluationResult {
  if (!condition || typeof condition.field !== "string" || !condition.field.trim()) {
    return {
      pass: true,
      reason: trStatic("No condition configured", "Nessuna condizione impostata"),
      actualPreview: "",
    };
  }

  const operator: NodeConditionOperator = VALID_CONDITION_OPERATORS.includes(condition.operator)
    ? condition.operator
    : "equals";

  const actual = resolveConditionFieldValue(condition.field, evalContext);
  const actualPreview = formatPreview(actual);
  const expected = condition.value ?? "";

  if (operator === "exists") {
    const pass = !isValueEmpty(actual);
    return {
      pass,
      actualPreview,
      reason: pass
        ? trStatic(
            "Field {{field}} is present ({{preview}})",
            "Campo {{field}} presente ({{preview}})",
            { field: condition.field, preview: actualPreview }
          )
        : trStatic(
            "Field {{field}} is missing or empty",
            "Campo {{field}} assente o vuoto",
            { field: condition.field }
          ),
    };
  }

  if (operator === "not_exists") {
    const pass = isValueEmpty(actual);
    return {
      pass,
      actualPreview,
      reason: pass
        ? trStatic(
            "Field {{field}} is absent as expected",
            "Campo {{field}} assente come atteso",
            { field: condition.field }
          )
        : trStatic(
            "Field {{field}} is present ({{preview}})",
            "Campo {{field}} presente ({{preview}})",
            { field: condition.field, preview: actualPreview }
          ),
    };
  }

  if (operator === "equals" || operator === "not_equals") {
    const actualNorm =
      actual === undefined || actual === null ? "" : String(actual).trim().toLowerCase();
    const expectedNorm = String(expected).trim().toLowerCase();
    const equal = actualNorm === expectedNorm;
    const pass = operator === "equals" ? equal : !equal;
    return {
      pass,
      actualPreview,
      reason: pass
        ? trStatic(
            "Condition {{operator}} matched ({{preview}})",
            "Condizione {{operator}} soddisfatta ({{preview}})",
            { operator, preview: actualPreview }
          )
        : trStatic(
            'Condition {{field}} {{operator}} "{{expected}}" failed (found "{{actual}}")',
            'Condizione {{field}} {{operator}} "{{expected}}" fallita (trovato "{{actual}}")',
            {
              field: condition.field,
              operator,
              expected: String(expected),
              actual: actualPreview,
            }
          ),
    };
  }

  if (operator === "contains" || operator === "not_contains") {
    const expectedNorm = String(expected).trim().toLowerCase();
    let matches = false;
    if (Array.isArray(actual)) {
      matches = actual.some((item) =>
        String(item ?? "")
          .toLowerCase()
          .includes(expectedNorm)
      );
    } else if (actual !== undefined && actual !== null) {
      matches = String(actual).toLowerCase().includes(expectedNorm);
    }
    const pass = operator === "contains" ? matches : !matches;
    return {
      pass,
      actualPreview,
      reason: pass
        ? trStatic(
            "Condition {{operator}} matched ({{preview}})",
            "Condizione {{operator}} soddisfatta ({{preview}})",
            { operator, preview: actualPreview }
          )
        : trStatic(
            'Condition {{field}} {{operator}} "{{expected}}" not matched',
            'Condizione {{field}} {{operator}} "{{expected}}" non soddisfatta',
            { field: condition.field, operator, expected: String(expected) }
          ),
    };
  }

  const numActual = typeof actual === "number" ? actual : Number(actual);
  const numExpected = typeof expected === "number" ? expected : Number(expected);
  const comparable = Number.isFinite(numActual) && Number.isFinite(numExpected);

  if (!comparable) {
    return {
      pass: false,
      actualPreview,
      reason: trStatic(
        "Numeric comparison {{operator}} not applicable ({{preview}})",
        "Confronto numerico {{operator}} non applicabile ({{preview}})",
        { operator, preview: actualPreview }
      ),
    };
  }

  const pass = operator === "gt" ? numActual > numExpected : numActual < numExpected;
  return {
    pass,
    actualPreview,
    reason: pass
      ? trStatic(
          "Comparison {{actual}} {{operator}} {{expected}} matched",
          "Confronto {{actual}} {{operator}} {{expected}} soddisfatto",
          { actual: numActual, operator, expected: numExpected }
        )
      : trStatic(
          "Comparison {{actual}} {{operator}} {{expected}} not matched",
          "Confronto {{actual}} {{operator}} {{expected}} non soddisfatto",
          { actual: numActual, operator, expected: numExpected }
        ),
  };
}

export function sanitizeCondition(raw: unknown): NodeStepCondition | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const field = typeof obj.field === "string" ? obj.field.trim() : "";
  if (!field) return null;

  const rawOp = typeof obj.operator === "string" ? obj.operator.trim() : "equals";
  const operator: NodeConditionOperator = VALID_CONDITION_OPERATORS.includes(
    rawOp as NodeConditionOperator
  )
    ? (rawOp as NodeConditionOperator)
    : "equals";

  const rawVal = obj.value;
  const value =
    rawVal === undefined ||
    rawVal === null ||
    typeof rawVal === "string" ||
    typeof rawVal === "number" ||
    typeof rawVal === "boolean"
      ? rawVal
      : String(rawVal);

  return {
    field: field.slice(0, 160),
    operator,
    ...(value !== undefined ? { value } : {}),
  };
}

export function sanitizeStepSafetyConfig(raw: Partial<NodeStepConfig>): SanitizedStepSafety {
  const retryRaw = typeof raw.retryCount === "number" ? raw.retryCount : Number(raw.retryCount ?? 0);
  const retryDelayRaw =
    typeof raw.retryDelayMs === "number" ? raw.retryDelayMs : Number(raw.retryDelayMs ?? 600);
  const timeoutRaw =
    typeof raw.timeoutMs === "number" ? raw.timeoutMs : Number(raw.timeoutMs ?? 15000);

  return {
    continueOnError: raw.continueOnError === true,
    retryCount: Number.isFinite(retryRaw)
      ? Math.min(3, Math.max(0, Math.round(retryRaw)))
      : 0,
    retryDelayMs: Number.isFinite(retryDelayRaw)
      ? Math.min(5000, Math.max(200, Math.round(retryDelayRaw)))
      : 600,
    timeoutMs: Number.isFinite(timeoutRaw)
      ? Math.min(30000, Math.max(1000, Math.round(timeoutRaw)))
      : 15000,
    condition: sanitizeCondition(raw.condition),
  };
}

export function sanitizeTriggerFilter(triggerConfig: unknown): NodeStepCondition | null {
  if (!triggerConfig || typeof triggerConfig !== "object" || Array.isArray(triggerConfig)) {
    return null;
  }
  const cfg = triggerConfig as Record<string, unknown>;
  if (cfg.filter && typeof cfg.filter === "object") {
    return sanitizeCondition(cfg.filter);
  }
  if (typeof cfg.filterField === "string" && cfg.filterField.trim()) {
    return sanitizeCondition({
      field: cfg.filterField,
      operator: cfg.filterOperator || "equals",
      value: cfg.filterValue ?? "",
    });
  }
  return null;
}

export function computeRetryDelayMs(baseMs: number, attemptIndex: number): number {
  const clampedBase = Math.min(5000, Math.max(200, Math.round(baseMs || 600)));
  return Math.min(8000, Math.round(clampedBase * Math.pow(2, Math.max(0, attemptIndex))));
}

export function isPermanentStepError(message: string): boolean {
  return /non registrato|not registered|non trovata|non trovato|not found|richiede una connessione|requires (?:a .+ )?connection|mancante|mancanti|missing|non supportata|non supportato|unsupported|not supported|invalid destination url|only http or https|ssrf|host locale|local (?:or internal )?host|indirizzo ip privato|private ip address|http 400|http 401|http 403|http 404/i.test(
    message || ""
  );
}

export function normalizeInboundWebhookPayload(rawPayload: Record<string, unknown>): {
  payload: Record<string, unknown>;
  derivedIdempotencyKey: string | null;
} {
  const payload: Record<string, unknown> = { ...rawPayload };

  const message =
    payload.message && typeof payload.message === "object"
      ? (payload.message as Record<string, unknown>)
      : null;
  const editedMessage =
    payload.edited_message && typeof payload.edited_message === "object"
      ? (payload.edited_message as Record<string, unknown>)
      : null;
  const channelPost =
    payload.channel_post && typeof payload.channel_post === "object"
      ? (payload.channel_post as Record<string, unknown>)
      : null;
  const callbackQuery =
    payload.callback_query && typeof payload.callback_query === "object"
      ? (payload.callback_query as Record<string, unknown>)
      : null;
  const cbMessage =
    callbackQuery?.message && typeof callbackQuery.message === "object"
      ? (callbackQuery.message as Record<string, unknown>)
      : null;

  if (typeof payload.text !== "string" || !payload.text.trim()) {
    const candidates = [
      message?.text,
      message?.caption,
      editedMessage?.text,
      channelPost?.text,
      cbMessage?.text,
      cbMessage?.caption,
      callbackQuery?.data,
      payload.body,
      payload.content,
      payload.description,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        payload.text = candidate;
        break;
      }
    }
  }

  if (typeof payload.callbackData !== "string" && typeof callbackQuery?.data === "string") {
    payload.callbackData = callbackQuery.data;
  }

  if (typeof payload.senderUsername !== "string") {
    const cbFrom =
      callbackQuery?.from && typeof callbackQuery.from === "object"
        ? (callbackQuery.from as Record<string, unknown>)
        : null;
    const msgFrom =
      message?.from && typeof message.from === "object"
        ? (message.from as Record<string, unknown>)
        : null;
    const username = cbFrom?.username ?? msgFrom?.username;
    if (typeof username === "string" && username.trim()) {
      payload.senderUsername = username.trim();
    }
  }

  if (payload.chatId === undefined) {
    const cbChat =
      cbMessage?.chat && typeof cbMessage.chat === "object"
        ? (cbMessage.chat as Record<string, unknown>)
        : null;
    const msgChat =
      message?.chat && typeof message.chat === "object"
        ? (message.chat as Record<string, unknown>)
        : null;
    const chatId = cbChat?.id ?? msgChat?.id;
    if (typeof chatId === "string" || typeof chatId === "number") {
      payload.chatId = String(chatId);
    }
  }

  let derivedIdempotencyKey: string | null = null;
  if (typeof payload.externalId === "string" && payload.externalId.trim()) {
    derivedIdempotencyKey = `ext:${payload.externalId.trim()}`;
  } else if (callbackQuery && (typeof callbackQuery.id === "string" || typeof callbackQuery.id === "number")) {
    derivedIdempotencyKey = `tg:cb:${String(callbackQuery.id)}`;
  } else if (typeof payload.update_id === "number" || typeof payload.update_id === "string") {
    derivedIdempotencyKey = `tg:upd:${String(payload.update_id)}`;
  } else if (message && message.message_id !== undefined) {
    const msgChat =
      message.chat && typeof message.chat === "object"
        ? (message.chat as Record<string, unknown>).id
        : "unknown";
    derivedIdempotencyKey = `tg:msg:${String(msgChat ?? "unknown")}:${String(message.message_id)}`;
  }

  return { payload, derivedIdempotencyKey };
}
