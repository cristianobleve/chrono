import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  RUNTIME_SECRET_ENV_KEYS,
  saveRuntimeInstanceSettings,
  type ChronoColorPaletteId,
  type ChronoThemeMode,
  type PublicInstanceConfig,
} from "@/lib/runtimeConfig";
import {
  authorizeSetupRequest,
  cleanTrimmedString,
  formatEnvFileLine,
} from "@/lib/setupAccess";

const SECRET_TYPE_KEYS = new Set<string>([
  "SUPABASE_SECRET_KEY",
  "DATABASE_URL",
  "NODES_ENCRYPTION_KEY",
  "OAUTH_ENCRYPTION_KEY",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "SMTP_PASS",
  "GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "GROQ_API_KEY",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_PICKER_API_KEY",
  "VERCEL_CLIENT_SECRET",
  "GITHUB_CLIENT_SECRET",
  "GITLAB_CLIENT_SECRET",
  "LINEAR_CLIENT_SECRET",
  "NOTION_CLIENT_SECRET",
  "SUPABASE_OAUTH_CLIENT_SECRET",
  "FIC_CLIENT_SECRET",
  "SLACK_CLIENT_SECRET",
  "DISCORD_CLIENT_SECRET",
  "OPENAPI_IT_API_KEY",
]);

function normalizeBoolStr(v: unknown): "true" | "false" {
  return v === true || v === "true" || v === "1" ? "true" : "false";
}

function buildAllEnvPairs(payload: Record<string, unknown>, origin: string): Record<string, string> {
  const siteUrl = (cleanTrimmedString(payload.siteUrl, 300) || origin).replace(/\/+$/, "");
  const supabaseUrl = cleanTrimmedString(payload.supabaseUrl, 300).replace(/\/+$/, "");
  const r2AccountId = cleanTrimmedString(payload.r2AccountId, 128);
  const r2Jurisdiction = cleanTrimmedString(payload.r2Jurisdiction, 32).toLowerCase();
  const explicitEndpoint = cleanTrimmedString(payload.r2Endpoint, 300).replace(/\/+$/, "");
  const r2Endpoint =
    explicitEndpoint ||
    (r2AccountId
      ? r2Jurisdiction === "eu" || r2Jurisdiction === "fedramp"
        ? `https://${r2AccountId}.${r2Jurisdiction}.r2.cloudflarestorage.com`
        : `https://${r2AccountId}.r2.cloudflarestorage.com`
      : "");

  const map: Record<string, string> = {};
  const setIf = (envKey: string, val: string) => {
    if (val) map[envKey] = val;
  };

  setIf("NEXT_PUBLIC_SITE_URL", siteUrl);
  setIf("NEXT_PUBLIC_INSTANCE_SLUG", cleanTrimmedString(payload.instanceSlug, 64));
  setIf("NEXT_PUBLIC_INSTANCE_NAME", cleanTrimmedString(payload.instanceName, 80));
  map["NEXT_PUBLIC_DISABLE_LANDING"] = normalizeBoolStr(payload.disableLanding);

  const theme = cleanTrimmedString(payload.defaultTheme, 24);
  if (theme === "system" || theme === "dark" || theme === "light") {
    map["NEXT_PUBLIC_DEFAULT_THEME"] = theme;
  }
  const palette = cleanTrimmedString(payload.defaultPalette, 24);
  if (["monochrome", "slate", "cobalt", "emerald", "stone"].includes(palette)) {
    map["NEXT_PUBLIC_DEFAULT_PALETTE"] = palette;
  }

  const mediaBase = (cleanTrimmedString(payload.mediaBaseUrl, 300) || (siteUrl ? `${siteUrl}/media` : "")).replace(
    /\/+$/,
    ""
  );
  setIf("NEXT_PUBLIC_MEDIA_BASE_URL", mediaBase);

  if (supabaseUrl) {
    setIf("NEXT_PUBLIC_SUPABASE_URL", supabaseUrl);
    setIf("SUPABASE_URL", supabaseUrl);
    setIf("SUPABASE_JWKS_URL", `${supabaseUrl}/auth/v1/.well-known/jwks.json`);
  }
  setIf("NEXT_PUBLIC_SUPABASE_ANON_KEY", cleanTrimmedString(payload.supabaseAnonKey, 512));
  setIf("SUPABASE_SECRET_KEY", cleanTrimmedString(payload.supabaseSecretKey, 512));
  setIf("DATABASE_URL", cleanTrimmedString(payload.databaseUrl, 512));

  setIf("R2_ACCOUNT_ID", r2AccountId);
  setIf("R2_ACCESS_KEY_ID", cleanTrimmedString(payload.r2AccessKeyId, 256));
  setIf("R2_SECRET_ACCESS_KEY", cleanTrimmedString(payload.r2SecretAccessKey, 512));
  setIf("R2_ASSETS_BUCKET", cleanTrimmedString(payload.r2AssetsBucket, 128));
  setIf("R2_JURISDICTION", r2Jurisdiction);
  setIf("R2_ENDPOINT", r2Endpoint);
  setIf("R2_REGION", cleanTrimmedString(payload.r2Region, 64) || (r2AccountId || r2Endpoint ? "auto" : ""));
  setIf("R2_PUBLIC_BUCKET", cleanTrimmedString(payload.r2PublicBucket, 128));
  setIf("R2_PUBLIC_DOMAIN", cleanTrimmedString(payload.r2PublicDomain, 300).replace(/\/+$/, ""));

  setIf("NODES_ENCRYPTION_KEY", cleanTrimmedString(payload.nodesEncryptionKey, 256));
  setIf("OAUTH_ENCRYPTION_KEY", cleanTrimmedString(payload.oauthEncryptionKey, 256));

  setIf("SMTP_HOST", cleanTrimmedString(payload.smtpHost, 253));
  setIf("SMTP_PORT", cleanTrimmedString(payload.smtpPort, 16));
  setIf("SMTP_ENCRYPTION", cleanTrimmedString(payload.smtpEncryption, 24));
  setIf("SMTP_USER", cleanTrimmedString(payload.smtpUser, 200));
  if (typeof payload.smtpPass === "string" && payload.smtpPass.trim()) {
    map["SMTP_PASS"] = payload.smtpPass.trim();
  }
  setIf("SMTP_FROM", cleanTrimmedString(payload.smtpFrom, 200));
  if (typeof payload.smtpRejectUnauthorized === "boolean") {
    map["SMTP_TLS_REJECT_UNAUTHORIZED"] = payload.smtpRejectUnauthorized ? "true" : "false";
  }

  setIf("GEMINI_API_KEY", cleanTrimmedString(payload.geminiApiKey, 300));
  setIf("OPENAI_API_KEY", cleanTrimmedString(payload.openaiApiKey, 300));
  setIf("GROQ_API_KEY", cleanTrimmedString(payload.groqApiKey, 300));
  setIf("AI_ALLOWED_BASE_URLS", cleanTrimmedString(payload.aiAllowedBaseUrls, 512));

  setIf("GOOGLE_CLIENT_ID", cleanTrimmedString(payload.googleClientId, 300));
  setIf("GOOGLE_CLIENT_SECRET", cleanTrimmedString(payload.googleClientSecret, 300));
  setIf("GOOGLE_PICKER_API_KEY", cleanTrimmedString(payload.googlePickerApiKey, 300));
  setIf("GOOGLE_APP_ID", cleanTrimmedString(payload.googleAppId, 128));

  setIf("VERCEL_CLIENT_ID", cleanTrimmedString(payload.vercelClientId, 300));
  setIf("VERCEL_CLIENT_SECRET", cleanTrimmedString(payload.vercelClientSecret, 300));
  setIf("GITHUB_CLIENT_ID", cleanTrimmedString(payload.githubClientId, 300));
  setIf("GITHUB_CLIENT_SECRET", cleanTrimmedString(payload.githubClientSecret, 300));
  setIf("GITLAB_CLIENT_ID", cleanTrimmedString(payload.gitlabClientId, 300));
  setIf("GITLAB_CLIENT_SECRET", cleanTrimmedString(payload.gitlabClientSecret, 300));
  setIf("GITLAB_BASE_URL", cleanTrimmedString(payload.gitlabBaseUrl, 300).replace(/\/+$/, ""));
  setIf("LINEAR_CLIENT_ID", cleanTrimmedString(payload.linearClientId, 300));
  setIf("LINEAR_CLIENT_SECRET", cleanTrimmedString(payload.linearClientSecret, 300));
  setIf("NOTION_CLIENT_ID", cleanTrimmedString(payload.notionClientId, 300));
  setIf("NOTION_CLIENT_SECRET", cleanTrimmedString(payload.notionClientSecret, 300));
  setIf("SUPABASE_OAUTH_CLIENT_ID", cleanTrimmedString(payload.supabaseOauthClientId, 300));
  setIf("SUPABASE_OAUTH_CLIENT_SECRET", cleanTrimmedString(payload.supabaseOauthClientSecret, 300));
  setIf("FIC_CLIENT_ID", cleanTrimmedString(payload.ficClientId, 300));
  setIf("FIC_CLIENT_SECRET", cleanTrimmedString(payload.ficClientSecret, 300));
  setIf("SLACK_CLIENT_ID", cleanTrimmedString(payload.slackClientId, 300));
  setIf("SLACK_CLIENT_SECRET", cleanTrimmedString(payload.slackClientSecret, 300));
  setIf("DISCORD_CLIENT_ID", cleanTrimmedString(payload.discordClientId, 300));
  setIf("DISCORD_CLIENT_SECRET", cleanTrimmedString(payload.discordClientSecret, 300));

  setIf("OPENAPI_IT_API_KEY", cleanTrimmedString(payload.openapiItApiKey, 300));
  setIf("BRANDFETCH_CLIENT_ID", cleanTrimmedString(payload.brandfetchClientId, 300));
  setIf("LOGODEV_PUBLIC_KEY", cleanTrimmedString(payload.logoDevPublicKey, 300));

  return map;
}

function mergeEnvFileText(existingContent: string, updates: Record<string, string>): string {
  const lines = existingContent ? existingContent.split(/\r?\n/) : [];
  const handled = new Set<string>();
  const out = lines.map((line) => {
    const match = line.match(/^([A-Z0-9_]+)=/);
    if (match && Object.prototype.hasOwnProperty.call(updates, match[1])) {
      handled.add(match[1]);
      return formatEnvFileLine(match[1], updates[match[1]]);
    }
    return line;
  });
  for (const [k, v] of Object.entries(updates)) {
    if (!handled.has(k)) {
      out.push(formatEnvFileLine(k, v));
    }
  }
  return `${out.filter((line, idx, arr) => !(idx === arr.length - 1 && line === "")).join("\n")}\n`;
}

export async function POST(req: NextRequest) {
  const authResult = await authorizeSetupRequest(req);
  if (!authResult.authorized) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const envPairs = buildAllEnvPairs(body, req.nextUrl.origin);

  const saveRuntimeDb = body.saveRuntimeDb !== false;
  const writeLocalEnv = body.writeLocalEnv === true && process.env.VERCEL !== "1";

  let runtimeDbResult: { saved: boolean; tableMissing: boolean; error?: string } = {
    saved: false,
    tableMissing: false,
  };

  if (saveRuntimeDb) {
    const sbUrl = envPairs.SUPABASE_URL || (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const sbSecret = envPairs.SUPABASE_SECRET_KEY || (process.env.SUPABASE_SECRET_KEY || "").trim();

    if (sbUrl && sbSecret) {
      const publicConfig: Partial<PublicInstanceConfig> = {
        instanceSlug: envPairs.NEXT_PUBLIC_INSTANCE_SLUG ?? "",
        instanceName: envPairs.NEXT_PUBLIC_INSTANCE_NAME ?? "",
        disableLanding: envPairs.NEXT_PUBLIC_DISABLE_LANDING === "true",
        siteUrl: envPairs.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin,
        mediaBaseUrl: envPairs.NEXT_PUBLIC_MEDIA_BASE_URL || `${req.nextUrl.origin}/media`,
        defaultTheme: (envPairs.NEXT_PUBLIC_DEFAULT_THEME as ChronoThemeMode) || "dark",
        defaultPalette: (envPairs.NEXT_PUBLIC_DEFAULT_PALETTE as ChronoColorPaletteId) || "monochrome",
      };
      const secretsPatch: Record<string, string> = {};
      for (const secretKey of RUNTIME_SECRET_ENV_KEYS) {
        if (envPairs[secretKey]) {
          secretsPatch[secretKey] = envPairs[secretKey];
        }
      }

      runtimeDbResult = await saveRuntimeInstanceSettings({
        publicConfig,
        secretsPatch,
        updatedBy: authResult.auth?.accountId || null,
        supabaseUrl: sbUrl,
        supabaseSecretKey: sbSecret,
      });
    }
  }

  let wroteLocalEnv = false;
  let localEnvError: string | null = null;
  if (writeLocalEnv) {
    try {
      const envPath = path.join(process.cwd(), ".env.local");
      const current = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
      const nextContent = mergeEnvFileText(current, envPairs);
      fs.writeFileSync(envPath, nextContent, "utf8");
      for (const [k, v] of Object.entries(envPairs)) {
        process.env[k] = v;
      }
      wroteLocalEnv = true;
    } catch (err: unknown) {
      localEnvError = err instanceof Error ? err.message : "Failed writing .env.local";
    }
  }

  let vercelSynced = false;
  let vercelEnvCount = 0;
  let vercelRedeployUrl: string | null = null;
  let vercelError: string | null = null;

  const vercelSync =
    body.vercelSync && typeof body.vercelSync === "object"
      ? (body.vercelSync as Record<string, unknown>)
      : null;

  if (vercelSync) {
    const token = cleanTrimmedString(vercelSync.token, 300);
    const projectId = cleanTrimmedString(vercelSync.projectId, 128);
    const teamId = cleanTrimmedString(vercelSync.teamId, 128);
    const triggerRedeploy = Boolean(vercelSync.triggerRedeploy);

    if (!token || !projectId) {
      vercelError = "Vercel token and projectId are required for Vercel sync.";
    } else {
      try {
        const qs = new URLSearchParams({ upsert: "true" });
        if (teamId) qs.set("teamId", teamId);

        for (const [key, value] of Object.entries(envPairs)) {
          const envRes = await fetch(
            `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/env?${qs.toString()}`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                key,
                value,
                type: SECRET_TYPE_KEYS.has(key) ? "encrypted" : "plain",
                target: ["production", "preview"],
              }),
            }
          );
          if (!envRes.ok) {
            const errJson = (await envRes.json().catch(() => ({}))) as { error?: { message?: string } };
            throw new Error(
              `Vercel failed on ${key} (${envRes.status}): ${errJson.error?.message || envRes.statusText}`
            );
          }
          vercelEnvCount += 1;
        }

        vercelSynced = true;

        if (triggerRedeploy) {
          const listQs = new URLSearchParams({ projectId, target: "production", limit: "1" });
          if (teamId) listQs.set("teamId", teamId);
          const listRes = await fetch(`https://api.vercel.com/v6/deployments?${listQs.toString()}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const listJson = (await listRes.json().catch(() => ({}))) as {
            deployments?: Array<{ uid: string; name: string }>;
          };
          const latest = listJson.deployments?.[0];
          if (latest?.uid) {
            const depQs = new URLSearchParams();
            if (teamId) depQs.set("teamId", teamId);
            const redeployRes = await fetch(
              `https://api.vercel.com/v13/deployments?${depQs.toString()}`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  name: latest.name,
                  deploymentId: latest.uid,
                  target: "production",
                }),
              }
            );
            const redeployJson = (await redeployRes.json().catch(() => ({}))) as { url?: string };
            if (redeployRes.ok && redeployJson.url) {
              vercelRedeployUrl = `https://${redeployJson.url.replace(/^https?:\/\//, "")}`;
            }
          }
        }
      } catch (err: unknown) {
        vercelError = err instanceof Error ? err.message : "Vercel synchronization failed.";
      }
    }
  }

  return NextResponse.json({
    ok: !localEnvError && !vercelError && (runtimeDbResult.saved || wroteLocalEnv || vercelSynced || Object.keys(envPairs).length > 0),
    envCount: Object.keys(envPairs).length,
    runtimeDbResult,
    wroteLocalEnv,
    localEnvError,
    vercelSynced,
    vercelEnvCount,
    vercelRedeployUrl,
    vercelError,
  });
}
