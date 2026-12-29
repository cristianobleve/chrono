"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  RefreshCw,
  Search,
  Unlink,
} from "lucide-react";
import type {
  GoogleOAuthIdentitySummary,
  NodeConnection,
  OAuthProviderId,
  ProviderResourceOption,
} from "@/types";
import {
  disconnectProviderOAuthFlow,
  discoverProviderResourcesClient,
  PROVIDER_OAUTH_UI_META,
  startProviderOAuthFlow,
} from "@/lib/nodes/providerOAuthClient";
import { CompactDropdown, type CompactOption } from "@/components/rework/SaaSPrimitives";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export interface ProviderOAuthAccountPanelProps {
  workspaceId: string;
  provider: OAuthProviderId;
  existingConnection: NodeConnection | null;
  linkedConnectionId?: string | null;
  identities: GoogleOAuthIdentitySummary[];
  oauthConfigured: boolean;
  selectedIdentityId: string | null;
  config: Record<string, string>;
  onSelectIdentityId: (identityId: string | null) => void;
  onChangeConfig: (patch: Record<string, string>) => void;
  onOAuthCompleted: (result: {
    connectionId?: string;
    identityId?: string;
    email?: string;
  }) => Promise<void> | void;
}

export const ProviderOAuthAccountPanel: React.FC<ProviderOAuthAccountPanelProps> = ({
  workspaceId,
  provider,
  existingConnection,
  linkedConnectionId = null,
  identities,
  oauthConfigured,
  selectedIdentityId,
  config,
  onSelectIdentityId,
  onChangeConfig,
  onOAuthCompleted,
}) => {
  const { tr, tf } = useTranslation();
  const meta = PROVIDER_OAUTH_UI_META[provider];
  const providerIdentities = identities.filter(
    (item) => (item.providerFamily || "google") === provider
  );
  const activeIdentity = selectedIdentityId
    ? providerIdentities.find((item) => item.id === selectedIdentityId) || null
    : null;
  const needsReconnect = activeIdentity?.status === "needs_reconnect";

  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [resources, setResources] = useState<ProviderResourceOption[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const identityOptions: CompactOption[] = [
    {
      value: "__new__",
      label: tf("New {provider} account via OAuth", "Nuovo account {provider} via OAuth", {
        provider: meta.label,
      }),
    },
    ...providerIdentities.map((idItem) => ({
      value: idItem.id,
      label: idItem.email,
      hint:
        idItem.displayName ||
        (idItem.status === "needs_reconnect"
          ? tr("Reconnect required", "Da ricollegare")
          : tr("Active", "Attivo")),
    })),
  ];

  const handleConnect = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await startProviderOAuthFlow({
        workspaceId,
        provider,
        connectionId: existingConnection?.id || linkedConnectionId || null,
        redirectAfter: "/settings/nodes",
      });
      if (!res.ok) {
        setFeedback({
          ok: false,
          text:
            res.error ||
            tf("Failed to connect {provider}.", "Collegamento {provider} fallito.", {
              provider: meta.label,
            }),
        });
        return;
      }
      if (res.redirected) return;
      if (res.identityId) {
        onSelectIdentityId(res.identityId);
      }
      setFeedback({
        ok: true,
        text: res.email
          ? tf(
              "Account {email} connected and encrypted on server.",
              "Account {email} collegato e cifrato sul server.",
              { email: res.email }
            )
          : tf("{provider} account connected.", "Account {provider} collegato.", {
              provider: meta.label,
            }),
      });
      await onOAuthCompleted({
        connectionId: res.connectionId,
        identityId: res.identityId,
        email: res.email,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    const targetConnId = existingConnection?.id || linkedConnectionId || null;
    if (!targetConnId && !activeIdentity?.id) return;
    setRevoking(true);
    setFeedback(null);
    try {
      const res = await disconnectProviderOAuthFlow({
        workspaceId,
        provider,
        connectionId: targetConnId,
        identityId: targetConnId ? null : activeIdentity?.id || null,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || tr("Disconnection failed.", "Disconnessione fallita.") });
        return;
      }
      onSelectIdentityId(null);
      setResources([]);
      setFeedback({
        ok: true,
        text: tf("{provider} account disconnected.", "Account {provider} scollegato.", {
          provider: meta.label,
        }),
      });
      await onOAuthCompleted({});
    } finally {
      setRevoking(false);
    }
  };

  const handleDiscoverResources = async () => {
    const targetConnId = existingConnection?.id || linkedConnectionId || null;
    if (!activeIdentity?.id && !targetConnId) return;
    setDiscovering(true);
    setFeedback(null);
    try {
      const res = await discoverProviderResourcesClient({
        workspaceId,
        provider,
        identityId: activeIdentity?.id || null,
        connectionId: targetConnId,
        baseUrl: config.baseUrl || null,
      });
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: res.error || tr("Unable to load resources.", "Impossibile caricare le risorse."),
        });
        return;
      }
      setResources(res.resources);
      if (res.resources.length === 0) {
        setFeedback({
          ok: true,
          text: tr("No resources found for this account.", "Nessuna risorsa trovata per questo account."),
        });
      } else {
        setFeedback({
          ok: true,
          text: tf("{count} resources loaded from {provider}.", "{count} risorse caricate da {provider}.", {
            count: res.resources.length,
            provider: meta.label,
          }),
        });
      }
    } finally {
      setDiscovering(false);
    }
  };

  const originHint =
    typeof window !== "undefined" ? window.location.origin : "https://chrono.cristianobleve.com";

  const currentTargetValue = (() => {
    switch (provider) {
      case "vercel":
        return config.projectId || "";
      case "github":
        return config.defaultRepo || "";
      case "gitlab":
        return config.defaultProjectId || "";
      case "linear":
        return config.defaultTeamId || "";
      case "notion":
        return config.defaultDatabaseId || "";
      case "supabase":
        return config.projectUrl || "";
      case "fatture_in_cloud":
        return config.companyId || "";
      case "slack":
        return config.defaultChannel || "";
      default:
        return "";
    }
  })();

  const resourceOptions: CompactOption[] = resources.map((r) => ({
    value: r.id,
    label: r.label,
    hint: r.hint || undefined,
  }));

  return (
    <div className="p-3.5 rw-squircle-control bg-[#121317] border border-[#262932] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span className="text-[12.5px] font-medium text-[#f1f3f5]">
            {tf("Sign in with {provider} account", "Login con account {provider}", {
              provider: meta.label,
            })}
          </span>
          <span className="text-[11px] text-[#7c8290]">
            {meta.notes}
          </span>
        </div>

        <span
          className={cn(
            "px-2 py-0.5 rw-squircle-badge-sm text-[11px] font-medium border",
            needsReconnect
              ? "bg-rose-500/10 border-rose-500/35 text-rose-300"
              : activeIdentity
                ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
                : "bg-[#17191f] border-[#2c303b] text-[#9ea4b0]"
          )}
        >
          {needsReconnect
            ? tr("Reconnect required", "Da ricollegare")
            : activeIdentity
              ? tr("Connected", "Collegato")
              : tr("Not connected", "Non collegato")}
        </span>
      </div>

      {!oauthConfigured && (
        <div className="p-2.5 rw-squircle-control bg-amber-500/10 border border-amber-500/25 text-[11.5px] text-amber-200 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tf(
                "{provider} OAuth is not configured yet in .env.local",
                "OAuth {provider} non ancora configurato su .env.local",
                { provider: meta.label }
              )}
            </span>
          </div>
          <span className="text-[#c9b38c]">
            {tr("Set", "Imposta")} {meta.envHint} {tr("with callback URI", "con callback URI")}{" "}
            <code className="font-mono text-[#f1f3f5] break-all">
              {originHint}/api/nodes/oauth/{provider}/callback
            </code>
          </span>
        </div>
      )}

      {providerIdentities.length > 0 && (
        <div className="flex flex-col gap-1 text-[12px]">
          <span className="text-[#9ea4b0]">
            {tf("{provider} account in workspace", "Account {provider} nel workspace", {
              provider: meta.label,
            })}
          </span>
          <CompactDropdown
            fullWidth
            size="md"
            options={identityOptions}
            value={selectedIdentityId || "__new__"}
            onChange={(val) => {
              onSelectIdentityId(val === "__new__" ? null : val);
              setResources([]);
            }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || !oauthConfigured}
          onClick={() => void handleConnect()}
          className="min-h-[38px] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {busy ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Link2 className="w-3.5 h-3.5" />
          )}
          <span>
            {activeIdentity
              ? needsReconnect
                ? tf("Reconnect {provider}", "Ricollega {provider}", { provider: meta.label })
                : tf("Reauthorize {email}", "Riautorizza {email}", { email: activeIdentity.email })
              : tf("Connect {provider} account", "Collega account {provider}", {
                  provider: meta.label,
                })}
          </span>
        </button>

        {activeIdentity && provider !== "discord" && (
          <button
            type="button"
            disabled={discovering}
            onClick={() => void handleDiscoverResources()}
            className="min-h-[38px] px-3 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{discovering ? tr("Loading...", "Caricamento...") : meta.resourceActionLabel}</span>
          </button>
        )}

        {(activeIdentity || existingConnection?.oauthIdentityId || linkedConnectionId) && (
          <button
            type="button"
            disabled={revoking}
            onClick={() => void handleDisconnect()}
            className="min-h-[38px] px-3 rw-squircle-control border border-rose-500/35 text-[12px] text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Unlink className="w-3.5 h-3.5" />
            <span>{revoking ? tr("Disconnecting...", "Scollegamento...") : tr("Disconnect", "Scollega")}</span>
          </button>
        )}
      </div>

      {resources.length > 0 && (
        <div className="flex flex-col gap-1 text-[12px]">
          <span className="text-[#9ea4b0]">{meta.resourceFieldLabel}</span>
          <CompactDropdown
            fullWidth
            size="md"
            options={resourceOptions}
            value={currentTargetValue || resources[0]?.id || ""}
            placeholder={tf("Select {field}...", "Seleziona {field}...", {
              field: meta.resourceFieldLabel.toLowerCase(),
            })}
            onChange={(val) => {
              const matched = resources.find((r) => r.id === val);
              if (matched?.extra) {
                onChangeConfig(matched.extra);
              }
            }}
          />
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={cn(
            "px-2.5 py-1.5 rw-squircle-control text-[11.5px] flex items-center gap-1.5 border",
            feedback.ok
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          )}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};

export interface CloudflareZoneDiscoveryBarProps {
  workspaceId: string;
  connectionId: string | null;
  inlineApiToken: string;
  selectedZoneId: string;
  onSelectZoneId: (zoneId: string) => void;
}

export const CloudflareZoneDiscoveryBar: React.FC<CloudflareZoneDiscoveryBarProps> = ({
  workspaceId,
  connectionId,
  inlineApiToken,
  selectedZoneId,
  onSelectZoneId,
}) => {
  const { tr } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [zones, setZones] = useState<ProviderResourceOption[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleLoadZones = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await discoverProviderResourcesClient({
        workspaceId,
        provider: "cloudflare",
        connectionId,
        inlineToken: inlineApiToken.trim() || null,
      });
      if (!res.ok) {
        setError(res.error || tr("Unable to load Cloudflare Zones.", "Impossibile caricare le Zone Cloudflare."));
        return;
      }
      setZones(res.resources);
      if (res.resources.length === 0) {
        setError(tr("No zones found with this API Token.", "Nessuna zona trovata con questo API Token."));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 rw-squircle-control bg-[#121317] border border-[#262932] flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11.5px] text-[#9ea4b0]">
          {tr(
            "Automatically discover Cloudflare Zones from your API Token",
            "Scopri automaticamente le Zone Cloudflare dal tuo API Token"
          )}
        </span>
        <button
          type="button"
          disabled={busy || (!inlineApiToken.trim() && !connectionId)}
          onClick={() => void handleLoadZones()}
          className="min-h-[34px] px-3 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] disabled:opacity-45 text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{busy ? tr("Loading...", "Caricamento...") : tr("Load Cloudflare Zones", "Carica Zone Cloudflare")}</span>
        </button>
      </div>

      {zones.length > 0 && (
        <CompactDropdown
          fullWidth
          size="md"
          options={zones.map((z) => ({
            value: z.id,
            label: z.label,
            hint: z.hint || undefined,
          }))}
          value={selectedZoneId || zones[0]?.id || ""}
          onChange={(val) => onSelectZoneId(val)}
        />
      )}

      {error && <span className="text-[11.5px] text-rose-300">{error}</span>}
    </div>
  );
};
