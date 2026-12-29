"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";
import {
  UserPlus,
  Mail,
  Trash2,
  Copy,
  AlertTriangle,
  Loader2,
  Search,
  X,
  Check,
} from "lucide-react";
import { LinearSelect } from "@/components/ui/LinearSelect";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { supabase } from "@/lib/supabase";
import { apiFetch, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { cn } from "@/lib/utils";

interface WorkspaceInvitationAccount {
  name: string;
  email: string;
}

interface WorkspaceInvitation {
  id: string;
  workspace_id: string;
  email: string;
  role: "admin" | "member" | "guest";
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  created_at: string;
  accepted_at?: string | null;
  accepted_by?: string | null;
  accepted_by_account?: WorkspaceInvitationAccount | null;
}

interface WorkspaceMemberAccount {
  id: string;
  name: string;
  email: string;
  identifier?: string;
  internal_id?: string;
  username?: string;
  avatar_url?: string | null;
}

interface WorkspaceMember {
  id: string;
  account_id: string;
  role: "owner" | "admin" | "member" | "guest";
  joined_at: string;
  account: WorkspaceMemberAccount | null;
}

const ROLE_RANKS: Record<string, number> = {
  owner: 1,
  admin: 2,
  member: 3,
  guest: 4,
};

export default function SettingsMembersPage() {
  const { tr, tf, formatDate } = useTranslation();
  const { workspace, currentUser, addToast } = useLinearStore();

  const roleLabels = useMemo<Record<string, string>>(
    () => ({
      owner: "Owner",
      admin: "Admin",
      member: tr("Member", "Associato"),
      guest: tr("Guest", "Ospite"),
    }),
    [tr]
  );

  const inviteStatusLabels = useMemo<Record<WorkspaceInvitation["status"], string>>(
    () => ({
      pending: tr("Pending", "In attesa"),
      accepted: tr("Accepted", "Accettato"),
      revoked: tr("Revoked", "Revocato"),
      expired: tr("Expired", "Scaduto"),
    }),
    [tr]
  );

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member" | "guest">("member");
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState<boolean | null>(null);
  const [currentRole, setCurrentRole] = useState<"owner" | "admin" | "member" | "guest">("member");
  const [createdInvitationLink, setCreatedInvitationLink] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const loadData = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token || !hasRemoteApiBackend()) {
      setLoading(false);
      setCanManage(false);
      return;
    }

    try {
      const response = await apiFetch(
        `/api/workspace/invites?workspace_id=${encodeURIComponent(workspace.id)}`,
        {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }
      );

      if (response.status === 403) {
        const errData = await response.json().catch(() => ({}));
        setCanManage(false);
        setCurrentRole(errData.currentRole || workspace.role || "member");
        setLoading(false);
        return;
      }

      if (response.ok) {
        const data = await response.json();
        setInvitations(data.invitations || []);
        setMembers(data.members || []);
        setCanManage(true);
        setCurrentRole(data.currentRole || workspace.role || "owner");
      } else {
        setCanManage(false);
      }
    } catch {
      setCanManage(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();

    const channel = supabase
      .channel(`members-live-${workspace.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspace_invitations",
          filter: `workspace_id=eq.${workspace.id}`,
        },
        () => {
          void loadData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspace_members",
          filter: `workspace_id=eq.${workspace.id}`,
        },
        () => {
          void loadData();
        }
      )
      .subscribe();

    const handleGlobalUpdate = () => {
      void loadData();
    };

    window.addEventListener("chrono:invitations-changed", handleGlobalUpdate);
    window.addEventListener("chrono:members-changed", handleGlobalUpdate);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("chrono:invitations-changed", handleGlobalUpdate);
      window.removeEventListener("chrono:members-changed", handleGlobalUpdate);
    };
  }, [workspace.id]);

  useEffect(() => {
    if (currentRole === "admin" && inviteRole === "admin") {
      setInviteRole("member");
    }
  }, [currentRole, inviteRole]);

  useEffect(() => {
    if (!memberToRemove) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isRemoving) {
        setMemberToRemove(null);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [memberToRemove, isRemoving]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || isSendingInvite) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      addToast({
        title: tr("Authentication required", "Autenticazione richiesta"),
        description: tr("Sign in to invite collaborators to the workspace.", "Accedi per invitare collaboratori nel workspace."),
        type: "error",
      });
      return;
    }

    setIsSendingInvite(true);
    try {
      const response = await apiFetch("/api/workspace/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          workspace_id: workspace.id,
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        addToast({
          title: tr("Invitation not created", "Invito non creato"),
          description: result.error || tr("Unable to create invitation.", "Impossibile creare l'invito."),
          type: "error",
        });
        return;
      }
      const invitationLink = `${window.location.origin}/invite/${result.token}`;
      await navigator.clipboard?.writeText(invitationLink);
      setCreatedInvitationLink(invitationLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      addToast({
        title: tr("Invitation created", "Invito creato"),
        description: tr("Link copied to clipboard.", "Link copiato negli appunti."),
        type: "success",
      });
      setInviteEmail("");
      await loadData();
    } catch (err) {
      addToast({
        title: tr("Network error", "Errore di rete"),
        description: err instanceof Error ? err.message : tr("Unable to create invitation.", "Impossibile creare l'invito."),
        type: "error",
      });
    } finally {
      setIsSendingInvite(false);
    }
  };

  const revokeInvitation = async (id: string) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    const response = await apiFetch("/api/workspace/invites", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ id, workspace_id: workspace.id }),
    });
    if (response.ok) {
      setInvitations((items) =>
        items.map((item) => (item.id === id ? { ...item, status: "revoked" } : item))
      );
      addToast({
        title: tr("Invitation revoked", "Invito revocato"),
        description: tr("The invitation link is no longer active.", "Il collegamento di accesso non è più attivo."),
        type: "success",
      });
    } else {
      const data = await response.json().catch(() => ({}));
      addToast({
        title: tr("Operation failed", "Operazione non riuscita"),
        description: data.error || tr("Unable to revoke invitation.", "Impossibile revocare l'invito."),
        type: "error",
      });
    }
  };

  const updateMemberRole = async (memberId: string, role: WorkspaceMember["role"]) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    const response = await apiFetch("/api/workspace/invites", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        action: "update_member",
        workspace_id: workspace.id,
        member_id: memberId,
        role,
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      addToast({
        title: tr("Role not updated", "Ruolo non aggiornato"),
        description: result.error || tr("Operation not allowed.", "Operazione non consentita."),
        type: "error",
      });
      return;
    }
    setMembers((items) =>
      items
        .map((item) => (item.id === memberId ? { ...item, role } : item))
        .sort((a, b) => (ROLE_RANKS[a.role] || 99) - (ROLE_RANKS[b.role] || 99))
    );
    addToast({
      title: tr("Role updated", "Ruolo aggiornato"),
      description: tf("New role applied: {role}.", "Nuovo ruolo applicato: {role}.", {
        role: roleLabels[role] || role,
      }),
      type: "success",
    });
  };

  const handleConfirmRemoval = async () => {
    if (!memberToRemove || isRemoving) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      addToast({
        title: tr("Authentication required", "Autenticazione richiesta"),
        description: tr("Sign in to complete this operation.", "Accedi per completare l'operazione."),
        type: "error",
      });
      return;
    }

    setIsRemoving(true);
    try {
      const response = await apiFetch("/api/workspace/invites", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          member_id: memberToRemove.id,
          workspace_id: workspace.id,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        addToast({
          title: tr("Member not removed", "Collaboratore non rimosso"),
          description: result.error || tr("Operation not allowed.", "Operazione non consentita."),
          type: "error",
        });
        return;
      }
      setMembers((items) => items.filter((item) => item.id !== memberToRemove.id));
      addToast({
        title: tr("Member removed", "Collaboratore rimosso"),
        description: tr("Workspace access revoked.", "Accesso al workspace revocato."),
        type: "success",
      });
      setMemberToRemove(null);
    } catch (err) {
      addToast({
        title: tr("Connection error", "Errore di connessione"),
        description: err instanceof Error ? err.message : tr("Unable to remove member.", "Impossibile rimuovere il collaboratore."),
        type: "error",
      });
    } finally {
      setIsRemoving(false);
    }
  };

  const sortedMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...members]
      .filter((m) => {
        if (!q) return true;
        const nameMatch = m.account?.name?.toLowerCase().includes(q);
        const emailMatch = m.account?.email?.toLowerCase().includes(q);
        const userMatch = m.account?.username?.toLowerCase().includes(q);
        return Boolean(nameMatch || emailMatch || userMatch);
      })
      .sort((a, b) => {
        const rankA = ROLE_RANKS[a.role] || 99;
        const rankB = ROLE_RANKS[b.role] || 99;
        if (rankA !== rankB) return rankA - rankB;
        return (a.account?.name || "").localeCompare(b.account?.name || "");
      });
  }, [members, searchQuery]);

  const ownerCount = useMemo(() => {
    return members.filter((m) => m.role === "owner").length;
  }, [members]);

  if (loading) {
    return (
      <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-6">
        <div className="h-14 border-b border-white/10" />
        <div className="h-24 rounded-[12px] bg-[#101014] border border-white/10" />
        <div className="h-44 rounded-[12px] bg-[#101014] border border-white/10" />
      </div>
    );
  }

  if (canManage === false) {
    return (
      <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-8 text-ink select-none pb-24">
        <header className="flex flex-col gap-1 border-b border-white/10 pb-5">
          <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
            {tr("Members", "Collaboratori")}
          </h1>
          <p className="text-xs text-zinc-400 max-w-[65ch]">
            {tr("Manage workspace access, permissions, and active invitations.", "Gestisci accessi, permessi e inviti attivi del workspace.")}
          </p>
        </header>

        <div className="p-6 rounded-[12px] bg-[#101014] border border-white/10 flex flex-col gap-4 max-w-xl">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-sm font-semibold text-white">
              {tr("Restricted to Owners and Admins", "Accesso riservato ad Owner e Admin")}
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {tr(
                "Only workspace owners and admins can invite members or change roles. Your current role in this workspace is ",
                "Solo i proprietari e gli amministratori del workspace possono invitare collaboratori o modificare i ruoli. Il tuo ruolo attuale in questo workspace è "
              )}
              <span className="text-zinc-200 font-medium">
                {roleLabels[currentRole] || tr("Member", "Associato")}
              </span>
              .
            </p>
          </div>

          <div>
            <Link
              href="/projects"
              className="inline-flex items-center px-3.5 py-2 rounded-[8px] bg-white hover:bg-zinc-200 text-[#08080a] text-xs font-semibold transition-colors"
            >
              {tr("Back to projects", "Torna ai progetti")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isCurrentOwner = currentRole === "owner";
  const isCurrentAdmin = currentRole === "admin";

  return (
    <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-10 text-ink select-none pb-24">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
            {tr("Members", "Collaboratori")}
          </h1>
          <p className="text-xs text-zinc-400 max-w-[65ch]">
            {tr("Manage workspace access, permissions, and active invitations.", "Gestisci accessi, permessi e inviti attivi del workspace.")}
          </p>
        </div>

        <span className="text-xs text-zinc-400 shrink-0">
          {tr("Current role:", "Ruolo corrente:")}{" "}
          <span className="text-white font-medium">{roleLabels[currentRole]}</span>
        </span>
      </header>

      {/* Invite Form Section */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-white">{tr("Invite a member", "Invita un collaboratore")}</h2>
          <Link
            href="/email-preview"
            className="text-xs text-zinc-400 hover:text-white transition-colors"
          >
            {tr("Preview invite email", "Anteprima email invito")}
          </Link>
        </div>

        <form
          onSubmit={handleSendInvite}
          className="p-4 md:p-5 rounded-[12px] bg-[#101014] border border-white/10 flex flex-col gap-3"
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <label htmlFor="invite-email" className="sr-only">
                {tr("Collaborator email address", "Indirizzo email collaboratore")}
              </label>
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="invite-email"
                type="email"
                placeholder={tr("name@company.com", "nome@azienda.com")}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-[#08080a] border border-white/10 focus:border-white/30 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
              />
            </div>

            <div className="sm:w-60 shrink-0">
              <LinearSelect
                size="md"
                fullWidth
                value={inviteRole}
                onChange={(val) => setInviteRole(val as "admin" | "member" | "guest")}
                options={[
                  { value: "member", label: tr("Member (Projects and issues)", "Associato (Progetti e issue)") },
                  ...(isCurrentOwner
                    ? [{ value: "admin", label: tr("Admin (Access management)", "Admin (Gestione accessi)") }]
                    : []),
                  { value: "guest", label: tr("Guest (Read only)", "Ospite (Sola lettura)") },
                ]}
              />
            </div>

            <button
              type="submit"
              disabled={!inviteEmail.trim() || isSendingInvite}
              className="h-9 px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-[#08080a] font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSendingInvite ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" />
              )}
              <span>{tr("Send invite", "Invia invito")}</span>
            </button>
          </div>

          {isCurrentAdmin && (
            <p className="text-[11px] text-zinc-400">
              {tr(
                "As an Admin you can invite Members and Guests. Only the Owner can assign the Admin role.",
                "Come Admin puoi invitare Associati e Ospiti. Solo l'Owner può assegnare il ruolo Admin."
              )}
            </p>
          )}
        </form>

        {createdInvitationLink && (
          <div className="flex items-center gap-2 rounded-[10px] border border-white/15 bg-[#101014] px-3.5 py-2.5">
            <label htmlFor="created-invite-link" className="sr-only">
              {tr("Generated invitation link", "Link di invito generato")}
            </label>
            <input
              id="created-invite-link"
              readOnly
              value={createdInvitationLink}
              className="min-w-0 flex-1 bg-transparent text-xs font-mono text-zinc-200 outline-none select-text"
            />
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(createdInvitationLink);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
                addToast({
                  title: tr("Link copied", "Link copiato"),
                  description: tr("Invitation link ready on clipboard.", "Collegamento di invito pronto negli appunti."),
                  type: "info",
                });
              }}
              className="h-7 px-2.5 rounded-[6px] bg-[#18191e] hover:bg-[#22242b] border border-white/10 text-xs text-zinc-200 inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? tr("Copied", "Copiato") : tr("Copy", "Copia")}</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatedInvitationLink("")}
              className="p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer shrink-0"
              aria-label={tr("Close invitation link", "Chiudi link invito")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Active Members List */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-semibold text-white">{tr("Active members", "Membri attivi")}</h2>
            <span className="text-xs font-mono tabular-nums text-zinc-500">
              {members.length}
            </span>
          </div>

          {members.length > 3 && (
            <div className="relative sm:w-56">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr("Search member...", "Cerca membro...")}
                aria-label={tr("Filter members", "Filtra collaboratori")}
                className="w-full h-8 pl-8 pr-3 rounded-[8px] bg-[#101014] border border-white/10 focus:border-white/25 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
              />
            </div>
          )}
        </div>

        <div className="rounded-[12px] bg-[#101014] border border-white/10 divide-y divide-white/[0.08]">
          {sortedMembers.length === 0 ? (
            <div className="px-5 py-6 text-xs text-zinc-400">
              {tr("No members match the current filter.", "Nessun membro corrispondente al filtro inserito.")}
            </div>
          ) : (
            sortedMembers.map((member) => {
              const acc = member.account;
              if (!acc) return null;
              const isSelf = acc.id === currentUser.id || acc.email === currentUser.email;
              const resolvedAvatar =
                acc.avatar_url || (isSelf ? currentUser.avatarUrl || currentUser.avatar : null);

              const canEditRole =
                !isSelf &&
                (isCurrentOwner || (isCurrentAdmin && member.role === "member"));

              const canRemove =
                !isSelf &&
                (isCurrentOwner
                  ? member.role !== "owner" || ownerCount > 1
                  : isCurrentAdmin && member.role === "member");

              return (
                <div
                  key={member.id}
                  className="px-4 py-3.5 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <Link
                    href={`/u/@${encodeURIComponent((acc.username || acc.id).replace(/^@+/, ""))}`}
                    className="flex items-center gap-3.5 min-w-0 group"
                  >
                    <UserAvatar
                      name={acc.name}
                      avatarUrl={resolvedAvatar}
                      size="md"
                      className="w-9 h-9 rounded-[8px] border border-white/15 shrink-0"
                    />

                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-white group-hover:underline truncate">
                          {acc.name}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] text-zinc-400 shrink-0">{tr("(You)", "(Tu)")}</span>
                        )}
                        {acc.username && (
                          <span className="hidden sm:inline text-xs text-zinc-500 font-mono truncate">
                            @{acc.username.replace(/^@+/, "")}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-zinc-400 truncate">{acc.email}</span>
                    </div>
                  </Link>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                    {canEditRole ? (
                      <LinearSelect
                        size="sm"
                        align="right"
                        value={member.role}
                        onChange={(newRole) =>
                          void updateMemberRole(member.id, newRole as WorkspaceMember["role"])
                        }
                        options={[
                          ...(isCurrentOwner ? [{ value: "owner", label: "Owner" }] : []),
                          ...(isCurrentOwner ? [{ value: "admin", label: "Admin" }] : []),
                          { value: "member", label: tr("Member", "Associato") },
                          { value: "guest", label: tr("Guest", "Ospite") },
                        ]}
                      />
                    ) : (
                      <span className="text-xs text-zinc-300 font-medium px-2 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08]">
                        {roleLabels[member.role] || member.role}
                      </span>
                    )}

                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => setMemberToRemove(member)}
                        className="h-8 px-2.5 rounded-[7px] text-zinc-400 hover:text-rose-300 hover:bg-rose-950/40 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer inline-flex items-center gap-1.5 text-xs"
                        aria-label={tf("Remove {name}", "Rimuovi {name}", { name: acc.name })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{tr("Remove", "Rimuovi")}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Invitations History */}
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-semibold text-white">{tr("Invitations", "Inviti")}</h2>
          <span className="text-xs font-mono tabular-nums text-zinc-500">
            {invitations.length}
          </span>
        </div>

        <div className="rounded-[12px] bg-[#101014] border border-white/10 divide-y divide-white/[0.08]">
          {invitations.length === 0 ? (
            <div className="px-5 py-5 text-xs text-zinc-400">
              {tr("No active invitations. Generate a link from the form above to add members.", "Nessun invito attivo. Genera un collegamento dal modulo sopra per aggiungere collaboratori.")}
            </div>
          ) : (
            invitations.map((invitation) => {
              const canRevokeInvite =
                invitation.status === "pending" &&
                (isCurrentOwner || (isCurrentAdmin && invitation.role !== "admin"));

              return (
                <div
                  key={invitation.id}
                  className="px-4 py-3.5 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col min-w-0 gap-0.5">
                    <span className="text-xs font-medium text-white truncate">
                      {invitation.email}
                    </span>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                      <span>{tf("Role: {role}", "Ruolo: {role}", { role: roleLabels[invitation.role] || invitation.role })}</span>
                      <span>
                        {invitation.status === "accepted" && invitation.accepted_at
                          ? tf("Accepted on {date}", "Accettato il {date}", {
                              date: formatDate(invitation.accepted_at),
                            })
                          : tf("Expires on {date}", "Scade il {date}", {
                              date: formatDate(invitation.expires_at),
                            })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-[6px] border text-[11px] font-medium",
                        invitation.status === "pending" &&
                          "bg-white/[0.06] border-white/15 text-zinc-200",
                        invitation.status === "accepted" &&
                          "bg-emerald-500/10 border-emerald-500/25 text-emerald-300",
                        (invitation.status === "revoked" || invitation.status === "expired") &&
                          "bg-white/[0.02] border-white/[0.08] text-zinc-500"
                      )}
                    >
                      {inviteStatusLabels[invitation.status] || invitation.status}
                    </span>

                    {canRevokeInvite && (
                      <button
                        type="button"
                        onClick={() => void revokeInvitation(invitation.id)}
                        className="h-8 px-2.5 rounded-[7px] text-zinc-400 hover:text-rose-300 hover:bg-rose-950/40 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer inline-flex items-center gap-1.5 text-xs"
                        title={tr("Revoke invitation", "Revoca invito")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{tr("Revoke", "Revoca")}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Removal Confirmation Dialog */}
      {memberToRemove && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-member-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (!isRemoving) setMemberToRemove(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-[12px] bg-[#101014] border border-white/15 p-6 flex flex-col gap-5 text-ink shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-[8px] bg-rose-950/60 border border-rose-500/25 text-rose-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex flex-col gap-0.5">
                <h3 id="remove-member-title" className="text-sm font-semibold text-white">
                  {tr("Remove member", "Rimuovi collaboratore")}
                </h3>
                <p className="text-xs text-zinc-400">
                  {tr("Workspace access will be revoked immediately.", "L'accesso al workspace verrà revocato immediatamente.")}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-[8px] bg-[#08080a] border border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  name={memberToRemove.account?.name}
                  avatarUrl={memberToRemove.account?.avatar_url}
                  size="md"
                  className="w-8 h-8 rounded-[6px] shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-medium text-white truncate">
                    {memberToRemove.account?.name}
                  </span>
                  <span className="text-[11px] text-zinc-400 truncate">
                    {memberToRemove.account?.email}
                  </span>
                </div>
              </div>
              <span className="text-[11px] text-zinc-300 font-medium shrink-0">
                {roleLabels[memberToRemove.role] || memberToRemove.role}
              </span>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              {tr(
                "Existing content such as issues, comments, and milestones stays preserved in the workspace history.",
                "I contenuti già creati come issue, commenti e milestone restano conservati nello storico del workspace."
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isRemoving}
                onClick={() => setMemberToRemove(null)}
                className="h-9 px-3.5 rounded-[8px] bg-[#18191e] hover:bg-[#22242b] border border-white/10 text-zinc-300 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                {tr("Cancel", "Annulla")}
              </button>
              <button
                type="button"
                disabled={isRemoving}
                onClick={() => void handleConfirmRemoval()}
                className="h-9 px-3.5 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isRemoving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{tr("Remove member", "Rimuovi collaboratore")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
