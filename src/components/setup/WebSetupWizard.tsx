"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  Mail,
  Plug,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { ChronoBrandLockup } from "@/components/ui/ChronoLogo";
import { CHRONO_COLOR_PALETTES, type ChronoColorPaletteId, type ChronoThemeMode } from "@/lib/theme";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

type WizardStepId = 1 | 2 | 3 | 4 | 5 | 6;

interface ProbeBannerState {
  status: "idle" | "checking" | "ok" | "error";
  message: string;
}

interface VercelProjectItem {
  id: string;
  name: string;
  framework: string | null;
  aliases: string[];
  matchesCurrentHost: boolean;
}

const INSTANCE_SETTINGS_SQL = `CREATE TABLE IF NOT EXISTS public.instance_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  public_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  secrets_encrypted TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID
);
ALTER TABLE public.instance_settings ENABLE ROW LEVEL SECURITY;`;

function generateHexKey(bytesLen = 32): string {
  const bytes = new Uint8Array(bytesLen);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function formatEnvLine(key: string, val: string): string {
  const esc = val.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n");
  return `${key}="${esc}"`;
}

export const WebSetupWizard: React.FC = () => {
  const { tr, tf } = useTranslation();

  const [step, setStep] = useState<WizardStepId>(1);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authorized, setAuthorized] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isUnconfiguredBootstrap, setIsUnconfiguredBootstrap] = useState(true);
  const [canWriteLocalEnv, setCanWriteLocalEnv] = useState(false);
  const [isVercelRuntime, setIsVercelRuntime] = useState(false);
  const [secretsSet, setSecretsSet] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // Step 1: Identity
  const [siteUrl, setSiteUrl] = useState("");
  const [instanceSlug, setInstanceSlug] = useState("");
  const [instanceName, setInstanceName] = useState("");
  const [disableLanding, setDisableLanding] = useState(false);
  const [defaultTheme, setDefaultTheme] = useState<ChronoThemeMode>("dark");
  const [defaultPalette, setDefaultPalette] = useState<ChronoColorPaletteId>("monochrome");

  // Step 2: Supabase
  const [supabaseUrl, setSupabaseUrl] = useState("");
  const [supabaseAnonKey, setSupabaseAnonKey] = useState("");
  const [supabaseSecretKey, setSupabaseSecretKey] = useState("");
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [supabaseProbe, setSupabaseProbe] = useState<ProbeBannerState>({
    status: "idle",
    message: "",
  });
  const [needsMigrationSql, setNeedsMigrationSql] = useState(false);

  // Step 3: Cloudflare R2 / Media
  const [storageProvider, setStorageProvider] = useState<"r2" | "s3" | "supabase_only">("r2");
  const [r2AccountId, setR2AccountId] = useState("");
  const [r2Jurisdiction, setR2Jurisdiction] = useState<"" | "eu" | "fedramp">("eu");
  const [r2Endpoint, setR2Endpoint] = useState("");
  const [r2Region, setR2Region] = useState("auto");
  const [r2AssetsBucket, setR2AssetsBucket] = useState("chrono-assets");
  const [r2AccessKeyId, setR2AccessKeyId] = useState("");
  const [r2SecretAccessKey, setR2SecretAccessKey] = useState("");
  const [r2PublicBucket, setR2PublicBucket] = useState("");
  const [r2PublicDomain, setR2PublicDomain] = useState("");
  const [mediaBaseUrl, setMediaBaseUrl] = useState("");
  const [r2Probe, setR2Probe] = useState<ProbeBannerState>({ status: "idle", message: "" });

  // Step 4: Keys, SMTP & AI
  const [nodesEncryptionKey, setNodesEncryptionKey] = useState("");
  const [oauthEncryptionKey, setOauthEncryptionKey] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpEncryption, setSmtpEncryption] = useState<"starttls" | "tls" | "none">("starttls");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpFrom, setSmtpFrom] = useState("");
  const [smtpRejectUnauthorized, setSmtpRejectUnauthorized] = useState(true);
  const [smtpProbe, setSmtpProbe] = useState<ProbeBannerState>({ status: "idle", message: "" });
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [groqApiKey, setGroqApiKey] = useState("");
  const [aiAllowedBaseUrls, setAiAllowedBaseUrls] = useState("");
  const [openapiItApiKey, setOpenapiItApiKey] = useState("");
  const [brandfetchClientId, setBrandfetchClientId] = useState("");
  const [logoDevPublicKey, setLogoDevPublicKey] = useState("");

  // Step 5: OAuth Providers
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleClientSecret, setGoogleClientSecret] = useState("");
  const [googlePickerApiKey, setGooglePickerApiKey] = useState("");
  const [googleAppId, setGoogleAppId] = useState("");
  const [githubClientId, setGithubClientId] = useState("");
  const [githubClientSecret, setGithubClientSecret] = useState("");
  const [gitlabClientId, setGitlabClientId] = useState("");
  const [gitlabClientSecret, setGitlabClientSecret] = useState("");
  const [gitlabBaseUrl, setGitlabBaseUrl] = useState("https://gitlab.com");
  const [vercelClientId, setVercelClientId] = useState("");
  const [vercelClientSecret, setVercelClientSecret] = useState("");
  const [linearClientId, setLinearClientId] = useState("");
  const [linearClientSecret, setLinearClientSecret] = useState("");
  const [notionClientId, setNotionClientId] = useState("");
  const [notionClientSecret, setNotionClientSecret] = useState("");
  const [supabaseOauthClientId, setSupabaseOauthClientId] = useState("");
  const [supabaseOauthClientSecret, setSupabaseOauthClientSecret] = useState("");
  const [ficClientId, setFicClientId] = useState("");
  const [ficClientSecret, setFicClientSecret] = useState("");
  const [slackClientId, setSlackClientId] = useState("");
  const [slackClientSecret, setSlackClientSecret] = useState("");
  const [discordClientId, setDiscordClientId] = useState("");
  const [discordClientSecret, setDiscordClientSecret] = useState("");

  // Step 6: Save & Deploy Targets
  const [saveRuntimeDb, setSaveRuntimeDb] = useState(true);
  const [writeLocalEnv, setWriteLocalEnv] = useState(false);
  const [vercelToken, setVercelToken] = useState("");
  const [vercelTeamId, setVercelTeamId] = useState("");
  const [vercelProjects, setVercelProjects] = useState<VercelProjectItem[]>([]);
  const [selectedVercelProjectId, setSelectedVercelProjectId] = useState("");
  const [triggerVercelRedeploy, setTriggerVercelRedeploy] = useState(true);
  const [vercelProbe, setVercelProbe] = useState<ProbeBannerState>({ status: "idle", message: "" });
  const [applying, setApplying] = useState(false);
  const [applySummary, setApplySummary] = useState<{
    ok: boolean;
    message: string;
    redeployUrl?: string | null;
  } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch("/api/setup/status", { cache: "no-store" });
      const data = await res.json();
      setAuthorized(Boolean(data.authorized));
      setAuthError(data.error || null);
      setIsUnconfiguredBootstrap(Boolean(data.isUnconfiguredBootstrap));
      setCanWriteLocalEnv(Boolean(data.canWriteLocalEnv));
      setWriteLocalEnv(Boolean(data.canWriteLocalEnv));
      setIsVercelRuntime(Boolean(data.isVercel));
      setNeedsMigrationSql(Boolean(data.runtimeTableMissing));

      if (data.authorized && data.values) {
        const v = data.values;
        setSiteUrl(
          v.siteUrl || (typeof window !== "undefined" ? window.location.origin : "")
        );
        setInstanceSlug(v.instanceSlug || "");
        setInstanceName(v.instanceName || "");
        setDisableLanding(Boolean(v.disableLanding));
        setDefaultTheme(v.defaultTheme || "dark");
        setDefaultPalette(v.defaultPalette || "monochrome");
        setMediaBaseUrl(v.mediaBaseUrl || "");
        setSupabaseUrl(v.supabaseUrl || "");
        setStorageProvider(v.storageProvider === "s3" ? "s3" : v.storageProvider === "supabase_only" ? "supabase_only" : "r2");
        setR2AccountId(v.r2AccountId || "");
        setR2Jurisdiction(v.r2Jurisdiction || "");
        setR2AssetsBucket(v.r2AssetsBucket || "chrono-assets");
        setR2Endpoint(v.r2Endpoint || "");
        setR2Region(v.r2Region || "auto");
        setR2PublicBucket(v.r2PublicBucket || "");
        setR2PublicDomain(v.r2PublicDomain || "");
        setR2AccessKeyId(v.r2AccessKeyId || "");
        setSmtpHost(v.smtpHost || "");
        setSmtpPort(v.smtpPort || "587");
        setSmtpEncryption(v.smtpEncryption || "starttls");
        setSmtpUser(v.smtpUser || "");
        setSmtpFrom(v.smtpFrom || "");
        setSmtpRejectUnauthorized(v.smtpRejectUnauthorized !== false);
        setAiAllowedBaseUrls(v.aiAllowedBaseUrls || "");
        setGitlabBaseUrl(v.gitlabBaseUrl || "https://gitlab.com");
        setGoogleAppId(v.googleAppId || "");
        setSecretsSet(data.secretsSet || {});
      }
    } catch {
      setAuthError(tr("Unable to reach /api/setup/status.", "Impossibile contattare /api/setup/status."));
    } finally {
      setLoadingStatus(false);
    }
  }, [tr]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const effectiveOrigin = useMemo(() => {
    const clean = siteUrl.trim().replace(/\/+$/, "");
    if (clean) return clean;
    if (typeof window !== "undefined") return window.location.origin;
    return "https://chrono.your-domain.com";
  }, [siteUrl]);

  const computedR2Endpoint = useMemo(() => {
    if (r2Endpoint.trim()) return r2Endpoint.trim().replace(/\/+$/, "");
    if (!r2AccountId.trim()) return "";
    return r2Jurisdiction
      ? `https://${r2AccountId.trim()}.${r2Jurisdiction}.r2.cloudflarestorage.com`
      : `https://${r2AccountId.trim()}.r2.cloudflarestorage.com`;
  }, [r2AccountId, r2Endpoint, r2Jurisdiction]);

  const corsSnippetJson = useMemo(
    () =>
      JSON.stringify(
        [
          {
            AllowedOrigins: [
              effectiveOrigin,
              "http://localhost:3000",
              "http://tauri.localhost",
              "https://tauri.localhost",
              "tauri://localhost",
            ],
            AllowedMethods: ["GET", "PUT", "HEAD"],
            AllowedHeaders: ["Content-Type", "Content-Length", "x-amz-*"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3600,
          },
        ],
        null,
        2
      ),
    [effectiveOrigin]
  );

  const toggleShowSecret = (key: string) => {
    setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const runProbe = async (
    target: "supabase" | "r2" | "smtp" | "vercel",
    payload: Record<string, unknown>,
    setter: React.Dispatch<React.SetStateAction<ProbeBannerState>>
  ) => {
    setter({ status: "checking", message: tr("Testing...", "Verifica in corso...") });
    try {
      const res = await fetch("/api/setup/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, ...payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (target === "supabase" && data.missingInstanceSettings) {
        setNeedsMigrationSql(true);
      } else if (target === "supabase" && data.ok && !data.missingInstanceSettings) {
        setNeedsMigrationSql(false);
      }
      if (target === "vercel" && Array.isArray(data.projects)) {
        setVercelProjects(data.projects);
        const match = data.projects.find((p: VercelProjectItem) => p.matchesCurrentHost);
        if (match) {
          setSelectedVercelProjectId(match.id);
        } else if (data.projects[0]) {
          setSelectedVercelProjectId(data.projects[0].id);
        }
      }
      setter({
        status: data.ok ? "ok" : "error",
        message: data.message || (data.ok ? tr("Verified.", "Verificato.") : tr("Failed.", "Verifica non riuscita.")),
      });
    } catch (err: unknown) {
      setter({
        status: "error",
        message: err instanceof Error ? err.message : tr("Request error.", "Errore di rete."),
      });
    }
  };

  const buildPayload = () => ({
    siteUrl: effectiveOrigin,
    instanceSlug: instanceSlug.trim(),
    instanceName: instanceName.trim(),
    disableLanding,
    defaultTheme,
    defaultPalette,
    mediaBaseUrl: mediaBaseUrl.trim() || `${effectiveOrigin}/media`,
    supabaseUrl: supabaseUrl.trim(),
    supabaseAnonKey: supabaseAnonKey.trim(),
    supabaseSecretKey: supabaseSecretKey.trim(),
    databaseUrl: databaseUrl.trim(),
    storageProvider,
    r2AccountId: storageProvider === "supabase_only" ? "" : r2AccountId.trim(),
    r2Jurisdiction: storageProvider === "r2" ? r2Jurisdiction : "",
    r2Endpoint: storageProvider === "supabase_only" ? "" : computedR2Endpoint,
    r2Region: r2Region.trim() || "auto",
    r2AssetsBucket: storageProvider === "supabase_only" ? "" : r2AssetsBucket.trim(),
    r2AccessKeyId: storageProvider === "supabase_only" ? "" : r2AccessKeyId.trim(),
    r2SecretAccessKey: storageProvider === "supabase_only" ? "" : r2SecretAccessKey.trim(),
    r2PublicBucket: r2PublicBucket.trim(),
    r2PublicDomain: r2PublicDomain.trim(),
    nodesEncryptionKey: nodesEncryptionKey.trim(),
    oauthEncryptionKey: oauthEncryptionKey.trim(),
    smtpHost: smtpHost.trim(),
    smtpPort: smtpPort.trim(),
    smtpEncryption,
    smtpUser: smtpUser.trim(),
    smtpPass: smtpPass,
    smtpFrom: smtpFrom.trim(),
    smtpRejectUnauthorized,
    geminiApiKey: geminiApiKey.trim(),
    openaiApiKey: openaiApiKey.trim(),
    groqApiKey: groqApiKey.trim(),
    aiAllowedBaseUrls: aiAllowedBaseUrls.trim(),
    openapiItApiKey: openapiItApiKey.trim(),
    brandfetchClientId: brandfetchClientId.trim(),
    logoDevPublicKey: logoDevPublicKey.trim(),
    googleClientId: googleClientId.trim(),
    googleClientSecret: googleClientSecret.trim(),
    googlePickerApiKey: googlePickerApiKey.trim(),
    googleAppId: googleAppId.trim(),
    githubClientId: githubClientId.trim(),
    githubClientSecret: githubClientSecret.trim(),
    gitlabClientId: gitlabClientId.trim(),
    gitlabClientSecret: gitlabClientSecret.trim(),
    gitlabBaseUrl: gitlabBaseUrl.trim(),
    vercelClientId: vercelClientId.trim(),
    vercelClientSecret: vercelClientSecret.trim(),
    linearClientId: linearClientId.trim(),
    linearClientSecret: linearClientSecret.trim(),
    notionClientId: notionClientId.trim(),
    notionClientSecret: notionClientSecret.trim(),
    supabaseOauthClientId: supabaseOauthClientId.trim(),
    supabaseOauthClientSecret: supabaseOauthClientSecret.trim(),
    ficClientId: ficClientId.trim(),
    ficClientSecret: ficClientSecret.trim(),
    slackClientId: slackClientId.trim(),
    slackClientSecret: slackClientSecret.trim(),
    discordClientId: discordClientId.trim(),
    discordClientSecret: discordClientSecret.trim(),
  });

  const handleDownloadEnvFile = () => {
    const p = buildPayload();
    const lines: Array<[string, string]> = [
      ["NEXT_PUBLIC_SITE_URL", p.siteUrl],
      ["NEXT_PUBLIC_INSTANCE_SLUG", p.instanceSlug],
      ["NEXT_PUBLIC_INSTANCE_NAME", p.instanceName],
      ["NEXT_PUBLIC_DISABLE_LANDING", String(p.disableLanding)],
      ["NEXT_PUBLIC_DEFAULT_THEME", p.defaultTheme],
      ["NEXT_PUBLIC_DEFAULT_PALETTE", p.defaultPalette],
      ["NEXT_PUBLIC_MEDIA_BASE_URL", p.mediaBaseUrl],
      ["NEXT_PUBLIC_SUPABASE_URL", p.supabaseUrl],
      ["NEXT_PUBLIC_SUPABASE_ANON_KEY", p.supabaseAnonKey],
      ["SUPABASE_URL", p.supabaseUrl],
      ["SUPABASE_SECRET_KEY", p.supabaseSecretKey],
      ["SUPABASE_JWKS_URL", p.supabaseUrl ? `${p.supabaseUrl}/auth/v1/.well-known/jwks.json` : ""],
      ["DATABASE_URL", p.databaseUrl],
      ["R2_ACCOUNT_ID", p.r2AccountId],
      ["R2_ACCESS_KEY_ID", p.r2AccessKeyId],
      ["R2_SECRET_ACCESS_KEY", p.r2SecretAccessKey],
      ["R2_ASSETS_BUCKET", p.r2AssetsBucket],
      ["R2_JURISDICTION", p.r2Jurisdiction],
      ["R2_ENDPOINT", p.r2Endpoint],
      ["R2_REGION", p.r2Region],
      ["R2_PUBLIC_BUCKET", p.r2PublicBucket],
      ["R2_PUBLIC_DOMAIN", p.r2PublicDomain],
      ["NODES_ENCRYPTION_KEY", p.nodesEncryptionKey],
      ["OAUTH_ENCRYPTION_KEY", p.oauthEncryptionKey],
      ["SMTP_HOST", p.smtpHost],
      ["SMTP_PORT", p.smtpPort],
      ["SMTP_ENCRYPTION", p.smtpEncryption],
      ["SMTP_USER", p.smtpUser],
      ["SMTP_PASS", p.smtpPass],
      ["SMTP_FROM", p.smtpFrom],
      ["SMTP_TLS_REJECT_UNAUTHORIZED", String(p.smtpRejectUnauthorized)],
      ["GEMINI_API_KEY", p.geminiApiKey],
      ["OPENAI_API_KEY", p.openaiApiKey],
      ["GROQ_API_KEY", p.groqApiKey],
      ["AI_ALLOWED_BASE_URLS", p.aiAllowedBaseUrls],
      ["OPENAPI_IT_API_KEY", p.openapiItApiKey],
      ["BRANDFETCH_CLIENT_ID", p.brandfetchClientId],
      ["LOGODEV_PUBLIC_KEY", p.logoDevPublicKey],
      ["GOOGLE_CLIENT_ID", p.googleClientId],
      ["GOOGLE_CLIENT_SECRET", p.googleClientSecret],
      ["GOOGLE_PICKER_API_KEY", p.googlePickerApiKey],
      ["GOOGLE_APP_ID", p.googleAppId],
      ["GITHUB_CLIENT_ID", p.githubClientId],
      ["GITHUB_CLIENT_SECRET", p.githubClientSecret],
      ["GITLAB_CLIENT_ID", p.gitlabClientId],
      ["GITLAB_CLIENT_SECRET", p.gitlabClientSecret],
      ["GITLAB_BASE_URL", p.gitlabBaseUrl],
      ["VERCEL_CLIENT_ID", p.vercelClientId],
      ["VERCEL_CLIENT_SECRET", p.vercelClientSecret],
      ["LINEAR_CLIENT_ID", p.linearClientId],
      ["LINEAR_CLIENT_SECRET", p.linearClientSecret],
      ["NOTION_CLIENT_ID", p.notionClientId],
      ["NOTION_CLIENT_SECRET", p.notionClientSecret],
      ["SUPABASE_OAUTH_CLIENT_ID", p.supabaseOauthClientId],
      ["SUPABASE_OAUTH_CLIENT_SECRET", p.supabaseOauthClientSecret],
      ["FIC_CLIENT_ID", p.ficClientId],
      ["FIC_CLIENT_SECRET", p.ficClientSecret],
      ["SLACK_CLIENT_ID", p.slackClientId],
      ["SLACK_CLIENT_SECRET", p.slackClientSecret],
      ["DISCORD_CLIENT_ID", p.discordClientId],
      ["DISCORD_CLIENT_SECRET", p.discordClientSecret],
    ];
    const text = lines
      .filter(([, val]) => Boolean(val))
      .map(([k, val]) => formatEnvLine(k, val))
      .join("\n") + "\n";

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ".env.local";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadConnectorPreset = () => {
    const p = buildPayload();
    const connectorJson = {
      dashboardUrl: p.siteUrl,
      publicMediaBaseUrl: p.mediaBaseUrl,
      supabaseUrl: p.supabaseUrl,
      supabaseSecretKey: p.supabaseSecretKey || undefined,
      dbBackend: "cloud",
      dbProvider: "supabase",
      mediaBackend: "remote",
      mediaProvider: p.storageProvider === "supabase_only" ? "supabase" : p.storageProvider,
      supabaseBucket: "chrono-media",
      mediaS3Endpoint: p.r2Endpoint,
      mediaS3Region: p.r2Region || "auto",
      mediaS3Bucket: p.r2AssetsBucket || "chrono-assets",
      mediaS3AccessKeyId: p.r2AccessKeyId,
      mediaS3SecretAccessKey: p.r2SecretAccessKey || undefined,
      mediaS3PublicUrl: p.r2PublicDomain,
    };
    const blob = new Blob([JSON.stringify(connectorJson, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chrono-connector-preset.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplySetup = async () => {
    setApplying(true);
    setApplySummary(null);
    try {
      const res = await fetch("/api/setup/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...buildPayload(),
          saveRuntimeDb,
          writeLocalEnv,
          vercelSync:
            vercelToken.trim() && selectedVercelProjectId
              ? {
                  token: vercelToken.trim(),
                  projectId: selectedVercelProjectId,
                  teamId: vercelTeamId.trim(),
                  triggerRedeploy: triggerVercelRedeploy,
                }
              : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const parts: string[] = [];
      if (data.runtimeDbResult?.saved) {
        parts.push(tr("Saved runtime vault on Supabase", "Configurazione salvata nel database Supabase"));
      } else if (data.runtimeDbResult?.tableMissing) {
        setNeedsMigrationSql(true);
        parts.push(tr("Supabase table instance_settings missing", "Tabella instance_settings non trovata su Supabase"));
      }
      if (data.wroteLocalEnv) {
        parts.push(tr("Updated .env.local", "File .env.local aggiornato"));
      }
      if (data.vercelSynced) {
        parts.push(
          tf("Synced {count} env vars to Vercel", "Sincronizzate {count} variabili su Vercel", {
            count: data.vercelEnvCount || 0,
          })
        );
      }
      if (data.vercelError) parts.push(data.vercelError);
      if (data.localEnvError) parts.push(data.localEnvError);

      setApplySummary({
        ok: Boolean(data.ok && !data.vercelError && !data.localEnvError),
        message: parts.join(" - ") || data.error || tr("Operation completed.", "Operazione completata."),
        redeployUrl: data.vercelRedeployUrl || null,
      });
      await loadStatus();
    } catch (err: unknown) {
      setApplySummary({
        ok: false,
        message: err instanceof Error ? err.message : tr("Failed saving setup.", "Errore durante il salvataggio."),
      });
    } finally {
      setApplying(false);
    }
  };

  const stepTabs: Array<{ id: WizardStepId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 1, label: tr("Identity", "Identità"), icon: Sliders },
    { id: 2, label: "Supabase", icon: Database },
    { id: 3, label: tr("R2 & Media", "R2 e Media"), icon: HardDrive },
    { id: 4, label: tr("Keys, Mail & AI", "Chiavi, Mail e AI"), icon: KeyRound },
    { id: 5, label: "OAuth 2.0", icon: Plug },
    { id: 6, label: tr("Deploy", "Salva e Avvia"), icon: Rocket },
  ];

  const oauthProviders = [
    { id: "github", name: "GitHub", cid: githubClientId, setCid: setGithubClientId, csec: githubClientSecret, setCsec: setGithubClientSecret, secretEnv: "GITHUB_CLIENT_SECRET" },
    { id: "gitlab", name: "GitLab", cid: gitlabClientId, setCid: setGitlabClientId, csec: gitlabClientSecret, setCsec: setGitlabClientSecret, secretEnv: "GITLAB_CLIENT_SECRET" },
    { id: "vercel", name: "Vercel", cid: vercelClientId, setCid: setVercelClientId, csec: vercelClientSecret, setCsec: setVercelClientSecret, secretEnv: "VERCEL_CLIENT_SECRET" },
    { id: "linear", name: "Linear", cid: linearClientId, setCid: setLinearClientId, csec: linearClientSecret, setCsec: setLinearClientSecret, secretEnv: "LINEAR_CLIENT_SECRET" },
    { id: "notion", name: "Notion", cid: notionClientId, setCid: setNotionClientId, csec: notionClientSecret, setCsec: setNotionClientSecret, secretEnv: "NOTION_CLIENT_SECRET" },
    { id: "supabase", name: "Supabase OAuth", cid: supabaseOauthClientId, setCid: setSupabaseOauthClientId, csec: supabaseOauthClientSecret, setCsec: setSupabaseOauthClientSecret, secretEnv: "SUPABASE_OAUTH_CLIENT_SECRET" },
    { id: "fatture_in_cloud", name: "Fatture in Cloud", cid: ficClientId, setCid: setFicClientId, csec: ficClientSecret, setCsec: setFicClientSecret, secretEnv: "FIC_CLIENT_SECRET" },
    { id: "slack", name: "Slack", cid: slackClientId, setCid: setSlackClientId, csec: slackClientSecret, setCsec: setSlackClientSecret, secretEnv: "SLACK_CLIENT_SECRET" },
    { id: "discord", name: "Discord", cid: discordClientId, setCid: setDiscordClientId, csec: discordClientSecret, setCsec: setDiscordClientSecret, secretEnv: "DISCORD_CLIENT_SECRET" },
  ];

  const renderSecretInput = (
    id: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    placeholder: string,
    envName: string
  ) => {
    const shown = Boolean(showSecrets[id]);
    const isAlreadySaved = Boolean(secretsSet[envName]);
    return (
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-[12px] font-medium text-[#d4d8e0]">
            {label}
          </label>
          {isAlreadySaved && !value && (
            <span className="text-[11px] font-mono text-emerald-400">
              {tr("Configured", "Configurata")}
            </span>
          )}
        </div>
        <div className="relative flex items-center">
          <input
            id={id}
            type={shown ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={isAlreadySaved ? tr("Leave blank to keep existing key", "Lascia vuoto per mantenere quella attuale") : placeholder}
            autoComplete="new-password"
            className="w-full min-h-11 px-3.5 pr-10 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
          />
          <button
            type="button"
            onClick={() => toggleShowSecret(id)}
            aria-label={shown ? tr("Hide secret", "Nascondi valore") : tr("Show secret", "Mostra valore")}
            className="absolute right-2.5 w-8 h-8 flex items-center justify-center text-[#9ea4b0] hover:text-[#f1f3f5] cursor-pointer"
          >
            {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
    );
  };

  if (loadingStatus) {
    return (
      <main className="chrono-rework-shell min-h-screen bg-[#090a0d] text-[#f1f3f5] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-[13px] text-[#9ea4b0]">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>{tr("Checking instance configuration...", "Verifica configurazione istanza...")}</span>
        </div>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="chrono-rework-shell min-h-screen bg-[#090a0d] text-[#f1f3f5] flex items-center justify-center p-6">
        <section className="w-full max-w-[480px] rw-squircle-card p-6 sm:p-8 flex flex-col gap-5">
          <ChronoBrandLockup instanceSlug={instanceSlug} logoSize={15} iconSize={24} />
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1.5 min-w-0">
              <h1 className="rw-font-display text-lg font-semibold text-[#f1f3f5]">
                {tr("Administrator sign-in required", "Accesso amministratore richiesto")}
              </h1>
              <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
                {authError ||
                  tr(
                    "This Chrono instance is already configured. Sign in as a workspace owner or admin to update server variables, R2 credentials, or OAuth apps.",
                    "Questa istanza Chrono è già configurata. Accedi come owner o admin del workspace per modificare variabili server, credenziali R2 o app OAuth."
                  )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/login?next=/setup"
              className="min-h-11 px-4 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center justify-center"
            >
              {tr("Sign in to continue", "Accedi per continuare")}
            </Link>
            <Link
              href="/projects"
              className="min-h-11 px-4 rw-squircle-control bg-[#17191f] border border-[#262932] text-[#d4d8e0] text-[12.5px] inline-flex items-center justify-center"
            >
              {tr("Back to workspace", "Torna al workspace")}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="chrono-rework-shell min-h-screen w-full bg-[#090a0d] text-[#f1f3f5] px-4 py-6 sm:px-8 sm:py-10">
      <div className="w-full max-w-[920px] mx-auto flex flex-col gap-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5 min-w-0">
            <Link href="/" className="self-start rw-squircle-control focus-visible:outline-2" aria-label="Chrono home">
              <ChronoBrandLockup instanceSlug={instanceSlug} logoSize={15} iconSize={22} />
            </Link>
            <h1 className="rw-font-display text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[#f1f3f5]">
              {tr("Web Instance Setup", "Configurazione Istanza Web")}
            </h1>
            <p className="text-[13px] text-[#9ea4b0] max-w-[65ch]">
              {isUnconfiguredBootstrap
                ? tr(
                    "Set up Supabase, Cloudflare R2 object storage, encryption keys, SMTP email, AI, and OAuth providers from your deployed instance.",
                    "Configura Supabase, object storage Cloudflare R2, chiavi di cifratura, email SMTP, AI e provider OAuth direttamente dall'istanza appena deployata."
                  )
                : tr(
                    "Update your self-hosted Chrono instance variables, runtime vault, and Cloudflare R2 storage settings.",
                    "Aggiorna variabili d'ambiente, runtime vault e impostazioni storage Cloudflare R2 della tua istanza Chrono."
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
            <Link
              href="/login"
              className="min-h-11 md:min-h-[36px] px-3.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#323642] text-[12.5px] text-[#d4d8e0] inline-flex items-center"
            >
              {tr("Go to login", "Vai al login")}
            </Link>
          </div>
        </header>

        {/* Ordered Setup Sequence */}
        <nav aria-label={tr("Setup steps", "Passaggi configurazione")}>
          <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {stepTabs.map((item) => {
              const Icon = item.icon;
              const active = step === item.id;
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setStep(item.id)}
                    className={cn(
                      "w-full min-h-11 px-3 py-2 rw-squircle-control border text-left flex items-center gap-2 cursor-pointer transition-colors",
                      active
                        ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10] font-semibold"
                        : "bg-[#121317] border-[#262932] text-[#d4d8e0] hover:border-[#323642]"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[12px] truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Active Step Panel */}
        <section className="rw-squircle-card p-5 sm:p-7 flex flex-col gap-6">
          {step === 1 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
                  {tr("1. Instance identity and login branding", "1. Identità istanza e schermata di accesso")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Set the canonical URL, optional custom slug displayed alongside CHRONO on sign-in, and root routing mode.",
                    "Imposta l'URL canonico, lo slug personalizzato mostrato accanto a CHRONO al login e la modalità della pagina principale."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="setup-site-url" className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Public Site URL (NEXT_PUBLIC_SITE_URL)", "URL pubblico sito (NEXT_PUBLIC_SITE_URL)")}
                  </label>
                  <input
                    id="setup-site-url"
                    type="url"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    placeholder="https://chrono.your-domain.com"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="setup-instance-slug" className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Custom Login Slug (e.g. studio)", "Slug personalizzato al login (es. studio)")}
                  </label>
                  <input
                    id="setup-instance-slug"
                    type="text"
                    value={instanceSlug}
                    onChange={(e) => setInstanceSlug(e.target.value)}
                    placeholder="studio"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="setup-instance-name" className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Instance Display Name (optional)", "Nome istanza visualizzato (opzionale)")}
                  </label>
                  <input
                    id="setup-instance-name"
                    type="text"
                    value={instanceName}
                    onChange={(e) => setInstanceName(e.target.value)}
                    placeholder="Studio Engineering"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Login Header Preview", "Anteprima header login")}
                  </span>
                  <div className="min-h-11 px-4 rw-squircle-control bg-[#14151a] border border-[#262932] flex items-center">
                    <ChronoBrandLockup instanceSlug={instanceSlug} logoSize={15} iconSize={20} />
                  </div>
                </div>
              </div>

              <div className="rw-squircle-tray p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[13px] font-medium text-[#f1f3f5]">
                    {tr("Direct webapp access on / (disable landing page)", "Accesso diretto alla webapp su / (rimuovi landing page)")}
                  </span>
                  <span className="text-[12px] text-[#9ea4b0]">
                    {tr(
                      "Recommended for private instances: visiting the root domain opens the app or /login directly.",
                      "Consigliato per istanze personali: aprire il dominio principale porta direttamente alla webapp o al login."
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={disableLanding}
                  onClick={() => setDisableLanding((v) => !v)}
                  aria-label={tr("Disable public landing page", "Disattiva landing page pubblica")}
                  className={cn(
                    "w-10 h-6 rounded-full p-0.5 flex items-center cursor-pointer shrink-0 transition-colors",
                    disableLanding ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                  )}
                >
                  <span
                    className={cn(
                      "w-5 h-5 rounded-full transition-transform",
                      disableLanding ? "translate-x-4 bg-[#0c0d10]" : "translate-x-0 bg-[#9ea4b0]"
                    )}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Default Workspace Theme", "Tema predefinito")}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["system", "dark", "light"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDefaultTheme(m)}
                        className={cn(
                          "min-h-11 px-3 rw-squircle-control border text-[12px] font-medium capitalize cursor-pointer",
                          defaultTheme === m
                            ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10]"
                            : "bg-[#14151a] border-[#262932] text-[#d4d8e0]"
                        )}
                      >
                        {m === "system" ? tr("System", "Sistema") : m === "dark" ? tr("Dark", "Scuro") : tr("Light", "Chiaro")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Default Color Palette", "Palette colori predefinita")}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {CHRONO_COLOR_PALETTES.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setDefaultPalette(pal.id)}
                        className={cn(
                          "min-h-11 px-3 rw-squircle-control border text-[12px] inline-flex items-center gap-2 cursor-pointer",
                          defaultPalette === pal.id
                            ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10] font-semibold"
                            : "bg-[#14151a] border-[#262932] text-[#d4d8e0]"
                        )}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                          style={{ backgroundColor: pal.swatches.darkAccent }}
                        />
                        <span>{pal.nameEn}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
                  {tr("2. Supabase Postgres & Authentication", "2. Database Supabase Postgres e Autenticazione")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Connect your Supabase project URL, public Anon Key, and Secret service role key.",
                    "Collega URL progetto Supabase, Anon Key pubblica e Secret Key lato server."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="setup-sb-url" className="text-[12px] font-medium text-[#d4d8e0]">
                    SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL
                  </label>
                  <input
                    id="setup-sb-url"
                    type="url"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    placeholder="https://your-project-ref.supabase.co"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>

                {renderSecretInput(
                  "setup-sb-anon",
                  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
                  supabaseAnonKey,
                  setSupabaseAnonKey,
                  "sb_publishable_... / eyJ...",
                  "NEXT_PUBLIC_SUPABASE_ANON_KEY"
                )}

                {renderSecretInput(
                  "setup-sb-secret",
                  "SUPABASE_SECRET_KEY",
                  supabaseSecretKey,
                  setSupabaseSecretKey,
                  "sb_secret_... / eyJ...",
                  "SUPABASE_SECRET_KEY"
                )}

                {renderSecretInput(
                  "setup-db-url",
                  "DATABASE_URL (optional Postgres pooler)",
                  databaseUrl,
                  setDatabaseUrl,
                  "postgresql://postgres:...",
                  "DATABASE_URL"
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={supabaseProbe.status === "checking"}
                  onClick={() =>
                    void runProbe(
                      "supabase",
                      { supabaseUrl, supabaseAnonKey, supabaseSecretKey },
                      setSupabaseProbe
                    )
                  }
                  className="min-h-11 px-4 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5", supabaseProbe.status === "checking" && "animate-spin")} />
                  <span>{tr("Verify Supabase & Tables", "Verifica Supabase e Tabelle")}</span>
                </button>
              </div>

              {supabaseProbe.message && (
                <div
                  role="status"
                  className={cn(
                    "p-3.5 rw-squircle-tray border text-[12.5px]",
                    supabaseProbe.status === "ok"
                      ? "border-emerald-500/35 text-emerald-300"
                      : supabaseProbe.status === "error"
                        ? "border-rose-500/35 text-rose-300"
                        : "border-[#262932] text-[#d4d8e0]"
                  )}
                >
                  {supabaseProbe.message}
                </div>
              )}

              {needsMigrationSql && (
                <div className="rw-squircle-tray p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-medium text-[#f1f3f5]">
                      {tr(
                        "Runtime settings table SQL (run once in Supabase SQL Editor or npx supabase db push)",
                        "SQL tabella impostazioni runtime (esegui una volta in Supabase SQL Editor o npx supabase db push)"
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText("sql", INSTANCE_SETTINGS_SQL)}
                      className="min-h-9 px-3 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === "sql" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === "sql" ? tr("Copied", "Copiato") : tr("Copy SQL", "Copia SQL")}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-[8px] bg-[#0c0d10] border border-[#262932] text-[11px] font-mono text-[#d4d8e0] overflow-x-auto">
                    {INSTANCE_SETTINGS_SQL}
                  </pre>
                </div>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
                  {tr("3. Cloudflare R2 / S3 Object Storage & Media Proxy", "3. Storage Oggetti Cloudflare R2 / S3 e Proxy Media")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Configure Cloudflare R2 for encrypted private project files (/files & presigned uploads) and public media resolution.",
                    "Configura Cloudflare R2 per i file privati del workspace (/files e presigned upload) e il proxy /media."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: "r2" as const, title: "Cloudflare R2", desc: tr("Zero egress, EU or standard jurisdiction", "Zero egress, giurisdizione standard o EU") },
                    { id: "s3" as const, title: tr("S3-Compatible", "Compatibile S3"), desc: tr("AWS S3, MinIO, Hetzner, Backblaze", "AWS S3, MinIO, Hetzner, Backblaze") },
                    { id: "supabase_only" as const, title: tr("Supabase Storage only", "Solo Supabase Storage"), desc: tr("Fallback without external object bucket", "Usa solo bucket Supabase senza R2") },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStorageProvider(opt.id)}
                    className={cn(
                      "p-3.5 rw-squircle-control border text-left flex flex-col gap-1 cursor-pointer",
                      storageProvider === opt.id
                        ? "bg-[#17191f] border-[#f1f3f5]"
                        : "bg-[#14151a] border-[#262932] hover:border-[#323642]"
                    )}
                  >
                    <span className="text-[13px] font-semibold text-[#f1f3f5]">{opt.title}</span>
                    <span className="text-[11.5px] text-[#9ea4b0]">{opt.desc}</span>
                  </button>
                ))}
              </div>

              {storageProvider !== "supabase_only" && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {storageProvider === "r2" && (
                      <>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="setup-r2-account" className="text-[12px] font-medium text-[#d4d8e0]">
                            R2_ACCOUNT_ID
                          </label>
                          <input
                            id="setup-r2-account"
                            type="text"
                            value={r2AccountId}
                            onChange={(e) => setR2AccountId(e.target.value)}
                            placeholder="Cloudflare 32-char Account ID"
                            className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <span className="text-[12px] font-medium text-[#d4d8e0]">R2_JURISDICTION</span>
                          <div className="grid grid-cols-3 gap-2">
                            {(
                              [
                                { id: "" as const, label: tr("Standard", "Standard") },
                                { id: "eu" as const, label: "EU" },
                                { id: "fedramp" as const, label: "FedRAMP" },
                              ] as const
                            ).map((j) => (
                              <button
                                key={j.id || "std"}
                                type="button"
                                onClick={() => setR2Jurisdiction(j.id)}
                                className={cn(
                                  "min-h-11 px-3 rw-squircle-control border text-[12px] cursor-pointer",
                                  r2Jurisdiction === j.id
                                    ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10] font-semibold"
                                    : "bg-[#14151a] border-[#262932] text-[#d4d8e0]"
                                )}
                              >
                                {j.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="setup-r2-bucket" className="text-[12px] font-medium text-[#d4d8e0]">
                        R2_ASSETS_BUCKET
                      </label>
                      <input
                        id="setup-r2-bucket"
                        type="text"
                        value={r2AssetsBucket}
                        onChange={(e) => setR2AssetsBucket(e.target.value)}
                        placeholder="chrono-assets"
                        className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="setup-r2-region" className="text-[12px] font-medium text-[#d4d8e0]">
                        R2_REGION
                      </label>
                      <input
                        id="setup-r2-region"
                        type="text"
                        value={r2Region}
                        onChange={(e) => setR2Region(e.target.value)}
                        placeholder="auto"
                        className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 md:col-span-2">
                      <label htmlFor="setup-r2-endpoint" className="text-[12px] font-medium text-[#d4d8e0]">
                        {tr("S3/R2 Endpoint (auto-derived or explicit override)", "Endpoint S3/R2 (derivato o personalizzato)")}
                      </label>
                      <input
                        id="setup-r2-endpoint"
                        type="url"
                        value={r2Endpoint}
                        onChange={(e) => setR2Endpoint(e.target.value)}
                        placeholder={computedR2Endpoint || "https://<account>.eu.r2.cloudflarestorage.com"}
                        className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                    </div>

                    {renderSecretInput(
                      "setup-r2-ak",
                      "R2_ACCESS_KEY_ID",
                      r2AccessKeyId,
                      setR2AccessKeyId,
                      "R2 Access Key ID",
                      "R2_ACCESS_KEY_ID"
                    )}

                    {renderSecretInput(
                      "setup-r2-sk",
                      "R2_SECRET_ACCESS_KEY",
                      r2SecretAccessKey,
                      setR2SecretAccessKey,
                      "R2 Secret Access Key",
                      "R2_SECRET_ACCESS_KEY"
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="setup-media-base" className="text-[12px] font-medium text-[#d4d8e0]">
                        NEXT_PUBLIC_MEDIA_BASE_URL
                      </label>
                      <input
                        id="setup-media-base"
                        type="url"
                        value={mediaBaseUrl}
                        onChange={(e) => setMediaBaseUrl(e.target.value)}
                        placeholder={`${effectiveOrigin}/media`}
                        className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="setup-r2-pubdomain" className="text-[12px] font-medium text-[#d4d8e0]">
                        R2_PUBLIC_DOMAIN (optional public media CDN)
                      </label>
                      <input
                        id="setup-r2-pubdomain"
                        type="url"
                        value={r2PublicDomain}
                        onChange={(e) => setR2PublicDomain(e.target.value)}
                        placeholder="https://assets.your-domain.com"
                        className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={r2Probe.status === "checking"}
                      onClick={() =>
                        void runProbe(
                          "r2",
                          {
                            r2AccountId,
                            r2Jurisdiction,
                            r2Endpoint: computedR2Endpoint,
                            r2Region,
                            r2AssetsBucket,
                            r2AccessKeyId,
                            r2SecretAccessKey,
                          },
                          setR2Probe
                        )
                      }
                      className="min-h-11 px-4 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={cn("w-3.5 h-3.5", r2Probe.status === "checking" && "animate-spin")} />
                      <span>{tr("Verify R2 Bucket (SigV4)", "Verifica Bucket R2 (SigV4)")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void copyText("r2cors", corsSnippetJson)}
                      className="min-h-11 px-4 rw-squircle-control bg-[#17191f] border border-[#262932] text-[#d4d8e0] text-[12.5px] inline-flex items-center gap-2 cursor-pointer"
                    >
                      {copiedKey === "r2cors" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === "r2cors" ? tr("CORS JSON copied", "CORS JSON copiato") : tr("Copy R2 CORS Policy", "Copia Policy CORS R2")}</span>
                    </button>
                  </div>

                  {r2Probe.message && (
                    <div
                      role="status"
                      className={cn(
                        "p-3.5 rw-squircle-tray border text-[12.5px]",
                        r2Probe.status === "ok"
                          ? "border-emerald-500/35 text-emerald-300"
                          : r2Probe.status === "error"
                            ? "border-rose-500/35 text-rose-300"
                            : "border-[#262932] text-[#d4d8e0]"
                      )}
                    >
                      {r2Probe.message}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {step === 4 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
                  {tr("4. Encryption Keys, System SMTP, AI & Registry Lookup", "4. Chiavi Cifratura, SMTP, AI e Anagrafica Aziende")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Generate AES-256-GCM encryption keys and configure optional mail delivery, AI models, and CRM enrichment APIs.",
                    "Genera chiavi di cifratura AES-256-GCM e configura invio email SMTP, modelli AI e API di ricerca aziende."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="setup-nodes-key" className="text-[12px] font-medium text-[#d4d8e0]">
                      NODES_ENCRYPTION_KEY (AES-256)
                    </label>
                    <button
                      type="button"
                      onClick={() => setNodesEncryptionKey(generateHexKey(32))}
                      className="text-[11px] font-mono text-[#d4d8e0] underline cursor-pointer"
                    >
                      {tr("Generate 256-bit", "Genera 256-bit")}
                    </button>
                  </div>
                  <input
                    id="setup-nodes-key"
                    type="text"
                    value={nodesEncryptionKey}
                    onChange={(e) => setNodesEncryptionKey(e.target.value)}
                    placeholder={secretsSet.NODES_ENCRYPTION_KEY ? tr("Configured (leave blank to keep)", "Configurata (lascia vuoto per mantenere)") : "64-hex chars"}
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="setup-oauth-key" className="text-[12px] font-medium text-[#d4d8e0]">
                      OAUTH_ENCRYPTION_KEY (AES-256)
                    </label>
                    <button
                      type="button"
                      onClick={() => setOauthEncryptionKey(generateHexKey(32))}
                      className="text-[11px] font-mono text-[#d4d8e0] underline cursor-pointer"
                    >
                      {tr("Generate 256-bit", "Genera 256-bit")}
                    </button>
                  </div>
                  <input
                    id="setup-oauth-key"
                    type="text"
                    value={oauthEncryptionKey}
                    onChange={(e) => setOauthEncryptionKey(e.target.value)}
                    placeholder={secretsSet.OAUTH_ENCRYPTION_KEY ? tr("Configured (leave blank to keep)", "Configurata (lascia vuoto per mantenere)") : "64-hex chars"}
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>
              </div>

              <div className="rw-squircle-tray p-4 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f1f3f5]">
                  <Mail className="w-4 h-4 text-[#9ea4b0]" />
                  <span>{tr("System Fallback SMTP Relay", "Relay SMTP di Sistema (Inviti & Reset)")}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    aria-label="SMTP Host"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.resend.com"
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                  <input
                    type="text"
                    aria-label="SMTP Port"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="587"
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                  <select
                    aria-label="SMTP Encryption"
                    value={smtpEncryption}
                    onChange={(e) => setSmtpEncryption(e.target.value as "starttls" | "tls" | "none")}
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                  >
                    <option value="starttls">STARTTLS (587)</option>
                    <option value="tls">Implicit TLS (465)</option>
                    <option value="none">Plain (25)</option>
                  </select>
                  <input
                    type="text"
                    aria-label="SMTP User"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    placeholder="SMTP_USER (e.g. resend)"
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                  <input
                    type="password"
                    aria-label="SMTP Password"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    placeholder={secretsSet.SMTP_PASS ? tr("SMTP_PASS configured", "SMTP_PASS configurata") : "SMTP_PASS"}
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                  <input
                    type="text"
                    aria-label="SMTP From"
                    value={smtpFrom}
                    onChange={(e) => setSmtpFrom(e.target.value)}
                    placeholder="Chrono <noreply@your-domain.com>"
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={smtpProbe.status === "checking"}
                    onClick={() =>
                      void runProbe(
                        "smtp",
                        {
                          smtpHost,
                          smtpPort,
                          smtpEncryption,
                          smtpUser,
                          smtpPass,
                          smtpFrom,
                          smtpRejectUnauthorized,
                        },
                        setSmtpProbe
                      )
                    }
                    className="min-h-10 px-3.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[12px] text-[#f1f3f5] cursor-pointer"
                  >
                    {tr("Verify SMTP Connection", "Verifica Connessione SMTP")}
                  </button>
                  {smtpProbe.message && (
                    <span className={cn("text-[12px]", smtpProbe.status === "ok" ? "text-emerald-400" : "text-rose-400")}>
                      {smtpProbe.message}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderSecretInput("setup-gemini", "GEMINI_API_KEY", geminiApiKey, setGeminiApiKey, "AIzaSy...", "GEMINI_API_KEY")}
                {renderSecretInput("setup-openai", "OPENAI_API_KEY (optional)", openaiApiKey, setOpenaiApiKey, "sk-proj-...", "OPENAI_API_KEY")}
                {renderSecretInput("setup-groq", "GROQ_API_KEY (optional)", groqApiKey, setGroqApiKey, "gsk_...", "GROQ_API_KEY")}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="setup-ai-urls" className="text-[12px] font-medium text-[#d4d8e0]">
                    AI_ALLOWED_BASE_URLS (optional)
                  </label>
                  <input
                    id="setup-ai-urls"
                    type="text"
                    value={aiAllowedBaseUrls}
                    onChange={(e) => setAiAllowedBaseUrls(e.target.value)}
                    placeholder="https://api.openai.com,https://openrouter.ai/api"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>
                {renderSecretInput("setup-openapi-it", "OPENAPI_IT_API_KEY (optional CRM)", openapiItApiKey, setOpenapiItApiKey, "OpenAPI.it Bearer Token", "OPENAPI_IT_API_KEY")}
                {renderSecretInput("setup-brandfetch", "BRANDFETCH_CLIENT_ID (optional CRM)", brandfetchClientId, setBrandfetchClientId, "Brandfetch Client ID", "BRANDFETCH_CLIENT_ID")}
                {renderSecretInput("setup-logodev", "LOGODEV_PUBLIC_KEY (optional CRM)", logoDevPublicKey, setLogoDevPublicKey, "pk_...", "LOGODEV_PUBLIC_KEY")}
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
                  {tr("5. OAuth 2.0 Providers & Google Picker (Optional)", "5. Provider OAuth 2.0 e Google Picker (Opzionali)")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Register redirect URIs in each provider console before connecting Nodes inside your workspace.",
                    "Registra gli URL di callback nelle rispettive console prima di collegare gli account dentro Nodes."
                  )}
                </p>
              </div>

              {/* Google OAuth + Picker */}
              <div className="rw-squircle-tray p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#f1f3f5]">
                    Google Workspace & Drive Picker
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText("cb-google", `${effectiveOrigin}/api/nodes/oauth/google/callback`)}
                    className="min-h-8 px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] text-[11px] font-mono text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === "cb-google" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{`${effectiveOrigin}/api/nodes/oauth/google/callback`}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    aria-label="GOOGLE_CLIENT_ID"
                    value={googleClientId}
                    onChange={(e) => setGoogleClientId(e.target.value)}
                    placeholder="GOOGLE_CLIENT_ID"
                    className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                  />
                  {renderSecretInput("setup-google-sec", "GOOGLE_CLIENT_SECRET", googleClientSecret, setGoogleClientSecret, "GOCSPX-...", "GOOGLE_CLIENT_SECRET")}
                  {renderSecretInput("setup-picker-key", "GOOGLE_PICKER_API_KEY", googlePickerApiKey, setGooglePickerApiKey, "AIza...", "GOOGLE_PICKER_API_KEY")}
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="setup-google-appid" className="text-[12px] font-medium text-[#d4d8e0]">
                      GOOGLE_APP_ID
                    </label>
                    <input
                      id="setup-google-appid"
                      type="text"
                      value={googleAppId}
                      onChange={(e) => setGoogleAppId(e.target.value)}
                      placeholder="Numeric GCP Project Number"
                      className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {oauthProviders.map((prov) => {
                  const callbackUrl = `${effectiveOrigin}/api/nodes/oauth/${prov.id}/callback`;
                  return (
                    <div key={prov.id} className="rw-squircle-tray p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#f1f3f5]">{prov.name}</span>
                        <button
                          type="button"
                          onClick={() => void copyText(`cb-${prov.id}`, callbackUrl)}
                          className="min-h-8 px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] text-[11px] font-mono text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer max-w-full truncate"
                        >
                          {copiedKey === `cb-${prov.id}` ? <Check className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
                          <span className="truncate">{callbackUrl}</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                          type="text"
                          aria-label={`${prov.name} Client ID`}
                          value={prov.cid}
                          onChange={(e) => prov.setCid(e.target.value)}
                          placeholder={`${prov.name} Client ID`}
                          className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                        />
                        {renderSecretInput(`setup-sec-${prov.id}`, `${prov.name} Client Secret`, prov.csec, prov.setCsec, `${prov.name} Client Secret`, prov.secretEnv)}
                      </div>
                      {prov.id === "gitlab" && (
                        <input
                          type="url"
                          aria-label="GITLAB_BASE_URL"
                          value={gitlabBaseUrl}
                          onChange={(e) => setGitlabBaseUrl(e.target.value)}
                          placeholder="https://gitlab.com"
                          className="min-h-11 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {step === 6 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
                  {tr("6. Save, Sync & Deploy Instance", "6. Salva, Sincronizza e Avvia Istanza")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Persist settings to your runtime vault, local .env.local file, or push all environment variables directly into Vercel.",
                    "Salva la configurazione nel runtime vault Supabase, nel file locale .env.local oppure invia tutte le variabili direttamente a Vercel."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="rw-squircle-tray p-4 flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveRuntimeDb}
                    onChange={(e) => setSaveRuntimeDb(e.target.checked)}
                    className="mt-1"
                  />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-medium text-[#f1f3f5]">
                      {tr("Save encrypted runtime vault in Supabase", "Salva runtime vault cifrato su Supabase")}
                    </span>
                    <span className="text-[11.5px] text-[#9ea4b0]">
                      {tr(
                        "Updates R2, SMTP, AI, OAuth, instance slug, and direct webapp mode immediately.",
                        "Aggiorna subito R2, SMTP, AI, OAuth, slug istanza e accesso diretto senza nuovo deploy."
                      )}
                    </span>
                  </div>
                </label>

                <label className={cn("rw-squircle-tray p-4 flex items-start gap-3", canWriteLocalEnv ? "cursor-pointer" : "opacity-55")}>
                  <input
                    type="checkbox"
                    disabled={!canWriteLocalEnv}
                    checked={writeLocalEnv}
                    onChange={(e) => setWriteLocalEnv(e.target.checked)}
                    className="mt-1"
                  />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-medium text-[#f1f3f5]">
                      {tr("Write .env.local on local/Node host", "Scrivi .env.local su host locale/Node")}
                    </span>
                    <span className="text-[11.5px] text-[#9ea4b0]">
                      {canWriteLocalEnv
                        ? tr("Updates .env.local directly on this server.", "Aggiorna .env.local direttamente sul server.")
                        : tr("Unavailable on read-only Vercel serverless filesystem. Use Vercel API Sync below.", "Non scrivibile su filesystem read-only Vercel. Usa la sincronizzazione Vercel sotto.")}
                    </span>
                  </div>
                </label>
              </div>

              {/* Direct Vercel Env Push (ideal for fresh Vercel deploys) */}
              <div className="rw-squircle-tray p-4 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f1f3f5]">
                  <Cloud className="w-4 h-4 text-[#9ea4b0]" />
                  <span>
                    {tr("Push Environment Variables to Vercel (Optional)", "Invia Variabili Ambiente su Vercel (Opzionale)")}
                  </span>
                </div>
                <p className="text-[12px] text-[#9ea4b0]">
                  {isVercelRuntime
                    ? tr(
                        "On Vercel, pushing NEXT_PUBLIC_SUPABASE_* requires one automatic redeploy so the public client picks up your Supabase project.",
                        "Su Vercel, inviare NEXT_PUBLIC_SUPABASE_* richiede un redeploy automatico per attivare subito l'autenticazione client."
                      )
                    : tr(
                        "Optional: connect a temporary Vercel Personal Token to upload all variables into your Vercel project remotely.",
                        "Opzionale: inserisci un token temporaneo Vercel per caricare tutte le variabili sul tuo progetto Vercel."
                      )}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="password"
                    aria-label="Vercel Personal Access Token"
                    value={vercelToken}
                    onChange={(e) => setVercelToken(e.target.value)}
                    placeholder="Vercel Personal Token (vercel.com/account/tokens)"
                    autoComplete="new-password"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                  />
                  <input
                    type="text"
                    aria-label="Vercel Team ID (optional)"
                    value={vercelTeamId}
                    onChange={(e) => setVercelTeamId(e.target.value)}
                    placeholder="Team ID (optional, e.g. team_...)"
                    className="min-h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={vercelProbe.status === "checking"}
                    onClick={() =>
                      void runProbe("vercel", { vercelToken, vercelTeamId }, setVercelProbe)
                    }
                    className="min-h-10 px-3.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[12px] text-[#f1f3f5] cursor-pointer"
                  >
                    {tr("Detect Vercel Project", "Rileva Progetto Vercel")}
                  </button>

                  {vercelProjects.length > 0 && (
                    <select
                      aria-label={tr("Select Vercel project", "Seleziona progetto Vercel")}
                      value={selectedVercelProjectId}
                      onChange={(e) => setSelectedVercelProjectId(e.target.value)}
                      className="min-h-10 px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                    >
                      {vercelProjects.map((proj) => (
                        <option key={proj.id} value={proj.id}>
                          {proj.name} {proj.matchesCurrentHost ? "(Current Host)" : ""}
                        </option>
                      ))}
                    </select>
                  )}

                  <label className="inline-flex items-center gap-2 text-[12px] text-[#d4d8e0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={triggerVercelRedeploy}
                      onChange={(e) => setTriggerVercelRedeploy(e.target.checked)}
                    />
                    <span>{tr("Trigger production redeploy after sync", "Avvia redeploy production dopo il salvataggio")}</span>
                  </label>
                </div>

                {vercelProbe.message && (
                  <span className={cn("text-[12px]", vercelProbe.status === "ok" ? "text-emerald-400" : "text-rose-400")}>
                    {vercelProbe.message}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApplySetup()}
                  className="min-h-11 px-5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {applying
                      ? tr("Applying setup...", "Applicazione in corso...")
                      : tr("Save & Apply Configuration", "Salva e Applica Configurazione")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadEnvFile}
                  className="min-h-11 px-4 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] text-[#d4d8e0] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tr("Download .env.local", "Scarica .env.local")}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadConnectorPreset}
                  className="min-h-11 px-4 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] text-[#d4d8e0] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tr("Export Connector Preset", "Esporta Preset Connector")}</span>
                </button>
              </div>

              {applySummary && (
                <div
                  role="status"
                  className={cn(
                    "p-4 rw-squircle-tray border flex flex-col gap-2 text-[12.5px]",
                    applySummary.ok
                      ? "border-emerald-500/35 text-emerald-300"
                      : "border-amber-500/35 text-amber-300"
                  )}
                >
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{applySummary.message}</span>
                  </div>
                  {applySummary.redeployUrl && (
                    <span className="font-mono text-[11.5px]">
                      Redeploy URL: {applySummary.redeployUrl}
                    </span>
                  )}
                </div>
              )}
            </>
          )}

          {/* Footer Step Nav */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as WizardStepId) : 1))}
              className="min-h-11 md:min-h-[36px] px-4 rw-squircle-control bg-[#14151a] border border-[#262932] disabled:opacity-40 text-[12.5px] text-[#d4d8e0] cursor-pointer"
            >
              {tr("Previous", "Precedente")}
            </button>

            {step < 6 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 6 ? ((s + 1) as WizardStepId) : 6))}
                className="min-h-11 md:min-h-[36px] px-5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12.5px] font-semibold cursor-pointer"
              >
                {tr("Next step", "Passaggio successivo")}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
