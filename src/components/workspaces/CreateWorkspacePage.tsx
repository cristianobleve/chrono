"use client";

import React, { useState, useEffect, useRef } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { supabase } from "@/lib/supabase";
import { performClientSignOut } from "@/lib/authClient";
import { isOfflineModeActive, saveCloudConfig } from "@/lib/cloudConfig";
import { isDesktopApp } from "@/lib/desktop";
import { WorkspaceIcon } from "@/components/workspaces/WorkspaceIcon";
import {
  WorkspaceIconPicker,
  WORKSPACE_COLOR_PALETTES,
} from "@/components/workspaces/WorkspaceIconPicker";
import { LogOut, Loader2, ChevronLeft, HardDrive } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

interface CreateWorkspacePageProps {
  onBack?: () => void;
}

export const CreateWorkspacePage: React.FC<CreateWorkspacePageProps> = ({ onBack }) => {
  const { tr } = useTranslation();
  const {
    createWorkspace,
    pullFromSupabase,
    currentUser,
    addToast,
    ensureLocalStandaloneWorkspace,
  } = useLinearStore();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [icon, setIcon] = useState("chrono");
  const [iconBg, setIconBg] = useState(WORKSPACE_COLOR_PALETTES[0].bg);
  const [iconColor, setIconColor] = useState(WORKSPACE_COLOR_PALETTES[0].color);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsDesktop(isDesktopApp());
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };
    if (showPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showPicker]);

  useEffect(() => {
    if (isOfflineModeActive()) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) {
        setSessionEmail(null);
        return;
      }
      setSessionEmail(session.user.email || null);
      const idpAvatar =
        session.user.user_metadata?.avatar_url ||
        session.user.user_metadata?.picture ||
        null;
      setAvatarUrl(idpAvatar);
    });
  }, []);

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) {
      setFormError(tr("Enter a valid workspace name.", "Inserisci un nome valido per il workspace."));
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      if (!isOfflineModeActive()) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.user) {
          window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
      }

      await createWorkspace(
        {
          name: name.trim(),
          slug: slug.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          icon,
          iconBg,
          iconColor,
          logoUrl,
        },
        false
      );
      if (!isOfflineModeActive()) {
        await pullFromSupabase();
      }
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : "";
      const friendlyMsg =
        rawMsg.includes("row-level security") || rawMsg.includes("42501") || rawMsg.includes("401")
          ? tr(
              "Unauthorized session. Sign in again before creating the workspace.",
              "Sessione non autorizzata. Effettua di nuovo l'accesso prima di creare il workspace."
            )
          : rawMsg ||
            tr(
              "Unable to create the workspace right now. Try again shortly.",
              "Impossibile creare il workspace in questo momento. Riprova tra poco."
            );
      setFormError(friendlyMsg);
      addToast({
        title: tr("Workspace creation failed", "Creazione workspace non riuscita"),
        description: friendlyMsg,
        type: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await performClientSignOut("/login");
  };

  const handleSwitchLocal = () => {
    saveCloudConfig({ mode: "local", offlineMode: true });
    useLinearStore.setState({ supabaseStatus: "local" });
    ensureLocalStandaloneWorkspace();
  };

  const userDisplay = sessionEmail || currentUser.email || currentUser.name || "account";
  const userInitial = userDisplay.charAt(0).toUpperCase();

  return (
    <div className="chrono-rework-shell min-h-screen w-full flex flex-col bg-[#090a0d] text-[#f1f3f5] select-none">
      <header className="w-full h-12 px-5 flex items-center justify-between text-[12px] text-[#9ea4b0]">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{tr("Back", "Indietro")}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{tr("Sign out", "Esci")}</span>
          </button>
        )}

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
            {userDisplay}
          </span>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <form onSubmit={handleCreate} className="w-full max-w-[480px] rw-squircle-card bg-[#121317] p-6 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="rw-font-display text-xl font-semibold text-[#f1f3f5] tracking-tight">
              {tr("Create your workspace", "Crea il tuo workspace")}
            </h1>
            <p className="text-[12.5px] text-[#9ea4b0]">
              {tr(
                "Set the workspace name, icon, and URL slug.",
                "Imposta nome, icona e identificativo URL del workspace."
              )}
            </p>
          </div>

          <div className="flex items-start gap-3">
            <div className="relative shrink-0" ref={pickerRef}>
              <button
                type="button"
                onClick={() => setShowPicker((v) => !v)}
                title={tr("Change workspace icon or logo", "Cambia icona o logo workspace")}
                aria-label={tr("Change workspace icon or logo", "Cambia icona o logo workspace")}
                className="rw-squircle-control hover:ring-1 hover:ring-white/30 transition-all cursor-pointer"
              >
                <WorkspaceIcon
                  icon={icon}
                  iconBg={iconBg}
                  iconColor={iconColor}
                  logoUrl={logoUrl}
                  name={name || "W"}
                  size="lg"
                />
              </button>

              {showPicker && (
                <div className="absolute left-0 top-[calc(100%+8px)] z-30 animate-fade-in">
                  <WorkspaceIconPicker
                    selectedIcon={icon}
                    selectedBg={iconBg}
                    selectedColor={iconColor}
                    logoUrl={logoUrl}
                    name={name}
                    onChange={(updates) => {
                      setIcon(updates.icon);
                      setIconBg(updates.iconBg);
                      setIconColor(updates.iconColor);
                      if (updates.logoUrl !== undefined) {
                        setLogoUrl(updates.logoUrl);
                      }
                    }}
                  />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <input
                type="text"
                autoFocus
                placeholder={tr("Workspace name", "Nome workspace")}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[#f1f3f5] text-[13px] placeholder:text-[#6c727f] focus:outline-none focus:border-[#323642] transition-colors"
              />
            </div>
          </div>

          <div
            className={cn(
              "h-11 px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] flex items-center text-[13px] focus-within:border-[#323642] transition-colors",
              !slug && "opacity-60"
            )}
          >
            <span className="shrink-0 text-[#6c727f] text-[12px] font-mono select-none">
              chrono.cristianobleve.com/
            </span>
            <input
              type="text"
              placeholder="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="flex-1 bg-transparent text-[#f1f3f5] font-mono text-[12.5px] focus:outline-none pl-1 min-w-0"
            />
          </div>

          {formError && (
            <p role="alert" className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rw-squircle-control px-3 py-2">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={!name.trim() || isSubmitting}
            className="w-full min-h-[42px] rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] font-semibold text-[13px] transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{tr("Creating...", "Creazione in corso...")}</span>
              </>
            ) : (
              <span>{tr("Confirm and create", "Conferma e crea")}</span>
            )}
          </button>

          {isDesktop && (
            <button
              type="button"
              onClick={handleSwitchLocal}
              className="w-full min-h-[40px] rw-squircle-control bg-[#17191f] hover:bg-[#1c1e25] border border-[#262932] text-[#d4d8e0] hover:text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>{tr("Use Chrono in local mode (Offline)", "Usa Chrono in modalita locale (Offline)")}</span>
            </button>
          )}
        </form>
      </main>
    </div>
  );
};
