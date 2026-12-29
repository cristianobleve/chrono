"use client";

import React, { useEffect, useState } from "react";
import { LogOut, Check, Mail, Loader2, RefreshCw, HardDrive } from "lucide-react";
import { useLinearStore } from "@/store/useLinearStore";
import { supabase } from "@/lib/supabase";
import { performClientSignOut } from "@/lib/authClient";
import { apiFetch, hasRemoteApiBackend, isOfflineModeActive, saveCloudConfig } from "@/lib/cloudConfig";
import { isDesktopApp } from "@/lib/desktop";
import { CreateWorkspacePage } from "@/components/workspaces/CreateWorkspacePage";
import { useTranslation } from "@/i18n";

type PendingInvite = {
  id: string;
  workspace_id: string;
  role: string;
  workspace_name?: string;
};

export const NoWorkspaceAccess: React.FC = () => {
  const { tr, tf } = useTranslation();
  const { currentUser, pullFromSupabase, addToast, ensureLocalStandaloneWorkspace } = useLinearStore();

  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const desktop = isDesktopApp();
    setIsDesktop(desktop);
    if (desktop && isOfflineModeActive()) {
      ensureLocalStandaloneWorkspace();
      setIsChecked(true);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) {
        if (typeof window !== "undefined") {
          window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        }
        return;
      }
      setSessionEmail(session.user.email || null);
      const idpAvatar =
        session.user.user_metadata?.avatar_url ||
        session.user.user_metadata?.picture ||
        null;
      setAvatarUrl(idpAvatar);
    });
  }, [ensureLocalStandaloneWorkspace]);

  const checkPendingInvites = async () => {
    try {
      if (isOfflineModeActive() || !hasRemoteApiBackend()) {
        setIsChecked(true);
        return;
      }
      setIsRefreshing(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setIsChecked(true);
        return;
      }

      const res = await apiFetch("/api/notifications", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) {
        setIsChecked(true);
        return;
      }

      const data = await res.json();
      const rawInvites = data.pending_invitations || [];

      const mapped: PendingInvite[] = rawInvites.map(
        (inv: { id: string; workspace_id: string; role: string }) => {
          const notif = (data.notifications || []).find(
            (n: {
              metadata?: { invitation_id?: string };
              workspace_id?: string;
              title?: string;
            }) =>
              n.metadata?.invitation_id === inv.id ||
              n.workspace_id === inv.workspace_id
          );
          return {
            id: inv.id,
            workspace_id: inv.workspace_id,
            role: inv.role,
            workspace_name: notif
              ? notif.title.replace(/^(Invito a|Invitation to)\s+/i, "")
              : "Workspace",
          };
        }
      );

      setPendingInvites(mapped);
    } catch (err) {
      console.error("[NoWorkspaceAccess] Error checking invites:", err);
    } finally {
      setIsRefreshing(false);
      setIsChecked(true);
    }
  };

  useEffect(() => {
    void checkPendingInvites();

    const handleRealtimeUpdate = () => {
      void checkPendingInvites();
      void pullFromSupabase();
    };

    window.addEventListener("chrono:invitations-changed", handleRealtimeUpdate);
    window.addEventListener("chrono:members-changed", handleRealtimeUpdate);
    window.addEventListener(
      "chrono:notifications-changed",
      handleRealtimeUpdate
    );

    return () => {
      window.removeEventListener(
        "chrono:invitations-changed",
        handleRealtimeUpdate
      );
      window.removeEventListener(
        "chrono:members-changed",
        handleRealtimeUpdate
      );
      window.removeEventListener(
        "chrono:notifications-changed",
        handleRealtimeUpdate
      );
    };
  }, [pullFromSupabase]);

  const handleAcceptInvite = async (invitationId: string) => {
    setAcceptingId(invitationId);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const res = await apiFetch("/api/workspace/invites", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ invitation_id: invitationId }),
      });

      const json = await res.json();
      if (!res.ok) {
        addToast({
          title: tr("Acceptance error", "Errore accettazione"),
          description: json.error || tr("Unable to accept invitation.", "Impossibile accettare l'invito."),
          type: "error",
        });
        return;
      }

      addToast({
        title: tr("Invitation accepted", "Invito accettato"),
        description: tr("Workspace access enabled.", "Accesso al workspace abilitato."),
        type: "success",
      });

      await pullFromSupabase();
      window.location.reload();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : tr("Please try again shortly.", "Riprova tra poco.");
      addToast({
        title: tr("Network error", "Errore di rete"),
        description: message,
        type: "error",
      });
    } finally {
      setAcceptingId(null);
    }
  };

  const handleLogout = async () => {
    await performClientSignOut("/login");
  };

  const handleUseLocalOffline = () => {
    saveCloudConfig({ mode: "local", offlineMode: true });
    useLinearStore.setState({ supabaseStatus: "local" });
    ensureLocalStandaloneWorkspace();
  };

  if (!isChecked) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#090a0d]">
        <Loader2 className="w-5 h-5 text-[#6c727f] animate-spin" />
      </div>
    );
  }

  if (showCreateWorkspace || pendingInvites.length === 0) {
    return (
      <CreateWorkspacePage
        onBack={
          showCreateWorkspace ? () => setShowCreateWorkspace(false) : undefined
        }
      />
    );
  }

  const userEmail = sessionEmail || currentUser.email || currentUser.name || "account";
  const userInitial = userEmail.charAt(0).toUpperCase();

  return (
    <div className="chrono-rework-shell min-h-screen w-full flex flex-col justify-between bg-[#090a0d] text-[#f1f3f5] select-none">
      <header className="w-full h-12 px-5 flex items-center justify-between text-[12px] text-[#9ea4b0]">
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{tr("Sign out", "Esci")}</span>
        </button>

        <div className="flex items-center gap-2">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              width={20}
              height={20}
              className="w-5 h-5 rounded-full object-cover border border-[#262932] shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <span className="w-5 h-5 rounded-full bg-[#1c1e25] border border-[#262932] text-[10px] font-medium text-[#f1f3f5] flex items-center justify-center shrink-0">
              {userInitial}
            </span>
          )}
          <span className="font-mono text-[#9ea4b0] text-[11px] max-w-[200px] truncate">
            {userEmail}
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[500px] mx-auto px-6 py-12 flex flex-col justify-center">
        <div className="rw-squircle-card bg-[#121317] p-6 sm:p-7 flex flex-col gap-5 text-left">
          <div className="flex flex-col gap-1">
            <h1 className="rw-font-display text-xl font-semibold tracking-tight text-[#f1f3f5]">
              {tr("Pending invitations", "Inviti in sospeso")}
            </h1>
            <p className="text-[12.5px] text-[#9ea4b0]">
              {tr(
                "You have been granted access to collaborate in the following workspaces.",
                "Hai ricevuto l'accesso per collaborare nei seguenti workspace."
              )}
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="w-full rw-squircle-tray p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rw-squircle-badge bg-[#1c1e25] border border-[#262932] text-[#f1f3f5]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#f1f3f5] truncate leading-tight">
                      {inv.workspace_name}
                    </p>
                    <p className="text-[11px] text-[#9ea4b0] font-mono capitalize mt-0.5">
                      {tf("Role: {role}", "Ruolo: {role}", { role: inv.role })}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={acceptingId === inv.id}
                  onClick={() => handleAcceptInvite(inv.id)}
                  className="shrink-0 min-h-10 sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] px-3.5 py-2 text-[12px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {acceptingId === inv.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>{tr("Accept invitation", "Accetta invito")}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={checkPendingInvites}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span>{tr("Refresh", "Aggiorna")}</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {isDesktop && (
                <button
                  type="button"
                  onClick={handleUseLocalOffline}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#d4d8e0] hover:text-white transition-colors cursor-pointer"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>{tr("Use local mode", "Usa modalita locale")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowCreateWorkspace(true)}
                className="text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer underline underline-offset-4"
              >
                {tr("Create a new workspace", "Crea un nuovo workspace")}
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full h-12 flex items-center justify-center text-[11px] font-mono text-[#6c727f]">
        Chrono Platform
      </footer>
    </div>
  );
};
