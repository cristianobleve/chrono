import assert from "node:assert/strict";
import { interpolateTemplate } from "../../src/lib/nodes/crypto";
import {
  computeRetryDelayMs,
  evaluateWorkflowCondition,
  isPermanentStepError,
  normalizeInboundWebhookPayload,
  sanitizeStepSafetyConfig,
  sanitizeTriggerFilter,
} from "../../src/lib/nodes/safety";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("normalizeInboundWebhookPayload flattens Telegram callback_query message text and derives cb idempotency key", () => {
  const { payload, derivedIdempotencyKey } = normalizeInboundWebhookPayload({
    update_id: 981234,
    callback_query: {
      id: "cb_4412",
      data: "approve_ddt:PRJ-101",
      from: { username: "mario_rossi" },
      message: {
        message_id: 55,
        text: "Consegnati 5 pannelli da 120 EUR",
        chat: { id: -1009988 },
      },
    },
  });

  assert.equal(payload.text, "Consegnati 5 pannelli da 120 EUR");
  assert.equal(payload.callbackData, "approve_ddt:PRJ-101");
  assert.equal(payload.senderUsername, "mario_rossi");
  assert.equal(payload.chatId, "-1009988");
  assert.equal(derivedIdempotencyKey, "tg:cb:cb_4412");
});

test("normalizeInboundWebhookPayload falls back to callback_query.data when original message text is absent", () => {
  const { payload, derivedIdempotencyKey } = normalizeInboundWebhookPayload({
    update_id: 5511,
    callback_query: {
      id: "cb_only_data",
      data: "reject_ddt:PRJ-1",
    },
  });
  assert.equal(payload.text, "reject_ddt:PRJ-1");
  assert.equal(derivedIdempotencyKey, "tg:cb:cb_only_data");
});

test("evaluateWorkflowCondition handles equals, contains, exists, not_exists, gt, and lt across dot paths and templates", () => {
  const ctx = {
    payload: {
      callback_query: { data: "approve_ddt:PRJ-101" },
    },
    steps: {
      entities: { vatNumbers: ["IT09876543210"], fiscalCodes: [] },
      ddtOut: { totals: { grossTotal: 1354.2 } },
      ai: { intent: "cost_entry" },
    },
  };

  assert.equal(
    evaluateWorkflowCondition(
      { field: "payload.callback_query.data", operator: "contains", value: "approve_ddt" },
      ctx
    ).pass,
    true
  );
  assert.equal(
    evaluateWorkflowCondition(
      { field: "payload.callback_query.data", operator: "contains", value: "cancel" },
      ctx
    ).pass,
    false
  );
  assert.equal(
    evaluateWorkflowCondition(
      { field: "{{steps.entities.vatNumbers}}", operator: "exists" },
      ctx
    ).pass,
    true
  );
  assert.equal(
    evaluateWorkflowCondition(
      { field: "steps.entities.fiscalCodes", operator: "not_exists" },
      ctx
    ).pass,
    true
  );
  assert.equal(
    evaluateWorkflowCondition(
      { field: "{{steps.ddtOut.totals.grossTotal}}", operator: "gt", value: 1000 },
      ctx
    ).pass,
    true
  );
  assert.equal(
    evaluateWorkflowCondition(
      { field: "steps.ddtOut.totals.grossTotal", operator: "lt", value: 500 },
      ctx
    ).pass,
    false
  );
  assert.equal(
    evaluateWorkflowCondition(
      { field: "steps.ai.intent", operator: "equals", value: "COST_ENTRY" },
      ctx
    ).pass,
    true
  );
});

test("sanitizeStepSafetyConfig clamps bounds safely and preserves defaults", () => {
  const clamped = sanitizeStepSafetyConfig({
    continueOnError: true,
    retryCount: 99,
    retryDelayMs: 50,
    timeoutMs: 999999,
    condition: { field: "  steps.a.ok  ", operator: "equals", value: true },
  });
  assert.equal(clamped.continueOnError, true);
  assert.equal(clamped.retryCount, 3);
  assert.equal(clamped.retryDelayMs, 200);
  assert.equal(clamped.timeoutMs, 30000);
  assert.deepEqual(clamped.condition, {
    field: "steps.a.ok",
    operator: "equals",
    value: true,
  });

  const defaults = sanitizeStepSafetyConfig({});
  assert.equal(defaults.continueOnError, false);
  assert.equal(defaults.retryCount, 0);
  assert.equal(defaults.retryDelayMs, 600);
  assert.equal(defaults.timeoutMs, 15000);
  assert.equal(defaults.condition, null);
});

test("sanitizeTriggerFilter reads both flat triggerConfig and nested filter objects", () => {
  const flat = sanitizeTriggerFilter({
    filterField: "payload.callbackData",
    filterOperator: "contains",
    filterValue: "approve",
  });
  assert.deepEqual(flat, {
    field: "payload.callbackData",
    operator: "contains",
    value: "approve",
  });

  const nested = sanitizeTriggerFilter({
    filter: { field: "payload.event", operator: "equals", value: "custom.event" },
  });
  assert.deepEqual(nested, {
    field: "payload.event",
    operator: "equals",
    value: "custom.event",
  });
});

test("computeRetryDelayMs applies bounded exponential backoff and identifies permanent errors", () => {
  assert.equal(computeRetryDelayMs(500, 0), 500);
  assert.equal(computeRetryDelayMs(500, 1), 1000);
  assert.equal(computeRetryDelayMs(500, 2), 2000);
  assert.equal(computeRetryDelayMs(5000, 3), 8000);

  assert.equal(isPermanentStepError("Azione 'Invia Email' richiede una connessione 'Gmail'"), true);
  assert.equal(isPermanentStepError("Errore Telegram sendMessage (HTTP 400): bad request"), true);
  assert.equal(isPermanentStepError("Timeout step 9 (Fatture in Cloud) dopo 15000ms"), false);
  assert.equal(isPermanentStepError("Errore Slack Webhook (HTTP 503)"), false);
});

test("interpolateTemplate resolves step aliases with and without hyphens cleanly", () => {
  const rendered = interpolateTemplate(
    "Issue {{steps.step-alpha.issue.identifier}} / {{steps.step1.documentNumber}}",
    {
      steps: {
        "step-alpha": { issue: { identifier: "CHR-77" } },
        step1: { documentNumber: "DDT-001" },
      },
    }
  );
  assert.equal(rendered, "Issue CHR-77 / DDT-001");
});

console.log(`All ${passed} Nodes safety assertions passed.`);
