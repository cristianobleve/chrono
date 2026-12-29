"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, X, Plug } from "lucide-react";
import { apiFetch } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type { NodePluginCatalogEntry } from "@/lib/nodes/types";
import type {
  GoogleOAuthIdentitySummary,
  GoogleOAuthServiceId,
  NodeConnection,
  OAuthProviderId,
} from "@/types";
import {
  GoogleOAuthAccountPanel,
  GoogleResourceConfigPanel,
} from "@/components/nodes/GoogleConnectionControls";
import {
  CloudflareZoneDiscoveryBar,
  ProviderOAuthAccountPanel,
} from "@/components/nodes/ProviderOAuthControls";
import {
  isProviderOAuthIdClient,
  PROVIDER_OAUTH_UI_META,
} from "@/lib/nodes/providerOAuthClient";
import { useTranslation } from "@/i18n";

const EN_MANUAL_FALLBACK_LABELS: Record<OAuthProviderId, string> = {
  vercel: "manual API Token or Deploy Hook",
  github: "manual Personal Access Token",
  gitlab: "manual Personal Access Token",
  linear: "manual Personal API Key",
  notion: "manual Internal Integration Secret",
  supabase: "manual Service Role Key & Project URL",
  fatture_in_cloud: "manual Access Token",
  slack: "manual Bot Token or Webhook",
  discord: "manual Webhook URL or Bot Token",
};

export interface NodeConnectionModalProps {
  isOpen: boolean;
  plugin: NodePluginCatalogEntry | null;
  workspaceId: string;
  googleIdentities?: GoogleOAuthIdentitySummary[];
  oauthIdentities?: GoogleOAuthIdentitySummary[];
  googleOAuthConfigured?: boolean;
  oauthProvidersConfigured?: Record<string, boolean>;
  onRefreshConnections?: () => Promise<void> | void;
  onClose: () => void;
  onSaved: (connection: NodeConnection) => void;
}

export const NodeConnectionModal: React.FC<NodeConnectionModalProps> = ({
  isOpen,
  plugin,
  workspaceId,
  googleIdentities = [],
  oauthIdentities = [],
  googleOAuthConfigured = false,
  oauthProvidersConfigured = {},
  onRefreshConnections,
  onClose,
  onSaved,
}) => {
  const { t, isIt, tr, tf } = useTranslation();
  const [name, setName] = useState("");
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [config, setConfig] = useState<Record<string, string>>({});
  const [oauthIdentityId, setOAuthIdentityId] = useState<string | null>(null);
  const [oauthLinkedConnectionId, setOAuthLinkedConnectionId] = useState<string | null>(null);
  const [showGmailSmtpFallback, setShowGmailSmtpFallback] = useState(false);
  const [showProviderManualFallback, setShowProviderManualFallback] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !plugin) return;
    setName(plugin.name);
    const initialCreds: Record<string, string> = {};
    for (const f of plugin.credentialFields) {
      initialCreds[f.name] = "";
    }
    const initialCfg: Record<string, string> = {};
    for (const f of plugin.configFields) {
      initialCfg[f.name] = f.defaultValue !== undefined ? String(f.defaultValue) : "";
    }
    setCredentials(initialCreds);
    setConfig(initialCfg);
    setOAuthIdentityId(null);
    setOAuthLinkedConnectionId(null);
    setShowGmailSmtpFallback(false);
    const supportsMulti = isProviderOAuthIdClient(plugin.id);
    const configured = Boolean(oauthProvidersConfigured?.[plugin.id]);
    setShowProviderManualFallback(!supportsMulti || !configured);
    setTestResult(null);
    setErrorMsg(null);
  }, [isOpen, plugin, oauthProvidersConfigured]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !plugin) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setErrorMsg(null);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/nodes/connections/test", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId,
          existingConnectionId: oauthLinkedConnectionId || undefined,
          provider: plugin.id,
          oauthIdentityId: oauthIdentityId || null,
          config,
          credentials,
        }),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message:
          data.message ||
          (data.ok
            ? tr("Check completed", "Verifica completata")
            : tr("Check failed", "Verifica fallita")),
      });
    } catch {
      setTestResult({
        ok: false,
        message: tr(
          "Unable to contact the server for testing.",
          "Impossibile contattare il server per il test."
        ),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const isGoogleSvc =
      plugin.id === "google_drive" || plugin.id === "google_sheets" || plugin.id === "gmail";
    const requiresAuth = isGoogleSvc || plugin.credentialFields.some((f) => Boolean(f.required));
    const hasAnySecret = plugin.credentialFields.some(
      (f) => typeof credentials[f.name] === "string" && credentials[f.name].trim().length > 0
    );
    if (requiresAuth && !oauthIdentityId && !oauthLinkedConnectionId && !hasAnySecret) {
      if (isProviderOAuthIdClient(plugin.id)) {
        setShowProviderManualFallback(true);
      }
      setErrorMsg(
        tr(
          "Connect an OAuth account or enter the required credentials.",
          "Collega un account OAuth oppure inserisci le credenziali richieste."
        )
      );
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/nodes/connections", {
        method: oauthLinkedConnectionId ? "PATCH" : "POST",
        headers,
        body: JSON.stringify(
          oauthLinkedConnectionId
            ? {
                id: oauthLinkedConnectionId,
                workspaceId,
                provider: plugin.id,
                name: name.trim(),
                config,
                credentials,
                ...(oauthIdentityId ? { oauthIdentityId } : {}),
              }
            : {
                workspaceId,
                provider: plugin.id,
                name: name.trim(),
                config,
                credentials,
                ...(oauthIdentityId ? { oauthIdentityId } : {}),
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error || tr("Failed to save connection.", "Salvataggio connessione non riuscito.")
        );
        return;
      }
      onSaved(data.connection);
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message || tr("Network error while saving.", "Errore di rete durante il salvataggio.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="node-conn-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[12px] bg-[#101014] border border-white/15 shadow-2xl overflow-hidden t-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#18191d] border border-white/10 flex items-center justify-center text-white shrink-0">
              <Plug className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="node-conn-modal-title" className="text-sm font-semibold text-white truncate">
                {tf("Connect {{name}}", "Collega {{name}}", { name: plugin.name })}
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">{plugin.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[8px] text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 flex flex-col gap-4 max-h-[75vh] overflow-y-auto">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="conn-name" className="text-xs font-medium text-zinc-300">
              {tr("Connection name", "Nome connessione")}
            </label>
            <input
              id="conn-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 px-3 rounded-[8px] bg-[#141519] border border-white/10 focus:border-white/30 text-xs text-white focus:outline-none"
            />
          </div>

          {(plugin.id === "google_drive" ||
            plugin.id === "google_sheets" ||
            plugin.id === "gmail") && (
            <GoogleOAuthAccountPanel
              workspaceId={workspaceId}
              service={plugin.id as GoogleOAuthServiceId}
              existingConnection={null}
              linkedConnectionId={oauthLinkedConnectionId}
              googleIdentities={googleIdentities}
              googleOAuthConfigured={googleOAuthConfigured}
              selectedIdentityId={oauthIdentityId}
              onSelectIdentityId={setOAuthIdentityId}
              onOAuthCompleted={async (res) => {
                if (res.identityId) setOAuthIdentityId(res.identityId);
                if (res.connectionId) {
                  setOAuthLinkedConnectionId(res.connectionId);
                } else if (!res.identityId) {
                  setOAuthLinkedConnectionId(null);
                }
                await onRefreshConnections?.();
              }}
            />
          )}

          {(plugin.id === "google_drive" || plugin.id === "google_sheets") && (
            <GoogleResourceConfigPanel
              workspaceId={workspaceId}
              provider={plugin.id}
              connectionId={oauthLinkedConnectionId}
              identityId={oauthIdentityId}
              config={config}
              onChangeConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {isProviderOAuthIdClient(plugin.id) && (
            <>
              <ProviderOAuthAccountPanel
                workspaceId={workspaceId}
                provider={plugin.id as OAuthProviderId}
                existingConnection={null}
                linkedConnectionId={oauthLinkedConnectionId}
                identities={oauthIdentities}
                oauthConfigured={Boolean(oauthProvidersConfigured?.[plugin.id])}
                selectedIdentityId={oauthIdentityId}
                config={config}
                onSelectIdentityId={setOAuthIdentityId}
                onChangeConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
                onOAuthCompleted={async (res) => {
                  if (res.identityId) {
                    setOAuthIdentityId(res.identityId);
                    setShowProviderManualFallback(false);
                  }
                  if (res.connectionId) {
                    setOAuthLinkedConnectionId(res.connectionId);
                  } else if (!res.identityId) {
                    setOAuthLinkedConnectionId(null);
                  }
                  await onRefreshConnections?.();
                }}
              />

              {plugin.credentialFields.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowProviderManualFallback((prev) => !prev)}
                  className="self-start text-[11.5px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  {showProviderManualFallback
                    ? tr("Hide manual credentials", "Nascondi credenziali manuali")
                    : tf("Or enter {{label}}", "Oppure inserisci {{label}}", {
                        label: isIt
                          ? PROVIDER_OAUTH_UI_META[plugin.id as OAuthProviderId].manualFallbackLabel
                          : EN_MANUAL_FALLBACK_LABELS[plugin.id as OAuthProviderId],
                      })}
                </button>
              )}
            </>
          )}

          {plugin.id === "gmail" && (
            <button
              type="button"
              onClick={() => setShowGmailSmtpFallback((prev) => !prev)}
              className="self-start text-[11.5px] text-zinc-400 hover:text-white cursor-pointer"
            >
              {showGmailSmtpFallback
                ? tr("Hide manual SMTP settings", "Nascondi impostazioni SMTP manuali")
                : tr(
                    "Use custom SMTP credentials instead of Gmail OAuth",
                    "Usa credenziali SMTP personalizzate invece di Gmail OAuth"
                  )}
            </button>
          )}

          {(plugin.id !== "gmail" || showGmailSmtpFallback) &&
            (!isProviderOAuthIdClient(plugin.id) || showProviderManualFallback) &&
            plugin.credentialFields.map((field) => {
              const inputId = `cred-${field.name}`;
              const isRequired = Boolean(field.required && !oauthIdentityId);
              return (
                <div key={field.name} className="flex flex-col gap-1.5">
                  <label htmlFor={inputId} className="text-xs font-medium text-zinc-300">
                    {field.label}
                    {isRequired && <span className="text-zinc-500 ml-1">*</span>}
                  </label>
                  <input
                    id={inputId}
                    type={field.type === "password" ? "password" : "text"}
                    required={isRequired}
                    value={credentials[field.name] || ""}
                    onChange={(e) =>
                      setCredentials((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className="h-9 px-3 rounded-[8px] bg-[#141519] border border-white/10 focus:border-white/30 text-xs font-mono text-white focus:outline-none"
                  />
                  {field.helpText && (
                    <span className="text-[11px] text-zinc-500">{field.helpText}</span>
                  )}
                </div>
              );
            })}

          {plugin.id === "cloudflare" && (
            <CloudflareZoneDiscoveryBar
              workspaceId={workspaceId}
              connectionId={null}
              inlineApiToken={credentials.apiToken || ""}
              selectedZoneId={config.zoneId || ""}
              onSelectZoneId={(zoneId) => setConfig((prev) => ({ ...prev, zoneId }))}
            />
          )}

          {(plugin.id !== "gmail" || showGmailSmtpFallback) &&
            plugin.configFields.map((field) => {
            if (
              (plugin.id === "google_drive" &&
                (field.name === "parentFolderId" || field.name === "parentFolderName")) ||
              (plugin.id === "google_sheets" &&
                (field.name === "spreadsheetId" ||
                  field.name === "spreadsheetTitle" ||
                  field.name === "range"))
            ) {
              return null;
            }
            const inputId = `cfg-${field.name}`;
            return (
              <div key={field.name} className="flex flex-col gap-1.5">
                <label htmlFor={inputId} className="text-xs font-medium text-zinc-300">
                  {field.label}
                  {field.required && <span className="text-zinc-500 ml-1">*</span>}
                </label>
                <input
                  id={inputId}
                  type={field.type === "number" ? "number" : "text"}
                  required={field.required}
                  value={config[field.name] || ""}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, [field.name]: e.target.value }))
                  }
                  placeholder={field.placeholder}
                  className="h-9 px-3 rounded-[8px] bg-[#141519] border border-white/10 focus:border-white/30 text-xs font-mono text-white focus:outline-none"
                />
                {field.helpText && (
                  <span className="text-[11px] text-zinc-500">{field.helpText}</span>
                )}
              </div>
            );
          })}

          {testResult && (
            <div
              className={`p-3 rounded-[8px] border text-xs flex items-center gap-2 ${
                testResult.ok
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/25 text-rose-300"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-[8px] bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || saving}
              className="min-h-[38px] px-3.5 rounded-[8px] bg-[#18191d] hover:bg-[#22242a] border border-white/10 text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{testing ? tr("Testing...", "Verifica...") : tr("Test connection", "Verifica connessione")}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-3.5 rounded-[8px] text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="min-h-[38px] px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                {saving ? tr("Saving...", "Salvataggio...") : tr("Save connection", "Salva connessione")}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
