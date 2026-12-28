import assert from "node:assert/strict";
import {
  decryptOAuthSecret,
  encryptOAuthSecret,
  GOOGLE_SERVICE_SCOPE_MAP,
  isGoogleOAuthServiceId,
  redactGoogleSensitiveText,
  validateSafeRedirectPath,
} from "../src/lib/nodes/googleOAuth";
import { buildAppsScriptHmacSnippet } from "../src/lib/nodes/googlePickerClient";

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const savedEnv = {
  OAUTH_ENCRYPTION_KEY: process.env.OAUTH_ENCRYPTION_KEY,
  OAUTH_ENCRYPTION_KEYS_JSON: process.env.OAUTH_ENCRYPTION_KEYS_JSON,
  NODES_ENCRYPTION_KEY: process.env.NODES_ENCRYPTION_KEY,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
};

function restoreEncryptionEnv() {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = v;
    }
  }
}

try {
  test("encryptOAuthSecret and decryptOAuthSecret round-trip with v1 primary key", () => {
    delete process.env.OAUTH_ENCRYPTION_KEYS_JSON;
    process.env.OAUTH_ENCRYPTION_KEY = "test-primary-secret-key-v1";

    const rawRefresh = "1//04-example-refresh-token-value-9911";
    const { ciphertext, keyVersion } = encryptOAuthSecret(rawRefresh);

    assert.equal(keyVersion, 1);
    assert.ok(ciphertext.startsWith("ov1:"));
    assert.equal(ciphertext.includes(rawRefresh), false);
    assert.equal(decryptOAuthSecret(ciphertext, keyVersion), rawRefresh);
  });

  test("key rotation via OAUTH_ENCRYPTION_KEYS_JSON decrypts v1 secrets and encrypts with v2", () => {
    delete process.env.OAUTH_ENCRYPTION_KEYS_JSON;
    process.env.OAUTH_ENCRYPTION_KEY = "old-key-v1";
    const legacyEnc = encryptOAuthSecret("ya29.old-access-token");

    process.env.OAUTH_ENCRYPTION_KEYS_JSON = JSON.stringify({
      "1": "old-key-v1",
      "2": "rotated-key-v2",
    });

    assert.equal(decryptOAuthSecret(legacyEnc.ciphertext, 1), "ya29.old-access-token");

    const rotatedEnc = encryptOAuthSecret("1//04-new-rotated-refresh");
    assert.equal(rotatedEnc.keyVersion, 2);
    assert.ok(rotatedEnc.ciphertext.startsWith("ov2:"));
    assert.equal(decryptOAuthSecret(rotatedEnc.ciphertext, 2), "1//04-new-rotated-refresh");
  });

  test("validateSafeRedirectPath allows internal app routes and blocks open redirects", () => {
    assert.equal(validateSafeRedirectPath("/settings/nodes"), "/settings/nodes");
    assert.equal(
      validateSafeRedirectPath("/settings/nodes?oauth_status=connected"),
      "/settings/nodes?oauth_status=connected"
    );
    assert.equal(validateSafeRedirectPath("/projects/PRJ-1"), "/projects/PRJ-1");

    assert.equal(validateSafeRedirectPath("https://evil.example/phish"), "/settings/nodes");
    assert.equal(validateSafeRedirectPath("//evil.example/phish"), "/settings/nodes");
    assert.equal(validateSafeRedirectPath("/\\evil.example"), "/settings/nodes");
    assert.equal(validateSafeRedirectPath("javascript:alert(1)"), "/settings/nodes");
    assert.equal(validateSafeRedirectPath("/api/nodes/oauth/google/callback"), "/settings/nodes");
    assert.equal(validateSafeRedirectPath(""), "/settings/nodes");
  });

  test("redactGoogleSensitiveText masks Bearer, ya29, refresh, API key, client_secret and JSON fields", () => {
    const sampleLog = [
      "Authorization: Bearer ya29.a0AfH6SMFakeAccessToken12345",
      "raw=ya29.AnotherFakeAccessToken67890",
      "refresh=1//04FakeRefreshTokenABCDEFG",
      "apiKey=AIzaSyFakePublicOrPrivateKey123456",
      "secret=GOCSPX-FakeClientSecret987654",
      '{"access_token":"ya29.jsonSecret","refresh_token":"1//04jsonRefresh","client_secret":"GOCSPX-jsonSecret"}',
    ].join(" | ");

    const redacted = redactGoogleSensitiveText(sampleLog);
    assert.equal(redacted.includes("FakeAccessToken"), false);
    assert.equal(redacted.includes("FakeRefreshToken"), false);
    assert.equal(redacted.includes("FakePublicOrPrivateKey"), false);
    assert.equal(redacted.includes("FakeClientSecret"), false);
    assert.equal(redacted.includes("jsonSecret"), false);
    assert.equal(redacted.includes("jsonRefresh"), false);
    assert.ok(redacted.includes("[REDACTED]"));
  });

  test("GOOGLE_SERVICE_SCOPE_MAP enforces minimal drive.file and per-service scopes", () => {
    assert.equal(isGoogleOAuthServiceId("google_drive"), true);
    assert.equal(isGoogleOAuthServiceId("google_sheets"), true);
    assert.equal(isGoogleOAuthServiceId("gmail"), true);
    assert.equal(isGoogleOAuthServiceId("telegram"), false);

    assert.deepEqual(GOOGLE_SERVICE_SCOPE_MAP.google_drive, [
      "https://www.googleapis.com/auth/drive.file",
    ]);
    assert.deepEqual(GOOGLE_SERVICE_SCOPE_MAP.google_sheets, [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/drive.file",
    ]);
    assert.deepEqual(GOOGLE_SERVICE_SCOPE_MAP.gmail, [
      "https://www.googleapis.com/auth/gmail.send",
    ]);
  });

  test("buildAppsScriptHmacSnippet includes HMAC-SHA256 signing and target webhook URL", () => {
    const snippet = buildAppsScriptHmacSnippet("https://chrono.cristianobleve.com/api/nodes/webhooks/node-99");
    assert.ok(snippet.includes("https://chrono.cristianobleve.com/api/nodes/webhooks/node-99"));
    assert.ok(snippet.includes("Utilities.computeHmacSha256Signature"));
    assert.ok(snippet.includes("x-chrono-signature"));
    assert.ok(snippet.includes("sha256="));
    assert.ok(snippet.includes("externalId"));
  });

  console.log(`\nAll ${passed} Google OAuth tests passed.`);
} finally {
  restoreEncryptionEnv();
}
