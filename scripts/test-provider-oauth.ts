import assert from "node:assert/strict";
import { redactGoogleSensitiveText } from "../src/lib/nodes/googleOAuth";
import {
  buildProviderAuthorizeUrl,
  buildProviderTokenRequest,
  getConfiguredOAuthProvidersMap,
  isProviderOAuthSupported,
  mapProviderOAuthIdentityRow,
  PROVIDER_OAUTH_SPECS,
} from "../src/lib/nodes/providerOAuth";
import { PROVIDER_OAUTH_UI_META } from "../src/lib/nodes/providerOAuthClient";

async function runTests() {
  process.env.OAUTH_ENCRYPTION_KEY = "unit-test-multi-provider-key-2026";

  // 1. Catalog parity across backend specs and UI metadata
  const expectedProviders = [
    "vercel",
    "github",
    "gitlab",
    "linear",
    "notion",
    "supabase",
    "fatture_in_cloud",
    "slack",
    "discord",
  ] as const;

  for (const p of expectedProviders) {
    assert.equal(isProviderOAuthSupported(p), true, `${p} must be supported`);
    assert.ok(PROVIDER_OAUTH_SPECS[p], `Missing backend spec for ${p}`);
    assert.ok(PROVIDER_OAUTH_UI_META[p], `Missing UI meta for ${p}`);
  }
  assert.equal(isProviderOAuthSupported("cloudflare"), false);
  assert.equal(isProviderOAuthSupported("unknown_provider"), false);

  // 2. Authorize URL generation: PKCE + scope separators + owner=user for Notion
  const vercelUrl = new URL(
    buildProviderAuthorizeUrl({
      provider: "vercel",
      clientId: "vc_cid_1",
      redirectUri: "https://chrono.cristianobleve.com/api/nodes/oauth/vercel/callback",
      rawState: "state-abc",
      codeChallenge: "pkce-challenge-123",
    })
  );
  assert.equal(vercelUrl.origin + vercelUrl.pathname, "https://vercel.com/oauth/authorize");
  assert.equal(vercelUrl.searchParams.get("code_challenge_method"), "S256");
  assert.equal(vercelUrl.searchParams.get("code_challenge"), "pkce-challenge-123");
  assert.equal(
    vercelUrl.searchParams.get("scope"),
    "openid email profile offline_access"
  );

  const linearUrl = new URL(
    buildProviderAuthorizeUrl({
      provider: "linear",
      clientId: "lin_cid_1",
      redirectUri: "https://chrono.cristianobleve.com/api/nodes/oauth/linear/callback",
      rawState: "state-lin",
      codeChallenge: "pkce-lin",
    })
  );
  assert.equal(
    linearUrl.searchParams.get("scope"),
    "read,write,issues:create,comments:create"
  );
  assert.equal(linearUrl.searchParams.get("prompt"), "consent");

  const notionUrl = new URL(
    buildProviderAuthorizeUrl({
      provider: "notion",
      clientId: "ntn_cid_1",
      redirectUri: "https://chrono.cristianobleve.com/api/nodes/oauth/notion/callback",
      rawState: "state-ntn",
    })
  );
  assert.equal(notionUrl.searchParams.get("owner"), "user");
  assert.equal(notionUrl.searchParams.get("code_challenge"), null);

  // 3. Token exchange request formats (Notion HTTP Basic + JSON vs standard form)
  const notionTokenReq = buildProviderTokenRequest({
    provider: "notion",
    clientId: "cid",
    clientSecret: "sec",
    redirectUri: "https://chrono.cristianobleve.com/api/nodes/oauth/notion/callback",
    code: "code-123",
    grantType: "authorization_code",
  });
  const expectedBasic = Buffer.from("cid:sec", "utf8").toString("base64");
  assert.equal(notionTokenReq.headers.Authorization, `Basic ${expectedBasic}`);
  assert.equal(notionTokenReq.headers["Content-Type"], "application/json");
  assert.equal(JSON.parse(notionTokenReq.body).code, "code-123");

  const githubTokenReq = buildProviderTokenRequest({
    provider: "github",
    clientId: "gh_id",
    clientSecret: "gh_sec",
    redirectUri: "https://chrono.cristianobleve.com/api/nodes/oauth/github/callback",
    code: "gh_code",
    grantType: "authorization_code",
  });
  assert.equal(
    githubTokenReq.headers["Content-Type"],
    "application/x-www-form-urlencoded"
  );
  assert.equal(new URLSearchParams(githubTokenReq.body).get("client_id"), "gh_id");

  const supabaseTokenReq = buildProviderTokenRequest({
    provider: "supabase",
    clientId: "sb_id",
    clientSecret: "sb_sec",
    redirectUri: "https://chrono.cristianobleve.com/api/nodes/oauth/supabase/callback",
    code: "sb_code",
    codeVerifier: "verifier-xyz",
    grantType: "authorization_code",
  });
  assert.equal(
    supabaseTokenReq.headers.Authorization,
    `Basic ${Buffer.from("sb_id:sb_sec", "utf8").toString("base64")}`
  );
  assert.equal(
    new URLSearchParams(supabaseTokenReq.body).get("code_verifier"),
    "verifier-xyz"
  );

  // 4. Multi-provider token redaction
  const leaks =
    "ghp_1234567890abcdef glpat-AbCdEf123456 lin_api_secrettoken123 vcp_998877665544 xoxb-111122223333-4444 sbp_123456789012345";
  const redacted = redactGoogleSensitiveText(leaks);
  assert.equal(redacted.includes("1234567890abcdef"), false);
  assert.equal(redacted.includes("glpat-AbCdEf"), false);
  assert.equal(redacted.includes("lin_api_secrettoken"), false);
  assert.equal(redacted.includes("vcp_998877"), false);
  assert.equal(redacted.includes("xoxb-1111"), false);
  assert.equal(redacted.includes("sbp_123456"), false);

  // 5. Row mapping & configured map
  const mapped = mapProviderOAuthIdentityRow({
    id: "oid-vercel-1",
    workspace_id: "ws-1",
    provider_family: "vercel",
    email: "dev@cristianobleve.com",
    display_name: "Cristiano",
    granted_scopes: ["openid", "offline_access"],
    provider_metadata: { teamId: "team_123" },
    status: "active",
    updated_at: "2026-12-29T00:00:00Z",
  });
  assert.equal(mapped.providerFamily, "vercel");
  assert.equal(mapped.metadata?.teamId, "team_123");

  const cfgMap = getConfiguredOAuthProvidersMap();
  assert.equal(typeof cfgMap.vercel, "boolean");
  assert.equal(typeof cfgMap.github, "boolean");

  console.log("PASS: multi-provider OAuth suite passed (5/5 test groups).");
}

void runTests().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
