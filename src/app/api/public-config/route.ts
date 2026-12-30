import { NextResponse } from "next/server";
import { getEffectivePublicInstanceConfig } from "@/lib/runtimeConfig";
import { resolveS3StorageConfig } from "@/lib/s3Storage";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: Request) {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const requestOrigin = new URL(req.url).origin;

  const [publicCfg, s3Cfg] = await Promise.all([
    getEffectivePublicInstanceConfig(requestOrigin),
    resolveS3StorageConfig(),
  ]);

  return NextResponse.json(
    {
      ok: Boolean(supabaseUrl && supabaseAnonKey),
      mode: supabaseUrl && supabaseAnonKey ? "hosted" : "unconfigured",
      instanceSlug: publicCfg.instanceSlug,
      instanceName: publicCfg.instanceName,
      disableLanding: publicCfg.disableLanding,
      defaultTheme: publicCfg.defaultTheme,
      defaultPalette: publicCfg.defaultPalette,
      siteUrl: publicCfg.siteUrl || requestOrigin,
      mediaBaseUrl: publicCfg.mediaBaseUrl,
      supabaseUrl,
      supabaseAnonKey,
      r2Configured: s3Cfg.configured,
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
