import { NextRequest, NextResponse } from "next/server";
import {
  ensureRuntimeConfigLoaded,
  getEffectivePublicInstanceConfig,
  getRuntimeEnv,
  RUNTIME_SECRET_ENV_KEYS,
} from "@/lib/runtimeConfig";
import { resolveS3StorageConfig } from "@/lib/s3Storage";
import { getConfiguredOAuthProvidersMap } from "@/lib/nodes/providerOAuth";
import { getGooglePickerPublicConfig, isGoogleOAuthConfigured } from "@/lib/nodes/googleOAuth";
import { authorizeSetupRequest, isServerSupabaseConfigured } from "@/lib/setupAccess";

export async function GET(req: NextRequest) {
  const authResult = await authorizeSetupRequest(req);
  const configured = isServerSupabaseConfigured();
  const isVercel = process.env.VERCEL === "1";

  if (!authResult.authorized) {
    return NextResponse.json(
      {
        ok: true,
        authorized: false,
        configured,
        isVercel,
        canWriteLocalEnv: !isVercel,
        error: authResult.error,
      },
      { status: 200 }
    );
  }

  const loaded = await ensureRuntimeConfigLoaded(true);
  const origin = req.nextUrl.origin;
  const [publicCfg, s3Cfg] = await Promise.all([
    getEffectivePublicInstanceConfig(origin),
    resolveS3StorageConfig(),
  ]);

  const secretsSet: Record<string, boolean> = {
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean((process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim()),
    SUPABASE_SECRET_KEY: Boolean((process.env.SUPABASE_SECRET_KEY || "").trim()),
    DATABASE_URL: Boolean((process.env.DATABASE_URL || "").trim()),
    NODES_ENCRYPTION_KEY: Boolean((process.env.NODES_ENCRYPTION_KEY || "").trim()),
  };
  for (const k of RUNTIME_SECRET_ENV_KEYS) {
    secretsSet[k] = Boolean(getRuntimeEnv(k));
  }

  const picker = getGooglePickerPublicConfig();

  return NextResponse.json({
    ok: true,
    authorized: true,
    isUnconfiguredBootstrap: authResult.isUnconfiguredBootstrap,
    configured,
    isVercel,
    canWriteLocalEnv: !isVercel,
    runtimeTableMissing: loaded.tableMissing,
    values: {
      siteUrl: publicCfg.siteUrl || origin,
      instanceSlug: publicCfg.instanceSlug,
      instanceName: publicCfg.instanceName,
      disableLanding: publicCfg.disableLanding,
      defaultTheme: publicCfg.defaultTheme,
      defaultPalette: publicCfg.defaultPalette,
      mediaBaseUrl: publicCfg.mediaBaseUrl,
      supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim(),
      storageProvider: s3Cfg.configured ? s3Cfg.provider || "r2" : "supabase_only",
      r2AccountId: getRuntimeEnv("R2_ACCOUNT_ID") || s3Cfg.accountId || "",
      r2Jurisdiction: getRuntimeEnv("R2_JURISDICTION") || s3Cfg.jurisdiction || "",
      r2AssetsBucket: getRuntimeEnv("R2_ASSETS_BUCKET") || s3Cfg.bucket || "chrono-assets",
      r2Endpoint: getRuntimeEnv("R2_ENDPOINT") || s3Cfg.endpoint || "",
      r2Region: getRuntimeEnv("R2_REGION") || s3Cfg.region || "auto",
      r2PublicBucket: getRuntimeEnv("R2_PUBLIC_BUCKET") || s3Cfg.publicBucket || "",
      r2PublicDomain: getRuntimeEnv("R2_PUBLIC_DOMAIN") || s3Cfg.publicDomain || "",
      r2AccessKeyId: getRuntimeEnv("R2_ACCESS_KEY_ID"),
      smtpHost: getRuntimeEnv("SMTP_HOST"),
      smtpPort: getRuntimeEnv("SMTP_PORT") || "587",
      smtpEncryption: getRuntimeEnv("SMTP_ENCRYPTION") || "starttls",
      smtpUser: getRuntimeEnv("SMTP_USER"),
      smtpFrom: getRuntimeEnv("SMTP_FROM"),
      smtpRejectUnauthorized: getRuntimeEnv("SMTP_TLS_REJECT_UNAUTHORIZED") !== "false",
      aiAllowedBaseUrls: getRuntimeEnv("AI_ALLOWED_BASE_URLS"),
      gitlabBaseUrl: getRuntimeEnv("GITLAB_BASE_URL") || "https://gitlab.com",
      googleAppId: picker.appId || "",
    },
    secretsSet,
    r2Configured: s3Cfg.configured,
    googleOAuthConfigured: isGoogleOAuthConfigured(),
    oauthProvidersConfigured: getConfiguredOAuthProvidersMap(),
  });
}
