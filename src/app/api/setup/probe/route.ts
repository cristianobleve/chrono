import { createClient } from "@supabase/supabase-js";
import { AwsClient } from "aws4fetch";
import { NextRequest, NextResponse } from "next/server";
import { isMissingRelationError } from "@/lib/costService";
import { ensureRuntimeConfigLoaded, getRuntimeEnv } from "@/lib/runtimeConfig";
import { authorizeSetupRequest, cleanTrimmedString } from "@/lib/setupAccess";
import {
  normalizeRejectUnauthorized,
  normalizeSmtpEncryption,
  normalizeSmtpPort,
  verifySmtpConnection,
} from "@/lib/smtpTransport";

function buildR2Endpoint(accountId: string, jurisdiction: string, explicitEndpoint: string): string {
  const cleanExplicit = explicitEndpoint.trim().replace(/\/+$/, "");
  if (cleanExplicit) return cleanExplicit;
  if (!accountId.trim()) return "";
  const jur = jurisdiction.trim().toLowerCase();
  if (jur === "eu" || jur === "fedramp") {
    return `https://${accountId.trim()}.${jur}.r2.cloudflarestorage.com`;
  }
  return `https://${accountId.trim()}.r2.cloudflarestorage.com`;
}

export async function POST(req: NextRequest) {
  const authResult = await authorizeSetupRequest(req);
  if (!authResult.authorized) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  await ensureRuntimeConfigLoaded();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const target = cleanTrimmedString(body.target, 40);

  if (target === "supabase") {
    const supabaseUrl =
      cleanTrimmedString(body.supabaseUrl, 300) ||
      (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const anonKey =
      cleanTrimmedString(body.supabaseAnonKey, 512) ||
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
    const secretKey =
      cleanTrimmedString(body.supabaseSecretKey, 512) ||
      (process.env.SUPABASE_SECRET_KEY || "").trim();

    if (!supabaseUrl.startsWith("http://") && !supabaseUrl.startsWith("https://")) {
      return NextResponse.json(
        { ok: false, message: "Supabase URL must start with https:// or http://." },
        { status: 400 }
      );
    }
    if (!anonKey || !secretKey) {
      return NextResponse.json(
        { ok: false, message: "Both Supabase Anon Key and Secret Key are required." },
        { status: 400 }
      );
    }

    const started = performance.now();
    try {
      const sbAdmin = createClient(supabaseUrl, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const [{ error: wsErr }, { error: prjErr }, { error: cfgErr }] = await Promise.all([
        sbAdmin.from("workspaces").select("id").limit(1),
        sbAdmin.from("projects").select("id").limit(1),
        sbAdmin.from("instance_settings").select("id").limit(1),
      ]);

      const restRes = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      });

      const latencyMs = Math.round(performance.now() - started);
      if (wsErr && !isMissingRelationError(wsErr)) {
        return NextResponse.json({
          ok: false,
          latencyMs,
          message: `Supabase admin check failed: ${wsErr.message}`,
        });
      }
      if (!restRes.ok && restRes.status !== 401 && restRes.status !== 404) {
        return NextResponse.json({
          ok: false,
          latencyMs,
          message: `Supabase anon key check returned HTTP ${restRes.status}.`,
        });
      }

      const missingCore = Boolean(isMissingRelationError(wsErr) || isMissingRelationError(prjErr));
      const missingInstanceSettings = Boolean(isMissingRelationError(cfgErr));

      return NextResponse.json({
        ok: true,
        latencyMs,
        missingCore,
        missingInstanceSettings,
        message: missingCore
          ? "Connected to Supabase, but core tables are missing. Run supabase/migrations first."
          : missingInstanceSettings
            ? "Connected to Supabase. Apply 20261230000000_instance_settings.sql for runtime settings storage."
            : `Supabase verified with core schema and instance_settings ready (${latencyMs} ms).`,
      });
    } catch (err: unknown) {
      return NextResponse.json({
        ok: false,
        message: err instanceof Error ? err.message : "Failed probing Supabase.",
      });
    }
  }

  if (target === "r2") {
    const accountId = cleanTrimmedString(body.r2AccountId, 128) || getRuntimeEnv("R2_ACCOUNT_ID");
    const jurisdiction =
      cleanTrimmedString(body.r2Jurisdiction, 32) || getRuntimeEnv("R2_JURISDICTION");
    const explicitEndpoint =
      cleanTrimmedString(body.r2Endpoint, 300) || getRuntimeEnv("R2_ENDPOINT");
    const endpoint = buildR2Endpoint(accountId, jurisdiction, explicitEndpoint);
    const region = cleanTrimmedString(body.r2Region, 64) || getRuntimeEnv("R2_REGION") || "auto";
    const bucket =
      cleanTrimmedString(body.r2AssetsBucket, 128) ||
      getRuntimeEnv("R2_ASSETS_BUCKET") ||
      "chrono-assets";
    const accessKeyId =
      cleanTrimmedString(body.r2AccessKeyId, 256) || getRuntimeEnv("R2_ACCESS_KEY_ID");
    const secretAccessKey =
      cleanTrimmedString(body.r2SecretAccessKey, 512) || getRuntimeEnv("R2_SECRET_ACCESS_KEY");

    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      return NextResponse.json({
        ok: false,
        message:
          "Configure Account ID (or S3 endpoint), Bucket Name, Access Key ID, and Secret Access Key first.",
      });
    }

    const started = performance.now();
    try {
      const client = new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: "s3",
        region,
      });
      const listUrl = `${endpoint}/${encodeURIComponent(bucket)}?list-type=2&max-keys=1`;
      const res = await client.fetch(listUrl, { method: "GET" });
      const latencyMs = Math.round(performance.now() - started);

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return NextResponse.json({
          ok: false,
          latencyMs,
          endpoint,
          message: `R2/S3 returned HTTP ${res.status}: ${text.slice(0, 180) || res.statusText}`,
        });
      }

      return NextResponse.json({
        ok: true,
        latencyMs,
        endpoint,
        message: `R2/S3 bucket '${bucket}' verified via AWS SigV4 (${latencyMs} ms).`,
      });
    } catch (err: unknown) {
      return NextResponse.json({
        ok: false,
        endpoint,
        message: err instanceof Error ? err.message : "Failed connecting to R2/S3 endpoint.",
      });
    }
  }

  if (target === "smtp") {
    const host = cleanTrimmedString(body.smtpHost, 253) || getRuntimeEnv("SMTP_HOST");
    const rawPort = cleanTrimmedString(body.smtpPort, 16) || getRuntimeEnv("SMTP_PORT") || "587";
    const encryption = normalizeSmtpEncryption(
      cleanTrimmedString(body.smtpEncryption, 24) || getRuntimeEnv("SMTP_ENCRYPTION"),
      Number(rawPort)
    );
    const port = normalizeSmtpPort(rawPort, encryption);
    const user = cleanTrimmedString(body.smtpUser, 200) || getRuntimeEnv("SMTP_USER");
    const pass =
      (typeof body.smtpPass === "string" && body.smtpPass.length > 0 ? body.smtpPass : "") ||
      getRuntimeEnv("SMTP_PASS");
    const fromEmail = cleanTrimmedString(body.smtpFrom, 200) || getRuntimeEnv("SMTP_FROM");
    const rejectUnauthorized =
      typeof body.smtpRejectUnauthorized === "boolean"
        ? body.smtpRejectUnauthorized
        : normalizeRejectUnauthorized(getRuntimeEnv("SMTP_TLS_REJECT_UNAUTHORIZED"));

    const result = await verifySmtpConnection({
      host,
      port,
      encryption,
      user,
      pass,
      fromEmail,
      rejectUnauthorized,
    });
    return NextResponse.json(result);
  }

  if (target === "vercel") {
    const token = cleanTrimmedString(body.vercelToken, 300);
    const teamId = cleanTrimmedString(body.vercelTeamId, 128);
    if (!token) {
      return NextResponse.json({ ok: false, message: "Paste a Vercel Personal Access Token first." });
    }

    try {
      const qs = new URLSearchParams({ limit: "50" });
      if (teamId) qs.set("teamId", teamId);
      const res = await fetch(`https://api.vercel.com/v9/projects?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => ({}))) as {
        projects?: Array<{
          id: string;
          name: string;
          framework?: string | null;
          targets?: { production?: { alias?: string[] } };
        }>;
        error?: { message?: string };
      };
      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          message: json.error?.message || `Vercel API returned HTTP ${res.status}.`,
        });
      }

      const host = req.nextUrl.host.toLowerCase();
      const projects = (json.projects || []).map((p) => {
        const aliases = p.targets?.production?.alias || [];
        return {
          id: p.id,
          name: p.name,
          framework: p.framework || null,
          aliases,
          matchesCurrentHost: aliases.some((a) => a.toLowerCase() === host),
        };
      });

      return NextResponse.json({
        ok: true,
        projects,
        message: `Loaded ${projects.length} Vercel project(s).`,
      });
    } catch (err: unknown) {
      return NextResponse.json({
        ok: false,
        message: err instanceof Error ? err.message : "Failed querying Vercel projects.",
      });
    }
  }

  return NextResponse.json({ ok: false, message: "Unknown probe target." }, { status: 400 });
}
