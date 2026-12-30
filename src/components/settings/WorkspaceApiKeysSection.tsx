"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Key, Copy, Check, Trash2, Plus, Terminal, AlertCircle } from "lucide-react";
import { useLinearStore } from "@/store/useLinearStore";
import { apiFetch, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { getSupabaseClient } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { ConfirmDestructiveDialog } from "@/components/rework/SaaSPrimitives";
import { useTranslation } from "@/i18n";

interface ApiKeyRow {
  id: string;
  workspace_id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export const WorkspaceApiKeysSection: React.FC = () => {
  const { tr, tf, isIt } = useTranslation();
  const { currentWorkspaceId, workspace, addToast } = useLinearStore();
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState("Antigravity Agent");
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmRevokeKey, setConfirmRevokeKey] = useState<ApiKeyRow | null>(null);
  const [revokingKey, setRevokingKey] = useState(false);

  const buildAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    try {
      const { data } = await getSupabaseClient().auth.getSession();
      if (data?.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
    } catch {
      // Cookie session fallback on web
    }
    return headers;
  };

  const loadKeys = useCallback(async () => {
    if (!hasRemoteApiBackend() || !currentWorkspaceId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await apiFetch(
        `/api/keys?workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
        { headers }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(
          err.error || tr("Unable to load workspace API keys.", "Impossibile caricare le chiavi API del workspace.")
        );
        return;
      }
      const data = await res.json();
      setKeys(data.keys || []);
    } catch {
      setErrorMsg(tr("Chrono server unreachable.", "Server Chrono non raggiungibile."));
    } finally {
      setLoading(false);
    }
  }, [currentWorkspaceId, tr]);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const handleCreateKey = async () => {
    if (!currentWorkspaceId || !newKeyName.trim()) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const headers = {
        "Content-Type": "application/json",
        ...(await buildAuthHeaders()),
      };
      const res = await apiFetch("/api/keys", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: currentWorkspaceId,
          name: newKeyName.trim(),
          scopes: ["read", "write", "upload"],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || tr("Failed to create API key.", "Creazione API key non riuscita."));
        return;
      }
      setCreatedRawKey(data.rawKey);
      setKeys((prev) => [data.key, ...prev]);
      addToast({
        title: tr("API key generated", "Chiave API generata"),
        description: tr(
          "Copy this token now, as it will not be shown again.",
          "Copia il token adesso: non verra mostrato di nuovo."
        ),
        type: "success",
      });
    } catch (err: any) {
      setErrorMsg(err?.message || tr("Error while creating API key.", "Errore durante la creazione della chiave."));
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!currentWorkspaceId) return;
    try {
      const headers = await buildAuthHeaders();
      const res = await apiFetch(
        `/api/keys?id=${encodeURIComponent(id)}&workspaceId=${encodeURIComponent(currentWorkspaceId)}`,
        { method: "DELETE", headers }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || tr("Unable to revoke the key.", "Impossibile revocare la chiave."));
        return;
      }
      setKeys((prev) =>
        prev.map((k) => (k.id === id ? { ...k, revoked_at: new Date().toISOString() } : k))
      );
      addToast({
        title: tr("API key revoked", "Chiave API revocata"),
        description: tr("The token is no longer authorized.", "Il token non e piu autorizzato."),
        type: "info",
      });
    } catch {
      setErrorMsg(tr("Error while revoking the key.", "Errore durante la revoca della chiave."));
    }
  };

  const handleCopyRawKey = async () => {
    if (!createdRawKey) return;
    try {
      await navigator.clipboard.writeText(createdRawKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  if (!hasRemoteApiBackend()) {
    return null;
  }

  return (
    <div className="p-6 rounded-[16px] bg-zinc-950 border border-white/10 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] bg-zinc-900 border border-white/10 flex items-center justify-center text-white">
            <Key className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">
              Chrono Agent API Keys ({workspace?.name || "Workspace"})
            </h2>
            <p className="text-[11px] text-zinc-400">
              {tr(
                "Persistent tokens for Antigravity CLI, automated hooks, and /api/v1 endpoints.",
                "Token persistenti per Antigravity CLI, hook automatici e endpoint /api/v1."
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Create Key Form */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={newKeyName}
          onChange={(e) => setNewKeyName(e.target.value)}
          placeholder={tr("Integration name (e.g. Antigravity Agent)", "Nome integrazione (es. Antigravity Agent)")}
          className="flex-1 px-3.5 py-2 rounded-[10px] bg-zinc-900/60 border border-white/10 focus:border-white text-white text-xs focus:outline-none"
        />
        <button
          type="button"
          onClick={handleCreateKey}
          disabled={creating || !newKeyName.trim()}
          className="px-4 py-2 rounded-[10px] bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{creating ? tr("Generating...", "Generazione...") : tr("Generate API Key", "Genera API Key")}</span>
        </button>
      </div>

      {/* One-time Raw Key Display */}
      {createdRawKey && (
        <div className="p-4 rounded-[12px] bg-emerald-500/[0.06] border border-emerald-500/25 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-300">
              {tr(
                "Save this key now: it will not be visible again after closing.",
                "Salva subito questa chiave: non sara piu visibile dopo la chiusura."
              )}
            </span>
            <button
              type="button"
              onClick={handleCopyRawKey}
              className="px-2.5 py-1 rounded-[6px] bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedKey ? tr("Copied", "Copiata") : tr("Copy", "Copia")}</span>
            </button>
          </div>
          <code className="p-2.5 rounded-[8px] bg-black/50 border border-white/10 text-xs font-mono text-white break-all select-all">
            {createdRawKey}
          </code>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            <Terminal className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr(
                "Paste the token in ~/.gemini/config/chrono.json under apiKey.",
                "Incolla il token in ~/.gemini/config/chrono.json sotto apiKey."
              )}
            </span>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-[10px] bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Existing Keys List */}
      <div className="rounded-[12px] border border-white/5 bg-zinc-900/30 divide-y divide-white/5 overflow-hidden">
        {loading ? (
          <div className="p-4 text-xs text-zinc-500">{tr("Loading keys...", "Caricamento chiavi...")}</div>
        ) : keys.length === 0 ? (
          <div className="p-4 text-xs text-zinc-500">
            {tr(
              "No active API keys in this workspace. Generate one to connect Antigravity.",
              "Nessuna API Key attiva in questo workspace. Generane una per collegare Antigravity."
            )}
          </div>
        ) : (
          keys.map((item) => {
            const isRevoked = Boolean(item.revoked_at);
            const dateLocale = isIt ? "it-IT" : "en-US";
            return (
              <div
                key={item.id}
                className="p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex flex-col min-w-0 gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className={cn("font-semibold truncate", isRevoked ? "text-zinc-500 line-through" : "text-white")}>
                      {item.name}
                    </span>
                    <code className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 text-[10px] font-mono text-zinc-400">
                      {item.key_prefix}...
                    </code>
                    {isRevoked && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-300">
                        {tr("Revoked", "Revocata")}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    {item.last_used_at
                      ? tf("Last used: {date}", "Ultimo uso: {date}", {
                          date: new Date(item.last_used_at).toLocaleString(dateLocale),
                        })
                      : tf("Created: {date}", "Creata: {date}", {
                          date: new Date(item.created_at).toLocaleString(dateLocale),
                        })}
                  </span>
                </div>

                {!isRevoked && (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeKey(item)}
                    className="p-1.5 rounded-[8px] text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                    title={tr("Revoke API key", "Revoca chiave API")}
                    aria-label={tr("Revoke API key", "Revoca chiave API")}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDestructiveDialog
        open={Boolean(confirmRevokeKey)}
        title={tr("Revoke API key?", "Revocare questa chiave API?")}
        itemName={confirmRevokeKey?.name}
        itemMeta={confirmRevokeKey ? `${confirmRevokeKey.key_prefix}...` : undefined}
        description={tr(
          "Any agent, script, or connector authenticating with this token will immediately lose access.",
          "Qualsiasi agente, script o connettore autenticato con questo token perderà subito l'accesso."
        )}
        confirmLabel={tr("Revoke key", "Revoca chiave")}
        busy={revokingKey}
        onCancel={() => {
          if (!revokingKey) setConfirmRevokeKey(null);
        }}
        onConfirm={async () => {
          if (!confirmRevokeKey || revokingKey) return;
          setRevokingKey(true);
          try {
            await handleRevokeKey(confirmRevokeKey.id);
            setConfirmRevokeKey(null);
          } finally {
            setRevokingKey(false);
          }
        }}
      />
    </div>
  );
};
